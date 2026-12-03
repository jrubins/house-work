import type { Db } from '@app/db';
import {
  BreakerTypeSchema,
  TandemSchema,
  byPosition,
  circuitPosition,
  circuitsOverlap,
  isPanel,
  tandemIsSinglePole,
  type AddCircuitsInput,
  type Circuit,
  type CircuitInput,
  type CircuitPatch,
  type CircuitListQuery,
  type CircuitRef,
  type PanelDirectory,
  type PanelStatus,
} from '@app/shared';
import { HttpError, conflict, invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Ref = { id: number; name: string };

type CircuitRow = {
  id: number;
  slot: number;
  poles: number;
  tandem: string | null;
  amps: number | null;
  breakerType: string;
  label: string;
  notes: string | null;
  testedOn: string | null;
  panel: Ref | null;
  rooms: { room: Ref | null }[];
  components: { component: (Ref & { catalogKey: string | null }) | null }[];
};

const placement = (row: { slot: number; poles: number; tandem: string | null }) => ({
  slot: row.slot,
  poles: row.poles,
  tandem: row.tandem ? TandemSchema.parse(row.tandem) : null,
});

const toCircuit = (row: CircuitRow): Circuit => ({
  id: row.id,
  panel: { id: row.panel?.id ?? 0, name: row.panel?.name ?? '' },
  ...placement(row),
  position: circuitPosition(placement(row)),
  volts: row.poles > 1 ? 240 : 120,
  amps: row.amps,
  breakerType: BreakerTypeSchema.parse(row.breakerType),
  label: row.label,
  notes: row.notes,
  testedOn: row.testedOn,
  rooms: row.rooms
    .flatMap((link) => (link.room ? [{ id: link.room.id, name: link.room.name }] : []))
    .toSorted((a, b) => a.name.localeCompare(b.name)),
  components: row.components
    .flatMap((link) =>
      link.component
        ? [{ id: link.component.id, name: link.component.name, isPanel: isPanel(link.component) }]
        : [],
    )
    .toSorted((a, b) => a.name.localeCompare(b.name)),
});

export const toCircuitRef = (circuit: Circuit): CircuitRef => ({
  id: circuit.id,
  panel: circuit.panel,
  position: circuit.position,
  label: circuit.label,
  amps: circuit.amps,
  volts: circuit.volts,
});

const fields = (input: CircuitInput) => ({
  slot: input.slot,
  poles: input.poles,
  tandem: input.tandem,
  amps: input.amps,
  breakerType: input.breakerType,
  label: input.label,
  notes: input.notes,
  testedOn: input.testedOn,
});

/**
 * Circuit directories: the breakers in each electrical panel, what they're labelled, and the
 * rooms and components they power. A breaker powering a panel feeds that subpanel.
 */
export function createCircuitsService(db: Db, requireAccess: RequireAccess) {
  const circuitsOf = (homeId: number) =>
    db.orm.public.Circuit.where({ homeId })
      .include('panel', (panel) => panel.select('id', 'name'))
      .include('rooms', (links) =>
        links.select('id').include('room', (room) => room.select('id', 'name')),
      )
      .include('components', (links) =>
        links
          .select('id')
          .include('component', (component) => component.select('id', 'name', 'catalogKey')),
      );

  async function all(homeId: number): Promise<Circuit[]> {
    const rows = await circuitsOf(homeId).limit(5000).all();
    return rows
      .map(toCircuit)
      .toSorted((a, b) => a.panel.name.localeCompare(b.panel.name) || byPosition(a, b));
  }

  async function findPanel(homeId: number, panelId: number) {
    const panel = await db.orm.public.Component.where({ homeId, id: panelId })
      .include('room', (room) => room.select('id', 'name'))
      .first();
    if (!panel) throw notFound(`Component ${panelId} not found`);
    if (!isPanel(panel)) {
      throw invalidReference(
        `“${panel.name}” isn’t an electrical panel: only panels and subpanels have breakers`,
      );
    }
    return panel;
  }

  async function checkLinks(homeId: number, panelId: number, input: CircuitInput) {
    if (input.roomIds.length > 0) {
      const found = await db.orm.public.Room.where({ homeId })
        .where((r) => r.id.in(input.roomIds))
        .select('id')
        .all();
      const missing = input.roomIds.filter((id) => !found.some((r) => r.id === id));
      if (missing.length > 0) {
        throw invalidReference(`Room ${missing.join(', ')} not found in this home`);
      }
    }
    if (input.componentIds.length > 0) {
      const found = await db.orm.public.Component.where({ homeId })
        .where((c) => c.id.in(input.componentIds))
        .select('id')
        .all();
      const missing = input.componentIds.filter((id) => !found.some((c) => c.id === id));
      if (missing.length > 0) {
        throw invalidReference(`Component ${missing.join(', ')} not found in this home`);
      }
      if (input.componentIds.includes(panelId)) {
        throw invalidReference('A breaker can’t power the panel it’s in');
      }
    }
  }

  /** Refuses breakers that would take a slot another breaker in the panel has. */
  function checkSlots(
    existing: {
      id: number;
      position: string;
      slot: number;
      poles: number;
      tandem: 'A' | 'B' | null;
    }[],
    added: CircuitInput[],
    exceptId?: number,
  ) {
    const taken = existing.filter((c) => c.id !== exceptId);
    const placed: { position: string; slot: number; poles: number; tandem: 'A' | 'B' | null }[] = [
      ...taken,
    ];
    for (const input of added) {
      const clash = placed.find((c) => circuitsOverlap(c, input));
      if (clash) {
        throw conflict(
          `Slot ${circuitPosition(input)} overlaps the breaker at ${clash.position} in this panel`,
        );
      }
      placed.push({ ...input, position: circuitPosition(input) });
    }
  }

  async function writeLinks(tx: Tx, circuitId: number, input: CircuitInput): Promise<void> {
    await tx.orm.public.CircuitRoom.where({ circuitId }).deleteAll();
    await tx.orm.public.CircuitComponent.where({ circuitId }).deleteAll();
    for (const roomId of new Set(input.roomIds)) {
      await tx.orm.public.CircuitRoom.create({ circuitId, roomId });
    }
    for (const componentId of new Set(input.componentIds)) {
      await tx.orm.public.CircuitComponent.create({ circuitId, componentId });
    }
  }

  const service = {
    /** Breakers in the home, by panel and slot, optionally only those matching the filters. */
    async list(userId: string, homeId: number, query: CircuitListQuery = {}): Promise<Circuit[]> {
      await requireAccess(userId, homeId, 'view');
      const words = query.q?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
      return (await all(homeId)).filter(
        (c) =>
          (query.panelId === undefined || c.panel.id === query.panelId) &&
          (query.roomId === undefined || c.rooms.some((r) => r.id === query.roomId)) &&
          (query.componentId === undefined ||
            c.components.some((x) => x.id === query.componentId)) &&
          words.every((word) =>
            [
              c.label,
              c.notes ?? '',
              ...c.rooms.map((r) => r.name),
              ...c.components.map((x) => x.name),
            ]
              .join(' ')
              .toLowerCase()
              .includes(word),
          ),
      );
    },

    /** A panel's breakers in slot order, and the breaker that feeds it if it's a subpanel. */
    async directory(userId: string, homeId: number, panelId: number): Promise<PanelDirectory> {
      await requireAccess(userId, homeId, 'view');
      const panel = await findPanel(homeId, panelId);
      const circuits = await all(homeId);
      const own = circuits.filter((c) => c.panel.id === panelId);
      const feeder = circuits.find((c) => c.components.some((x) => x.id === panelId));
      return {
        panel: { id: panel.id, name: panel.name, room: panel.room },
        fedBy: feeder ? toCircuitRef(feeder) : null,
        circuits: own,
        untested: own.filter((c) => c.testedOn === null).length,
      };
    },

    /** Adds breakers to a panel, all or none. */
    async add(
      userId: string,
      homeId: number,
      panelId: number,
      input: AddCircuitsInput,
    ): Promise<PanelDirectory> {
      await requireAccess(userId, homeId, 'edit');
      await findPanel(homeId, panelId);
      for (const circuit of input.circuits) await checkLinks(homeId, panelId, circuit);
      checkSlots(
        (await all(homeId)).filter((c) => c.panel.id === panelId),
        input.circuits,
      );
      await db.transaction(async (tx) => {
        for (const circuit of input.circuits) {
          const row = await tx.orm.public.Circuit.create({ homeId, panelId, ...fields(circuit) });
          await writeLinks(tx, row.id, circuit);
        }
      });
      return service.directory(userId, homeId, panelId);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: CircuitInput,
    ): Promise<Circuit> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.Circuit.where({ homeId, id }).first();
      if (!row) throw notFound(`Breaker ${id} not found`);
      await checkLinks(homeId, row.panelId, input);
      checkSlots(
        (await all(homeId)).filter((c) => c.panel.id === row.panelId),
        [input],
        id,
      );
      await db.transaction(async (tx) => {
        await tx.orm.public.Circuit.where({ homeId, id }).update(fields(input));
        await writeLinks(tx, id, input);
      });
      const [circuit] = (await all(homeId)).filter((c) => c.id === id);
      if (!circuit) throw notFound(`Breaker ${id} not found`);
      return circuit;
    },

    /**
     * Changes only the fields given (left out keeps its value; null clears it). For Claude,
     * which can't be trusted to send back every field.
     */
    async patch(
      userId: string,
      homeId: number,
      id: number,
      changes: CircuitPatch,
    ): Promise<Circuit> {
      await requireAccess(userId, homeId, 'edit');
      const [current] = (await all(homeId)).filter((c) => c.id === id);
      if (!current) throw notFound(`Breaker ${id} not found`);
      const given = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      const merged: CircuitInput = {
        slot: current.slot,
        poles: current.poles === 2 ? 2 : 1,
        tandem: current.tandem,
        amps: current.amps,
        breakerType: current.breakerType,
        label: current.label,
        notes: current.notes,
        testedOn: current.testedOn,
        roomIds: current.rooms.map((r) => r.id),
        componentIds: current.components.map((c) => c.id),
        ...given,
      };
      if (!tandemIsSinglePole(merged)) {
        throw new HttpError(400, 'validation_error', 'A tandem breaker takes half of one slot');
      }
      return service.update(userId, homeId, id, merged);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.Circuit.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Breaker ${id} not found`);
    },

    /** Every panel in the home with how many breakers it lists and how many are untested. */
    async panels(userId: string, homeId: number): Promise<PanelStatus[]> {
      await requireAccess(userId, homeId, 'view');
      const components = await db.orm.public.Component.where({ homeId })
        .select('id', 'name', 'catalogKey')
        .orderBy([(c) => c.name.asc(), (c) => c.id.asc()])
        .all();
      const circuits = await all(homeId);
      return components.filter(isPanel).map((panel) => {
        const own = circuits.filter((c) => c.panel.id === panel.id);
        return {
          panel: { id: panel.id, name: panel.name },
          circuits: own.length,
          untested: own.filter((c) => c.testedOn === null).length,
        };
      });
    },
  };
  return service;
}

export type CircuitsService = ReturnType<typeof createCircuitsService>;
