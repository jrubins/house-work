#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3db94bffe286c9921d577255dc129961e3ab5ccb79ee8c4fe22004dad3a798a5/contract';
import startContract from '../../snapshots/3db94bffe286c9921d577255dc129961e3ab5ccb79ee8c4fe22004dad3a798a5/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d4ceff62af4c6bf21a74d3a52cf937b6f4190a0e526ef138e8a245522a9b9837/contract';
import endContract from '../../snapshots/d4ceff62af4c6bf21a74d3a52cf937b6f4190a0e526ef138e8a245522a9b9837/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ProjectAttachment',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('projectId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('url', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectAttachment',
        index: 'ProjectAttachment_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectAttachment',
        index: 'ProjectAttachment_projectId_idx_a96e4d92',
        columns: ['projectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectAttachment',
        index: 'ProjectAttachment_projectId_position_idx_8e0c4225',
        columns: ['projectId', 'position'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProjectAttachment',
        foreignKey: {
          name: 'ProjectAttachment_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProjectAttachment',
        foreignKey: {
          name: 'ProjectAttachment_projectId_fkey',
          columns: ['projectId'],
          references: { schema: 'public', table: 'Project', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
