import type { MetricCardData } from '../../types';

interface MetricGridProps {
  metrics: MetricCardData[];
  columns?: string;
}

const formatValue = (value: number | string, unit?: string) => {
  if (typeof value !== 'number') return value;
  if (unit === '%') return `${(value * 100).toFixed(1)}%`;
  return value.toLocaleString();
};

export const MetricGrid = ({ metrics, columns = 'md:grid-cols-2 xl:grid-cols-5' }: MetricGridProps) => (
  <div className={`grid grid-cols-1 gap-3 ${columns}`}>
    {metrics.map((metric) => {
      const toneStyles =
        metric.tone === 'positive'
          ? 'text-emerald-700 bg-emerald-50'
          : metric.tone === 'negative'
            ? 'text-rose-700 bg-rose-50'
            : 'text-stone-600 bg-stone-100';

      return (
        <article
          key={metric.title}
          className="rounded-[24px] border border-stone-200 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(41,37,36,0.06)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-stone-500">{metric.title}</p>
              <div className="mt-3 flex items-end gap-1.5">
                <strong className="font-['Iowan_Old_Style','Georgia',serif] text-[1.75rem] leading-none text-stone-950">
                  {formatValue(metric.value, metric.unit)}
                </strong>
                {metric.unit && metric.unit !== '%' ? (
                  <span className="pb-0.5 text-xs text-stone-500">{metric.unit}</span>
                ) : null}
              </div>
            </div>
            {metric.badge ? (
              <span className="rounded-full bg-stone-900 px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] text-stone-50">
                {metric.badge}
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex items-end justify-between gap-3">
            <p className="max-w-[78%] text-[11px] leading-4 text-stone-500">{metric.helper}</p>
            {metric.change !== undefined && metric.changeLabel ? (
              <div className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${toneStyles}`}>
                {metric.changeLabel} {(metric.change * 100).toFixed(1)}%
              </div>
            ) : null}
          </div>
        </article>
      );
    })}
  </div>
);
