import { DOCUMENT_KIND_LABELS, type HomeDocument } from '@app/shared';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';

interface DocumentListProps {
  documents: readonly HomeDocument[];
  /** Today's date (YYYY-MM-DD), to tell what has expired. */
  today: string;
  onDelete?: (document: HomeDocument) => void;
}

/** The home's paperwork, each opening its link in a new tab. */
export function DocumentList({ documents, today, onDelete }: DocumentListProps) {
  return (
    <ul className="divide-y">
      {documents.map((document) => {
        const expired = document.expiresOn !== null && document.expiresOn < today;
        return (
          <li key={document.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <a
                href={document.url}
                target="_blank"
                rel="noreferrer"
                className="text-link truncate text-sm font-semibold hover:underline"
              >
                {document.name}
              </a>
              <span className="text-muted-foreground text-xs">
                {DOCUMENT_KIND_LABELS[document.kind]}
                {document.note ? ` · ${document.note}` : ''}
              </span>
            </span>
            {document.expiresOn ? (
              <span className={cn('text-sm', expired && 'text-worn-foreground font-medium')}>
                {expired ? 'Expired' : 'Expires'} {formatDate(document.expiresOn)}
              </span>
            ) : null}
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={`Remove ${document.name}`}
                onClick={() => onDelete(document)}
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
