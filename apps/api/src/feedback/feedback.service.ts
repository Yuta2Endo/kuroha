import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  FEEDBACK_STATUSES,
  type BetaFeedback,
  type BetaFeedbackList,
  type FeedbackStatus,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { AuditService } from '../tenancy/audit.service';
import type { CreateFeedbackDto, TriageFeedbackDto } from './feedback.dto';

type FeedbackRow = {
  id: string;
  category: BetaFeedback['category'];
  message: string;
  page_path: string | null;
  status: FeedbackStatus;
  triage_notes: string | null;
  user_id: string;
  reporter_email: string;
  reporter_name: string;
  created_at: Date;
  updated_at: Date;
  triaged_at: Date | null;
};

const FEEDBACK_SELECT = `
  select f.id, f.category, f.message, f.page_path, f.status, f.triage_notes,
         f.user_id, u.email as reporter_email, u.name as reporter_name,
         f.created_at, f.updated_at, f.triaged_at
    from beta_feedback f
    join "user" u on u.id = f.user_id
`;

@Injectable()
export class FeedbackService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async create(userId: string, input: CreateFeedbackDto): Promise<BetaFeedback> {
    await this.enforceRateLimit(userId, 5, 3600);

    const result = await this.database.query<{ id: string }>(
      `insert into beta_feedback (user_id, category, message, page_path)
       values ($1, $2, $3, $4)
       returning id`,
      [userId, input.category, input.message, input.pagePath ?? null],
    );
    const id = result.rows[0]?.id;
    if (!id) {
      throw new Error('Feedback insert returned no row.');
    }
    return this.findById(id);
  }

  async listForPlatform(status?: string): Promise<BetaFeedbackList> {
    let filter: FeedbackStatus | null = null;
    if (status) {
      if (!FEEDBACK_STATUSES.includes(status as FeedbackStatus)) {
        throw new BadRequestException({
          code: 'FEEDBACK_FILTER_INVALID',
          message: 'The feedback status filter is invalid.',
        });
      }
      filter = status as FeedbackStatus;
    }

    const result = await this.database.query<FeedbackRow>(
      `${FEEDBACK_SELECT}
        where ($1::text is null or f.status = $1)
        order by case f.status when 'open' then 0 when 'triaged' then 1 else 2 end,
                 f.created_at desc
        limit 200`,
      [filter],
    );
    const countsResult = await this.database.query<{ status: FeedbackStatus; count: string }>(
      `select status, count(*)::text as count from beta_feedback group by status`,
    );
    const counts: BetaFeedbackList['counts'] = { open: 0, triaged: 0, resolved: 0, dismissed: 0 };
    for (const row of countsResult.rows) {
      counts[row.status] = Number(row.count);
    }

    return { items: result.rows.map((row) => this.map(row)), counts };
  }

  async triage(
    actorUserId: string,
    feedbackId: string,
    input: TriageFeedbackDto,
  ): Promise<BetaFeedback> {
    const current = await this.findById(feedbackId);
    const notes = input.triageNotes ?? current.triageNotes ?? null;

    await this.database.query(
      `update beta_feedback
          set status = $2,
              triage_notes = $3,
              triaged_by_user_id = $4,
              triaged_at = case when $2 = 'open' then null else now() end
        where id = $1`,
      [feedbackId, input.status, notes, actorUserId],
    );
    await this.audit.record({
      actorUserId,
      wikiId: null,
      action: 'platform.feedback_triaged',
      targetType: 'beta_feedback',
      targetId: feedbackId,
      metadataRedacted: {
        category: current.category,
        previousStatus: current.status,
        status: input.status,
      },
    });
    return this.findById(feedbackId);
  }

  private async findById(feedbackId: string): Promise<BetaFeedback> {
    const result = await this.database.query<FeedbackRow>(`${FEEDBACK_SELECT} where f.id = $1`, [
      feedbackId,
    ]);
    const row = result.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: 'FEEDBACK_NOT_FOUND',
        message: 'Feedback item not found.',
      });
    }
    return this.map(row);
  }

  private map(row: FeedbackRow): BetaFeedback {
    return {
      id: row.id,
      category: row.category,
      message: row.message,
      pagePath: row.page_path,
      status: row.status,
      triageNotes: row.triage_notes,
      reporterUserId: row.user_id,
      reporterEmail: row.reporter_email,
      reporterName: row.reporter_name,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
      triagedAt: row.triaged_at ? row.triaged_at.toISOString() : null,
    };
  }

  private async enforceRateLimit(
    userId: string,
    max: number,
    windowSeconds: number,
  ): Promise<void> {
    const result = await this.database.query<{ count: number }>(
      `insert into auth_rate_limits (rate_key, window_start, count)
       values ($1, now(), 1)
       on conflict (rate_key) do update
         set count = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2::double precision)
               then 1 else auth_rate_limits.count + 1
             end,
             window_start = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2::double precision)
               then now() else auth_rate_limits.window_start
             end
       returning count`,
      [`feedback:${userId}`, windowSeconds],
    );
    if ((result.rows[0]?.count ?? 0) > max) {
      throw new HttpException(
        {
          code: 'FEEDBACK_RATE_LIMITED',
          message: 'Too many feedback submissions. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
