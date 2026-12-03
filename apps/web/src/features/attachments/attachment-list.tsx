import { ATTACHMENT_KIND_LABELS, type Attachment, type AttachmentKind } from '@app/shared';
import {
  Camera,
  FileCheck,
  FileSignature,
  FileText,
  type LucideIcon,
  Paperclip,
  Receipt,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const ICONS: Record<AttachmentKind, LucideIcon> = {
  invoice: FileText,
  quote: FileCheck,
  receipt: Receipt,
  photo: Camera,
  warranty: ShieldCheck,
  manual: BookOpen,
  contract: FileSignature,
  other: Paperclip,
};

interface AttachmentListProps {
  attachments: readonly Attachment[];
  onDelete?: (attachment: Attachment) => void;
}

/** A job's files, each opening its link in a new tab. */
export function AttachmentList({ attachments, onDelete }: AttachmentListProps) {
  return (
    <ul className="divide-y">
      {attachments.map((attachment) => {
        const Icon = ICONS[attachment.kind];
        return (
          <li key={attachment.id} className="flex items-center gap-3 py-2.5">
            <Icon aria-hidden className="text-muted-foreground size-4 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col">
              <a
                href={attachment.url}
                target="_blank"
                rel="noreferrer"
                className="text-link truncate text-sm font-semibold hover:underline"
              >
                {attachment.name}
              </a>
              <span className="text-muted-foreground text-xs">
                {ATTACHMENT_KIND_LABELS[attachment.kind]}
                {attachment.note ? ` · ${attachment.note}` : ''}
              </span>
            </span>
            {onDelete ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                aria-label={`Remove ${attachment.name}`}
                onClick={() => onDelete(attachment)}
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
