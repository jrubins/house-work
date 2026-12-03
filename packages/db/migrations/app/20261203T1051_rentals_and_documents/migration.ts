#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/9ede6fa00faa066680080697e0f8defffa8cde2e57c69cb16cf5c47338974cbf/contract';
import endContract from '../../snapshots/9ede6fa00faa066680080697e0f8defffa8cde2e57c69cb16cf5c47338974cbf/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d4ceff62af4c6bf21a74d3a52cf937b6f4190a0e526ef138e8a245522a9b9837/contract';
import startContract from '../../snapshots/d4ceff62af4c6bf21a74d3a52cf937b6f4190a0e526ef138e8a245522a9b9837/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'HomeDocument',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expiresOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('leaseId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('url', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'HomePeriod',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('endedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('startedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('use', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Lease',
        columns: [
          col('brokerFeeCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('brokerVendorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('depositCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('endsOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('movedOutOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rentCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('startsOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'LeaseTenant',
        columns: [
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('leaseId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RentPayment',
        columns: [
          col('amountCents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('forMonth', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('leaseId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('method', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('receivedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('reference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TenantRequest',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('details', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('leaseId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('projectId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('requestedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('resolution', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('resolvedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('expenseCategory', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('leaseId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('taxTreatment', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeDocument',
        index: 'HomeDocument_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeDocument',
        index: 'HomeDocument_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomePeriod',
        index: 'HomePeriod_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomePeriod',
        index: 'HomePeriod_homeId_startedOn_idx_d199bbeb',
        columns: ['homeId', 'startedOn'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Lease',
        index: 'Lease_brokerVendorId_idx_fe8cd07e',
        columns: ['brokerVendorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Lease',
        index: 'Lease_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Lease',
        index: 'Lease_homeId_startsOn_idx_36fac7ef',
        columns: ['homeId', 'startsOn'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseTenant',
        index: 'LeaseTenant_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LeaseTenant',
        index: 'LeaseTenant_leaseId_position_idx_60dcc931',
        columns: ['leaseId', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Payment',
        index: 'Payment_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RentPayment',
        index: 'RentPayment_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RentPayment',
        index: 'RentPayment_homeId_receivedOn_idx_d06d778f',
        columns: ['homeId', 'receivedOn'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RentPayment',
        index: 'RentPayment_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TenantRequest',
        index: 'TenantRequest_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TenantRequest',
        index: 'TenantRequest_homeId_requestedOn_idx_7c4ce112',
        columns: ['homeId', 'requestedOn'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TenantRequest',
        index: 'TenantRequest_leaseId_idx_f789d0e1',
        columns: ['leaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TenantRequest',
        index: 'TenantRequest_projectId_idx_a96e4d92',
        columns: ['projectId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'HomeDocument',
        foreignKey: {
          name: 'HomeDocument_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'HomeDocument',
        foreignKey: {
          name: 'HomeDocument_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'HomePeriod',
        foreignKey: {
          name: 'HomePeriod_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Lease',
        foreignKey: {
          name: 'Lease_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Lease',
        foreignKey: {
          name: 'Lease_brokerVendorId_fkey',
          columns: ['brokerVendorId'],
          references: { schema: 'public', table: 'Vendor', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LeaseTenant',
        foreignKey: {
          name: 'LeaseTenant_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Payment',
        foreignKey: {
          name: 'Payment_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RentPayment',
        foreignKey: {
          name: 'RentPayment_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RentPayment',
        foreignKey: {
          name: 'RentPayment_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TenantRequest',
        foreignKey: {
          name: 'TenantRequest_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TenantRequest',
        foreignKey: {
          name: 'TenantRequest_leaseId_fkey',
          columns: ['leaseId'],
          references: { schema: 'public', table: 'Lease', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TenantRequest',
        foreignKey: {
          name: 'TenantRequest_projectId_fkey',
          columns: ['projectId'],
          references: { schema: 'public', table: 'Project', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
