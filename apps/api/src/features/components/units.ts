import type { Db } from '@app/db';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export interface NewUnit {
  replacedOn: string;
  make: string | null;
  model: string | null;
  serialNumber: string | null;
}

/**
 * A new unit took the component's place on `replacedOn`: archives the current make, model,
 * serial number and install date (if any are known) and records the new unit's details.
 * Returns false, changing nothing, if the component isn't in the home or the current unit
 * was installed on or after that date (an older replacement being logged late).
 */
export async function replaceUnit(
  tx: Tx,
  homeId: number,
  componentId: number,
  unit: NewUnit,
): Promise<boolean> {
  const current = await tx.orm.public.Component.where({ homeId, id: componentId }).first();
  if (!current) return false;
  if (current.installedOn !== null && current.installedOn >= unit.replacedOn) return false;
  const known = [current.make, current.model, current.serialNumber, current.installedOn];
  if (known.some((value) => value !== null)) {
    await tx.orm.public.ComponentUnit.create({
      homeId,
      componentId,
      make: current.make,
      model: current.model,
      serialNumber: current.serialNumber,
      installedOn: current.installedOn,
      removedOn: unit.replacedOn,
    });
  }
  await tx.orm.public.Component.where({ homeId, id: componentId }).update({
    make: unit.make,
    model: unit.model,
    serialNumber: unit.serialNumber,
    installedOn: unit.replacedOn,
    // The old unit's warranty went with it.
    warrantyExpiresOn: null,
  });
  return true;
}
