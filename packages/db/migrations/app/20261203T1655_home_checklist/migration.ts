#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/84362737597a13683a01c647c827c7ffc8dd400263c024494a7ec628da7a3c39/contract';
import startContract from '../../snapshots/84362737597a13683a01c647c827c7ffc8dd400263c024494a7ec628da7a3c39/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9ad38fac3468aceedb16c3cc59e3192cb108a3412bce41abf398ef7272d3a95b/contract';
import endContract from '../../snapshots/9ad38fac3468aceedb16c3cc59e3192cb108a3412bce41abf398ef7272d3a95b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ChecklistAnswer',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('has', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Component',
        column: col('catalogKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'ChecklistAnswer',
        index: 'ChecklistAnswer_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ChecklistAnswer',
        index: 'ChecklistAnswer_homeId_key_idx_871031ec',
        columns: ['homeId', 'key'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ChecklistAnswer',
        foreignKey: {
          name: 'ChecklistAnswer_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
