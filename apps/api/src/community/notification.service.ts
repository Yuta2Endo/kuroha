import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import type {
  CommunityNotification,
  NotificationList,
  NotificationPreferences,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { RequestContextService } from '../database/request-context.service';

type NotificationRow = {
  id: string;
  type: CommunityNotification['type'];
  wiki_slug: string | null;
  payload: { title?: string; message?: string; href?: string | null };
  read_at: Date | null;
  created_at: Date;
};

@Injectable()
export class NotificationService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
  ) {}

  async notify(input: {
    recipientUserId: string;
    wikiId: string | null;
    type: CommunityNotification['type'];
    title: string;
    message: string;
    href: string | null;
  }): Promise<void> {
    // Notifications are a server-side side effect: the recipient is chosen by
    // the service, not by the caller. Run in a trusted context so a member of
    // one tenant can notify another member without impersonating them.
    await this.requestContext.run({ system: true }, () => this.notifyTrusted(input));
  }

  private async notifyTrusted(input: {
    recipientUserId: string;
    wikiId: string | null;
    type: CommunityNotification['type'];
    title: string;
    message: string;
    href: string | null;
  }): Promise<void> {
    const preference = await this.database.query<{ enabled: boolean }>(
      `select coalesce(np.in_app_enabled, true) as enabled
         from "user" u
         left join notification_preferences np on np.user_id = u.id
        where u.id = $1`,
      [input.recipientUserId],
    );
    if (!preference.rows[0]?.enabled) {
      return;
    }

    await this.database.query(
      `insert into notifications (recipient_user_id, wiki_id, type, payload)
       values ($1, $2, $3, $4::jsonb)`,
      [
        input.recipientUserId,
        input.wikiId,
        input.type,
        JSON.stringify({
          title: input.title,
          message: input.message,
          href: input.href,
        }),
      ],
    );
  }

  async list(userId: string): Promise<NotificationList> {
    const result = await this.database.query<NotificationRow>(
      `select n.id, n.type, w.slug as wiki_slug, n.payload, n.read_at, n.created_at
         from notifications n
         left join wikis w on w.id = n.wiki_id
        where n.recipient_user_id = $1
        order by n.created_at desc
        limit 50`,
      [userId],
    );
    const unread = await this.database.query<{ count: string }>(
      `select count(*)::text as count from notifications
        where recipient_user_id = $1 and read_at is null`,
      [userId],
    );

    return {
      notifications: result.rows.map((row) => this.map(row)),
      unread: Number(unread.rows[0]?.count ?? 0),
    };
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const result = await this.database.query(
      `update notifications set read_at = now()
        where id = $1 and recipient_user_id = $2 and read_at is null`,
      [notificationId, userId],
    );
    if ((result.rowCount ?? 0) === 0) {
      await this.assertExists(userId, notificationId);
    }
  }

  async markAllRead(userId: string): Promise<void> {
    await this.database.query(
      `update notifications set read_at = now()
        where recipient_user_id = $1 and read_at is null`,
      [userId],
    );
  }

  async getPreferences(userId: string): Promise<NotificationPreferences> {
    const result = await this.database.query<{ in_app_enabled: boolean }>(
      `select in_app_enabled from notification_preferences where user_id = $1`,
      [userId],
    );
    return { inAppEnabled: result.rows[0]?.in_app_enabled ?? true };
  }

  async updatePreferences(
    userId: string,
    input: { inAppEnabled: boolean },
  ): Promise<NotificationPreferences> {
    await this.database.query(
      `insert into notification_preferences (user_id, in_app_enabled)
       values ($1, $2)
       on conflict (user_id) do update set in_app_enabled = excluded.in_app_enabled`,
      [userId, input.inAppEnabled],
    );
    return { inAppEnabled: input.inAppEnabled };
  }

  private map(row: NotificationRow): CommunityNotification {
    return {
      id: row.id,
      type: row.type,
      wikiSlug: row.wiki_slug,
      title: row.payload.title ?? 'KUROHA notification',
      message: row.payload.message ?? '',
      href: row.payload.href ?? null,
      readAt: row.read_at ? row.read_at.toISOString() : null,
      createdAt: row.created_at.toISOString(),
    };
  }

  private async assertExists(userId: string, notificationId: string): Promise<void> {
    const result = await this.database.query(
      `select 1 from notifications where id = $1 and recipient_user_id = $2`,
      [notificationId, userId],
    );
    if (result.rowCount === 0) {
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found.',
      });
    }
  }
}
