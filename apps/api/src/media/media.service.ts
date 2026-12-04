import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { basename } from 'node:path';

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import sharp from 'sharp';

import type { MediaAsset, MediaUploadIntent } from '@kuroha/contracts';

import { AuditService } from '../tenancy/audit.service';
import { DatabaseService } from '../database/database.service';
import { MediaScannerService } from './media-scanner.service';
import { MediaStorageService } from './media-storage.service';

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 12_000;
const MAX_INPUT_PIXELS = 40_000_000;
const UPLOAD_TTL_MINUTES = 15;

type MediaRow = {
  id: string;
  wiki_id: string;
  uploaded_by: string;
  status: string;
  original_filename: string;
  declared_content_type: string;
  detected_content_type: string | null;
  byte_size: number;
  width: number | null;
  height: number | null;
  storage_key: string | null;
  thumbnail_key: string | null;
  upload_expires_at: Date;
  created_at: Date;
  wiki_slug: string;
};

type MediaFileRow = {
  storage_key: string;
  thumbnail_key: string | null;
  detected_content_type: string | null;
  visibility: 'public' | 'unlisted' | 'private';
};

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function safeFilename(value: string): string {
  const name = basename(value)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 255);
  return name.length > 0 ? name : 'upload';
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(MediaStorageService) private readonly storage: MediaStorageService,
    @Inject(MediaScannerService) private readonly scanner: MediaScannerService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async createIntent(
    wikiId: string,
    userId: string,
    input: { filename: string; contentType: string; byteSize: number },
  ): Promise<MediaUploadIntent> {
    if (input.byteSize > MAX_MEDIA_BYTES) {
      throw new BadRequestException({
        code: 'MEDIA_TOO_LARGE',
        message: 'Images must be 5 MB or smaller.',
      });
    }

    const id = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + UPLOAD_TTL_MINUTES * 60 * 1000);
    await this.database.query(
      `insert into media_assets
         (id, wiki_id, uploaded_by, status, original_filename, declared_content_type,
          byte_size, upload_token_hash, upload_expires_at)
       values ($1, $2, $3, 'pending', $4, $5, $6, $7, $8)`,
      [
        id,
        wikiId,
        userId,
        safeFilename(input.filename),
        input.contentType,
        input.byteSize,
        hashToken(token),
        expiresAt,
      ],
    );

    return {
      id,
      uploadPath: `/media/uploads/${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async completeUpload(token: string, buffer: Buffer): Promise<MediaAsset> {
    const result = await this.database.query<MediaRow>(
      `select m.id, m.wiki_id, m.uploaded_by, m.status, m.original_filename,
              m.declared_content_type, m.detected_content_type, m.byte_size, m.width,
              m.height, m.storage_key, m.thumbnail_key, m.upload_expires_at,
              m.created_at, w.slug as wiki_slug
         from media_assets m
         join wikis w on w.id = m.wiki_id
        where m.upload_token_hash = $1 and m.status = 'pending'`,
      [hashToken(token)],
    );
    const asset = result.rows[0];
    if (!asset) {
      throw new NotFoundException({
        code: 'MEDIA_UPLOAD_NOT_FOUND',
        message: 'This upload target is invalid or has already been used.',
      });
    }
    if (asset.upload_expires_at.getTime() < Date.now()) {
      await this.reject(asset.id, 'UPLOAD_EXPIRED');
      throw new ConflictException({
        code: 'MEDIA_UPLOAD_EXPIRED',
        message: 'This upload target has expired. Request a new one.',
      });
    }
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      await this.reject(asset.id, 'EMPTY_UPLOAD');
      throw new BadRequestException({
        code: 'MEDIA_EMPTY',
        message: 'The uploaded file is empty.',
      });
    }
    if (buffer.length > MAX_MEDIA_BYTES || buffer.length > asset.byte_size) {
      await this.reject(asset.id, 'SIZE_MISMATCH');
      throw new BadRequestException({
        code: 'MEDIA_SIZE_MISMATCH',
        message: 'The uploaded file is larger than the authorized upload intent.',
      });
    }

    const scan = this.scanner.scan(buffer);
    if (!scan.safe) {
      await this.reject(asset.id, scan.reason);
      throw new BadRequestException({
        code: 'MEDIA_REJECTED',
        message: 'The uploaded file did not pass the safety check.',
      });
    }

    let processed: {
      data: Buffer;
      thumbnail: Buffer;
      width: number;
      height: number;
      format: string;
    };
    try {
      const metadata = await sharp(buffer, {
        limitInputPixels: MAX_INPUT_PIXELS,
        failOn: 'error',
      }).metadata();
      if (
        !metadata.format ||
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        !metadata.width ||
        !metadata.height
      ) {
        throw new Error('Unsupported image format.');
      }
      if (metadata.pages && metadata.pages > 1) {
        throw new Error('Animated images are not supported.');
      }
      if (metadata.width > MAX_IMAGE_DIMENSION || metadata.height > MAX_IMAGE_DIMENSION) {
        throw new Error('Image dimensions exceed the limit.');
      }

      const normalized = await sharp(buffer, {
        limitInputPixels: MAX_INPUT_PIXELS,
        failOn: 'error',
      })
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82, effort: 4 })
        .toBuffer({ resolveWithObject: true });

      const thumbnail = await sharp(normalized.data)
        .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 76, effort: 4 })
        .toBuffer();

      processed = {
        data: normalized.data,
        thumbnail,
        width: normalized.info.width,
        height: normalized.info.height,
        format: 'webp',
      };
    } catch (error) {
      await this.reject(asset.id, 'INVALID_IMAGE');
      this.logger.warn(
        `Rejected media ${asset.id}: ${error instanceof Error ? error.message : 'image processing failed'}`,
      );
      throw new BadRequestException({
        code: 'MEDIA_INVALID_IMAGE',
        message: 'Upload a valid PNG, JPEG, or WebP image.',
      });
    }

    const storageKey = `wiki/${asset.wiki_id}/${asset.id}.webp`;
    const thumbnailKey = `wiki/${asset.wiki_id}/${asset.id}.thumb.webp`;
    await this.storage.write(storageKey, processed.data);
    await this.storage.write(thumbnailKey, processed.thumbnail);

    try {
      const updated = await this.database.query(
        `update media_assets
            set status = 'ready',
                detected_content_type = $2,
                byte_size = $3,
                width = $4,
                height = $5,
                storage_key = $6,
                thumbnail_key = $7,
                checksum_sha256 = $8
          where id = $1 and status = 'pending'`,
        [
          asset.id,
          `image/${processed.format}`,
          processed.data.length,
          processed.width,
          processed.height,
          storageKey,
          thumbnailKey,
          this.storage.checksum(processed.data),
        ],
      );
      if ((updated.rowCount ?? 0) === 0) {
        await this.storage.remove(storageKey);
        await this.storage.remove(thumbnailKey);
        throw new ConflictException({
          code: 'MEDIA_UPLOAD_ALREADY_COMPLETED',
          message: 'This upload target has already been used.',
        });
      }
    } catch (error) {
      await this.storage.remove(storageKey);
      await this.storage.remove(thumbnailKey);
      throw error;
    }

    await this.audit.record({
      actorUserId: asset.uploaded_by,
      wikiId: asset.wiki_id,
      action: 'media.uploaded',
      targetType: 'media',
      targetId: asset.id,
      metadataRedacted: { bytes: processed.data.length, format: processed.format },
    });

    return {
      id: asset.id,
      wikiId: asset.wiki_id,
      filename: asset.original_filename,
      contentType: 'image/webp',
      byteSize: processed.data.length,
      width: processed.width,
      height: processed.height,
      url: `/api/media/${asset.wiki_slug}/${asset.id}`,
      thumbnailUrl: `/api/media/${asset.wiki_slug}/${asset.id}?size=thumb`,
      createdAt: asset.created_at.toISOString(),
    };
  }

  async list(wikiId: string): Promise<MediaAsset[]> {
    const result = await this.database.query<MediaRow>(
      `select m.id, m.wiki_id, m.uploaded_by, m.status, m.original_filename,
              m.declared_content_type, m.detected_content_type, m.byte_size, m.width,
              m.height, m.storage_key, m.thumbnail_key, m.upload_expires_at,
              m.created_at, w.slug as wiki_slug
         from media_assets m
         join wikis w on w.id = m.wiki_id
        where m.wiki_id = $1 and m.status = 'ready'
        order by m.created_at desc
        limit 200`,
      [wikiId],
    );
    return result.rows.map((row) => this.mapAsset(row));
  }

  async delete(wikiId: string, assetId: string, userId: string): Promise<void> {
    const existing = await this.database.query<{
      storage_key: string | null;
      thumbnail_key: string | null;
    }>(
      `select storage_key, thumbnail_key
         from media_assets
        where id = $1 and wiki_id = $2 and status = 'ready'`,
      [assetId, wikiId],
    );
    const row = existing.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'MEDIA_NOT_FOUND',
        message: 'Media asset not found.',
      });
    }
    await this.database.query(
      `update media_assets
          set status = 'deleted', deleted_at = now(), storage_key = null, thumbnail_key = null
        where id = $1 and wiki_id = $2 and status = 'ready'`,
      [assetId, wikiId],
    );
    await this.storage.remove(row.storage_key);
    await this.storage.remove(row.thumbnail_key);
    await this.audit.record({
      actorUserId: userId,
      wikiId,
      action: 'media.deleted',
      targetType: 'media',
      targetId: assetId,
    });
  }

  async getPublicFile(
    wikiSlug: string,
    assetId: string,
    thumbnail = false,
  ): Promise<{
    storageKey: string;
    contentType: string;
    visibility: 'public' | 'unlisted';
  }> {
    const result = await this.database.query<MediaFileRow>(
      `select m.storage_key, m.thumbnail_key, m.detected_content_type, w.visibility
         from media_assets m
         join wikis w on w.id = m.wiki_id
        where m.id = $1 and w.slug = $2 and m.status = 'ready'
          and w.status = 'active' and w.visibility in ('public', 'unlisted')`,
      [assetId, wikiSlug],
    );
    const row = result.rows[0];
    if (!row || !row.storage_key || (thumbnail && !row.thumbnail_key)) {
      throw new NotFoundException({
        code: 'MEDIA_NOT_FOUND',
        message: 'Media asset not found.',
      });
    }
    return {
      storageKey: thumbnail && row.thumbnail_key ? row.thumbnail_key : row.storage_key,
      contentType: row.detected_content_type ?? 'image/webp',
      visibility: row.visibility === 'unlisted' ? 'unlisted' : 'public',
    };
  }

  private mapAsset(row: MediaRow): MediaAsset {
    return {
      id: row.id,
      wikiId: row.wiki_id,
      filename: row.original_filename,
      contentType: row.detected_content_type ?? 'image/webp',
      byteSize: row.byte_size,
      width: row.width ?? 1,
      height: row.height ?? 1,
      url: `/api/media/${row.wiki_slug}/${row.id}`,
      thumbnailUrl: `/api/media/${row.wiki_slug}/${row.id}?size=thumb`,
      createdAt: row.created_at.toISOString(),
    };
  }

  private async reject(id: string, reason: string): Promise<void> {
    await this.database.query(
      `update media_assets set status = 'rejected' where id = $1 and status = 'pending'`,
      [id],
    );
    this.logger.warn(`Media upload ${id} rejected: ${reason}`);
  }
}
