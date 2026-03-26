import type { AlertRecord } from '../../types';

interface AlertsTableProps {
  rows: AlertRecord[];
}

const levelStyles: Record<AlertRecord['level'], string> = {
  high: 'bg-rose-100 text-rose-800',
  medium: 'bg-amber-100 text-amber-800',
  info: 'bg-sky-100 text-sky-800',
};

const sourceStyles: Record<AlertRecord['source'], string> = {
  actual: 'bg-emerald-100 text-emerald-800',
  estimated: 'bg-stone-200 text-stone-700',
  pending: 'bg-violet-100 text-violet-800',
};

const sourceLabels: Record<AlertRecord['source'], string> = {
  actual: '实际口径',
  estimated: '估算口径',
  pending: '待补数',
};

export const AlertsTable = ({ rows }: AlertsTableProps) => (
  <div className="overflow-hidden rounded-[26px] border border-stone-200 bg-white shadow-[0_14px_34px_rgba(41,37,36,0.08)]">
    <div className="border-b border-stone-200 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Alert Engine</p>
      <h3 className="mt-1.5 text-lg font-semibold text-stone-900">库存风险预警</h3>
      <p className="mt-1 text-xs leading-5 text-stone-500">按 SKC 输出的重点风险清单，方便汇报时直接讲对象、规则和动作。</p>
    </div>

    <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-1">
      {rows.map((row) => (
        <article
          key={row.id}
          className="rounded-[22px] border border-stone-200 bg-[linear-gradient(180deg,_#ffffff,_#fcfaf8)] p-4 shadow-[0_8px_22px_rgba(41,37,36,0.05)]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${levelStyles[row.level]}`}>{row.type}</span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${sourceStyles[row.source]}`}>
              {sourceLabels[row.source]}
            </span>
          </div>

          <div className="mt-3 grid gap-3 xl:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="text-[14px] font-semibold leading-6 text-stone-900">{row.subject}</p>
              <p className="mt-1 text-[12px] leading-5 text-stone-500">{row.metricValue}</p>
            </div>
            <div className="rounded-2xl bg-stone-50 px-3 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">触发规则</p>
              <p className="mt-1.5 text-[13px] leading-6 text-stone-700">{row.ruleLabel}</p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-stone-200 bg-white px-3 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">建议动作</p>
            <p className="mt-1.5 text-[13px] leading-6 text-stone-700">{row.suggestion}</p>
          </div>
        </article>
      ))}
    </div>
  </div>
);
