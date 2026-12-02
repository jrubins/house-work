#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0965e9bc46c738323fa475eddc9b08cd7dbe8229b2397cf7d253cf4f28921f70/contract';
import endContract from '../../snapshots/0965e9bc46c738323fa475eddc9b08cd7dbe8229b2397cf7d253cf4f28921f70/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d66c50f1ad3d9edd716db2f69f1e229877832c8c35121487a8f8e43df1253466/contract';
import startContract from '../../snapshots/d66c50f1ad3d9edd716db2f69f1e229877832c8c35121487a8f8e43df1253466/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropTable({ schema: 'public', table: 'Item' }),
      this.createTable({
        schema: 'public',
        table: 'Component',
        columns: [
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expectedLifeYears', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('installedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('make', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('model', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('roomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('serialNumber', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('warrantyExpiresOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Home',
        columns: [
          col('address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('yearBuilt', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'HomeInvite',
        columns: [
          col('acceptedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('acceptedByUserId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdByUserId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('expiresAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('label', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('revokedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'HomeMember',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('displayName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Project',
        columns: [
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('completedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('costCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdByUserId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('invoiceNumber', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('roomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('vendorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('warranty', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProjectComponent',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('projectId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ProjectLineItem',
        columns: [
          col('amountCents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('projectId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Room',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('floor', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Vendor',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('website', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'HomeInvite',
        constraint: 'HomeInvite_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'HomeMember',
        constraint: 'HomeMember_homeId_userId_key',
        columns: ['homeId', 'userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ProjectComponent',
        constraint: 'ProjectComponent_projectId_componentId_key',
        columns: ['projectId', 'componentId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Room',
        constraint: 'Room_homeId_name_key',
        columns: ['homeId', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Vendor',
        constraint: 'Vendor_homeId_name_key',
        columns: ['homeId', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Component',
        index: 'Component_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Component',
        index: 'Component_homeId_name_idx_47335697',
        columns: ['homeId', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Component',
        index: 'Component_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeInvite',
        index: 'HomeInvite_homeId_createdAt_idx_910fddcb',
        columns: ['homeId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeInvite',
        index: 'HomeInvite_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeMember',
        index: 'HomeMember_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'HomeMember',
        index: 'HomeMember_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Project',
        index: 'Project_homeId_completedOn_idx_f34eb0da',
        columns: ['homeId', 'completedOn'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Project',
        index: 'Project_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Project',
        index: 'Project_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Project',
        index: 'Project_vendorId_idx_95bbe6fd',
        columns: ['vendorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectComponent',
        index: 'ProjectComponent_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectComponent',
        index: 'ProjectComponent_projectId_idx_a96e4d92',
        columns: ['projectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectLineItem',
        index: 'ProjectLineItem_projectId_idx_a96e4d92',
        columns: ['projectId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ProjectLineItem',
        index: 'ProjectLineItem_projectId_position_idx_8e0c4225',
        columns: ['projectId', 'position'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Room',
        index: 'Room_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Vendor',
        index: 'Vendor_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Component',
        foreignKey: {
          name: 'Component_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Component',
        foreignKey: {
          name: 'Component_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'HomeInvite',
        foreignKey: {
          name: 'HomeInvite_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'HomeMember',
        foreignKey: {
          name: 'HomeMember_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Project',
        foreignKey: {
          name: 'Project_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Project',
        foreignKey: {
          name: 'Project_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Project',
        foreignKey: {
          name: 'Project_vendorId_fkey',
          columns: ['vendorId'],
          references: { schema: 'public', table: 'Vendor', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProjectComponent',
        foreignKey: {
          name: 'ProjectComponent_projectId_fkey',
          columns: ['projectId'],
          references: { schema: 'public', table: 'Project', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProjectComponent',
        foreignKey: {
          name: 'ProjectComponent_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ProjectLineItem',
        foreignKey: {
          name: 'ProjectLineItem_projectId_fkey',
          columns: ['projectId'],
          references: { schema: 'public', table: 'Project', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Room',
        foreignKey: {
          name: 'Room_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Vendor',
        foreignKey: {
          name: 'Vendor_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
