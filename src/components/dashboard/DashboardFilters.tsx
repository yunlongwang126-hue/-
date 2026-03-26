import { useEffect, useMemo, useState } from 'react';
import type { DashboardFilterOptions, DashboardFilters, SelectOption } from '../../types';

interface DashboardFiltersProps {
  filters: DashboardFilters;
  options: DashboardFilterOptions;
  onChange: (filters: DashboardFilters) => void;
  onQuickRange: (weeks: number | 'all') => void;
  onReset: () => void;
}

const toggleValue = (values: string[], target: string) =>
  values.includes(target) ? values.filter((item) => item !== target) : [...values, target];

const sameValues = (left: string[], right: string[]) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

const getSelectedLabels = (selectedValues: string[], candidateOptions: SelectOption[]) => {
  const candidateMap = new Map(candidateOptions.map((item) => [item.value, item.label]));
  return selectedValues.map((value) => candidateMap.get(value) ?? value);
};

export const DashboardFiltersPanel = ({
  filters,
  options,
  onChange,
  onQuickRange,
  onReset,
}: DashboardFiltersProps) => {
  const [productKeyword, setProductKeyword] = useState('');
  const [storeKeyword, setStoreKeyword] = useState('');
  const [syncHint, setSyncHint] = useState('');

  const storeRegionMap = useMemo(
    () =>
      new Map(
        options.stores.map((item) => [
          item.value,
          item.meta ?? '',
        ]),
      ),
    [options.stores],
  );

  const availableStores = useMemo(() => {
    const lowered = storeKeyword.trim().toLowerCase();
    return options.stores
      .filter((item) => {
        if (filters.regions.length > 0 && !filters.regions.includes(item.meta ?? '')) return false;
        if (!lowered) return true;
        return `${item.label} ${item.meta ?? ''}`.toLowerCase().includes(lowered);
      })
      .slice(0, 120);
  }, [filters.regions, options.stores, storeKeyword]);

  const productOptions = useMemo(() => {
    const lowered = productKeyword.trim().toLowerCase();
    if (!lowered) return options.products.slice(0, 80);
    return options.products
      .filter((item) => `${item.label} ${item.meta ?? ''}`.toLowerCase().includes(lowered))
      .slice(0, 80);
  }, [productKeyword, options.products]);

  useEffect(() => {
    const validStoreSet = new Set(options.stores.map((item) => item.value));
    const validCategorySet = new Set(options.categories.map((item) => item.value));
    const validProductSet = new Set(options.products.map((item) => item.value));

    const nextStores = filters.stores.filter((storeId) => {
      if (!validStoreSet.has(storeId)) return false;
      const region = storeRegionMap.get(storeId) ?? '';
      if (filters.regions.length > 0 && !filters.regions.includes(region)) return false;
      return true;
    });
    const nextCategories = filters.categories.filter((category) => validCategorySet.has(category));
    const nextProducts = filters.products.filter((productId) => validProductSet.has(productId));

    const storeRemoved = filters.stores.length - nextStores.length;
    const categoryRemoved = filters.categories.length - nextCategories.length;
    const productRemoved = filters.products.length - nextProducts.length;

    if (
      !sameValues(nextStores, filters.stores) ||
      !sameValues(nextCategories, filters.categories) ||
      !sameValues(nextProducts, filters.products)
    ) {
      onChange({
        ...filters,
        stores: nextStores,
        categories: nextCategories,
        products: nextProducts,
      });

      const removedParts = [
        storeRemoved > 0 ? `门店 ${storeRemoved}` : '',
        categoryRemoved > 0 ? `品类 ${categoryRemoved}` : '',
        productRemoved > 0 ? `商品 ${productRemoved}` : '',
      ].filter(Boolean);
      setSyncHint(`已按当前筛选范围自动收敛：移除 ${removedParts.join(' / ')} 项。`);
      return;
    }

    if (syncHint && storeRemoved + categoryRemoved + productRemoved === 0) {
      setSyncHint('');
    }
  }, [filters, onChange, options.categories, options.products, options.stores, storeRegionMap, syncHint]);

  const clearDimension = (key: 'regions' | 'stores' | 'categories' | 'products') => {
    setSyncHint('');
    onChange({
      ...filters,
      [key]: [],
    });
  };

  const regionLabels = getSelectedLabels(filters.regions, options.regions);
  const storeLabels = getSelectedLabels(filters.stores, options.stores);
  const categoryLabels = getSelectedLabels(filters.categories, options.categories);
  const productLabels = getSelectedLabels(filters.products, options.products);

  return (
    <section className="rounded-[28px] border border-stone-200/70 bg-white/90 p-5 shadow-[0_18px_45px_rgba(41,37,36,0.08)] backdrop-blur">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-stone-500">Filter Console</p>
          <h2 className="mt-2 font-['Avenir_Next','PingFang_SC','Microsoft_YaHei_UI',sans-serif] text-2xl font-semibold text-stone-900">
            商品运营筛选器
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
            优先做易用性优化：区域与门店可快速回退，候选项自动收敛，避免选项越筛越乱。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onQuickRange(8)}
            className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
          >
            近8周
          </button>
          <button
            onClick={() => onQuickRange(12)}
            className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
          >
            近12周
          </button>
          <button
            onClick={() => onQuickRange('all')}
            className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-400 hover:bg-stone-50"
          >
            全部周次
          </button>
          <button
            onClick={onReset}
            className="rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 transition hover:bg-stone-700"
          >
            重置筛选
          </button>
        </div>
      </div>

      <div className="mb-5 rounded-3xl border border-stone-200 bg-stone-50 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-stone-700">已选条件</span>
          <button
            onClick={() => clearDimension('regions')}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700"
          >
            区域 {filters.regions.length || '全部'}
          </button>
          <button
            onClick={() => clearDimension('stores')}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700"
          >
            门店 {filters.stores.length || '全部'}
          </button>
          <button
            onClick={() => clearDimension('categories')}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700"
          >
            品类 {filters.categories.length || '全部'}
          </button>
          <button
            onClick={() => clearDimension('products')}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700"
          >
            商品 {filters.products.length || '全部'}
          </button>
        </div>
        <div className="mt-3 grid gap-2 text-xs text-stone-600 md:grid-cols-2">
          <p>区域：{regionLabels.slice(0, 3).join(' / ') || '全区'}</p>
          <p>门店：{storeLabels.slice(0, 3).join(' / ') || '当前区域全部门店'}</p>
          <p>品类：{categoryLabels.slice(0, 3).join(' / ') || '全部品类'}</p>
          <p>商品：{productLabels.slice(0, 2).join(' / ') || '全部商品'}</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_2fr]">
        <div className="rounded-3xl bg-stone-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">时间</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-stone-700">开始周</span>
              <select
                value={filters.startPeriod}
                onChange={(event) => onChange({ ...filters, startPeriod: event.target.value })}
                className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-800 outline-none transition focus:border-amber-500"
              >
                {options.periods.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-stone-700">结束周</span>
              <select
                value={filters.endPeriod}
                onChange={(event) => onChange({ ...filters, endPeriod: event.target.value })}
                className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-800 outline-none transition focus:border-amber-500"
              >
                {options.periods.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="rounded-3xl bg-stone-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">区域 + 门店</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setSyncHint('');
                  onChange({ ...filters, stores: [] });
                }}
                className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-100"
              >
                当前区域全部门店
              </button>
              <button
                onClick={() => {
                  setSyncHint('');
                  onChange({ ...filters, regions: [], stores: [] });
                }}
                className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-100"
              >
                切回全区
              </button>
            </div>
          </div>

          <div className="mt-3 grid gap-4 md:grid-cols-[0.95fr_1.25fr]">
            <div className="rounded-2xl border border-stone-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-500">区域</span>
                <span className="text-xs text-stone-500">{filters.regions.length || '全区'}</span>
              </div>
              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                <button
                  onClick={() => {
                    setSyncHint('');
                    onChange({ ...filters, regions: [], stores: [] });
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                    filters.regions.length === 0
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  全区
                </button>
                {options.regions.map((item) => {
                  const active = filters.regions.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      onClick={() => {
                        const nextRegions = toggleValue(filters.regions, item.value);
                        const nextStores = filters.stores.filter((storeId) => {
                          const region = storeRegionMap.get(storeId) ?? '';
                          return nextRegions.length === 0 || nextRegions.includes(region);
                        });
                        setSyncHint('');
                        onChange({
                          ...filters,
                          regions: nextRegions,
                          stores: nextStores,
                        });
                      }}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                        active
                          ? 'border-amber-500 bg-amber-100 text-amber-950'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-500">门店</span>
                <span className="text-xs text-stone-500">{filters.stores.length || '全部'}</span>
              </div>
              <input
                value={storeKeyword}
                onChange={(event) => setStoreKeyword(event.target.value)}
                placeholder="搜索门店"
                className="mb-2 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none transition focus:border-amber-500 focus:bg-white"
              />
              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {availableStores.map((item) => {
                  const active = filters.stores.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      onClick={() => {
                        setSyncHint('');
                        onChange({
                          ...filters,
                          stores: toggleValue(filters.stores, item.value),
                        });
                      }}
                      className={`w-full rounded-xl border px-3 py-2 text-left text-sm transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      <div>{item.label}</div>
                      <div className="mt-0.5 text-xs text-stone-500">{item.meta}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.35fr]">
        <div className="rounded-3xl bg-stone-50 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">品类</p>
            <button
              onClick={() => clearDimension('categories')}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700 hover:bg-stone-100"
            >
              全部品类
            </button>
          </div>
          <div className="mt-3 flex max-h-52 flex-wrap gap-2 overflow-y-auto pr-1">
            {options.categories.map((item) => {
              const active = filters.categories.includes(item.value);
              return (
                <button
                  key={item.value}
                  onClick={() => {
                    setSyncHint('');
                    onChange({
                      ...filters,
                      categories: toggleValue(filters.categories, item.value),
                    });
                  }}
                  className={`rounded-full border px-3 py-2 text-sm transition ${
                    active
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl bg-stone-50 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">商品</p>
            <button
              onClick={() => clearDimension('products')}
              className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700 hover:bg-stone-100"
            >
              全部商品
            </button>
          </div>
          <input
            value={productKeyword}
            onChange={(event) => setProductKeyword(event.target.value)}
            placeholder="搜索款号 / 商品标签"
            className="mt-3 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-800 outline-none transition focus:border-amber-500"
          />
          <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
            {productOptions.map((item) => {
              const active = filters.products.includes(item.value);
              return (
                <button
                  key={item.value}
                  onClick={() => {
                    setSyncHint('');
                    onChange({
                      ...filters,
                      products: toggleValue(filters.products, item.value),
                    });
                  }}
                  className={`w-full rounded-2xl border px-3 py-3 text-left transition ${
                    active
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="text-sm font-medium text-stone-800">{item.label}</div>
                  <div className="mt-1 text-xs text-stone-500">{item.meta}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {syncHint ? (
        <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">{syncHint}</p>
      ) : null}
    </section>
  );
};
