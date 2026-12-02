#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0965e9bc46c738323fa475eddc9b08cd7dbe8229b2397cf7d253cf4f28921f70/contract';
import startContract from '../../snapshots/0965e9bc46c738323fa475eddc9b08cd7dbe8229b2397cf7d253cf4f28921f70/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e89356446fec54bcbb1c4dc6d4bb9fe4261832ff755be74607d07a26a10cfa1d/contract';
import endContract from '../../snapshots/e89356446fec54bcbb1c4dc6d4bb9fe4261832ff755be74607d07a26a10cfa1d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('invoiceUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Project',
        column: col('noInvoice', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'ProjectLineItem',
        column: col('kind', 'text', {
          notNull: true,
          default: lit('item'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
