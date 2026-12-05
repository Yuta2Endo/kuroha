// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { compareRlsInventory, RLS_EXEMPT_TABLES, RLS_PROTECTED_TABLES } from './rls-inventory.mjs';

function healthyRows() {
  return [
    ...RLS_PROTECTED_TABLES.map((table_name) => ({
      table_name,
      enabled: true,
      forced: true,
      policy_count: 1,
    })),
    ...Object.keys(RLS_EXEMPT_TABLES).map((table_name) => ({
      table_name,
      enabled: false,
      forced: false,
      policy_count: 0,
    })),
  ];
}

function replaceRow(rows, tableName, patch) {
  return rows.map((row) => (row.table_name === tableName ? { ...row, ...patch } : row));
}

describe('compareRlsInventory', () => {
  it('accepts the documented protected and exempt inventory', () => {
    expect(() => compareRlsInventory(healthyRows())).not.toThrow();
  });

  it('rejects a table that is in neither list', () => {
    const rows = healthyRows();
    rows.push({ table_name: 'unclassified_table', enabled: false, forced: false, policy_count: 0 });

    expect(() => compareRlsInventory(rows)).toThrow(
      /Unclassified public table\(s\): unclassified_table/,
    );
  });

  it('rejects an inventory table that is missing from the database', () => {
    const rows = healthyRows().filter((row) => row.table_name !== 'wikis');

    expect(() => compareRlsInventory(rows)).toThrow(
      /Inventory table\(s\) missing from the database: wikis/,
    );
  });

  it('rejects a protected table without row-level security', () => {
    const rows = replaceRow(healthyRows(), 'pages', { enabled: false });

    expect(() => compareRlsInventory(rows)).toThrow(/pages: RLS is not enabled/);
  });

  it('rejects a protected table whose row-level security is not forced', () => {
    const rows = replaceRow(healthyRows(), 'pages', { forced: false });

    expect(() => compareRlsInventory(rows)).toThrow(/pages: RLS is not forced/);
  });

  it('rejects a protected table without a policy', () => {
    const rows = replaceRow(healthyRows(), 'pages', { policy_count: 0 });

    expect(() => compareRlsInventory(rows)).toThrow(/pages: no policy is defined/);
  });

  it('rejects an exempt table that unexpectedly has row-level security', () => {
    const rows = replaceRow(healthyRows(), 'session', { enabled: true });

    expect(() => compareRlsInventory(rows)).toThrow(
      /session: documented as exempt but RLS is enabled/,
    );
  });
});
