import { COMPONENT_ACTION_LABELS, type ProjectSummary } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { FileText, ShieldCheck, Wrench } from 'lucide-react';
import { CategoryLabel } from '@/components/category';
import { formatDate, formatMoney } from '@/lib/format';

interface ProjectCardProps {
  homeId: number;
  project: ProjectSummary;
}

/** One piece of work on the timeline. */
export function ProjectCard({ homeId, project }: ProjectCardProps) {
  return (
    <article className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-sm">
            <span>{formatDate(project.completedOn)}</span>
            <span aria-hidden>·</span>
            <CategoryLabel category={project.category} />
            {project.room ? (
              <>
                <span aria-hidden>·</span>
                <span>{project.room.name}</span>
              </>
            ) : null}
          </p>
          <h3 className="font-sans text-base font-semibold">
            <Link
              to="/homes/$homeId/projects/$projectId"
              params={{ homeId, projectId: project.id }}
              className="hover:underline"
            >
              {project.title}
            </Link>
          </h3>
        </div>
        <span className="font-heading text-lg font-semibold tabular-nums">
          {formatMoney(project.costCents)}
        </span>
      </div>

      {project.components.length > 0 ? (
        <ul aria-label="Components" className="flex flex-wrap gap-1.5">
          {project.components.map((component) => (
            <li key={component.id}>
              <Link
                to="/homes/$homeId/components/$componentId"
                params={{ homeId, componentId: component.id }}
                className="bg-muted hover:bg-accent inline-flex h-7 items-center rounded-full px-2.5 text-xs"
              >
                <span className="text-muted-foreground mr-1">
                  {COMPONENT_ACTION_LABELS[component.action]}:
                </span>
                {component.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {project.vendor || project.invoiceNumber || project.invoiceUrl || project.warranty ? (
        <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs">
          {project.vendor ? (
            <span className="inline-flex items-center gap-1.5">
              <Wrench aria-hidden className="size-3.5" />
              {project.vendor.name}
            </span>
          ) : null}
          {project.invoiceUrl ? (
            <a
              href={project.invoiceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-link inline-flex items-center gap-1.5 hover:underline"
            >
              <FileText aria-hidden className="size-3.5" />
              {project.invoiceNumber ? `Invoice ${project.invoiceNumber}` : 'Invoice'}
            </a>
          ) : project.invoiceNumber ? (
            <span className="inline-flex items-center gap-1.5">
              <FileText aria-hidden className="size-3.5" />
              Invoice {project.invoiceNumber}
            </span>
          ) : null}
          {project.warranty ? (
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden className="size-3.5" />
              {project.warranty}
            </span>
          ) : null}
        </p>
      ) : null}
    </article>
  );
}
