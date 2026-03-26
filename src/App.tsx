import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import type { EChartsOption } from 'echarts';
import { Chart } from './components/Chart';
import { AlertsTable } from './components/dashboard/AlertsTable';
import { DashboardFiltersPanel } from './components/dashboard/DashboardFilters';
import { MetricGrid } from './components/dashboard/MetricGrid';
import { TopProductsTable } from './components/dashboard/TopProductsTable';
import {
  getRealDataRevision,
  getWorkbookDataSourceInfo,
  hydrateImportedWorkbookData,
  persistImportedWorkbookData,
  restoreDefaultWorkbookData,
  type WorkbookDataSourceInfo,
} from './data/realData';
import { parseImportedWorkbookFile } from './data/workbookImport';
import {
  createDefaultDashboardFilters,
  getDashboardData,
  getDashboardFilterOptions,
  resetDashboardCaches,
} from './selectors/aggregations';
import type {
  CategorySharePoint,
  DashboardFilters,
  LifecyclePoint,
  LifecycleScopeMode,
  SalesCategoryShareData,
  SalesSeasonPoint,
  SeasonInventoryNewOldPoint,
  SeasonNewOldSharePoint,
  SeasonSharePoint,
  SkuEfficiencyPoint,
  WeeklyTrendPoint,
} from './types';
import './App.css';

const palette = {
  ink: '#1c1917',
  amber: '#c96d34',
  moss: '#3f6c54',
  slate: '#6b7280',
  line: '#ded6ca',
};

const formatCurrency = (value: number) => `${Math.round(value).toLocaleString()} 元`;
const formatQuantity = (value: number) => `${Math.round(value).toLocaleString()} 件`;
const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;
const formatPercentPoint = (value: number) => `${value.toFixed(1)}%`;
const formatDeltaPercent = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
const formatDeltaRate = (value: number | null) =>
  value == null ? '--' : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;
const formatDeltaPoint = (value: number | null) =>
  value == null ? '--' : `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}pct`;
const formatDateTime = (value?: string) =>
  value
    ? new Date(value).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : '--';
const IMPORT_TEMPLATE_NAME = '商品分析看板-Excel导入模板.xlsx';
const getImportTemplateHref = () =>
  typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? `./${IMPORT_TEMPLATE_NAME}`
    : `${import.meta.env.BASE_URL}${IMPORT_TEMPLATE_NAME}`;
const getDeltaToneClass = (value: number | null) =>
  value == null ? 'text-stone-500' : value > 0 ? 'text-emerald-700' : value < 0 ? 'text-rose-700' : 'text-stone-600';

type SalesSeasonView = 'share' | 'amount';
type SeasonNewOldShareView = 'amount' | 'quantity';

const seasonCardThemeMap: Record<
  SalesSeasonPoint['seasonKey'],
  { panel: string; pill: string; accent: string }
> = {
  spring: {
    panel: 'border-emerald-100 bg-emerald-50/70',
    pill: 'bg-emerald-100 text-emerald-800',
    accent: 'text-emerald-700',
  },
  summer: {
    panel: 'border-amber-100 bg-amber-50/80',
    pill: 'bg-amber-100 text-amber-800',
    accent: 'text-amber-700',
  },
  autumn: {
    panel: 'border-orange-100 bg-orange-50/80',
    pill: 'bg-orange-100 text-orange-800',
    accent: 'text-orange-700',
  },
  winter: {
    panel: 'border-sky-100 bg-sky-50/80',
    pill: 'bg-sky-100 text-sky-800',
    accent: 'text-sky-700',
  },
};

const buildRegionCategoryBarOption = (
  series: CategorySharePoint[],
  metric: 'amount' | 'quantity',
): EChartsOption => {
  const isAmount = metric === 'amount';
  const ratioKey: keyof CategorySharePoint = isAmount ? 'amountRatio' : 'quantityRatio';
  const valueKey: keyof CategorySharePoint = isAmount ? 'salesAmount' : 'salesQuantity';
  const yoyRatioKey: keyof CategorySharePoint = isAmount ? 'yoyAmountRatioDelta' : 'yoyQuantityRatioDelta';
  const barColor = isAmount ? palette.amber : palette.moss;
  const topYoyCategorySet = new Set(
    series
      .filter((item) => item[yoyRatioKey] != null)
      .map((item) => ({
        categoryName: item.categoryName,
        yoyDelta: Number(item[yoyRatioKey] ?? 0),
      }))
      .sort((left, right) => Math.abs(right.yoyDelta) - Math.abs(left.yoyDelta))
      .slice(0, 3)
      .map((item) => item.categoryName),
  );

  return {
    color: [barColor],
    grid: { left: 96, right: 34, top: 30, bottom: 26 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const target = params?.[0];
        if (!target) return '';
        const raw = target.data?.raw;
        return [
          target.axisValue,
          `大区${isAmount ? '销售额' : '销售件数'}：${
            isAmount
              ? formatCurrency(Number(raw?.[valueKey] ?? 0))
              : `${Number(raw?.[valueKey] ?? 0).toLocaleString()} 件`
          }`,
          `大区占比：${formatPercentPoint(Number(target.value ?? 0))}`,
          `同比(占比)：${formatDeltaPoint((raw?.[yoyRatioKey] as number | null | undefined) ?? null)}`,
        ].join('<br/>');
      },
    },
    xAxis: {
      type: 'value',
      max: 100,
      axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%` },
      splitLine: { lineStyle: { color: '#f1ebe3' } },
    },
    yAxis: {
      type: 'category',
      axisLabel: { color: palette.slate, fontSize: 11 },
      data: series.map((item) => item.categoryName),
    },
    series: [
      {
        name: '大区',
        type: 'bar',
        barMaxWidth: 18,
        data: series.map((item) => ({
          value: Number((Number(item[ratioKey]) * 100).toFixed(2)),
          raw: item,
        })),
        label: {
          show: true,
          position: 'right',
          color: palette.ink,
          formatter: (params: any) => {
            const raw = params.data?.raw as CategorySharePoint | undefined;
            const base = formatPercentPoint(Number(params.value ?? 0));
            if (!raw || !topYoyCategorySet.has(raw.categoryName)) return base;
            const yoyDelta = raw[yoyRatioKey] as number | null | undefined;
            return `${base}  同比${formatDeltaPoint(yoyDelta ?? null)}`;
          },
        },
        itemStyle: {
          color: barColor,
          borderRadius: [0, 9, 9, 0],
        },
      },
    ],
  };
};

const normalizeFilters = (filters: DashboardFilters, periodValues: string[]): DashboardFilters => {
  const startIndex = periodValues.indexOf(filters.startPeriod);
  const endIndex = periodValues.indexOf(filters.endPeriod);

  if (startIndex === -1 || endIndex === -1) {
    return createDefaultDashboardFilters();
  }

  if (startIndex <= endIndex) return filters;

  return {
    ...filters,
    endPeriod: filters.startPeriod,
  };
};

const buildSalesTrendOption = (series: WeeklyTrendPoint[]): EChartsOption => ({
  color: [palette.amber, '#e9b58f', palette.moss, '#7a8fa0'],
  grid: { left: 52, right: 84, top: 46, bottom: 26 },
  legend: {
    top: 4,
    itemWidth: 16,
    itemHeight: 10,
    textStyle: { color: palette.slate, fontSize: 11 },
  },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'cross' },
  },
  xAxis: {
    type: 'category',
    data: series.map((item) => item.periodLabel),
    axisLabel: { color: palette.slate, rotate: 24, fontSize: 11, margin: 10 },
    axisLine: { lineStyle: { color: palette.line } },
  },
  yAxis: [
    {
      type: 'value',
      name: '销售额',
      axisLabel: { color: palette.slate, formatter: (value: number) => `${Math.round(value / 1000)}k`, fontSize: 11 },
      splitLine: { lineStyle: { color: '#eee7df' } },
    },
    {
      type: 'value',
      name: '销售件数',
      position: 'right',
      axisLabel: { color: palette.slate, fontSize: 11 },
      splitLine: { show: false },
    },
    {
      type: 'value',
      name: '增长率',
      position: 'right',
      offset: 64,
      axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%`, fontSize: 11 },
      splitLine: { show: false },
    },
  ],
  series: [
    {
      name: '周销售金额',
      type: 'bar',
      data: series.map((item) => Math.round(item.salesAmount)),
      barMaxWidth: 22,
      itemStyle: { borderRadius: [10, 10, 0, 0] },
    },
    {
      name: '周销售件数',
      type: 'bar',
      yAxisIndex: 1,
      data: series.map((item) => item.salesQuantity),
      barMaxWidth: 18,
      itemStyle: { borderRadius: [10, 10, 0, 0], color: '#e8c9b1' },
    },
    {
      name: '周环比增长率',
      type: 'line',
      yAxisIndex: 2,
      smooth: true,
      symbolSize: 8,
      data: series.map((item) => (item.wowGrowth == null ? null : Number((item.wowGrowth * 100).toFixed(1)))),
      lineStyle: { width: 3 },
    },
    {
      name: '周同比增长率',
      type: 'line',
      yAxisIndex: 2,
      smooth: true,
      symbolSize: 8,
      data: series.map((item) => (item.yoyGrowth == null ? null : Number((item.yoyGrowth * 100).toFixed(1)))),
      lineStyle: { width: 3, type: 'dashed' },
    },
  ],
});

const buildSeasonShareOption = (
  series: SeasonSharePoint[],
  newOldSeries: SeasonInventoryNewOldPoint[],
): EChartsOption => {
  const newOldMap = new Map(newOldSeries.map((item) => [item.seasonKey, item]));
  return {
    color: ['#d27d45', '#b7c38b', '#5d836f', '#354f52'],
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => {
        const avgDiscount = typeof params.data?.avgDiscount === 'number' ? params.data.avgDiscount : 0;
        const discountText = avgDiscount > 0 ? formatPercent(avgDiscount) : '--';
        const breakdown = newOldMap.get(params.data?.seasonKey as SeasonInventoryNewOldPoint['seasonKey']);
        const newRatioText = breakdown ? formatPercent(breakdown.newValueRatio) : '--';
        const oldRatioText = breakdown ? formatPercent(breakdown.oldValueRatio) : '--';
        return [
          params.name,
          `库存金额：${formatCurrency(params.value)}`,
          `占比：${params.percent.toFixed(1)}%`,
          `新品占比：${newRatioText}`,
          `老品占比：${oldRatioText}`,
          `平均折扣：${discountText}`,
        ].join('<br/>');
      },
    },
    legend: {
      orient: 'vertical',
      right: 18,
      top: 'center',
      itemWidth: 14,
      itemHeight: 10,
      textStyle: { color: palette.slate, fontSize: 11 },
    },
    series: [
      {
        name: '季节库存',
        type: 'pie',
        radius: ['52%', '76%'],
        center: ['34%', '52%'],
        label: {
          formatter: '{b}\n{d}%',
          color: palette.ink,
        },
        labelLine: { length: 10, length2: 12 },
        itemStyle: {
          borderColor: '#fffaf5',
          borderWidth: 4,
        },
        data: series.map((item) => ({
          name: item.seasonLabel,
          value: Math.round(item.inventoryValue),
          avgDiscount: item.avgDiscount,
          seasonKey: item.seasonKey,
        })),
      },
    ],
  };
};

const buildSeasonInventoryNewOldOption = (series: SeasonInventoryNewOldPoint[]): EChartsOption => ({
  color: ['#d27d45', '#5c5750'],
  grid: { left: 74, right: 16, top: 30, bottom: 18 },
  legend: {
    top: 0,
    itemWidth: 14,
    itemHeight: 10,
    textStyle: { color: palette.slate, fontSize: 11 },
  },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: (params: any) => {
      const newPoint = params?.find((item: any) => item.seriesName === '新品');
      const oldPoint = params?.find((item: any) => item.seriesName === '老品');
      const seasonName = newPoint?.axisValue ?? oldPoint?.axisValue ?? '';
      const raw = (newPoint?.data?.raw ?? oldPoint?.data?.raw) as SeasonInventoryNewOldPoint | undefined;
      const newRatio = Number(newPoint?.value ?? 0);
      const oldRatio = Number(oldPoint?.value ?? 0);
      return [
        seasonName,
        `新品库存占比：${formatPercentPoint(newRatio)}`,
        `新品库存金额：${formatCurrency(raw?.newInventoryValue ?? 0)}`,
        `新品库存件数：${formatQuantity(raw?.newInventoryQuantity ?? 0)}`,
        `老品库存占比：${formatPercentPoint(oldRatio)}`,
        `老品库存金额：${formatCurrency(raw?.oldInventoryValue ?? 0)}`,
        `老品库存件数：${formatQuantity(raw?.oldInventoryQuantity ?? 0)}`,
      ].join('<br/>');
    },
  },
  xAxis: {
    type: 'value',
    max: 100,
    axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%` },
    splitLine: { lineStyle: { color: '#eee7df' } },
  },
  yAxis: {
    type: 'category',
    axisLabel: { color: palette.slate, fontSize: 11 },
    data: series.map((item) => item.seasonLabel),
    axisTick: { show: false },
    axisLine: { show: false },
  },
  series: [
    {
      name: '新品',
      type: 'bar',
      stack: 'total',
      barMaxWidth: 24,
      itemStyle: { borderRadius: [8, 0, 0, 8] },
      label: {
        show: true,
        position: 'insideLeft',
        color: '#fffdf8',
        fontWeight: 600,
        formatter: (params: any) => {
          const value = Number(params.value ?? 0);
          return value < 8 ? '' : formatPercentPoint(value);
        },
      },
      data: series.map((item) => ({
        value: Number((item.newValueRatio * 100).toFixed(1)),
        raw: item,
      })),
    },
    {
      name: '老品',
      type: 'bar',
      stack: 'total',
      barMaxWidth: 24,
      itemStyle: { borderRadius: [0, 8, 8, 0] },
      label: {
        show: true,
        position: 'insideRight',
        color: '#f7f3ef',
        fontWeight: 600,
        formatter: (params: any) => {
          const value = Number(params.value ?? 0);
          return value < 8 ? '' : formatPercentPoint(value);
        },
      },
      data: series.map((item) => ({
        value: Number((item.oldValueRatio * 100).toFixed(1)),
        raw: item,
      })),
    },
  ],
});

const buildSeasonNewOldShareOption = (
  series: SeasonNewOldSharePoint[],
  view: SeasonNewOldShareView,
): EChartsOption => {
  const isAmount = view === 'amount';
  return {
    color: ['#c96d34', '#5c5750'],
    grid: { left: 84, right: 34, top: 30, bottom: 24 },
    legend: {
      top: 0,
      itemWidth: 14,
      itemHeight: 10,
      textStyle: { color: palette.slate, fontSize: 11 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const newPoint = params?.find((item: any) => item.seriesName === '新品');
        const oldPoint = params?.find((item: any) => item.seriesName === '老品');
        const seasonName = newPoint?.axisValue ?? oldPoint?.axisValue ?? '';
        const newRaw = newPoint?.data?.raw as SeasonNewOldSharePoint | undefined;
        const oldRaw = oldPoint?.data?.raw as SeasonNewOldSharePoint | undefined;
        const newRatio = Number(newPoint?.value ?? 0);
        const oldRatio = Number(oldPoint?.value ?? 0);
        return [
          seasonName,
          `新品占比：${formatPercentPoint(newRatio)}`,
          `新品${isAmount ? '销售额' : '销售件数'}：${
            isAmount
              ? formatCurrency(newRaw?.newAmount ?? 0)
              : `${Math.round(newRaw?.newQty ?? 0).toLocaleString()} 件`
          }`,
          `新品折扣：${newRaw?.newDiscount == null ? '--' : formatPercent(newRaw.newDiscount)}`,
          `老品占比：${formatPercentPoint(oldRatio)}`,
          `老品${isAmount ? '销售额' : '销售件数'}：${
            isAmount
              ? formatCurrency(oldRaw?.oldAmount ?? 0)
              : `${Math.round(oldRaw?.oldQty ?? 0).toLocaleString()} 件`
          }`,
          `老品折扣：${oldRaw?.oldDiscount == null ? '--' : formatPercent(oldRaw.oldDiscount)}`,
        ].join('<br/>');
      },
    },
    xAxis: {
      type: 'value',
      max: 100,
      axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%` },
      splitLine: { lineStyle: { color: '#eee7df' } },
    },
    yAxis: {
      type: 'category',
      axisLabel: { color: palette.slate, fontSize: 11 },
      data: series.map((item) => item.seasonLabel),
      axisTick: { show: false },
      axisLine: { show: false },
    },
    series: [
      {
        name: '新品',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 24,
        itemStyle: { borderRadius: [8, 0, 0, 8] },
        label: {
          show: true,
          position: 'insideLeft',
          color: '#fffdf8',
          fontWeight: 600,
          formatter: (params: any) => {
            const value = Number(params.value ?? 0);
            return value < 8 ? '' : formatPercentPoint(value);
          },
        },
        data: series.map((item) => ({
          value: Number(((isAmount ? item.newAmountRatio : item.newQtyRatio) * 100).toFixed(1)),
          raw: item,
        })),
      },
      {
        name: '老品',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 24,
        itemStyle: { borderRadius: [0, 8, 8, 0] },
        label: {
          show: true,
          position: 'insideRight',
          color: '#f7f3ef',
          fontWeight: 600,
          formatter: (params: any) => {
            const value = Number(params.value ?? 0);
            return value < 8 ? '' : formatPercentPoint(value);
          },
        },
        data: series.map((item) => ({
          value: Number(((isAmount ? item.oldAmountRatio : item.oldQtyRatio) * 100).toFixed(1)),
          raw: item,
        })),
      },
    ],
  };
};

const buildCategoryCompareOption = (
  data: SalesCategoryShareData,
  metric: 'amount' | 'quantity',
): EChartsOption => {
  const isAmount = metric === 'amount';
  const regionSeries = data.region;
  const storeSeries = data.store ?? [];
  const compareMode = data.compareMode === 'store_vs_region' && storeSeries.length > 0;
  const ratioKey: keyof CategorySharePoint = isAmount ? 'amountRatio' : 'quantityRatio';
  const valueKey: keyof CategorySharePoint = isAmount ? 'salesAmount' : 'salesQuantity';
  const yoyRatioKey: keyof CategorySharePoint = isAmount ? 'yoyAmountRatioDelta' : 'yoyQuantityRatioDelta';
  const regionColor = isAmount ? '#d8b49a' : '#b8ccc1';
  const connectorColor = '#d9d2c8';
  const storeColor = isAmount ? palette.amber : palette.moss;

  if (!compareMode) {
    return buildRegionCategoryBarOption(regionSeries, metric);
  }

  const regionValueByCategory = new Map(
    regionSeries.map((item) => [item.categoryName, Number((Number(item[ratioKey]) * 100).toFixed(2))]),
  );
  const topDeltaCategorySet = new Set(
    regionSeries
      .map((item, index) => {
        const regionValue = regionValueByCategory.get(item.categoryName) ?? 0;
        const storeValue = Number((Number((storeSeries[index]?.[ratioKey] ?? 0)) * 100).toFixed(2));
        return {
          categoryName: item.categoryName,
          delta: storeValue - regionValue,
        };
      })
      .sort((left, right) => Math.abs(right.delta) - Math.abs(left.delta))
      .slice(0, 3)
      .map((item) => item.categoryName),
  );

  return {
    color: [regionColor, storeColor],
    grid: { left: 96, right: 88, top: 56, bottom: 24 },
    legend: {
      top: 6,
      itemWidth: 14,
      itemHeight: 8,
      textStyle: { color: palette.slate, fontSize: 11 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'line',
        lineStyle: { color: '#e8ddd2', type: 'dashed' },
      },
      formatter: (params: any) => {
        if (!Array.isArray(params) || params.length === 0) return '';
        const regionParam = params.find((item) => item.seriesName === '大区');
        const storeParam = params.find((item) => item.seriesName === '门店');
        const regionRaw = regionParam?.data?.raw;
        const storeRaw = storeParam?.data?.raw;
        const regionValue = Number(regionParam?.value?.[0] ?? regionParam?.value ?? 0);
        const storeValue = Number(storeParam?.value?.[0] ?? storeParam?.value ?? 0);

        return [
          regionParam?.axisValue ?? '',
          `大区${isAmount ? '销售额' : '销售件数'}：${
            isAmount
              ? formatCurrency(Number(regionRaw?.[valueKey] ?? 0))
              : `${Number(regionRaw?.[valueKey] ?? 0).toLocaleString()} 件`
          }`,
          `大区占比：${formatPercentPoint(regionValue)}`,
          `大区同比(占比)：${formatDeltaPoint((regionRaw?.[yoyRatioKey] as number | null | undefined) ?? null)}`,
          `门店${isAmount ? '销售额' : '销售件数'}：${
            isAmount
              ? formatCurrency(Number(storeRaw?.[valueKey] ?? 0))
              : `${Number(storeRaw?.[valueKey] ?? 0).toLocaleString()} 件`
          }`,
          `门店占比：${formatPercentPoint(storeValue)}`,
          `门店同比(占比)：${formatDeltaPoint((storeRaw?.[yoyRatioKey] as number | null | undefined) ?? null)}`,
          `结构差异：${formatDeltaPercent(storeValue - regionValue)}`,
        ].join('<br/>');
      },
    },
    xAxis: {
      type: 'value',
      max: 100,
      axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%` },
      splitLine: { lineStyle: { color: '#f3ede6' } },
    },
    yAxis: {
      type: 'category',
      axisLabel: { color: palette.slate, fontSize: 11 },
      data: regionSeries.map((item) => item.categoryName),
      axisTick: { show: false },
      axisLine: { show: false },
    },
    series: [
      {
        name: '差异连接',
        type: 'custom',
        silent: true,
        z: 1,
        tooltip: { show: false },
        renderItem: (_params: any, api: any) => {
          const regionValue = api.value(0);
          const storeValue = api.value(1);
          const categoryIndex = api.value(2);
          const start = api.coord([regionValue, categoryIndex]);
          const end = api.coord([storeValue, categoryIndex]);
          return {
            type: 'line',
            shape: {
              x1: start[0],
              y1: start[1],
              x2: end[0],
              y2: end[1],
            },
            style: {
              stroke: connectorColor,
              lineWidth: 3,
            },
          };
        },
        data: regionSeries.map((item, index) => ({
          value: [
            regionValueByCategory.get(item.categoryName) ?? 0,
            Number((Number((storeSeries[index]?.[ratioKey] ?? 0)) * 100).toFixed(2)),
            index,
          ],
        })),
      },
      {
        name: '大区',
        type: 'scatter',
        z: 2,
        symbolSize: 10,
        itemStyle: {
          color: regionColor,
          borderColor: '#ffffff',
          borderWidth: 2,
        },
        data: regionSeries.map((item, index) => ({
          value: [regionValueByCategory.get(item.categoryName) ?? 0, index],
          raw: item,
        })),
      },
      {
        name: '门店',
        type: 'scatter',
        z: 3,
        symbolSize: 14,
        itemStyle: {
          color: storeColor,
          borderColor: '#ffffff',
          borderWidth: 2,
          shadowBlur: 10,
          shadowColor: isAmount ? 'rgba(201,109,52,0.20)' : 'rgba(63,108,84,0.22)',
        },
        label: {
          show: true,
          position: 'right',
          distance: 8,
          color: palette.ink,
          formatter: (params: any) => {
            const raw = params.data?.raw as CategorySharePoint | undefined;
            const value = Number(params.value?.[0] ?? 0);
            const base = formatPercentPoint(value);
            if (!raw || !topDeltaCategorySet.has(raw.categoryName)) return base;
            const regionValue = regionValueByCategory.get(raw.categoryName) ?? 0;
            const yoyDelta = raw[yoyRatioKey] as number | null | undefined;
            return `${base}  ${formatDeltaPercent(value - regionValue)}  同比${formatDeltaPoint(yoyDelta ?? null)}`;
          },
        },
        data: storeSeries.map((item, index) => ({
          value: [Number((Number(item[ratioKey]) * 100).toFixed(2)), index],
          raw: item,
        })),
      },
    ],
  };
};

const buildSkuScatterOption = (series: SkuEfficiencyPoint[]): EChartsOption => ({
  color: [palette.moss],
  grid: { left: 52, right: 36, top: 44, bottom: 44 },
  tooltip: {
    trigger: 'item',
    formatter: (params: any) => {
      const [inventoryDepth, contribution, selloutRate, productName, productId, labelType] = params.data;
      const labelMap: Record<string, string> = {
        high_efficiency: '高效率SKU',
        high_stock_low_sales: '高库存低销售',
        high_sales_low_stock: '高销售低库存',
        balanced: '结构均衡',
      };
      return [
        `${productName}（${productId}）`,
        `库存深度：${inventoryDepth.toFixed(1)} 件/SKU`,
        `销售贡献率：${contribution.toFixed(2)}%`,
        `售罄率：${selloutRate.toFixed(1)}%`,
        `标签：${labelMap[labelType]}`,
      ].join('<br/>');
    },
  },
  xAxis: {
    type: 'value',
    name: '库存深度',
    nameLocation: 'middle',
    nameGap: 30,
    axisLabel: { color: palette.slate },
    splitLine: { lineStyle: { color: '#eee7df' } },
  },
  yAxis: {
    type: 'value',
    name: '销售贡献率',
    nameLocation: 'middle',
    nameGap: 42,
    axisLabel: { color: palette.slate, formatter: (value: number) => `${value}%` },
    splitLine: { lineStyle: { color: '#eee7df' } },
  },
  series: [
    {
      type: 'scatter',
      symbolSize: (value: number[]) => Math.max(14, Math.min(34, value[2] / 3)),
      itemStyle: {
        color: (params: any) => {
          const tag = params.data[5];
          if (tag === 'high_efficiency') return '#2f7d58';
          if (tag === 'high_stock_low_sales') return '#c96d34';
          if (tag === 'high_sales_low_stock') return '#3f6c96';
          return '#90806d';
        },
        opacity: 0.86,
      },
      data: series.map((item) => [
        Number(item.inventoryDepth.toFixed(1)),
        Number((item.salesContributionRate * 100).toFixed(2)),
        Number((item.selloutRate * 100).toFixed(1)),
        item.productName,
        item.productId,
        item.labelType,
      ]),
    },
  ],
});

const buildLifecycleSalesOption = (series: LifecyclePoint[]): EChartsOption => ({
  color: [palette.amber],
  grid: { left: 46, right: 24, top: 36, bottom: 40 },
  tooltip: {
    trigger: 'axis',
  },
  xAxis: {
    type: 'category',
    data: series.map((item) => item.lifeWeek),
    axisLine: { lineStyle: { color: palette.line } },
    axisLabel: { color: palette.slate },
  },
  yAxis: {
    type: 'value',
    axisLabel: { color: palette.slate, formatter: (value: number) => `${Math.round(value / 1000)}k` },
    splitLine: { lineStyle: { color: '#eee7df' } },
  },
  series: [
    {
      type: 'line',
      smooth: true,
      symbolSize: 7,
      areaStyle: {
        color: 'rgba(201,109,52,0.16)',
      },
      lineStyle: { width: 3 },
      data: series.map((item) => Math.round(item.salesAmount)),
      markArea: {
        itemStyle: { color: 'rgba(53,79,82,0.05)' },
        data: [
          [{ xAxis: 0 }, { xAxis: 4 }],
          [{ xAxis: 4 }, { xAxis: 8 }],
          [{ xAxis: 8 }, { xAxis: 16 }],
        ],
      },
    },
  ],
});

const buildLifecycleInventoryOption = (series: LifecyclePoint[]): EChartsOption => ({
  color: [palette.moss],
  grid: { left: 46, right: 24, top: 36, bottom: 40 },
  tooltip: {
    trigger: 'axis',
  },
  xAxis: {
    type: 'category',
    data: series.map((item) => item.label),
    axisLine: { lineStyle: { color: palette.line } },
    axisLabel: { color: palette.slate, rotate: 24 },
  },
  yAxis: {
    type: 'value',
    axisLabel: { color: palette.slate, formatter: (value: number) => `${Math.round(value)} 件` },
    splitLine: { lineStyle: { color: '#eee7df' } },
  },
  series: [
    {
      type: 'line',
      smooth: true,
      symbolSize: 7,
      lineStyle: { width: 3 },
      areaStyle: {
        color: 'rgba(63,108,84,0.12)',
      },
      data: series.map((item) => item.inventoryQty),
    },
  ],
});

interface SectionHeaderProps {
  index: string;
  title: string;
  description: string;
  badge?: string;
  rightContent?: ReactNode;
}

const SectionHeader = ({ index, title, description, badge, rightContent }: SectionHeaderProps) => (
  <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-stone-500">{index}</p>
      <h2 className="mt-1.5 text-[1.65rem] font-semibold text-stone-950">{title}</h2>
      <p className="mt-1 max-w-3xl text-[13px] leading-5 text-stone-600">{description}</p>
    </div>
    {rightContent ? rightContent : badge ? (
      <div className="inline-flex rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs text-stone-600 shadow-sm">
        {badge}
      </div>
    ) : null}
  </div>
);

const InsightPanel = ({
  eyebrow,
  title,
  items,
}: {
  eyebrow: string;
  title: string;
  items: string[];
}) => (
  <div className="rounded-[26px] border border-stone-200 bg-white p-4 shadow-[0_14px_32px_rgba(41,37,36,0.08)]">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">{eyebrow}</p>
    <h3 className="mt-1.5 text-lg font-semibold text-stone-900">{title}</h3>
    <div className="mt-4 space-y-2.5">
      {items.map((item) => (
        <div key={item} className="rounded-2xl bg-stone-50 px-3.5 py-3 text-[13px] leading-6 text-stone-700">
          {item}
        </div>
      ))}
    </div>
  </div>
);

const SalesSeasonCards = ({
  points,
  newOldPoints,
  view,
  newOldView,
  onViewChange,
}: {
  points: SalesSeasonPoint[];
  newOldPoints: SeasonNewOldSharePoint[];
  view: SalesSeasonView;
  newOldView: SeasonNewOldShareView;
  onViewChange: (nextView: SalesSeasonView) => void;
}) => (
  <div className="rounded-[28px] border border-stone-200 bg-white p-4 shadow-[0_12px_28px_rgba(41,37,36,0.08)]">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Season Mix</p>
        <h3 className="mt-1.5 text-lg font-semibold text-stone-900">季节销售结构</h3>
        <p className="mt-1 text-[13px] leading-5 text-stone-600">支持占比与销售额双视角切换，折扣同步展示。</p>
      </div>
      <div className="inline-flex rounded-full border border-stone-200 bg-stone-50 p-1">
        <button
          onClick={() => onViewChange('share')}
          className={[
            'rounded-full px-3 py-1.5 text-xs font-semibold transition',
            view === 'share' ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:bg-white',
          ].join(' ')}
        >
          占比视角
        </button>
        <button
          onClick={() => onViewChange('amount')}
          className={[
            'rounded-full px-3 py-1.5 text-xs font-semibold transition',
            view === 'amount' ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:bg-white',
          ].join(' ')}
        >
          销售额视角
        </button>
      </div>
    </div>

    <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      {points.map((point) => {
        const theme = seasonCardThemeMap[point.seasonKey];
        const seasonNewOldPoint = newOldPoints.find((item) => item.seasonKey === point.seasonKey);
        const primaryValue = view === 'share' ? formatPercent(point.shareRatio) : `${Math.round(point.salesAmount).toLocaleString()} 元`;
        const secondaryLabel = view === 'share' ? `销售额 ${formatCurrency(point.salesAmount)}` : `销售占比 ${formatPercent(point.shareRatio)}`;
        const wowPrimary = view === 'share' ? formatDeltaPoint(point.wowShareDelta) : formatDeltaRate(point.wowSalesDelta);
        const yoyPrimary = view === 'share' ? formatDeltaPoint(point.yoyShareDelta) : formatDeltaRate(point.yoySalesDelta);
        const wowSecondary = view === 'share' ? `销售额 ${formatDeltaRate(point.wowSalesDelta)}` : `占比 ${formatDeltaPoint(point.wowShareDelta)}`;
        const yoySecondary = view === 'share' ? `销售额 ${formatDeltaRate(point.yoySalesDelta)}` : `占比 ${formatDeltaPoint(point.yoyShareDelta)}`;
        const discountText = point.salesAmount > 0 ? formatPercent(point.avgDiscount) : '--';
        const newRatio = newOldView === 'amount' ? seasonNewOldPoint?.newAmountRatio ?? 0 : seasonNewOldPoint?.newQtyRatio ?? 0;
        const oldRatio = newOldView === 'amount' ? seasonNewOldPoint?.oldAmountRatio ?? 0 : seasonNewOldPoint?.oldQtyRatio ?? 0;
        const newValue =
          newOldView === 'amount'
            ? formatCurrency(seasonNewOldPoint?.newAmount ?? 0)
            : `${Math.round(seasonNewOldPoint?.newQty ?? 0).toLocaleString()} 件`;
        const oldValue =
          newOldView === 'amount'
            ? formatCurrency(seasonNewOldPoint?.oldAmount ?? 0)
            : `${Math.round(seasonNewOldPoint?.oldQty ?? 0).toLocaleString()} 件`;
        const newDiscountText = seasonNewOldPoint?.newDiscount == null ? '--' : formatPercent(seasonNewOldPoint.newDiscount);
        const oldDiscountText = seasonNewOldPoint?.oldDiscount == null ? '--' : formatPercent(seasonNewOldPoint.oldDiscount);

        return (
          <article key={point.seasonKey} className={`rounded-[22px] border px-4 py-4 ${theme.panel}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">{point.seasonLabel}</p>
                <div className={`mt-3 font-['Iowan_Old_Style','Georgia',serif] text-[1.9rem] leading-none ${theme.accent}`}>
                  {primaryValue}
                </div>
                <p className="mt-2 text-[12px] leading-5 text-stone-600">{secondaryLabel}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${theme.pill}`}>折扣 {discountText}</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/80 px-3 py-3">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500">环比</div>
                <div className={`mt-1.5 text-sm font-semibold ${getDeltaToneClass(view === 'share' ? point.wowShareDelta : point.wowSalesDelta)}`}>
                  {wowPrimary}
                </div>
                <p className="mt-1 text-[11px] leading-4 text-stone-500">{wowSecondary}</p>
              </div>
              <div className="rounded-2xl bg-white/80 px-3 py-3">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500">同比</div>
                <div className={`mt-1.5 text-sm font-semibold ${getDeltaToneClass(view === 'share' ? point.yoyShareDelta : point.yoySalesDelta)}`}>
                  {yoyPrimary}
                </div>
                <p className="mt-1 text-[11px] leading-4 text-stone-500">{yoySecondary}</p>
              </div>
            </div>

            <div className="mt-3 border-t border-white/80 pt-3">
              <div className="flex items-center justify-between gap-3 text-[11px] text-stone-600">
                <span>{newOldView === 'amount' ? '新老品按销售额口径' : '新老品按销售件数口径'}</span>
                <span>销量 {point.salesQuantity.toLocaleString()} 件</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/80">
                <div className="flex h-full w-full overflow-hidden rounded-full">
                  <div className="bg-emerald-500/80" style={{ width: `${(newRatio * 100).toFixed(1)}%` }} />
                  <div className="bg-stone-300/90" style={{ width: `${(oldRatio * 100).toFixed(1)}%` }} />
                </div>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-white/80 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">新品</span>
                    <span className="text-[11px] font-semibold text-emerald-800">{formatPercent(newRatio)}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-4 text-stone-600">{newValue}</p>
                  <p className="mt-1 text-[10px] leading-4 text-emerald-700">折扣 {newDiscountText}</p>
                </div>
                <div className="rounded-2xl bg-white/80 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-600">老品</span>
                    <span className="text-[11px] font-semibold text-stone-800">{formatPercent(oldRatio)}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-4 text-stone-600">{oldValue}</p>
                  <p className="mt-1 text-[10px] leading-4 text-stone-500">折扣 {oldDiscountText}</p>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  </div>
);

function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inventoryNaturalYear = useMemo(() => new Date().getFullYear(), []);
  const [dataRevision, setDataRevision] = useState(() => getRealDataRevision());
  const [dataSourceInfo, setDataSourceInfo] = useState<WorkbookDataSourceInfo>(() => getWorkbookDataSourceInfo());
  const [dataImportMessage, setDataImportMessage] = useState('支持直接上传 1 个包含销售、库存、门店 3 个 sheet 的 .xlsx 文件。');
  const [dataImportTone, setDataImportTone] = useState<'neutral' | 'success' | 'error'>('neutral');
  const [isImportingWorkbook, setIsImportingWorkbook] = useState(false);
  const [isHydratingWorkbook, setIsHydratingWorkbook] = useState(true);
  const baseFilterOptions = useMemo(() => getDashboardFilterOptions(), [dataRevision]);
  const periodValues = useMemo(() => baseFilterOptions.periods.map((item) => item.value), [baseFilterOptions.periods]);
  const [filters, setFilters] = useState<DashboardFilters>(() => createDefaultDashboardFilters());
  const [lifecycleInput, setLifecycleInput] = useState('');
  const [lifecycleTarget, setLifecycleTarget] = useState('');
  const [lifecycleScopeMode, setLifecycleScopeMode] = useState<LifecycleScopeMode>('scoped');
  const [lifecycleHint, setLifecycleHint] = useState('');
  const [salesSeasonView, setSalesSeasonView] = useState<SalesSeasonView>('share');
  const [seasonNewOldShareView, setSeasonNewOldShareView] = useState<SeasonNewOldShareView>('amount');

  const syncDataSourceState = (nextInfo?: WorkbookDataSourceInfo) => {
    setDataRevision(getRealDataRevision());
    setDataSourceInfo(nextInfo ?? getWorkbookDataSourceInfo());
  };

  const resetInteractiveState = () => {
    setLifecycleInput('');
    setLifecycleTarget('');
    setLifecycleScopeMode('scoped');
    setLifecycleHint('');
  };

  const safeFilters = useMemo(() => normalizeFilters(filters, periodValues), [filters, periodValues]);
  const dashboardData = useMemo(
    () =>
      getDashboardData(safeFilters, {
        targetId: lifecycleTarget,
        scopeMode: lifecycleScopeMode,
      }),
    [safeFilters, lifecycleTarget, lifecycleScopeMode, dataRevision],
  );
  const activeLifecycleOptions = useMemo(
    () =>
      lifecycleScopeMode === 'global'
        ? dashboardData.lifecycleSelector.globalOptions
        : dashboardData.lifecycleSelector.scopedOptions,
    [dashboardData.lifecycleSelector.globalOptions, dashboardData.lifecycleSelector.scopedOptions, lifecycleScopeMode],
  );

  const salesTrendOption = useMemo(() => buildSalesTrendOption(dashboardData.weeklyTrend), [dashboardData.weeklyTrend]);
  const seasonShareOption = useMemo(
    () => buildSeasonShareOption(dashboardData.seasonShare, dashboardData.seasonInventoryNewOldShare),
    [dashboardData.seasonShare, dashboardData.seasonInventoryNewOldShare],
  );
  const seasonInventoryNewOldOption = useMemo(
    () => buildSeasonInventoryNewOldOption(dashboardData.seasonInventoryNewOldShare),
    [dashboardData.seasonInventoryNewOldShare],
  );
  const categoryAmountShareOption = useMemo(
    () => buildCategoryCompareOption(dashboardData.salesCategoryShare, 'amount'),
    [dashboardData.salesCategoryShare],
  );
  const categoryQuantityShareOption = useMemo(
    () => buildCategoryCompareOption(dashboardData.salesCategoryShare, 'quantity'),
    [dashboardData.salesCategoryShare],
  );
  const skuScatterOption = useMemo(() => buildSkuScatterOption(dashboardData.skuEfficiency), [dashboardData.skuEfficiency]);
  const lifecycleSalesOption = useMemo(() => buildLifecycleSalesOption(dashboardData.lifecycleSales), [dashboardData.lifecycleSales]);
  const lifecycleInventoryOption = useMemo(() => buildLifecycleInventoryOption(dashboardData.lifecycleInventory), [dashboardData.lifecycleInventory]);
  const seasonNewOldShareOption = useMemo(
    () => buildSeasonNewOldShareOption(dashboardData.seasonNewOldShare, seasonNewOldShareView),
    [dashboardData.seasonNewOldShare, seasonNewOldShareView],
  );

  const alertSummary = useMemo(() => {
    const actual = dashboardData.alerts.filter((item) => item.source === 'actual').length;
    const estimated = dashboardData.alerts.filter((item) => item.source === 'estimated').length;
    const pending = dashboardData.alerts.filter((item) => item.source === 'pending').length;
    return { actual, estimated, pending };
  }, [dashboardData.alerts]);
  const salesCategoryCompareMode = dashboardData.salesCategoryShare.compareMode === 'store_vs_region';
  const salesCategoryCompareLabel = salesCategoryCompareMode
    ? `当前门店：${dashboardData.salesCategoryShare.storeName} · 所属大区：${dashboardData.salesCategoryShare.regionName} · 展示 Top10 品类 + 其他`
    : '当前展示为大区口径；选择单店后可查看门店与大区的 Top10 品类结构差异，并支持同比观察。';
  const importTemplateHref = useMemo(() => getImportTemplateHref(), []);
  const dataImportMessageClass =
    dataImportTone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : dataImportTone === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-stone-200 bg-stone-50 text-stone-600';

  const handleFiltersChange = (nextFilters: DashboardFilters) => {
    setFilters(normalizeFilters(nextFilters, periodValues));
  };

  const handleQuickRange = (weeks: number | 'all') => {
    if (weeks === 'all') {
      handleFiltersChange({
        ...safeFilters,
        startPeriod: periodValues[0],
        endPeriod: periodValues[periodValues.length - 1],
      });
      return;
    }

    const endIndex = periodValues.indexOf(safeFilters.endPeriod);
    const resolvedEndIndex = endIndex === -1 ? periodValues.length - 1 : endIndex;
    const startIndex = Math.max(0, resolvedEndIndex - weeks + 1);
    handleFiltersChange({
      ...safeFilters,
      startPeriod: periodValues[startIndex],
      endPeriod: periodValues[resolvedEndIndex],
    });
  };

  const handleReset = () => {
    setFilters(createDefaultDashboardFilters());
  };

  const handleLifecycleScopeChange = (nextScopeMode: LifecycleScopeMode) => {
    setLifecycleScopeMode(nextScopeMode);
    setLifecycleHint('');
  };

  const handleTopProductSelect = (productId: string) => {
    if (!productId) return;
    setLifecycleTarget(productId);
    setLifecycleInput(productId);
    setLifecycleHint('');
  };

  const handleOpenWorkbookPicker = () => {
    fileInputRef.current?.click();
  };

  const handleRestoreDefaultData = async () => {
    setDataImportTone('neutral');
    setDataImportMessage('正在恢复默认内置数据...');

    try {
      const sourceInfo = await restoreDefaultWorkbookData();
      resetDashboardCaches();
      resetInteractiveState();
      setFilters(createDefaultDashboardFilters());
      syncDataSourceState(sourceInfo);
      setDataImportTone('success');
      setDataImportMessage('已恢复默认内置数据。');
    } catch (error) {
      setDataImportTone('error');
      setDataImportMessage(error instanceof Error ? error.message : '恢复默认数据失败，请稍后重试。');
    }
  };

  const handleWorkbookImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImportingWorkbook(true);
    setDataImportTone('neutral');
    setDataImportMessage(`正在导入 ${file.name} ...`);

    try {
      const payload = await parseImportedWorkbookFile(file);
      const sourceInfo = await persistImportedWorkbookData(payload);
      resetDashboardCaches();
      resetInteractiveState();
      setFilters(createDefaultDashboardFilters());
      syncDataSourceState(sourceInfo);
      setDataImportTone('success');
      setDataImportMessage(
        `已导入 3 个 sheet，销售 ${payload.summary.salesRows.toLocaleString()} 行，库存 ${payload.summary.inventoryRows.toLocaleString()} 行，门店 ${payload.summary.storeRows.toLocaleString()} 行。`,
      );
    } catch (error) {
      setDataImportTone('error');
      setDataImportMessage(error instanceof Error ? error.message : '导入失败，请检查 Excel 格式后重试。');
    } finally {
      setIsImportingWorkbook(false);
      event.target.value = '';
    }
  };

  useEffect(() => {
    let isCancelled = false;

    const hydrateWorkbook = async () => {
      try {
        const sourceInfo = await hydrateImportedWorkbookData();
        if (isCancelled) return;

        resetDashboardCaches();
        resetInteractiveState();
        setFilters(createDefaultDashboardFilters());
        syncDataSourceState(sourceInfo);

        if (sourceInfo.mode === 'imported') {
          setDataImportTone('success');
          setDataImportMessage(`已载入最近一次导入数据：${sourceInfo.workbook}`);
        }
      } catch (error) {
        if (isCancelled) return;
        resetDashboardCaches();
        syncDataSourceState();
        setDataImportTone('error');
        setDataImportMessage(error instanceof Error ? error.message : '读取本机最近导入的数据失败，已回退默认数据。');
      } finally {
        if (!isCancelled) {
          setIsHydratingWorkbook(false);
        }
      }
    };

    void hydrateWorkbook();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    const selectedId = dashboardData.lifecycleSelector.selectedProductId;
    if (!selectedId) return;

    const targetExists = activeLifecycleOptions.some((item) => item.value === lifecycleTarget);
    if (!targetExists) {
      setLifecycleTarget(selectedId);
      setLifecycleInput(selectedId);
      setLifecycleHint('');
      return;
    }

    if (!lifecycleInput) {
      setLifecycleInput(selectedId);
    }
  }, [activeLifecycleOptions, dashboardData.lifecycleSelector.selectedProductId, lifecycleInput, lifecycleTarget]);

  const commitLifecycleTarget = () => {
    const keyword = lifecycleInput.trim().toLowerCase();
    if (!keyword) {
      const selectedId = dashboardData.lifecycleSelector.selectedProductId;
      setLifecycleTarget(selectedId);
      setLifecycleInput(selectedId);
      setLifecycleHint('');
      return;
    }

    const matched = activeLifecycleOptions.find(
      (item) =>
        item.value.toLowerCase() === keyword ||
        item.label.toLowerCase().includes(keyword) ||
        (item.meta ?? '').toLowerCase().includes(keyword),
    );

    if (matched) {
      setLifecycleTarget(matched.value);
      setLifecycleInput(matched.value);
      setLifecycleHint('');
      return;
    }

    setLifecycleHint(
      lifecycleScopeMode === 'scoped'
        ? '当前筛选范围未匹配到该款色，可切换到“全库可搜”后再查询。'
        : '全库未匹配到该款色，已保留当前有效款色。',
    );
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f4efe7] text-stone-900">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(201,109,52,0.13),_transparent_24%),radial-gradient(circle_at_85%_10%,_rgba(63,108,84,0.10),_transparent_18%),linear-gradient(180deg,_rgba(255,255,255,0.40),_rgba(244,239,231,0.96))]" />
      <main className="relative mx-auto max-w-[1520px] px-4 py-5 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-[36px] border border-stone-200/80 bg-[linear-gradient(135deg,_rgba(255,250,244,0.96),_rgba(255,255,255,0.9))] px-6 py-7 shadow-[0_22px_55px_rgba(41,37,36,0.10)]">
          <div className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold tracking-[0.18em] text-stone-50">
                  商品运营驾驶舱
                </span>
                <span className="rounded-full bg-amber-100 px-4 py-2 text-xs font-semibold text-amber-900">
                  最新观察周：{dashboardData.latestPeriodLabel}
                </span>
              </div>
              <h1 className="mt-4 font-['Iowan_Old_Style','Georgia',serif] text-4xl leading-tight text-stone-950 sm:text-[3.4rem]">
                服装零售商品分析看板
              </h1>
              <p className="mt-4 max-w-4xl text-base leading-7 text-stone-600">
                聚焦商品运营团队日常最常用的 5 类问题：卖得怎么样、库存是否健康、SKU 结构是否合理、生命周期走到哪里、哪些风险需要马上处理。
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-[26px] bg-stone-950 px-5 py-4 text-stone-50">
                  <div className="text-xs tracking-[0.16em] text-stone-300">当前筛选范围</div>
                  <div className="mt-2 text-sm leading-6">{dashboardData.filtersAppliedLabel}</div>
                </div>
                <div className="rounded-[26px] bg-amber-50 px-5 py-4 text-amber-950">
                  <div className="text-xs tracking-[0.16em] text-amber-700">核心结论 01</div>
                  <div className="mt-2 text-sm leading-6">TOP 榜单、生命周期已统一切到款色口径，运营判断更直接。</div>
                </div>
                <div className="rounded-[26px] bg-emerald-50 px-5 py-4 text-emerald-950">
                  <div className="text-xs tracking-[0.16em] text-emerald-700">核心结论 02</div>
                  <div className="mt-2 text-sm leading-6">生命周期剩余周数已经加入季节剩余窗口约束，结果更符合商品节奏。</div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
              <article className="rounded-[28px] border border-stone-200 bg-white/90 px-5 py-5">
                <p className="text-sm font-medium text-stone-500">数据状态</p>
                <div className="mt-3 text-3xl font-semibold text-stone-950">真实数据</div>
                <p className="mt-2 text-sm leading-6 text-stone-600">{dashboardData.inventorySnapshotLabel}</p>
              </article>
              <article className="rounded-[28px] border border-stone-200 bg-white/90 px-5 py-5">
                <p className="text-sm font-medium text-stone-500">高优先级预警</p>
                <div className="mt-3 text-3xl font-semibold text-stone-950">{alertSummary.actual}</div>
                <p className="mt-2 text-sm leading-6 text-stone-600">已接入库存周转、滞销、断码、畅销缺货四类风险。</p>
              </article>
              <article className="rounded-[28px] border border-stone-200 bg-white/90 px-5 py-5">
                <p className="text-sm font-medium text-stone-500">待补数据</p>
                <div className="mt-3 text-3xl font-semibold text-stone-950">{dashboardData.dataNeeds.length}</div>
                <p className="mt-2 text-sm leading-6 text-stone-600">主要集中在周库存轨迹和更细粒度的补货策略阈值。</p>
              </article>
            </div>
          </div>
        </header>

        <input ref={fileInputRef} type="file" accept=".xlsx" className="hidden" onChange={handleWorkbookImport} />

        <section className="mt-4 rounded-[28px] border border-stone-200/80 bg-white/90 px-5 py-4 shadow-[0_14px_30px_rgba(41,37,36,0.06)]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Data Refresh</p>
                <h2 className="mt-1 text-xl font-semibold text-stone-950">Excel 直传更新</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-stone-50 px-4 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">当前数据来源</div>
                  <div className="mt-1.5 text-sm font-semibold text-stone-900">
                    {dataSourceInfo.mode === 'imported' ? '最近导入数据' : '默认内置数据'}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-stone-500">{dataSourceInfo.workbook}</p>
                </div>
                <div className="rounded-2xl bg-stone-50 px-4 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">最近导入时间</div>
                  <div className="mt-1.5 text-sm font-semibold text-stone-900">
                    {dataSourceInfo.mode === 'imported' ? formatDateTime(dataSourceInfo.importedAt) : '--'}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-stone-500">同一台电脑会自动记住最近一次导入。</p>
                </div>
                <div className="rounded-2xl bg-stone-50 px-4 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">使用说明</div>
                  <div className="mt-1.5 text-sm font-semibold text-stone-900">固定 3 个 sheet</div>
                  <p className="mt-1 text-xs leading-5 text-stone-500">默认按顺序读取：销售数据、库存数据、门店信息数据。</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-stretch gap-3 lg:min-w-[320px] lg:max-w-[360px]">
              <button
                type="button"
                onClick={handleOpenWorkbookPicker}
                disabled={isImportingWorkbook || isHydratingWorkbook}
                className="rounded-full bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                {isImportingWorkbook ? '正在导入 Excel...' : '导入 Excel'}
              </button>
              <a
                href={importTemplateHref}
                download={IMPORT_TEMPLATE_NAME}
                className="rounded-full border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-900 transition hover:border-amber-300 hover:bg-amber-100"
              >
                下载导入模板
              </a>
              <button
                type="button"
                onClick={handleRestoreDefaultData}
                disabled={isImportingWorkbook || isHydratingWorkbook || dataSourceInfo.mode === 'default'}
                className="rounded-full border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 disabled:cursor-not-allowed disabled:text-stone-400"
              >
                恢复默认数据
              </button>
              <div className={`rounded-2xl border px-4 py-3 text-sm leading-6 ${dataImportMessageClass}`}>
                {isHydratingWorkbook ? '正在读取本机最近一次导入的数据...' : dataImportMessage}
              </div>
            </div>
          </div>
          <div className="mt-4 rounded-[24px] border border-rose-100 bg-rose-50/70 px-4 py-3 text-sm leading-6 text-rose-800">
            不要把浏览器地址栏里的 <span className="font-semibold">file:///...</span> 本地地址直接发给别人。这个地址只在你的电脑上有效。
            推荐分享 <span className="font-semibold">公网链接</span>；如果对方不方便联网，再发
            <span className="font-semibold">离线压缩包</span>。
          </div>
          <div className="mt-4 grid gap-3 xl:grid-cols-2">
            <article className="rounded-[24px] border border-emerald-100 bg-emerald-50/70 px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Online Sharing</p>
                  <h3 className="mt-1 text-base font-semibold text-stone-950">推荐：公网链接分享</h3>
                </div>
                <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                  任何电脑可直接打开
                </span>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-white/80 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">你怎么发</p>
                  <ul className="mt-2 space-y-1.5 text-sm leading-6 text-stone-700">
                    <li>把项目发布到 Vercel，拿到 `https://...` 链接。</li>
                    <li>把这个公网链接直接发给别人。</li>
                    <li>数据更新后重新部署，链接可继续复用。</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-white/80 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">别人怎么用</p>
                  <ul className="mt-2 space-y-1.5 text-sm leading-6 text-stone-700">
                    <li>直接打开链接，不需要安装 Node 或运行命令。</li>
                    <li>如果要换自己的数据，点击“导入 Excel”即可。</li>
                    <li>导入的数据只保存在对方自己的浏览器本地。</li>
                  </ul>
                </div>
              </div>
            </article>

            <article className="rounded-[24px] border border-amber-100 bg-amber-50/70 px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">Offline Sharing</p>
                  <h3 className="mt-1 text-base font-semibold text-stone-950">备用：离线压缩包分享</h3>
                </div>
                <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-amber-800">
                  微信 / 邮件 / 内网都可发
                </span>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-white/80 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">你怎么发</p>
                  <ul className="mt-2 space-y-1.5 text-sm leading-6 text-stone-700">
                    <li>运行 `npm run package:delivery` 生成离线压缩包。</li>
                    <li>把 `delivery/商品分析看板-离线版.zip` 发给别人。</li>
                    <li>不要只发单独一个 HTML 文件。</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-white/80 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">别人怎么用</p>
                  <ul className="mt-2 space-y-1.5 text-sm leading-6 text-stone-700">
                    <li>先解压压缩包，再双击 `商品分析看板-离线版.html`。</li>
                    <li>保持 HTML、JS、CSS、模板文件在同一目录。</li>
                    <li>同样可以导入自己的 Excel，本机浏览器会记住最近一次导入。</li>
                  </ul>
                </div>
              </div>
            </article>
          </div>
        </section>

        <div className="mt-6">
          <DashboardFiltersPanel
            filters={safeFilters}
            options={dashboardData.filterOptions}
            onChange={handleFiltersChange}
            onQuickRange={handleQuickRange}
            onReset={handleReset}
          />
        </div>

        <section className="mt-6">
          <SectionHeader
            index="Module 01"
            title="销售表现"
            description="先看销售节奏，再锁定头部款色，适合汇报时快速讲清表现与重点对象。"
            badge="销售额 / 销量 / 环比 / 同比 / 单店产出"
          />
          <MetricGrid metrics={dashboardData.salesKpis} />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <Chart title="周销售趋势与增长率" option={salesTrendOption} height="352px" />
              <SalesSeasonCards
                points={dashboardData.salesSeasonShare}
                newOldPoints={dashboardData.seasonNewOldShare}
                view={salesSeasonView}
                newOldView={seasonNewOldShareView}
                onViewChange={setSalesSeasonView}
              />
              <div className="rounded-[24px] border border-stone-200 bg-white px-4 py-3 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">New vs Carryover</p>
                    <p className="mt-1 text-sm leading-6 text-stone-700">
                      新品定义：styleYear = salesYear；老品定义：styleYear &lt; salesYear（异常年份归老品）。
                    </p>
                  </div>
                  <div className="inline-flex rounded-full border border-stone-200 bg-stone-50 p-1">
                    <button
                      onClick={() => setSeasonNewOldShareView('amount')}
                      className={[
                        'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                        seasonNewOldShareView === 'amount' ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:bg-white',
                      ].join(' ')}
                    >
                      销售额占比
                    </button>
                    <button
                      onClick={() => setSeasonNewOldShareView('quantity')}
                      className={[
                        'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                        seasonNewOldShareView === 'quantity' ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:bg-white',
                      ].join(' ')}
                    >
                      销售件数占比
                    </button>
                  </div>
                </div>
              </div>
              <Chart
                title={seasonNewOldShareView === 'amount' ? '季节新老品占比（销售额口径）' : '季节新老品占比（销售件数口径）'}
                option={seasonNewOldShareOption}
                height="280px"
              />
            </div>
            <TopProductsTable
              rows={dashboardData.topProducts}
              selectedProductId={dashboardData.lifecycleSelector.selectedProductId}
              onSelect={handleTopProductSelect}
            />
          </div>
          <div className="mt-4 rounded-[24px] border border-stone-200 bg-white px-4 py-3 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Category Compare</p>
                <p className="mt-1 text-sm leading-6 text-stone-700">{salesCategoryCompareLabel}</p>
              </div>
              {salesCategoryCompareMode ? (
                <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-600">
                  圆点越靠右占比越高，两点距离越大表示门店与大区差异越明显
                </span>
              ) : null}
            </div>
          </div>
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            <Chart
              title={salesCategoryCompareMode ? '门店 vs 大区 品类销售额结构（含同比）' : '大区品类销售额占比（含同比）'}
              option={categoryAmountShareOption}
              height="340px"
            />
            <Chart
              title={salesCategoryCompareMode ? '门店 vs 大区 品类销售件数结构（含同比）' : '大区品类销售件数占比（含同比）'}
              option={categoryQuantityShareOption}
              height="340px"
            />
          </div>
        </section>

        <section className="mt-7">
          <SectionHeader
            index="Module 02"
            title="库存结构"
            description="聚焦库存健康与季节结构，方便汇报时快速判断库存是否失衡。"
            badge="库存金额 / 库存件数 / 周转 / 动销 / 不良库存"
          />
          <MetricGrid metrics={dashboardData.inventoryKpis} />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[0.92fr_1.08fr]">
            <Chart title="季节库存结构（含平均折扣）" option={seasonShareOption} height="300px" />
            <Chart title="季节新老货结构（库存金额口径）" option={seasonInventoryNewOldOption} height="300px" />
          </div>
          <div className="mt-4 rounded-[24px] border border-stone-200 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Inventory Notes</p>
            <div className="mt-3 grid gap-2 text-[13px] leading-5 text-stone-600 md:grid-cols-3">
              <p className="rounded-2xl bg-stone-50 px-3 py-2.5">季节折扣按季节实付销售额 / 季节吊牌销售额计算。</p>
              <p className="rounded-2xl bg-stone-50 px-3 py-2.5">
                新老货按自然年份划分：styleYear ≥ {inventoryNaturalYear} 为新品，styleYear &lt; {inventoryNaturalYear} 为老品。
              </p>
              <p className="rounded-2xl bg-stone-50 px-3 py-2.5">新老货结构图默认按库存金额占比展示，库存件数可在 tooltip 查看。</p>
            </div>
          </div>
        </section>

        <section className="mt-7">
          <SectionHeader
            index="Module 03"
            title="SKU效率"
            description="用库存深度和销售贡献率快速识别高效款、积压款和缺货倾向。"
            badge="售罄率 / 动销率 / 销售贡献率 / 库存深度"
          />
          <MetricGrid metrics={dashboardData.skuKpis} columns="md:grid-cols-2 xl:grid-cols-4" />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.35fr_0.85fr]">
            <Chart title="SKU效率分布" option={skuScatterOption} height="360px" />
            <InsightPanel
              eyebrow="Quadrant Guide"
              title="运营解读"
              items={[
                '高效率SKU：高售罄、高贡献，优先保证补货、陈列和内容资源。',
                '高库存低销售：优先审视价格带、搭配展示、跨店调拨和促销策略。',
                '高销售低库存：当前已按统一 30 天下限识别畅销缺货风险，后续可继续细化到门店或品类。',
              ]}
            />
          </div>
        </section>

        <section className="mt-7">
          <SectionHeader
            index="Module 04"
            title="商品生命周期"
            description="按款色看上市时长、销售热度和库存去化，汇报时更容易讲清阶段判断。"
            rightContent={
              <div className="w-full rounded-[24px] border border-stone-200 bg-white p-3 shadow-sm lg:w-[520px]">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">Lifecycle Selector</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    onClick={() => handleLifecycleScopeChange('scoped')}
                    className={[
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                      lifecycleScopeMode === 'scoped'
                        ? 'bg-stone-900 text-white'
                        : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100',
                    ].join(' ')}
                  >
                    当前筛选内
                  </button>
                  <button
                    onClick={() => handleLifecycleScopeChange('global')}
                    className={[
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                      lifecycleScopeMode === 'global'
                        ? 'bg-stone-900 text-white'
                        : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100',
                    ].join(' ')}
                  >
                    全库可搜
                  </button>
                  <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-500">
                    候选 {activeLifecycleOptions.length} 款色
                  </span>
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    list="lifecycle-style-color-options"
                    value={lifecycleInput}
                    onChange={(event) => {
                      setLifecycleInput(event.target.value);
                      setLifecycleHint('');
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        commitLifecycleTarget();
                      }
                    }}
                    placeholder={lifecycleScopeMode === 'scoped' ? '输入款色编码或关键词（当前筛选内）' : '输入款色编码或关键词（全库）'}
                    className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-800 outline-none transition focus:border-amber-500 focus:bg-white"
                  />
                  <button
                    onClick={commitLifecycleTarget}
                    className="rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-700"
                  >
                    查看
                  </button>
                </div>
                <datalist id="lifecycle-style-color-options">
                  {activeLifecycleOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </datalist>
                <div className="mt-2 text-xs leading-5 text-stone-500">
                  当前聚焦：{dashboardData.lifecycleProduct?.productName ?? '暂无可展示商品'} ·{' '}
                  {dashboardData.lifecycleSelector.selectedProductId || '未选择'} ·{' '}
                  {lifecycleScopeMode === 'global' ? '全库口径' : '当前筛选口径'}
                </div>
                {lifecycleHint ? <div className="mt-1 text-xs leading-5 text-amber-700">{lifecycleHint}</div> : null}
              </div>
            }
          />
          <MetricGrid metrics={dashboardData.lifecycleKpis} columns="md:grid-cols-2 xl:grid-cols-4" />
          <div className="mt-4 grid items-start gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Chart title="销售热度演进" option={lifecycleSalesOption} height="330px" />
            <InsightPanel
              eyebrow="Lifecycle Logic"
              title="判断逻辑"
              items={[
                '已上市周数：按当前自然周减首次到货自然周，不再用销售数据长度代替。',
                '预计剩余销售周数：先算库存覆盖周数，再和季节剩余周数取较小值。',
                '健康度：综合近 8 周趋势、售罄率和季节窗口判断当前是健康运行还是去化压力。 ',
              ]}
            />
          </div>
          <div className="mt-4">
            <Chart title="库存去化预测" option={lifecycleInventoryOption} height="300px" />
          </div>
        </section>

        <section className="mt-7">
          <SectionHeader
            index="Module 05"
            title="库存风险预警"
            description="先看风险数量，再看重点对象和建议动作，方便汇报后直接落动作。"
            badge={`实际预警 ${alertSummary.actual} 条`}
          />
          <div className="grid gap-3 md:grid-cols-3">
            <article className="rounded-[24px] border border-stone-200 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
              <p className="text-sm font-medium text-stone-500">已触发实际预警</p>
              <div className="mt-2 text-[2rem] font-semibold text-stone-950">{alertSummary.actual}</div>
              <p className="mt-1.5 text-[13px] leading-5 text-stone-600">库存周转、滞销、断码、畅销缺货已全部接入真实规则。</p>
            </article>
            <article className="rounded-[24px] border border-stone-200 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
              <p className="text-sm font-medium text-stone-500">模型类指标</p>
              <div className="mt-2 text-[2rem] font-semibold text-stone-950">{alertSummary.estimated}</div>
              <p className="mt-1.5 text-[13px] leading-5 text-stone-600">当前主要用于生命周期预测，不直接混入风险主判断。</p>
            </article>
            <article className="rounded-[24px] border border-stone-200 bg-white px-4 py-4 shadow-[0_10px_24px_rgba(41,37,36,0.06)]">
              <p className="text-sm font-medium text-stone-500">后续补数方向</p>
              <div className="mt-2 text-[2rem] font-semibold text-stone-950">{dashboardData.dataNeeds.length}</div>
              <p className="mt-1.5 text-[13px] leading-5 text-stone-600">补充周库存轨迹后，可继续提升生命周期与周转分析精度。</p>
            </article>
          </div>
          <div className="mt-4">
            <AlertsTable rows={dashboardData.alerts} />
          </div>
        </section>

        <section className="mt-7 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <InsightPanel eyebrow="Data Needed" title="继续升级还需要补充的数据" items={dashboardData.dataNeeds} />
          <InsightPanel
            eyebrow="Next Step"
            title="下一步升级方向"
            items={[
              '补充周库存快照后，可把生命周期模块从销售驱动预测升级为真实库存消化轨迹。',
              '如继续补充分店或分品类安全库存阈值，畅销缺货风险可以从统一规则升级为分层策略。',
              '如继续补充更完整的尺码层级和核心尺码策略，断码预警可以从自动识别升级为业务定制版。',
            ]}
          />
        </section>
      </main>
    </div>
  );
}

export default App;


