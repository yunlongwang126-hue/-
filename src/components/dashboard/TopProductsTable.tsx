import type { TopProductRow } from '../../types';

interface TopProductsTableProps {
  rows: TopProductRow[];
  selectedProductId?: string;
  onSelect?: (productId: string) => void;
}

const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;
const formatCompactCurrency = (value: number) => `${Math.round(value).toLocaleString()}元`;
const formatCompactQty = (value: number) => `${value.toLocaleString()}件`;

export const TopProductsTable = ({ rows, selectedProductId, onSelect }: TopProductsTableProps) => (
  <div className="h-fit overflow-hidden rounded-[28px] border border-stone-200 bg-white shadow-[0_14px_34px_rgba(41,37,36,0.08)]">
    <div className="border-b border-stone-200 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Top Ranking</p>
      <h3 className="mt-1.5 text-lg font-semibold text-stone-900">TOP20 款色排行</h3>
      <p className="mt-1 text-xs leading-5 text-stone-500">扩展到前 20 个款色，便于同时看头部与次头部表现。</p>
    </div>
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-[13px]">
        <thead className="bg-stone-50 text-left text-stone-500">
          <tr>
            <th className="px-4 py-3 font-medium">排名</th>
            <th className="px-4 py-3 font-medium">款色编码</th>
            <th className="px-4 py-3 font-medium">销售额</th>
            <th className="px-4 py-3 font-medium">库存</th>
            <th className="px-4 py-3 font-medium">售罄率</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.productId}
              className={[
                index % 2 === 0 ? 'bg-white' : 'bg-stone-50/40',
                onSelect ? 'cursor-pointer transition hover:bg-amber-50/70' : '',
                selectedProductId === row.productId ? 'bg-amber-100/60' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect?.(row.productId)}
            >
              <td className="px-4 py-3.5 align-middle">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-[11px] font-semibold text-white">
                  {index + 1}
                </span>
              </td>
              <td className="px-4 py-3.5 font-medium tracking-[0.01em] text-stone-900">{row.productId}</td>
              <td className="px-4 py-3.5 whitespace-nowrap font-medium text-stone-800">{formatCompactCurrency(row.salesAmount)}</td>
              <td className="px-4 py-3.5 whitespace-nowrap text-stone-700">{formatCompactQty(row.currentInventory)}</td>
              <td className="px-4 py-3.5">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  {formatPercent(row.selloutRate)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
