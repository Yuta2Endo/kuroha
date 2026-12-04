import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { RequestContextService } from '../database/request-context.service';
import { normalizeHostname, WikisService } from './wikis.service';
import { WIKI_VISIBILITIES, type TenantContext, type WikiStatus } from './tenancy.types';

@Injectable()
export class TenantContextService {
  constructor(
    @Inject(WikisService) private readonly wikis: WikisService,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
  ) {}

  async resolve(hostHeader: string | undefined): Promise<TenantContext> {
    // Host resolution runs before a tenant is known and must be able to read
    // domains and Wiki slugs. It does not return tenant content.
    return this.requestContext.run({ system: true }, () => this.resolveInSystemContext(hostHeader));
  }

  private async resolveInSystemContext(hostHeader: string | undefined): Promise<TenantContext> {
    const hostname = normalizeHostname(hostHeader);

    if (hostname === 'kuroha.org' || hostname === 'www.kuroha.org') {
      return { kind: 'portal', hostname };
    }

    if (hostname.endsWith('.kuroha.org')) {
      const slug = hostname.slice(0, -'.kuroha.org'.length);
      if (!slug || slug.includes('.')) {
        throw new NotFoundException({
          code: 'TENANT_NOT_FOUND',
          message: 'No active wiki is bound to this host.',
        });
      }
      const wiki = await this.wikis.findActiveBySlug(slug);
      if (!wiki) {
        throw new NotFoundException({
          code: 'TENANT_NOT_FOUND',
          message: 'No active wiki is bound to this host.',
        });
      }
      return { kind: 'wiki', hostname, wiki };
    }

    const wiki = await this.wikis.findActiveByCustomHostname(hostname);
    if (!wiki) {
      throw new NotFoundException({
        code: 'TENANT_NOT_FOUND',
        message: 'No active wiki is bound to this host.',
      });
    }
    return { kind: 'wiki', hostname, wiki };
  }

  static isKnownStatus(status: string): status is WikiStatus {
    return (
      status === 'draft' ||
      status === 'active' ||
      status === 'suspended' ||
      status === 'archived' ||
      status === 'deletion_pending' ||
      status === 'deleted'
    );
  }

  static isKnownVisibility(value: string): boolean {
    return (WIKI_VISIBILITIES as readonly string[]).includes(value);
  }
}
