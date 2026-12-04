import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit.service';
import type { WikiMemberSummary, WikiRole } from './tenancy.types';

type MemberRow = {
  user_id: string;
  email: string;
  display_name: string;
  status: 'invited' | 'active' | 'suspended';
  joined_at: Date;
  roles: WikiRole[];
};

function mapMember(row: MemberRow): WikiMemberSummary {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    status: row.status,
    roles: row.roles,
    joinedAt: row.joined_at.toISOString(),
  };
}

@Injectable()
export class WikiMembersService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async list(wikiId: string): Promise<WikiMemberSummary[]> {
    const result = await this.database.query<MemberRow>(
      `select m.user_id, u.email, u.name as display_name, m.status, m.joined_at,
              coalesce(array_agg(ra.role) filter (where ra.role is not null), '{}') as roles
         from wiki_memberships m
         join "user" u on u.id = m.user_id
         left join wiki_role_assignments ra
           on ra.wiki_id = m.wiki_id and ra.user_id = m.user_id
        where m.wiki_id = $1
        group by m.user_id, u.email, u.name, m.status, m.joined_at
        order by m.joined_at asc`,
      [wikiId],
    );
    return result.rows.map(mapMember);
  }

  async add(
    wikiId: string,
    actorUserId: string,
    email: string,
    role: Exclude<WikiRole, 'owner'>,
  ): Promise<WikiMemberSummary> {
    const user = await this.database.query<{
      id: string;
      email: string;
      name: string;
    }>(`select id, email, name from "user" where lower(email) = lower($1) limit 1`, [email]);

    const target = user.rows[0];
    if (!target) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'No account exists for that email address.',
      });
    }

    const wiki = await this.database.query<{ owner_user_id: string }>(
      `select owner_user_id from wikis where id = $1 and status <> 'deleted'`,
      [wikiId],
    );
    if (!wiki.rows[0]) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (wiki.rows[0].owner_user_id === target.id) {
      throw new ConflictException({
        code: 'OWNER_ROLE_IMMUTABLE',
        message: 'The wiki owner already has full access.',
      });
    }

    await this.database.withTransaction(async (client) => {
      await client.query(
        `insert into wiki_memberships (wiki_id, user_id, status)
         values ($1, $2, 'active')
         on conflict (wiki_id, user_id)
         do update set status = 'active'`,
        [wikiId, target.id],
      );
      await client.query(`delete from wiki_role_assignments where wiki_id = $1 and user_id = $2`, [
        wikiId,
        target.id,
      ]);
      await client.query(
        `insert into wiki_role_assignments (wiki_id, user_id, role) values ($1, $2, $3)`,
        [wikiId, target.id, role],
      );
      await this.audit.record(
        {
          actorUserId,
          wikiId,
          action: 'wiki.member.added',
          targetType: 'user',
          targetId: target.id,
          metadataRedacted: { role },
        },
        client,
      );
    });

    const member = (await this.list(wikiId)).find((item) => item.userId === target.id);
    if (!member) {
      throw new Error('Member insert could not be read back.');
    }
    return member;
  }

  async updateRole(
    wikiId: string,
    actorUserId: string,
    targetUserId: string,
    role: Exclude<WikiRole, 'owner'>,
  ): Promise<WikiMemberSummary> {
    await this.assertMutableTarget(wikiId, targetUserId);

    await this.database.withTransaction(async (client) => {
      await client.query(`delete from wiki_role_assignments where wiki_id = $1 and user_id = $2`, [
        wikiId,
        targetUserId,
      ]);
      await client.query(
        `insert into wiki_role_assignments (wiki_id, user_id, role) values ($1, $2, $3)`,
        [wikiId, targetUserId, role],
      );
      await this.audit.record(
        {
          actorUserId,
          wikiId,
          action: 'wiki.member.role_changed',
          targetType: 'user',
          targetId: targetUserId,
          metadataRedacted: { role },
        },
        client,
      );
    });

    const member = (await this.list(wikiId)).find((item) => item.userId === targetUserId);
    if (!member) {
      throw new NotFoundException({ code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
    }
    return member;
  }

  async remove(wikiId: string, actorUserId: string, targetUserId: string): Promise<void> {
    await this.assertMutableTarget(wikiId, targetUserId);

    await this.database.withTransaction(async (client) => {
      await client.query(`delete from wiki_memberships where wiki_id = $1 and user_id = $2`, [
        wikiId,
        targetUserId,
      ]);
      await this.audit.record(
        {
          actorUserId,
          wikiId,
          action: 'wiki.member.removed',
          targetType: 'user',
          targetId: targetUserId,
        },
        client,
      );
    });
  }

  private async assertMutableTarget(wikiId: string, targetUserId: string): Promise<void> {
    const result = await this.database.query<{
      owner_user_id: string;
      membership_exists: boolean;
    }>(
      `select w.owner_user_id,
              exists (
                select 1 from wiki_memberships m
                 where m.wiki_id = w.id and m.user_id = $2
              ) as membership_exists
         from wikis w
        where w.id = $1 and w.status <> 'deleted'`,
      [wikiId, targetUserId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({ code: 'WIKI_NOT_FOUND', message: 'Wiki not found.' });
    }
    if (row.owner_user_id === targetUserId) {
      throw new ConflictException({
        code: 'OWNER_ROLE_IMMUTABLE',
        message: 'The owner membership cannot be changed through this endpoint.',
      });
    }
    if (!row.membership_exists) {
      throw new NotFoundException({ code: 'MEMBER_NOT_FOUND', message: 'Member not found.' });
    }
  }
}
