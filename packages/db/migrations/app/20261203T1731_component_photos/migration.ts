#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/367f52499573d51f017438bbff033a3f0ef2f7f927ae19aa4a9f87df1c691920/contract';
import endContract from '../../snapshots/367f52499573d51f017438bbff033a3f0ef2f7f927ae19aa4a9f87df1c691920/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9ad38fac3468aceedb16c3cc59e3192cb108a3412bce41abf398ef7272d3a95b/contract';
import startContract from '../../snapshots/9ad38fac3468aceedb16c3cc59e3192cb108a3412bce41abf398ef7272d3a95b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ComponentPhoto',
        columns: [
          col('caption', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('takenOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('unitId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('url', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Component',
        column: col('manufacturedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ComponentUnit',
        column: col('manufacturedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhoto',
        index: 'ComponentPhoto_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhoto',
        index: 'ComponentPhoto_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhoto',
        index: 'ComponentPhoto_unitId_idx_be785412',
        columns: ['unitId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhoto',
        foreignKey: {
          name: 'ComponentPhoto_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhoto',
        foreignKey: {
          name: 'ComponentPhoto_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhoto',
        foreignKey: {
          name: 'ComponentPhoto_unitId_fkey',
          columns: ['unitId'],
          references: { schema: 'public', table: 'ComponentUnit', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
