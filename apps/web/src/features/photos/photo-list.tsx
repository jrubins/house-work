import { PHOTO_KIND_LABELS, type ComponentPhoto, type PhotoKind } from '@app/shared';
import { cn } from 'cn';
import { Camera, MapPin, ScanLine, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';

const ICONS: Record<PhotoKind, LucideIcon> = {
  nameplate: ScanLine,
  overview: Camera,
  location: MapPin,
  issue: TriangleAlert,
};

interface PhotoListProps {
  /** Already in display order (nameplate first). */
  photos: readonly ComponentPhoto[];
  onDelete?: (photo: ComponentPhoto) => void;
}

/** A component's photos as cards that open the photo, nameplate first. */
export function PhotoList({ photos, onDelete }: PhotoListProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {photos.map((photo) => {
        const Icon = ICONS[photo.kind];
        const label = photo.caption ?? PHOTO_KIND_LABELS[photo.kind];
        return (
          <li
            key={photo.id}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3',
              photo.kind === 'nameplate' && 'border-primary/40 bg-primary/5',
              photo.kind === 'issue' && 'border-worn/40',
            )}
          >
            <Icon aria-hidden className="text-muted-foreground mt-0.5 size-5 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col">
              <a
                href={photo.url}
                target="_blank"
                rel="noreferrer"
                className="text-link truncate text-sm font-semibold hover:underline"
              >
                {label}
              </a>
              <span className="text-muted-foreground text-xs">
                {PHOTO_KIND_LABELS[photo.kind]}
                {photo.takenOn ? ` · taken ${formatDate(photo.takenOn)}` : ''}
              </span>
            </span>
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={`Remove photo: ${label}`}
                onClick={() => onDelete(photo)}
              >
                Remove
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
