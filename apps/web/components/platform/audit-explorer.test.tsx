import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getPlatformAuditActions, listPlatformAudit, verifyPlatformAudit } = vi.hoisted(() => ({
  getPlatformAuditActions: vi.fn(),
  listPlatformAudit: vi.fn(),
  verifyPlatformAudit: vi.fn(),
}));

vi.mock('@/lib/platform-api', () => ({
  getPlatformAuditActions,
  listPlatformAudit,
  verifyPlatformAudit,
}));

import { AuditExplorer } from './audit-explorer';

const PAGE = {
  events: [],
  nextCursor: 'cursor-1',
  total: 10,
};

beforeEach(() => {
  vi.clearAllMocks();
  getPlatformAuditActions.mockResolvedValue({ actions: [] });
  listPlatformAudit.mockResolvedValue(PAGE);
  verifyPlatformAudit.mockResolvedValue({
    valid: true,
    verifiedAt: '2026-12-05T10:00:00.000Z',
    events: 1,
    lastHash: 'abc',
  });
});

describe('AuditExplorer filters', () => {
  it('loads older events with the applied filters, not the edited draft', async () => {
    render(<AuditExplorer />);

    await waitFor(() => expect(listPlatformAudit).toHaveBeenCalledTimes(1));
    expect(listPlatformAudit.mock.calls[0]?.[0]).toMatchObject({
      action: '',
      actorUserId: '',
      limit: 50,
    });
    expect(listPlatformAudit.mock.calls[0]?.[0].cursor).toBeUndefined();

    fireEvent.change(screen.getByLabelText('Action'), {
      target: { value: 'auth.sign_in' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load older events' }));

    await waitFor(() => expect(listPlatformAudit).toHaveBeenCalledTimes(2));
    expect(listPlatformAudit.mock.calls[1]?.[0]).toMatchObject({
      action: '',
      cursor: 'cursor-1',
    });
  });

  it('applies a search and keeps pagination on it after the draft changes', async () => {
    render(<AuditExplorer />);

    await waitFor(() => expect(listPlatformAudit).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Action'), {
      target: { value: 'auth.sign_in' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search audit' }));

    await waitFor(() => expect(listPlatformAudit).toHaveBeenCalledTimes(2));
    expect(listPlatformAudit.mock.calls[1]?.[0]).toMatchObject({
      action: 'auth.sign_in',
      cursor: undefined,
    });

    fireEvent.change(screen.getByLabelText('Action'), {
      target: { value: 'auth.sign_out' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load older events' }));

    await waitFor(() => expect(listPlatformAudit).toHaveBeenCalledTimes(3));
    expect(listPlatformAudit.mock.calls[2]?.[0]).toMatchObject({
      action: 'auth.sign_in',
      cursor: 'cursor-1',
    });
  });
});
