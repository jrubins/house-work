#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1ed2958a831f8e02b204c7db47e472e320d7b0331b190bed1d6b4969e99c1a16/contract';
import endContract from '../../snapshots/1ed2958a831f8e02b204c7db47e472e320d7b0331b190bed1d6b4969e99c1a16/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5f03eab5d10c0cbc7b8ecb1ebe413f65aa5ec340b4e211d0e9bced6ffc327741/contract';
import startContract from '../../snapshots/5f03eab5d10c0cbc7b8ecb1ebe413f65aa5ec340b4e211d0e9bced6ffc327741/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ComponentPhotoTag',
        columns: [
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('photoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'ComponentRoomNote',
        columns: [
          col('componentId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('homeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('note', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('roomId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'ComponentPhoto',
        column: col('roomId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.dropNotNull({ schema: 'public', table: 'ComponentPhoto', column: 'componentId' }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhoto',
        index: 'ComponentPhoto_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhotoTag',
        index: 'ComponentPhotoTag_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentPhotoTag',
        index: 'ComponentPhotoTag_photoId_idx_76ade39a',
        columns: ['photoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentRoomNote',
        index: 'ComponentRoomNote_componentId_idx_34539a70',
        columns: ['componentId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentRoomNote',
        index: 'ComponentRoomNote_homeId_idx_b04ce4f0',
        columns: ['homeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ComponentRoomNote',
        index: 'ComponentRoomNote_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhoto',
        foreignKey: {
          name: 'ComponentPhoto_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhotoTag',
        foreignKey: {
          name: 'ComponentPhotoTag_photoId_fkey',
          columns: ['photoId'],
          references: { schema: 'public', table: 'ComponentPhoto', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentPhotoTag',
        foreignKey: {
          name: 'ComponentPhotoTag_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentRoomNote',
        foreignKey: {
          name: 'ComponentRoomNote_homeId_fkey',
          columns: ['homeId'],
          references: { schema: 'public', table: 'Home', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentRoomNote',
        foreignKey: {
          name: 'ComponentRoomNote_componentId_fkey',
          columns: ['componentId'],
          references: { schema: 'public', table: 'Component', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ComponentRoomNote',
        foreignKey: {
          name: 'ComponentRoomNote_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
