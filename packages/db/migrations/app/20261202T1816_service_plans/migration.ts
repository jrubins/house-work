#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3db94bffe286c9921d577255dc129961e3ab5ccb79ee8c4fe22004dad3a798a5/contract';
import endContract from '../../snapshots/3db94bffe286c9921d577255dc129961e3ab5ccb79ee8c4fe22004dad3a798a5/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ab38c9781783522592495d03a7da5fe92932bb29498dfc877c131bd71480b108/contract';
import startContract from '../../snapshots/ab38c9781783522592495d03a7da5fe92932bb29498dfc877c131bd71480b108/contract.json' with { type: 'json' };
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
        table: 'ServicePlan',
        columns: [
          col('autoRenew', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('billing', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('discountPercent', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('endedOn', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('includedVisits', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('laborWarrantyMonths', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('priceCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('priorityService', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('startedOn', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('termMonths', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('vendorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('visitLabel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('waivedTripFee', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ServicePlanComponent',
        columns: [
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('servicePlanId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'MaintenanceTask',
        column: col('servicePlanId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Payment',
        column: col('servicePlanId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('planVisit', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('servicePlanId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'MaintenanceTask',
        index: 'MaintenanceTask_servicePlanId_idx_fcc6209f',
        columns: ['servicePlanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Payment',
        index: 'Payment_servicePlanId_idx_fcc6209f',
        columns: ['servicePlanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Project',
        index: 'Project_servicePlanId_idx_fcc6209f',
        columns: ['servicePlanId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ServicePlan',
        index: 'ServicePlan_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ServicePlan',
        index: 'ServicePlan_vendorId_idx_95bbe6fd',
        columns: ['vendorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ServicePlanComponent',
        index: 'ServicePlanComponent_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ServicePlanComponent',
        index: 'ServicePlanComponent_servicePlanId_idx_fcc6209f',
        columns: ['servicePlanId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ServicePlan',
        foreignKey: {
          name: 'ServicePlan_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ServicePlan',
        foreignKey: {
          name: 'ServicePlan_vendorId_fkey',
          columns: ['vendorId'],
          references: { schema: 'public', table: 'Vendor', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MaintenanceTask',
        foreignKey: {
          name: 'MaintenanceTask_servicePlanId_fkey',
          columns: ['servicePlanId'],
          references: { schema: 'public', table: 'ServicePlan', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Payment',
        foreignKey: {
          name: 'Payment_servicePlanId_fkey',
          columns: ['servicePlanId'],
          references: { schema: 'public', table: 'ServicePlan', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Project',
        foreignKey: {
          name: 'Project_servicePlanId_fkey',
          columns: ['servicePlanId'],
          references: { schema: 'public', table: 'ServicePlan', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ServicePlanComponent',
        foreignKey: {
          name: 'ServicePlanComponent_servicePlanId_fkey',
          columns: ['servicePlanId'],
          references: { schema: 'public', table: 'ServicePlan', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ServicePlanComponent',
        foreignKey: {
          name: 'ServicePlanComponent_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
