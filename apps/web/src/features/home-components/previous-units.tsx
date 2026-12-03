import { PHOTO_KIND_LABELS, type ComponentUnit } from '@app/shared';
import { formatDate } from '@/lib/format';
import { unitName } from './units';

/** Units that used to fill a component's place, most recently removed first. */
export function PreviousUnits({ units }: { units: readonly ComponentUnit[] }) {
  return (
    <ul className="divide-y">
      {units.map((unit) => (
        <li key={unit.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
          <span className="flex flex-col">
            <span className="font-semibold">{unitName(unit)}</span>
            {unit.serialNumber ? (
              <span className="text-muted-foreground text-xs">Serial {unit.serialNumber}</span>
            ) : null}
            {unit.photos.length > 0 ? (
              <span className="text-xs">
                {unit.photos.map((photo, index) => (
                  <span key={photo.id}>
                    {index > 0 ? ' · ' : ''}
                    <a
                      href={photo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link underline underline-offset-2"
                    >
                      {photo.caption ?? `${PHOTO_KIND_LABELS[photo.kind]} photo`}
                    </a>
                  </span>
                ))}
              </span>
            ) : null}
          </span>
          <span className="text-muted-foreground text-sm">
            {unit.installedOn ? `${formatDate(unit.installedOn)} – ` : 'Until '}
            {formatDate(unit.removedOn)}
          </span>
        </li>
      ))}
    </ul>
  );
}
