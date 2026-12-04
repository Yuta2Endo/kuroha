import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export type DatabaseRequestContext = {
  userId?: string;
  wikiId?: string;
  platform?: boolean;
  system?: boolean;
  public?: boolean;
};

/**
 * Holds the database tenant context for one request. Values are written to the
 * PostgreSQL transaction as transaction-local settings, so they cannot leak
 * through the connection pool.
 */
@Injectable()
export class RequestContextService {
  private readonly storage = new AsyncLocalStorage<DatabaseRequestContext>();

  run<T>(context: DatabaseRequestContext, callback: () => T): T {
    return this.storage.run(context, callback);
  }

  get(): DatabaseRequestContext | undefined {
    return this.storage.getStore();
  }
}
