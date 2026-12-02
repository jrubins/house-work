#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2fb1563ad5d6f4152c00c8e00f430742a38160d01187aa3b1bcfca29ed39b3ad/contract';
import startContract from '../../snapshots/2fb1563ad5d6f4152c00c8e00f430742a38160d01187aa3b1bcfca29ed39b3ad/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/6827346b9858d2bdde14e17de61f984dafedca282e23756c83f8eb87b0a31572/contract';
import endContract from '../../snapshots/6827346b9858d2bdde14e17de61f984dafedca282e23756c83f8eb87b0a31572/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'VendorContact',
        columns: [
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('role', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('vendorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Warranty',
        columns: [
          col('componentId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('expiresOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lifetime', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('projectId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('amountPaidCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('costEstimated', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('paymentMethod', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'VendorContact',
        index: 'VendorContact_vendorId_idx_95bbe6fd',
        columns: ['vendorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'VendorContact',
        index: 'VendorContact_vendorId_position_idx_16843577',
        columns: ['vendorId', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Warranty',
        index: 'Warranty_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Warranty',
        index: 'Warranty_projectId_idx_a96e4d92',
        columns: ['projectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Warranty',
        index: 'Warranty_projectId_position_idx_8e0c4225',
        columns: ['projectId', 'position'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'VendorContact',
        foreignKey: {
          name: 'VendorContact_vendorId_fkey',
          columns: ['vendorId'],
          references: { schema: 'public', table: 'Vendor', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Warranty',
        foreignKey: {
          name: 'Warranty_projectId_fkey',
          columns: ['projectId'],
          references: { schema: 'public', table: 'Project', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Warranty',
        foreignKey: {
          name: 'Warranty_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
