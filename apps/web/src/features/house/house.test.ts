import type { MaintenanceTask } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { sampleComponents, sampleRooms } from '@/test/sample-data';
import { HouseSearchSchema, houseRooms, pickRoom, roomsByFloor } from './house';

const task = (over: Partial<MaintenanceTask>): MaintenanceTask => ({
  id: 1,
  title: 'Flush the tank',
  intervalMonths: 12,
  lastDoneOn: null,
  dueOn: null,
  notes: null,
  component: null,
  ...over,
});

const today = '2026-12-10';

describe('houseRooms', () => {
  const maintenance = [
    task({ id: 1, title: 'Flush the tank', dueOn: '2027-01-15', component: { id: 4, name: '' } }),
    task({ id: 2, title: 'Check the anode', dueOn: '2027-06-01', component: { id: 4, name: '' } }),
    task({ id: 3, title: 'Change the filter', dueOn: null, component: { id: 1, name: '' } }),
  ];
  const rooms = houseRooms(sampleRooms, sampleComponents, maintenance, today);

  it('lists every room in order, then the things in no room', () => {
    expect(rooms.map((r) => [r.key, r.things.map((t) => t.component.name)])).toEqual([
      [1, ['Furnace', 'Water heater']],
      [2, []],
      [3, []],
      ['none', ['Roof']],
    ]);
  });

  it('flags wear and missing model numbers, and finds the soonest upkeep', () => {
    const [furnace, waterHeater] = rooms[0]?.things ?? [];
    expect(waterHeater?.flag).toEqual({ label: 'Wearing out', tone: 'urgent' });
    expect(waterHeater?.next?.title).toBe('Flush the tank');
    expect(furnace?.flag).toEqual({ label: 'No model no.', tone: 'gap' });
    expect(furnace?.next?.title).toBe('Change the filter');
    expect(rooms[0]?.needsAttention).toBe(true);
    expect(rooms[3]?.needsAttention).toBe(false);
  });

  it('flags a thing that needs repair before anything else', () => {
    const broken = { ...sampleComponents[0]!, condition: 'not_working' as const };
    const [room] = houseRooms(sampleRooms, [broken], [], today);
    expect(room?.things[0]?.flag).toEqual({ label: 'Not working', tone: 'urgent' });
  });
});

describe('pickRoom', () => {
  const rooms = houseRooms(sampleRooms, sampleComponents, [], today);
  it('takes the room asked for, else the first with things in it', () => {
    expect(pickRoom(rooms, 3)?.name).toBe('Hall bathroom');
    expect(pickRoom(rooms, 'none')?.name).toBe('No room');
    expect(pickRoom(rooms, 99)?.key).toBe(1);
    expect(pickRoom([], undefined)).toBeNull();
  });
});

describe('HouseSearchSchema', () => {
  it('reads a room id or "none", and drops anything else', () => {
    expect(HouseSearchSchema.parse({ room: '3' })).toEqual({ room: 3 });
    expect(HouseSearchSchema.parse({ room: 'none', add: true })).toEqual({
      room: 'none',
      add: true,
    });
    expect(HouseSearchSchema.parse({ room: 'garage' })).toEqual({ room: undefined });
  });
});

describe('roomsByFloor', () => {
  const room = (id: number, floor: string | null) => ({ id, name: `Room ${id}`, floor });
  const grouped = (floors: (string | null)[]) =>
    roomsByFloor(
      houseRooms(
        floors.map((floor, i) => room(i + 1, floor)),
        [],
        [],
        today,
      ),
    ).map((g) => [g.floor, g.rooms.map((r) => r.key)]);

  it('puts floors bottom to top, then outside, then rooms with no floor', () => {
    expect(grouped(['Upstairs', 'Garage', 'Main floor', null, 'Basement', 'Sunroom'])).toEqual([
      ['Basement', [5]],
      ['Main floor', [3]],
      ['Upstairs', [1]],
      ['Sunroom', [6]],
      ['Garage', [2]],
      [null, [4]],
    ]);
  });

  it('orders numbered levels and treats spelling variants as one floor', () => {
    expect(grouped(['Level 2', 'level  2', 'Level 1'])).toEqual([
      ['Level 1', [3]],
      ['Level 2', [1, 2]],
    ]);
  });

  it('keeps "No room" with the rooms that have no floor', () => {
    const rooms = houseRooms(sampleRooms, sampleComponents, [], today);
    expect(roomsByFloor(rooms).map((g) => [g.floor, g.rooms.map((r) => r.key)])).toEqual([
      ['Lower level', [1]],
      ['Main floor', [2]],
      ['Upstairs', [3]],
      [null, ['none']],
    ]);
  });
});
