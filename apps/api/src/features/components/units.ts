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
 * serial number, dates and photos (if any are known) and records the new unit's details.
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
  // The outgoing unit's photos go with it into the archive; the new unit starts with none.
  const photos = tx.orm.public.ComponentPhoto.where({ homeId, componentId }).where((p) =>
    p.unitId.isNull(),
  );
  const hasPhotos = (await photos.all()).length > 0;
  const known = [
    current.make,
    current.model,
    current.serialNumber,
    current.manufacturedOn,
    current.installedOn,
  ];
  if (hasPhotos || known.some((value) => value !== null)) {
    const archived = await tx.orm.public.ComponentUnit.create({
      homeId,
      componentId,
      make: current.make,
      model: current.model,
      serialNumber: current.serialNumber,
      manufacturedOn: current.manufacturedOn,
      installedOn: current.installedOn,
      removedOn: unit.replacedOn,
    });
    if (hasPhotos) await photos.updateAll({ unitId: archived.id });
  }
  await tx.orm.public.Component.where({ homeId, id: componentId }).update({
    make: unit.make,
    model: unit.model,
    serialNumber: unit.serialNumber,
    manufacturedOn: null,
    installedOn: unit.replacedOn,
    // The old unit's warranty went with it.
    warrantyExpiresOn: null,
  });
  return true;
}
