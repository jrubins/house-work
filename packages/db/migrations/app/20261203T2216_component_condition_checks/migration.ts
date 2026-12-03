#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5f03eab5d10c0cbc7b8ecb1ebe413f65aa5ec340b4e211d0e9bced6ffc327741/contract';
import endContract from '../../snapshots/5f03eab5d10c0cbc7b8ecb1ebe413f65aa5ec340b4e211d0e9bced6ffc327741/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d7c98ac993185975e8db7f76383bcc03d1e88536dcc56d2aac8f9188215fe180/contract';
import startContract from '../../snapshots/d7c98ac993185975e8db7f76383bcc03d1e88536dcc56d2aac8f9188215fe180/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ComponentCheck',
        columns: [
          col('answer', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('doneOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('text', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ComponentChecklistItem',
        columns: [
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Component',
        column: col('condition', 'text', {
          notNull: true,
          default: lit('working'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentCheck',
        index: 'ComponentCheck_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentCheck',
        index: 'ComponentCheck_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentChecklistItem',
        index: 'ComponentChecklistItem_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentChecklistItem',
        index: 'ComponentChecklistItem_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentCheck',
        foreignKey: {
          name: 'ComponentCheck_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentCheck',
        foreignKey: {
          name: 'ComponentCheck_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentChecklistItem',
        foreignKey: {
          name: 'ComponentChecklistItem_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentChecklistItem',
        foreignKey: {
          name: 'ComponentChecklistItem_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
