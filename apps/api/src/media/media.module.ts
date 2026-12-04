import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { MediaController, MediaUploadController, PublicMediaController } from './media.controller';
import { MediaScannerService } from './media-scanner.service';
import { MediaService } from './media.service';
import { MediaStorageService } from './media-storage.service';

@Module({
  imports: [AuthModule, DatabaseModule, TenancyModule],
  controllers: [MediaController, MediaUploadController, PublicMediaController],
  providers: [MediaStorageService, MediaScannerService, MediaService],
  exports: [MediaService, MediaStorageService],
})
export class MediaModule {}
