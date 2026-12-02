import type { VendorSummary } from '@app/shared';
import { Mail, Pencil, Phone, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate, formatMoney, plural } from '@/lib/format';

/** A vendor with their contact details and how much they've worked on the house. */
export function VendorCard({ vendor, onEdit }: { vendor: VendorSummary; onEdit?: () => void }) {
  return (
    <article className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-sans text-base font-semibold">{vendor.name}</h2>
        {onEdit ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit ${vendor.name}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden />
          </Button>
        ) : null}
      </div>
      <p className="text-muted-foreground text-sm">
        {vendor.projectCount === 0
          ? 'Not used yet'
          : `${plural(vendor.projectCount, 'project')} · ${formatMoney(vendor.totalCents)}`}
        {vendor.lastUsedOn ? ` · last ${formatDate(vendor.lastUsedOn, 'monthYear')}` : ''}
      </p>
      {vendor.phone || vendor.email || vendor.website ? (
        <ul className="flex flex-col gap-1 text-sm">
          {vendor.phone ? (
            <li className="flex items-center gap-2">
              <Phone aria-hidden className="text-muted-foreground size-3.5" />
              <a href={`tel:${vendor.phone}`} className="text-link hover:underline">
                {vendor.phone}
              </a>
            </li>
          ) : null}
          {vendor.email ? (
            <li className="flex items-center gap-2">
              <Mail aria-hidden className="text-muted-foreground size-3.5" />
              <a href={`mailto:${vendor.email}`} className="text-link hover:underline">
                {vendor.email}
              </a>
            </li>
          ) : null}
          {vendor.website ? (
            <li className="flex items-center gap-2">
              <Globe aria-hidden className="text-muted-foreground size-3.5" />
              <span className="truncate">{vendor.website}</span>
            </li>
          ) : null}
        </ul>
      ) : null}
      {vendor.contacts.length > 0 ? (
        <ul aria-label="People" className="flex flex-col gap-1 border-t pt-2 text-sm">
          {vendor.contacts.map((contact) => (
            <li key={contact.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{contact.name}</span>
              {contact.role ? (
                <span className="text-muted-foreground text-xs">{contact.role}</span>
              ) : null}
              {contact.phone ? (
                <a href={`tel:${contact.phone}`} className="text-link text-xs hover:underline">
                  {contact.phone}
                </a>
              ) : null}
              {contact.email ? (
                <a href={`mailto:${contact.email}`} className="text-link text-xs hover:underline">
                  {contact.email}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {vendor.notes ? (
        <p className="text-muted-foreground border-t pt-2 text-sm">{vendor.notes}</p>
      ) : null}
    </article>
  );
}
