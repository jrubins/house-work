#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/84362737597a13683a01c647c827c7ffc8dd400263c024494a7ec628da7a3c39/contract';
import endContract from '../../snapshots/84362737597a13683a01c647c827c7ffc8dd400263c024494a7ec628da7a3c39/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9ede6fa00faa066680080697e0f8defffa8cde2e57c69cb16cf5c47338974cbf/contract';
import startContract from '../../snapshots/9ede6fa00faa066680080697e0f8defffa8cde2e57c69cb16cf5c47338974cbf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'LeaseCharge',
        columns: [
          col('amountCents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('label', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('months', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('termId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'LeaseTerm',
        columns: [
          col('brokerFeeCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('documentId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('endsOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('leaseId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('rentCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('signedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('startsOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseCharge',
        index: 'LeaseCharge_termId_idx_1b74c9af',
        columns: ['termId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseCharge',
        index: 'LeaseCharge_termId_position_idx_326d07ec',
        columns: ['termId', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseTerm',
        index: 'LeaseTerm_documentId_idx_825ef746',
        columns: ['documentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseTerm',
        index: 'LeaseTerm_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseTerm',
        index: 'LeaseTerm_leaseId_position_idx_60dcc931',
        columns: ['leaseId', 'position'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LeaseCharge',
        foreignKey: {
          name: 'LeaseCharge_termId_fkey',
          columns: ['termId'],
          references: { schema: 'public', table: 'LeaseTerm', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LeaseTerm',
        foreignKey: {
          name: 'LeaseTerm_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LeaseTerm',
        foreignKey: {
          name: 'LeaseTerm_documentId_fkey',
          columns: ['documentId'],
          references: { schema: 'public', table: 'HomeDocument', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
