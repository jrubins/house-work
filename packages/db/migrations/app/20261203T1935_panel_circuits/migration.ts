#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/367f52499573d51f017438bbff033a3f0ef2f7f927ae19aa4a9f87df1c691920/contract';
import startContract from '../../snapshots/367f52499573d51f017438bbff033a3f0ef2f7f927ae19aa4a9f87df1c691920/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d7c98ac993185975e8db7f76383bcc03d1e88536dcc56d2aac8f9188215fe180/contract';
import endContract from '../../snapshots/d7c98ac993185975e8db7f76383bcc03d1e88536dcc56d2aac8f9188215fe180/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Circuit',
        columns: [
          col('amps', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('breakerType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('label', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('panelId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('poles', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('slot', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tandem', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('testedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CircuitComponent',
        columns: [
          col('circuitId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CircuitRoom',
        columns: [
          col('circuitId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('roomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Circuit',
        index: 'Circuit_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Circuit',
        index: 'Circuit_panelId_idx_84183224',
        columns: ['panelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CircuitComponent',
        index: 'CircuitComponent_circuitId_idx_d63ab61f',
        columns: ['circuitId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CircuitComponent',
        index: 'CircuitComponent_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CircuitRoom',
        index: 'CircuitRoom_circuitId_idx_d63ab61f',
        columns: ['circuitId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CircuitRoom',
        index: 'CircuitRoom_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Circuit',
        foreignKey: {
          name: 'Circuit_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Circuit',
        foreignKey: {
          name: 'Circuit_panelId_fkey',
          columns: ['panelId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CircuitComponent',
        foreignKey: {
          name: 'CircuitComponent_circuitId_fkey',
          columns: ['circuitId'],
          references: { schema: 'public', table: 'Circuit', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CircuitComponent',
        foreignKey: {
          name: 'CircuitComponent_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CircuitRoom',
        foreignKey: {
          name: 'CircuitRoom_circuitId_fkey',
          columns: ['circuitId'],
          references: { schema: 'public', table: 'Circuit', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CircuitRoom',
        foreignKey: {
          name: 'CircuitRoom_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
