import type { Component } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { CategoryLabel } from '@/components/category';
import { formatDate, plural } from '@/lib/format';
import { ConditionBadge } from './condition-badge';
import { formatAge, lifespan } from './lifespan';
import { LifespanBar } from './lifespan-bar';

interface ComponentListProps {
  homeId: number;
  components: readonly Component[];
  today: string;
}

/** Every component with where it is, when it went in and how worn it is. */
export function ComponentList({ homeId, components, today }: ComponentListProps) {
  return (
    <div className="bg-card overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">Components</caption>
        <thead className="text-muted-foreground border-b text-left text-xs">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Component
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Room
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Installed
            </th>
            <th scope="col" className="w-48 px-4 py-2.5 font-medium">
              Age
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Last work
            </th>
          </tr>
        </thead>
        <tbody>
          {components.map((component) => {
            const life = lifespan(component.installedOn, component.expectedLifeYears, today);
            return (
              <tr key={component.id} className="border-t first:border-t-0">
                <td className="px-4 py-3">
                  <Link
                    to="/homes/$homeId/components/$componentId"
                    params={{ homeId, componentId: component.id }}
                    className="font-semibold hover:underline"
                  >
                    {component.name}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <CategoryLabel category={component.category} className="font-normal" />
                    <ConditionBadge condition={component.condition} />
                    {component.openChecks > 0 ? (
                      <span className="text-muted-foreground">
                        {plural(component.openChecks, 'thing')} to check
                      </span>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {component.room?.name ?? '—'}
                  {component.location ? (
                    <div className="text-muted-foreground text-xs">{component.location}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  {component.installedOn ? formatDate(component.installedOn, 'monthYear') : '—'}
                </td>
                <td className="px-4 py-3">
                  {life ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-xs">
                        {formatAge(life.ageYears)} of ~{component.expectedLifeYears}
                      </span>
                      <LifespanBar percentUsed={life.percentUsed} label={`${component.name} age`} />
                    </div>
                  ) : (
                    <span className="text-muted-foreground text-xs">Add install date and life</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {component.lastWorkOn ? formatDate(component.lastWorkOn, 'monthYear') : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
