#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5b571927bb32f5ab99cb3ea88c94b473585d8b50b8910383c527da28b1c64067/contract';
import endContract from '../../snapshots/5b571927bb32f5ab99cb3ea88c94b473585d8b50b8910383c527da28b1c64067/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/be9471e9cd14867199291c7cb919391019bf23dcb6fb670bb3ccaf299d0ec271/contract';
import startContract from '../../snapshots/be9471e9cd14867199291c7cb919391019bf23dcb6fb670bb3ccaf299d0ec271/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ComponentUnit',
        columns: [
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('installedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('make', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('model', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('removedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('serialNumber', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentUnit',
        index: 'ComponentUnit_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentUnit',
        index: 'ComponentUnit_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentUnit',
        foreignKey: {
          name: 'ComponentUnit_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentUnit',
        foreignKey: {
          name: 'ComponentUnit_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
