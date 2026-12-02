import type { HomeSummary } from '@app/shared';
import { barY, defineChart } from '@tanstack/charts';
import { Chart } from '@tanstack/charts/react';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { useMemo } from 'react';
import { formatMoney, plural } from '@/lib/format';

type YearSpend = HomeSummary['spendByYear'][number];

/** Whole dollars for the axis: 12500 → "$12.5k". */
const compactDollars = (value: number) =>
  value >= 1000
    ? `$${(value / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k`
    : `$${value}`;

/** Years from the first to the last with work, filling quiet years with zero. */
function fillYears(data: readonly YearSpend[]) {
  const first = data[0]?.year;
  const last = data.at(-1)?.year;
  if (first === undefined || last === undefined) return [];
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const year = first + i;
    const entry = data.find((d) => d.year === year);
    return {
      year: String(year),
      dollars: (entry?.costCents ?? 0) / 100,
      projects: entry?.projectCount ?? 0,
    };
  });
}

/**
 * Money spent on the house each year: one series, so one colour and no legend (the heading
 * names it). Quiet years show as zero so gaps read as gaps.
 */
export function SpendByYearChart({ data }: { data: readonly YearSpend[] }) {
  const rows = useMemo(() => fillYears(data), [data]);

  const definition = useMemo(() => {
    const max = Math.max(1, ...rows.map((r) => r.dollars));
    return defineChart({
      marks: [
        barY(rows, {
          id: 'spend-by-year',
          x: 'year',
          y: 'dollars',
          fill: 'var(--chart-1)',
          maxThickness: 36,
          radius: { end: 4 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.25) },
        y: {
          scale: scaleLinear().domain([0, max]),
          nice: true,
          grid: true,
          axis: { ticks: { count: 4, format: compactDollars } },
        },
      },
      tooltip,
    });
  }, [rows]);

  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Spending appears here once you log work with a cost.
      </p>
    );
  }

  return (
    <div className="text-muted-foreground">
      <Chart
        definition={definition}
        height={200}
        initialWidth={640}
        ariaLabel="Money spent per year"
      />
      <table className="sr-only">
        <caption>Money spent per year</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.year}>
              <th scope="row">{row.year}</th>
              <td>
                {formatMoney(Math.round(row.dollars * 100))}, {plural(row.projects, 'project')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
