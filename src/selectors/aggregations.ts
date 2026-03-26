import {
  getExtractedInventory,
  getExtractedSales,
  getExtractedStores,
  getExtractedSummary,
  type ExtractedInventoryRecord,
} from '../data/realData';
import type {
  CategorySharePoint,
  DashboardData,
  DashboardFilterOptions,
  DashboardFilters,
  LifecycleContext,
  LifecycleScopeMode,
  LifecycleSubject,
  LifecyclePoint,
  MetricCardData,
  ProductMaster,
  SalesCategoryShareData,
  SalesFact,
  SalesSeasonPoint,
  SeasonInventoryNewOldPoint,
  SeasonNewOldSharePoint,
  SelectOption,
  SeasonSharePoint,
  SkuEfficiencyPoint,
  TopProductRow,
  WeeklyTrendPoint,
} from '../types';
import { buildAlertRecords } from './alerts';

type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

interface ProductCatalogEntry extends ProductMaster {
  currentInventory: number;
  skuCount: number;
  listingDate: string;
  firstArrivalDate: string;
  styleName: string;
}

interface SalesAggregate {
  productId: string;
  productName: string;
  categoryName: string;
  categoryGroup: string;
  seasonName: string;
  seasonKey: SeasonKey;
  styleYear: number;
  salesAmount: number;
  salesQuantity: number;
  weeks: Map<string, { amount: number; quantity: number }>;
  skuSet: Set<string>;
}

interface InventoryAggregate {
  currentInventory: number;
  inventoryValue: number;
  skuCount: number;
  categoryName: string;
  categoryGroup: string;
  seasonKey: SeasonKey;
  seasonName: string;
  styleYear: number;
  listingDate: string;
  firstArrivalDate: string;
  productName: string;
}

interface PeriodSummary {
  salesAmount: number;
  salesQuantity: number;
  stores: Set<string>;
  minDate: string;
  maxDate: string;
}

interface StyleColorAggregate {
  productId: string;
  styleId: string;
  productName: string;
  categoryName: string;
  salesAmount: number;
  salesQuantity: number;
  weeks: Map<string, { amount: number; quantity: number }>;
}

interface LifecycleOptionMetric {
  option: SelectOption;
  salesAmount: number;
}

const SEASON_LABELS: Record<SeasonKey, string> = {
  spring: '春季',
  summer: '夏季',
  autumn: '秋季',
  winter: '冬季',
};

const CATEGORY_GROUP_MAP: Record<string, string> = {
  外套: '女装',
  风衣: '女装',
  大衣: '女装',
  羽绒服: '女装',
  棉服: '女装',
  西服: '女装',
  马夹: '女装',
  针织: '女装',
  毛衫: '女装',
  开衫: '女装',
  卫衣: '女装',
  '（T-SHIRT）针织类': '女装',
  花式上衣: '女装',
  '吊带/背心': '女装',
  衬衫: '女装',
  裤子: '女装',
  连体裤: '女装',
  半裙: '女装',
  连衣裙: '女装',
  袜子: '服配',
  鞋: '服配',
  围巾: '服配',
  箱包: '服配',
  帽子: '服配',
  生活日用类: '服配',
};

const RECENT_TURNOVER_WEEKS = 4;
const BAD_INVENTORY_WEEKS = 8;
const LIFECYCLE_FORECAST_WEEKS = 8;

let salesFactsCache: SalesFact[] | null = null;
let productCatalogCache: ProductCatalogEntry[] | null = null;
let filterOptionsCache: DashboardFilterOptions | null = null;
let allPeriodsCache: string[] | null = null;
let periodSummaryCache: Map<string, PeriodSummary> | null = null;

export const resetDashboardCaches = () => {
  salesFactsCache = null;
  productCatalogCache = null;
  filterOptionsCache = null;
  allPeriodsCache = null;
  periodSummaryCache = null;
};

const safeDivide = (dividend: number, divisor: number) => (divisor === 0 ? 0 : dividend / divisor);
const clampRatio = (value: number) => Math.max(0, Math.min(1, value));
const ALL_SEASON_KEYS = ['spring', 'summer', 'autumn', 'winter'] as SeasonKey[];

interface SeasonSalesSummary {
  salesAmount: number;
  salesQuantity: number;
  tagAmount: number;
}

const buildCategoryShareSeries = (rows: SalesFact[], categoryOrder?: string[]): CategorySharePoint[] => {
  const categoryShareMap = new Map<string, { salesAmount: number; salesQuantity: number }>();
  for (const row of rows) {
    const current = categoryShareMap.get(row.categoryName) ?? { salesAmount: 0, salesQuantity: 0 };
    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;
    categoryShareMap.set(row.categoryName, current);
  }

  const totalSalesAmount = rows.reduce((sum, item) => sum + item.salesAmount, 0);
  const totalSalesQuantity = rows.reduce((sum, item) => sum + item.quantity, 0);
  const categories =
    categoryOrder && categoryOrder.length > 0
      ? categoryOrder
      : Array.from(categoryShareMap.entries())
          .sort((left, right) => right[1].salesAmount - left[1].salesAmount)
          .map(([categoryName]) => categoryName);

  return categories.map((categoryName) => {
    const summary = categoryShareMap.get(categoryName) ?? { salesAmount: 0, salesQuantity: 0 };
    return {
      categoryName,
      salesAmount: summary.salesAmount,
      salesQuantity: summary.salesQuantity,
      amountRatio: safeDivide(summary.salesAmount, Math.max(totalSalesAmount, 1)),
      quantityRatio: safeDivide(summary.salesQuantity, Math.max(totalSalesQuantity, 1)),
      yoyAmountRatioDelta: null,
      yoyQuantityRatioDelta: null,
    };
  });
};

const attachCategoryShareYoyDelta = (
  series: CategorySharePoint[],
  yoyRows: SalesFact[],
  categoryOrder?: string[],
): CategorySharePoint[] => {
  const yoyTotalAmount = yoyRows.reduce((sum, item) => sum + item.salesAmount, 0);
  const yoyTotalQuantity = yoyRows.reduce((sum, item) => sum + item.quantity, 0);
  const hasAmountBase = yoyRows.length > 0 && yoyTotalAmount > 0;
  const hasQuantityBase = yoyRows.length > 0 && yoyTotalQuantity > 0;
  const yoySeries = buildCategoryShareSeries(yoyRows, categoryOrder);
  const yoyMap = new Map(yoySeries.map((item) => [item.categoryName, item]));

  return series.map((item) => {
    const yoyPoint = yoyMap.get(item.categoryName);
    return {
      ...item,
      yoyAmountRatioDelta: hasAmountBase ? item.amountRatio - (yoyPoint?.amountRatio ?? 0) : null,
      yoyQuantityRatioDelta: hasQuantityBase ? item.quantityRatio - (yoyPoint?.quantityRatio ?? 0) : null,
    };
  });
};

const condenseCategoryShareSeries = (
  series: CategorySharePoint[],
  focusCategoryNames: string[],
  overflowLabel = '其他',
): CategorySharePoint[] => {
  const focusSet = new Set(focusCategoryNames);
  const ordered = focusCategoryNames.map((categoryName) => {
    const point = series.find((item) => item.categoryName === categoryName);
    return (
      point ?? {
        categoryName,
        salesAmount: 0,
        salesQuantity: 0,
        amountRatio: 0,
        quantityRatio: 0,
        yoyAmountRatioDelta: null,
        yoyQuantityRatioDelta: null,
      }
    );
  });

  const overflow = series
    .filter((item) => !focusSet.has(item.categoryName))
    .reduce<
      CategorySharePoint & { hasAmountYoy: boolean; hasQuantityYoy: boolean }
    >(
      (summary, item) => ({
        categoryName: overflowLabel,
        salesAmount: summary.salesAmount + item.salesAmount,
        salesQuantity: summary.salesQuantity + item.salesQuantity,
        amountRatio: summary.amountRatio + item.amountRatio,
        quantityRatio: summary.quantityRatio + item.quantityRatio,
        yoyAmountRatioDelta:
          summary.hasAmountYoy || item.yoyAmountRatioDelta != null
            ? (summary.yoyAmountRatioDelta ?? 0) + (item.yoyAmountRatioDelta ?? 0)
            : null,
        yoyQuantityRatioDelta:
          summary.hasQuantityYoy || item.yoyQuantityRatioDelta != null
            ? (summary.yoyQuantityRatioDelta ?? 0) + (item.yoyQuantityRatioDelta ?? 0)
            : null,
        hasAmountYoy: summary.hasAmountYoy || item.yoyAmountRatioDelta != null,
        hasQuantityYoy: summary.hasQuantityYoy || item.yoyQuantityRatioDelta != null,
      }),
      {
        categoryName: overflowLabel,
        salesAmount: 0,
        salesQuantity: 0,
        amountRatio: 0,
        quantityRatio: 0,
        yoyAmountRatioDelta: null,
        yoyQuantityRatioDelta: null,
        hasAmountYoy: false,
        hasQuantityYoy: false,
      },
    );

  return overflow.salesAmount > 0 || overflow.salesQuantity > 0 ? [...ordered, overflow] : ordered;
};

const getComparablePeriodRange = (anchorPeriods: string[], offset: number) => {
  const periods = getAllPeriods();
  if (anchorPeriods.length === 0) return [];

  const anchorIndices = anchorPeriods
    .map((periodKey) => periods.indexOf(periodKey))
    .filter((index) => index >= 0);

  if (anchorIndices.length !== anchorPeriods.length) return [];

  const shifted = anchorIndices.map((index) => index + offset);
  if (shifted.some((index) => index < 0 || index >= periods.length)) return [];

  return shifted.map((index) => periods[index]);
};

const summarizeSeasonSales = (rows: SalesFact[]) => {
  const summaryBySeason = new Map<SeasonKey, SeasonSalesSummary>();

  for (const row of rows) {
    const current = summaryBySeason.get(row.seasonKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      tagAmount: 0,
    };
    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;
    current.tagAmount += row.tagAmount;
    summaryBySeason.set(row.seasonKey, current);
  }

  const totalSalesAmount = rows.reduce((sum, item) => sum + item.salesAmount, 0);

  return {
    summaryBySeason,
    totalSalesAmount,
  };
};

const periodSort = (left: string, right: string) => {
  const [leftYear, leftWeek] = left.replace('W', '').split('-').map(Number);
  const [rightYear, rightWeek] = right.replace('W', '').split('-').map(Number);
  if (leftYear !== rightYear) return leftYear - rightYear;
  return leftWeek - rightWeek;
};

const parsePeriodKey = (periodKey: string) => {
  const [yearText, weekText] = periodKey.split('-W');
  return {
    year: Number(yearText),
    week: Number(weekText),
  };
};

const normalizeCategoryGroup = (categoryName: string, categoryGroup?: string) =>
  categoryGroup && categoryGroup.trim() ? categoryGroup : CATEGORY_GROUP_MAP[categoryName] ?? '女装';
const normalizeRegionName = (region?: string) =>
  (region ?? '')
    .trim()
    .replace(/大?区$/, '');

const getAllPeriods = () => {
  if (!allPeriodsCache) {
    allPeriodsCache = getExtractedSummary().periods.slice().sort(periodSort);
  }
  return allPeriodsCache;
};

const getSalesFacts = (): SalesFact[] => {
  if (salesFactsCache) return salesFactsCache;

  salesFactsCache = getExtractedSales().map((row) => ({
    salesDate: row.salesDate,
    periodKey: row.periodKey,
    periodLabel: row.periodLabel,
    salesYear: row.salesYear,
    region: row.region,
    storeId: row.storeId,
    storeName: row.storeName,
    styleId: row.styleId,
    styleColor: row.styleColor,
    styleYear: row.styleYear,
    seasonName: row.seasonName,
    seasonKey: row.seasonKey,
    categoryName: row.categoryName,
    categoryGroup: normalizeCategoryGroup(row.categoryName),
    colorName: row.colorName,
    colorId: row.colorId,
    sizeName: row.sizeName,
    sizeId: row.sizeId,
    tagPrice: row.tagPrice,
    quantity: row.quantity,
    salesAmount: row.salesAmount,
    tagAmount: row.tagAmount,
    discountRate: row.discountRate,
  }));

  return salesFactsCache;
};

const getPeriodSummaries = () => {
  if (periodSummaryCache) return periodSummaryCache;

  periodSummaryCache = new Map<string, PeriodSummary>();
  for (const row of getSalesFacts()) {
    const current = periodSummaryCache.get(row.periodKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      stores: new Set<string>(),
      minDate: row.salesDate,
      maxDate: row.salesDate,
    };
    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;
    current.stores.add(row.storeId);
    if (row.salesDate && (!current.minDate || row.salesDate < current.minDate)) current.minDate = row.salesDate;
    if (row.salesDate && (!current.maxDate || row.salesDate > current.maxDate)) current.maxDate = row.salesDate;
    periodSummaryCache.set(row.periodKey, current);
  }

  return periodSummaryCache;
};

const pickEarlierDate = (current: string, incoming: string) => {
  if (!incoming) return current;
  if (!current) return incoming;
  return incoming < current ? incoming : current;
};

const buildProductCatalog = () => {
  if (productCatalogCache) return productCatalogCache;

  const inventoryMap = new Map<string, ProductCatalogEntry>();
  for (const row of getExtractedInventory()) {
    const current = inventoryMap.get(row.styleId) ?? {
      productId: row.styleId,
      productName: row.styleName || `${row.categoryName}·${row.colorName}`,
      categoryName: row.categoryName,
      categoryGroup: normalizeCategoryGroup(row.categoryName, row.categoryGroup),
      seasonName: row.seasonName,
      seasonKey: row.seasonKey,
      styleYear: row.styleYear,
      firstSalesDate: '',
      firstPeriodKey: '',
      sizeCount: 0,
      colorCount: 0,
      dominantColorName: row.colorName,
      listingDate: row.listingDate,
      firstArrivalDate: row.firstArrivalDate,
      currentInventory: 0,
      skuCount: 0,
      styleName: row.styleName,
    };

    current.productName = row.styleName || current.productName;
    current.categoryName = row.categoryName || current.categoryName;
    current.categoryGroup = normalizeCategoryGroup(row.categoryName, row.categoryGroup);
    current.seasonName = row.seasonName || current.seasonName;
    current.seasonKey = row.seasonKey;
    current.styleYear = row.styleYear || current.styleYear;
    current.listingDate = pickEarlierDate(current.listingDate, row.listingDate);
    current.firstArrivalDate = pickEarlierDate(current.firstArrivalDate, row.firstArrivalDate);
    current.currentInventory += row.availableInventory;
    current.skuCount += 1;
    inventoryMap.set(row.styleId, current);
  }

  const colorSalesByStyle = new Map<string, Map<string, number>>();
  const sizeSetByStyle = new Map<string, Set<string>>();
  const colorSetByStyle = new Map<string, Set<string>>();

  for (const row of getSalesFacts()) {
    const current = inventoryMap.get(row.styleId) ?? {
      productId: row.styleId,
      productName: `${row.categoryName}·${row.colorName}`,
      categoryName: row.categoryName,
      categoryGroup: row.categoryGroup,
      seasonName: row.seasonName,
      seasonKey: row.seasonKey,
      styleYear: row.styleYear,
      firstSalesDate: row.salesDate,
      firstPeriodKey: row.periodKey,
      sizeCount: 0,
      colorCount: 0,
      dominantColorName: row.colorName,
      listingDate: '',
      firstArrivalDate: '',
      currentInventory: 0,
      skuCount: 0,
      styleName: '',
    };

    current.firstSalesDate = pickEarlierDate(current.firstSalesDate, row.salesDate);
    if (!current.firstPeriodKey || row.periodKey < current.firstPeriodKey) {
      current.firstPeriodKey = row.periodKey;
    }
    inventoryMap.set(row.styleId, current);

    const colorSales = colorSalesByStyle.get(row.styleId) ?? new Map<string, number>();
    colorSales.set(row.colorName, (colorSales.get(row.colorName) ?? 0) + row.salesAmount);
    colorSalesByStyle.set(row.styleId, colorSales);

    const sizeSet = sizeSetByStyle.get(row.styleId) ?? new Set<string>();
    sizeSet.add(row.sizeId);
    sizeSetByStyle.set(row.styleId, sizeSet);

    const colorSet = colorSetByStyle.get(row.styleId) ?? new Set<string>();
    colorSet.add(row.colorId);
    colorSetByStyle.set(row.styleId, colorSet);
  }

  productCatalogCache = Array.from(inventoryMap.values())
    .map((entry) => {
      const colorSales = colorSalesByStyle.get(entry.productId) ?? new Map<string, number>();
      const dominantColorName =
        Array.from(colorSales.entries()).sort((left, right) => right[1] - left[1])[0]?.[0] ??
        entry.dominantColorName;

      return {
        ...entry,
        productName: entry.productName || `${entry.categoryName}·${dominantColorName}`,
        dominantColorName,
        sizeCount: sizeSetByStyle.get(entry.productId)?.size ?? entry.sizeCount,
        colorCount: colorSetByStyle.get(entry.productId)?.size ?? entry.colorCount,
      };
    })
    .sort((left, right) => left.productId.localeCompare(right.productId));

  return productCatalogCache;
};

const buildFilterOptions = (): DashboardFilterOptions => {
  if (filterOptionsCache) return filterOptionsCache;

  const catalog = buildProductCatalog();
  const storeDirectory = getExtractedStores();
  const periods = getAllPeriods();
  const salesFacts = getSalesFacts();

  const categories = Array.from(
    new Set(
      [...salesFacts.map((item) => item.categoryName), ...getExtractedInventory().map((item) => item.categoryName)].filter(
        Boolean,
      ),
    ),
  ).sort((left, right) => left.localeCompare(right, 'zh-CN'));
  const regions = Array.from(
    new Set(
      [
        ...storeDirectory.map((item) => normalizeRegionName(item.region)),
        ...salesFacts.map((item) => normalizeRegionName(item.region)),
        ...getExtractedInventory().map((item) => normalizeRegionName(item.region)),
      ].filter(Boolean),
    ),
  ).sort((left, right) => left.localeCompare(right, 'zh-CN'));

  filterOptionsCache = {
    periods: periods.map((periodKey) => ({
      label: periodKey.replace('-W', ' W'),
      value: periodKey,
    })),
    regions: regions.map((item) => ({
      label: item,
      value: item,
    })),
    stores: storeDirectory
      .map((item) => ({
        label: item.storeName,
        value: item.storeId,
        meta: normalizeRegionName(item.region),
      }))
      .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN')),
    categories: categories.map((item) => ({
      label: item,
      value: item,
      meta: normalizeCategoryGroup(item),
    })),
    products: catalog.map((item) => ({
      label: item.productName,
      value: item.productId,
      meta: `${item.categoryName} / ${item.productId}`,
    })),
  };

  return filterOptionsCache;
};

export const getDashboardFilterOptions = () => buildFilterOptions();

export const createDefaultDashboardFilters = (): DashboardFilters => {
  const periods = getAllPeriods();
  return {
    startPeriod: periods[Math.max(0, periods.length - 12)],
    endPeriod: periods[periods.length - 1],
    regions: [],
    stores: [],
    categories: [],
    products: [],
  };
};

const getSelectedPeriods = (filters: DashboardFilters) => {
  const periods = getAllPeriods();
  const startIndex = Math.max(0, periods.indexOf(filters.startPeriod));
  const endIndex = Math.max(startIndex, periods.indexOf(filters.endPeriod));
  return periods.slice(startIndex, endIndex + 1);
};

const buildSalesAggregates = (facts: SalesFact[], catalogMap: Map<string, ProductCatalogEntry>) => {
  const grouped = new Map<string, SalesAggregate>();

  for (const row of facts) {
    const catalog = catalogMap.get(row.styleId);
    const current = grouped.get(row.styleId) ?? {
      productId: row.styleId,
      productName: catalog?.productName ?? `${row.categoryName}·${row.colorName}`,
      categoryName: row.categoryName,
      categoryGroup: row.categoryGroup,
      seasonName: row.seasonName,
      seasonKey: row.seasonKey,
      styleYear: row.styleYear,
      salesAmount: 0,
      salesQuantity: 0,
      weeks: new Map<string, { amount: number; quantity: number }>(),
      skuSet: new Set<string>(),
    };

    current.productName = catalog?.productName ?? current.productName;
    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;
    current.skuSet.add(`${row.styleColor}#${row.sizeId}`);

    const weekly = current.weeks.get(row.periodKey) ?? { amount: 0, quantity: 0 };
    weekly.amount += row.salesAmount;
    weekly.quantity += row.quantity;
    current.weeks.set(row.periodKey, weekly);

    grouped.set(row.styleId, current);
  }

  return grouped;
};

const buildInventoryAggregates = (rows: ExtractedInventoryRecord[], catalogMap: Map<string, ProductCatalogEntry>) => {
  const grouped = new Map<string, InventoryAggregate>();
  const skuSetByStyle = new Map<string, Set<string>>();

  for (const row of rows) {
    const catalog = catalogMap.get(row.styleId);
    const current = grouped.get(row.styleId) ?? {
      currentInventory: 0,
      inventoryValue: 0,
      skuCount: 0,
      categoryName: row.categoryName,
      categoryGroup: normalizeCategoryGroup(row.categoryName, row.categoryGroup),
      seasonKey: row.seasonKey,
      seasonName: row.seasonName,
      styleYear: row.styleYear,
      listingDate: row.listingDate,
      firstArrivalDate: row.firstArrivalDate,
      productName: (catalog?.productName ?? row.styleName) || `${row.categoryName}·${row.colorName}`,
    };

    current.currentInventory += row.availableInventory;
    current.inventoryValue += row.inventoryValue;
    current.listingDate = pickEarlierDate(current.listingDate, row.listingDate);
    current.firstArrivalDate = pickEarlierDate(current.firstArrivalDate, row.firstArrivalDate);

    const skuSet = skuSetByStyle.get(row.styleId) ?? new Set<string>();
    skuSet.add(`${row.styleColor}#${row.sizeId}`);
    skuSetByStyle.set(row.styleId, skuSet);
    grouped.set(row.styleId, current);
  }

  grouped.forEach((value, key) => {
    value.skuCount = skuSetByStyle.get(key)?.size ?? 0;
  });

  return grouped;
};

const buildStyleColorAggregates = (
  salesRows: SalesFact[],
  inventoryRows: ExtractedInventoryRecord[],
  catalogMap: Map<string, ProductCatalogEntry>,
) => {
  const salesGrouped = new Map<string, StyleColorAggregate>();
  const inventoryGrouped = new Map<string, { currentInventory: number }>();

  for (const row of salesRows) {
    const key = row.styleColor || `${row.styleId}-${row.colorId}`;
    const catalog = catalogMap.get(row.styleId);
    const current = salesGrouped.get(key) ?? {
      productId: key,
      styleId: row.styleId,
      productName: `${catalog?.productName ?? row.categoryName}·${row.colorName}`,
      categoryName: row.categoryName,
      salesAmount: 0,
      salesQuantity: 0,
      weeks: new Map<string, { amount: number; quantity: number }>(),
    };

    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;

    const weekly = current.weeks.get(row.periodKey) ?? { amount: 0, quantity: 0 };
    weekly.amount += row.salesAmount;
    weekly.quantity += row.quantity;
    current.weeks.set(row.periodKey, weekly);

    salesGrouped.set(key, current);
  }

  for (const row of inventoryRows) {
    const key = row.styleColor || `${row.styleId}-${row.colorId}`;
    const current = inventoryGrouped.get(key) ?? { currentInventory: 0 };
    current.currentInventory += row.availableInventory;
    inventoryGrouped.set(key, current);
  }

  return { salesGrouped, inventoryGrouped };
};

const buildLifecycleOptionMetrics = (
  salesRows: SalesFact[],
  inventoryRows: ExtractedInventoryRecord[],
  catalogMap: Map<string, ProductCatalogEntry>,
): LifecycleOptionMetric[] => {
  const optionMap = new Map<string, LifecycleOptionMetric>();

  for (const row of salesRows) {
    const optionKey = row.styleColor || `${row.styleId}-${row.colorId}`;
    const catalog = catalogMap.get(row.styleId);
    const existing = optionMap.get(optionKey);
    if (existing) {
      existing.salesAmount += row.salesAmount;
      continue;
    }

    optionMap.set(optionKey, {
      option: {
        label: `${catalog?.productName ?? row.categoryName}·${row.colorName}`,
        value: optionKey,
        meta: `${row.categoryName} / ${optionKey}`,
      },
      salesAmount: row.salesAmount,
    });
  }

  for (const row of inventoryRows) {
    const optionKey = row.styleColor || `${row.styleId}-${row.colorId}`;
    if (optionMap.has(optionKey)) continue;
    const catalog = catalogMap.get(row.styleId);
    const fallbackName = catalog?.productName ?? row.styleName ?? row.categoryName;
    optionMap.set(optionKey, {
      option: {
        label: `${fallbackName}·${row.colorName}`,
        value: optionKey,
        meta: `${row.categoryName} / ${optionKey}`,
      },
      salesAmount: 0,
    });
  }

  return Array.from(optionMap.values()).sort((left, right) => {
    if (right.salesAmount !== left.salesAmount) return right.salesAmount - left.salesAmount;
    return left.option.value.localeCompare(right.option.value, 'zh-CN');
  });
};

const getPreviousPeriodKey = (periodKey: string) => {
  const periods = getAllPeriods();
  const index = periods.indexOf(periodKey);
  return index > 0 ? periods[index - 1] : '';
};

const getYoyPeriodKey = (periodKey: string) => {
  const { year, week } = parsePeriodKey(periodKey);
  return `${year - 1}-W${String(week).padStart(2, '0')}`;
};

const buildWeeklyTrend = (salesByPeriod: Map<string, PeriodSummary>, selectedPeriods: string[]): WeeklyTrendPoint[] =>
  selectedPeriods.map((periodKey) => {
    const current = salesByPeriod.get(periodKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      stores: new Set<string>(),
      minDate: '',
      maxDate: '',
    };
    const previous = salesByPeriod.get(getPreviousPeriodKey(periodKey));
    const yoy = salesByPeriod.get(getYoyPeriodKey(periodKey));

    return {
      periodKey,
      periodLabel: periodKey.replace('-W', ' W'),
      salesAmount: current.salesAmount,
      salesQuantity: current.salesQuantity,
      wowGrowth: previous ? safeDivide(current.salesAmount - previous.salesAmount, previous.salesAmount) : null,
      yoyGrowth: yoy ? safeDivide(current.salesAmount - yoy.salesAmount, yoy.salesAmount) : null,
      storeOutput: safeDivide(current.salesAmount, Math.max(current.stores.size, 1)),
    };
  });

const average = (values: number[]) => safeDivide(values.reduce((sum, item) => sum + item, 0), values.length);

const getWeightedRecentDemand = (weeklySalesQty: number[]) => {
  const recent = weeklySalesQty.slice(-4);
  const weights = [0.1, 0.2, 0.3, 0.4].slice(4 - recent.length);
  const weightedSum = recent.reduce((sum, value, index) => sum + value * (weights[index] ?? 0), 0);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  return safeDivide(weightedSum, totalWeight);
};

const getTrendCoefficient = (trendRatio: number) => {
  if (trendRatio >= 1.1) return 1.08;
  if (trendRatio >= 0.95) return 1;
  if (trendRatio >= 0.75) return 0.85;
  return 0.7;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

const parseDateValue = (value?: string) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const getWeekStart = (date: Date) => {
  const normalized = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = normalized.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  normalized.setDate(normalized.getDate() + diff);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
};

const getNaturalWeekDiff = (fromDate: Date, toDate: Date) => {
  const start = getWeekStart(fromDate).getTime();
  const end = getWeekStart(toDate).getTime();
  return Math.max(0, Math.floor((end - start) / WEEK_MS));
};

const getSeasonEndDate = (
  seasonKey: LifecycleSubject['seasonKey'],
  styleYear?: number,
) => {
  if (!seasonKey || !styleYear) return null;

  if (seasonKey === 'spring') return new Date(styleYear, 4, 31);
  if (seasonKey === 'summer') return new Date(styleYear, 7, 31);
  if (seasonKey === 'autumn') return new Date(styleYear, 10, 30);
  return new Date(styleYear + 1, 1, new Date(styleYear + 1, 2, 0).getDate());
};

const getSeasonRemainingWeeks = (seasonEndDate: Date | null, referenceDate: Date) => {
  if (!seasonEndDate) return null;
  const diffMs = getWeekStart(seasonEndDate).getTime() - getWeekStart(referenceDate).getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / WEEK_MS);
};

const getLifecycleStage = (
  launchedWeeks: number,
  recentAverage: number,
  previousAverage: number,
  peakWeeklySales: number,
): LifecyclePoint['stage'] => {
  if (launchedWeeks <= 4) return '上市期';

  const trendRatio = safeDivide(recentAverage, Math.max(previousAverage, 0.01));
  if (recentAverage >= peakWeeklySales * 0.72 && trendRatio >= 1.05) return '成长期';
  if (recentAverage >= peakWeeklySales * 0.45 && trendRatio >= 0.78) return '成熟期';
  return '衰退期';
};

const getTrendLabel = (trendRatio: number, recentDemand: number) => {
  if (recentDemand <= 0.1) return '近4周需求停滞';
  if (trendRatio >= 1.1) return '近4周销售加速';
  if (trendRatio >= 0.95) return '近4周销售平稳';
  if (trendRatio >= 0.75) return '近4周温和下滑';
  return '近4周快速下滑';
};

const getLifecycleHealthLabel = (
  remainingWeeks: number,
  stage: LifecyclePoint['stage'],
  trendRatio: number,
  selloutRate: number,
  seasonRemainingWeeks: number | null,
) => {
  if (seasonRemainingWeeks === 0 && selloutRate < 0.98) return '过季积压';
  if (seasonRemainingWeeks !== null && seasonRemainingWeeks <= 4 && remainingWeeks > seasonRemainingWeeks) {
    return '季末压力';
  }
  if (remainingWeeks <= 2 && trendRatio >= 0.9) return '补货紧张';
  if (remainingWeeks <= 8 && trendRatio >= 0.85 && selloutRate >= 0.45) return '健康运行';
  if (stage === '衰退期' && remainingWeeks > 12) return '去化压力';
  if (trendRatio < 0.75) return '需求转弱';
  return '持续观察';
};

const buildLifecycleModel = (
  product: LifecycleSubject | null,
  targetSalesFacts: SalesFact[],
  currentInventory: number,
  selloutRate: number,
  endPeriod: string,
): {
  lifecycleSales: LifecyclePoint[];
  lifecycleInventory: LifecyclePoint[];
  lifecycleKpis: MetricCardData[];
} => {
  if (!product) {
    return { lifecycleSales: [], lifecycleInventory: [], lifecycleKpis: [] };
  }

  const periods = getAllPeriods();
  const periodSummaries = getPeriodSummaries();
  const firstRelevantDate = product.firstArrivalDate || product.listingDate || product.firstSalesDate;
  let startPeriodKey = product.firstPeriodKey;

  if (firstRelevantDate) {
    for (const periodKey of periods) {
      const period = periodSummaries.get(periodKey);
      if (period?.maxDate && period.maxDate >= firstRelevantDate) {
        startPeriodKey = periodKey;
        break;
      }
    }
  }

  const startIndex = Math.max(0, periods.indexOf(startPeriodKey));
  const endIndex = Math.max(startIndex, periods.indexOf(endPeriod));
  const lifecyclePeriods = periods.slice(startIndex, endIndex + 1);

  const weeklySales = new Map<string, { amount: number; quantity: number }>();
  for (const row of targetSalesFacts) {
    const current = weeklySales.get(row.periodKey) ?? { amount: 0, quantity: 0 };
    current.amount += row.salesAmount;
    current.quantity += row.quantity;
    weeklySales.set(row.periodKey, current);
  }

  const lifecycleSales: LifecyclePoint[] = [];
  const weeklySalesQty: number[] = [];

  lifecyclePeriods.forEach((periodKey, index) => {
    const sales = weeklySales.get(periodKey) ?? { amount: 0, quantity: 0 };
    weeklySalesQty.push(sales.quantity);
    const lifeWeek = index + 1;
    lifecycleSales.push({
      lifeWeek,
      label: `上市第${lifeWeek}周`,
      salesAmount: sales.amount,
      inventoryQty: 0,
      stage: '成熟期',
      source: 'actual' as const,
    });
  });

  const recentSalesQty = weeklySalesQty.slice(-4);
  const previousSalesQty = weeklySalesQty.slice(-8, -4);
  const recentAverage = average(recentSalesQty);
  const previousAverage = average(previousSalesQty);
  const weightedRecentDemand = getWeightedRecentDemand(weeklySalesQty);
  const trendRatio = safeDivide(recentAverage, Math.max(previousAverage, 0.01));
  const trendCoefficient = getTrendCoefficient(trendRatio);
  const trendAdjustedDemand = weightedRecentDemand * trendCoefficient;
  const peakWeeklySales = Math.max(...weeklySalesQty, 0);
  const referenceDate = new Date();
  const seasonEndDate = getSeasonEndDate(product.seasonKey, product.styleYear);
  const seasonRemainingWeeks = getSeasonRemainingWeeks(seasonEndDate, referenceDate);
  const firstRelevantDateValue = parseDateValue(firstRelevantDate);
  const launchedWeeks = firstRelevantDateValue ? getNaturalWeekDiff(firstRelevantDateValue, referenceDate) : lifecyclePeriods.length;
  const calculatedStage = getLifecycleStage(launchedWeeks, recentAverage, previousAverage, peakWeeklySales);
  const stage = seasonRemainingWeeks === 0 ? '衰退期' : calculatedStage;
  const projectedWeeklyDemand = trendAdjustedDemand <= 0.25 ? 0 : trendAdjustedDemand;
  const inventoryCoverageWeeks = currentInventory <= 0 ? 0 : projectedWeeklyDemand > 0 ? currentInventory / projectedWeeklyDemand : 52;
  const remainingWeeks =
    seasonRemainingWeeks === null
      ? inventoryCoverageWeeks
      : Math.max(0, Math.min(inventoryCoverageWeeks, seasonRemainingWeeks));
  const displayRemainingWeeks = remainingWeeks > 40 ? '40+' : `${Math.max(0, Math.round(remainingWeeks))}`;
  const trendLabel = getTrendLabel(trendRatio, weightedRecentDemand);
  const lifecycleHealth = getLifecycleHealthLabel(remainingWeeks, stage, trendRatio, selloutRate, seasonRemainingWeeks);

  for (const point of lifecycleSales) {
    point.stage = stage;
  }

  const projectionDemandForChart = seasonRemainingWeeks === 0 ? 0 : projectedWeeklyDemand;
  const projectionWeeks = Math.max(
    4,
    Math.min(LIFECYCLE_FORECAST_WEEKS, Math.max(1, Math.ceil(Math.min(Math.max(remainingWeeks, 1), LIFECYCLE_FORECAST_WEEKS)))),
  );
  const lifecycleInventory: LifecyclePoint[] = Array.from({ length: projectionWeeks }, (_, index) => {
    const futureWeek = index + 1;
    const projectedInventoryQty = Math.max(currentInventory - projectionDemandForChart * futureWeek, 0);

    return {
      lifeWeek: futureWeek,
      label: `未来第${futureWeek}周`,
      salesAmount: projectionDemandForChart,
      inventoryQty: Number(projectedInventoryQty.toFixed(1)),
      stage,
      source: 'estimated',
    };
  });

  const lifecycleKpis: MetricCardData[] = [
    {
      title: '生命周期阶段',
      value: stage,
      helper: '按首到货后的销售曲线和近8周趋势判定',
      badge: '销售驱动',
    },
    {
      title: '已上市周数',
      value: launchedWeeks,
      unit: '周',
      helper: `按当前自然周减首次到货自然周（起点 ${product.firstArrivalDate || product.listingDate || product.firstSalesDate || '首销周'}）`,
      badge: '实际口径',
    },
    {
      title: '预计剩余销售周数',
      value: displayRemainingWeeks,
      unit: '周',
      helper:
        seasonRemainingWeeks === null
          ? `库存覆盖 ${inventoryCoverageWeeks.toFixed(1)} 周 / 趋势修正周销 ${trendAdjustedDemand.toFixed(1)} 件`
          : `库存覆盖 ${inventoryCoverageWeeks.toFixed(1)} 周，季节剩余 ${seasonRemainingWeeks} 周，取两者较小值`,
      badge: '预测口径',
    },
    {
      title: '生命周期健康度',
      value: lifecycleHealth,
      helper: `${trendLabel}，售罄率 ${(selloutRate * 100).toFixed(1)}%`,
      badge: '诊断结果',
    },
  ];

  return { lifecycleSales, lifecycleInventory, lifecycleKpis };
};

const buildLifecycleSubject = (
  targetProductId: string,
  fallbackName: string,
  salesRows: SalesFact[],
  inventoryRows: ExtractedInventoryRecord[],
): LifecycleSubject | null => {
  if (!targetProductId) return null;

  const targetSales = salesRows.filter((row) => row.styleColor === targetProductId);
  const targetInventory = inventoryRows.filter((row) => row.styleColor === targetProductId);
  if (targetSales.length === 0 && targetInventory.length === 0) return null;

  const firstSalesDate =
    targetSales.map((row) => row.salesDate).filter(Boolean).sort()[0] ??
    '';
  const firstPeriodKey =
    targetSales.map((row) => row.periodKey).filter(Boolean).sort(periodSort)[0] ??
    '';
  const listingDate =
    targetInventory.map((row) => row.listingDate).filter(Boolean).sort()[0] ??
    '';
  const firstArrivalDate =
    targetInventory.map((row) => row.firstArrivalDate).filter(Boolean).sort()[0] ??
    '';
  const seasonName = targetInventory[0]?.seasonName ?? targetSales[0]?.seasonName ?? '';
  const seasonKey = targetInventory[0]?.seasonKey ?? targetSales[0]?.seasonKey;
  const styleYear = targetInventory[0]?.styleYear ?? targetSales[0]?.styleYear;

  return {
    productId: targetProductId,
    productName: fallbackName,
    firstSalesDate,
    firstPeriodKey,
    listingDate,
    firstArrivalDate,
    seasonName,
    seasonKey,
    styleYear,
  };
};

const buildMetricTone = (value: number): MetricCardData['tone'] => {
  if (value > 0) return 'positive';
  if (value < 0) return 'negative';
  return 'neutral';
};

const buildScopeLabel = (filters: DashboardFilters, options: DashboardFilterOptions) => {
  const startLabel = options.periods.find((item) => item.value === filters.startPeriod)?.label ?? filters.startPeriod;
  const endLabel = options.periods.find((item) => item.value === filters.endPeriod)?.label ?? filters.endPeriod;
  const regionLabel = filters.regions.length === 0 ? '全区' : `${filters.regions.length} 个区域`;
  const storeLabel = filters.stores.length === 0 ? '全部门店' : `${filters.stores.length} 家门店`;
  const categoryLabel = filters.categories.length === 0 ? '全部品类' : `${filters.categories.length} 个品类`;
  const productLabel = filters.products.length === 0 ? '全部商品' : `${filters.products.length} 个商品`;
  return `${startLabel} 至 ${endLabel} · ${regionLabel} · ${storeLabel} · ${categoryLabel} · ${productLabel}`;
};

export const getDashboardData = (filters: DashboardFilters, lifecycleContext: LifecycleContext = {}): DashboardData => {
  const options = buildFilterOptions();
  const allPeriods = getAllPeriods();
  const selectedPeriods = getSelectedPeriods(filters);
  const selectedPeriodSet = new Set(selectedPeriods);
  const previousPeriods = getComparablePeriodRange(selectedPeriods, -selectedPeriods.length);
  const previousPeriodSet = new Set(previousPeriods);
  const yoyPeriods = selectedPeriods
    .map((periodKey) => getYoyPeriodKey(periodKey))
    .filter((periodKey) => allPeriods.includes(periodKey));
  const yoyPeriodSet = new Set(yoyPeriods);
  const catalog = buildProductCatalog();
  const catalogMap = new Map(catalog.map((item) => [item.productId, item]));
  const lifecycleScopeMode: LifecycleScopeMode = lifecycleContext.scopeMode ?? 'scoped';
  const lifecycleTargetId = lifecycleContext.targetId?.trim() ?? '';
  const allSalesFacts = getSalesFacts();
  const allInventoryFacts = getExtractedInventory();
  const storeRegionByStoreId = new Map(getExtractedStores().map((item) => [item.storeId, normalizeRegionName(item.region)]));
  const matchesRegionStore = (region: string, storeId: string) => {
    const normalizedRegion = normalizeRegionName(region) || storeRegionByStoreId.get(storeId) || '';
    if (filters.regions.length > 0 && !filters.regions.includes(normalizedRegion)) return false;
    if (filters.stores.length > 0 && !filters.stores.includes(storeId)) return false;
    return true;
  };

  const allScopeSales = allSalesFacts.filter((row) => {
    if (!matchesRegionStore(row.region, row.storeId)) return false;
    if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) return false;
    if (filters.products.length > 0 && !filters.products.includes(row.styleId)) return false;
    return true;
  });

  const visibleSales = allScopeSales.filter((row) => selectedPeriodSet.has(row.periodKey));

  const scopeInventory = allInventoryFacts.filter((row) => {
    if (!matchesRegionStore(row.region, row.storeId)) return false;
    if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) return false;
    if (filters.products.length > 0 && !filters.products.includes(row.styleId)) return false;
    return true;
  });

  const categoryCandidateSet = new Set<string>();
  for (const row of allSalesFacts) {
    if (!selectedPeriodSet.has(row.periodKey)) continue;
    if (!matchesRegionStore(row.region, row.storeId)) continue;
    categoryCandidateSet.add(row.categoryName);
  }
  for (const row of allInventoryFacts) {
    if (!matchesRegionStore(row.region, row.storeId)) continue;
    categoryCandidateSet.add(row.categoryName);
  }
  const linkedCategories = Array.from(categoryCandidateSet)
    .sort((left, right) => left.localeCompare(right, 'zh-CN'))
    .map((item) => ({
      label: item,
      value: item,
      meta: normalizeCategoryGroup(item),
    }));

  const productCandidateSet = new Set<string>();
  for (const row of allSalesFacts) {
    if (!selectedPeriodSet.has(row.periodKey)) continue;
    if (!matchesRegionStore(row.region, row.storeId)) continue;
    if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) continue;
    productCandidateSet.add(row.styleId);
  }
  for (const row of allInventoryFacts) {
    if (!matchesRegionStore(row.region, row.storeId)) continue;
    if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) continue;
    productCandidateSet.add(row.styleId);
  }
  const linkedProducts = Array.from(productCandidateSet)
    .map((productId) => catalogMap.get(productId))
    .filter((item): item is ProductCatalogEntry => Boolean(item))
    .sort((left, right) => left.productName.localeCompare(right.productName, 'zh-CN'))
    .map((item) => ({
      label: item.productName,
      value: item.productId,
      meta: `${item.categoryName} / ${item.productId}`,
    }));
  const linkedFilterOptions: DashboardFilterOptions = {
    periods: options.periods,
    regions: options.regions,
    stores: options.stores,
    categories: linkedCategories,
    products: linkedProducts,
  };

  const allScopeSalesByPeriod = new Map<string, PeriodSummary>();
  for (const row of allScopeSales) {
    const current = allScopeSalesByPeriod.get(row.periodKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      stores: new Set<string>(),
      minDate: row.salesDate,
      maxDate: row.salesDate,
    };
    current.salesAmount += row.salesAmount;
    current.salesQuantity += row.quantity;
    current.stores.add(row.storeId);
    current.minDate = pickEarlierDate(current.minDate, row.salesDate);
    current.maxDate = row.salesDate > current.maxDate ? row.salesDate : current.maxDate;
    allScopeSalesByPeriod.set(row.periodKey, current);
  }

  const weeklyTrend = buildWeeklyTrend(allScopeSalesByPeriod, selectedPeriods);
  const latestPeriod = selectedPeriods[selectedPeriods.length - 1];
  const latestSummary = allScopeSalesByPeriod.get(latestPeriod) ?? {
    salesAmount: 0,
    salesQuantity: 0,
    stores: new Set<string>(),
    minDate: '',
    maxDate: '',
  };
  const previousSummary = allScopeSalesByPeriod.get(getPreviousPeriodKey(latestPeriod)) ?? {
    salesAmount: 0,
    salesQuantity: 0,
    stores: new Set<string>(),
    minDate: '',
    maxDate: '',
  };
  const yoySummary = allScopeSalesByPeriod.get(getYoyPeriodKey(latestPeriod)) ?? {
    salesAmount: 0,
    salesQuantity: 0,
    stores: new Set<string>(),
    minDate: '',
    maxDate: '',
  };

  const totalSalesAmount = visibleSales.reduce((sum, item) => sum + item.salesAmount, 0);
  const salesAggregates = buildSalesAggregates(visibleSales, catalogMap);
  const allHistorySalesAggregates = buildSalesAggregates(allScopeSales, catalogMap);
  const inventoryAggregates = buildInventoryAggregates(scopeInventory, catalogMap);

  const inventorySkuSet = new Set(scopeInventory.map((row) => `${row.styleColor}#${row.sizeId}`));
  const soldSkuSet = new Set(visibleSales.map((row) => `${row.styleColor}#${row.sizeId}`));
  const dynamicRate = safeDivide(soldSkuSet.size, Math.max(inventorySkuSet.size, 1));
  const totalInventoryQuantity = scopeInventory.reduce((sum, row) => sum + row.availableInventory, 0);
  const totalInventoryValue = scopeInventory.reduce((sum, row) => sum + row.inventoryValue, 0);

  const recentPeriods = selectedPeriods.slice(-RECENT_TURNOVER_WEEKS);
  const recentSalesQuantity = recentPeriods.reduce(
    (sum, periodKey) => sum + (allScopeSalesByPeriod.get(periodKey)?.salesQuantity ?? 0),
    0,
  );
  const overallTurnoverDays = safeDivide(totalInventoryQuantity, Math.max(recentSalesQuantity / 28, 0.01));

  const topStyleProducts: TopProductRow[] = Array.from(salesAggregates.values())
    .map((item) => {
      const history = allHistorySalesAggregates.get(item.productId);
      const inventory = inventoryAggregates.get(item.productId);
      const recentStyleQty = recentPeriods.reduce(
        (sum, periodKey) => sum + (history?.weeks.get(periodKey)?.quantity ?? 0),
        0,
      );
      const currentInventory = inventory?.currentInventory ?? 0;
      const cumulativeSales = history?.salesQuantity ?? item.salesQuantity;
      const selloutRate = clampRatio(safeDivide(cumulativeSales, cumulativeSales + currentInventory));
      const turnoverDays = safeDivide(currentInventory, Math.max(recentStyleQty / 28, 0.01));

      return {
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        salesAmount: item.salesAmount,
        salesQuantity: item.salesQuantity,
        contributionRate: safeDivide(item.salesAmount, Math.max(totalSalesAmount, 1)),
        currentInventory,
        selloutRate,
        turnoverDays,
        source: 'actual' as const,
      };
    })
    .sort((left, right) => right.salesAmount - left.salesAmount);

  const { salesGrouped: styleColorSalesGrouped, inventoryGrouped: styleColorInventoryGrouped } = buildStyleColorAggregates(
    visibleSales,
    scopeInventory,
    catalogMap,
  );
  const { salesGrouped: allHistoryStyleColorSalesGrouped } = buildStyleColorAggregates(allScopeSales, [], catalogMap);

  const topProducts: TopProductRow[] = Array.from(styleColorSalesGrouped.values())
    .map((item) => {
      const history = allHistoryStyleColorSalesGrouped.get(item.productId);
      const inventory = styleColorInventoryGrouped.get(item.productId);
      const recentStyleColorQty = recentPeriods.reduce(
        (sum, periodKey) => sum + (history?.weeks.get(periodKey)?.quantity ?? 0),
        0,
      );
      const currentInventory = inventory?.currentInventory ?? 0;
      const cumulativeSales = history?.salesQuantity ?? item.salesQuantity;
      const selloutRate = clampRatio(safeDivide(cumulativeSales, cumulativeSales + currentInventory));
      const turnoverDays = safeDivide(currentInventory, Math.max(recentStyleColorQty / 28, 0.01));

      return {
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        salesAmount: item.salesAmount,
        salesQuantity: item.salesQuantity,
        contributionRate: safeDivide(item.salesAmount, Math.max(totalSalesAmount, 1)),
        currentInventory,
        selloutRate,
        turnoverDays,
        source: 'actual' as const,
      };
    })
    .sort((left, right) => right.salesAmount - left.salesAmount);

  const currentSeasonSalesBase = summarizeSeasonSales(visibleSales);
  const previousSeasonSalesBase = summarizeSeasonSales(
    allScopeSales.filter((row) => previousPeriodSet.has(row.periodKey)),
  );
  const yoySeasonSalesBase = summarizeSeasonSales(allScopeSales.filter((row) => yoyPeriodSet.has(row.periodKey)));

  const salesSeasonShare: SalesSeasonPoint[] = ALL_SEASON_KEYS.map((seasonKey) => {
    const current = currentSeasonSalesBase.summaryBySeason.get(seasonKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      tagAmount: 0,
    };
    const previous = previousSeasonSalesBase.summaryBySeason.get(seasonKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      tagAmount: 0,
    };
    const yoy = yoySeasonSalesBase.summaryBySeason.get(seasonKey) ?? {
      salesAmount: 0,
      salesQuantity: 0,
      tagAmount: 0,
    };

    const currentShare = safeDivide(current.salesAmount, Math.max(currentSeasonSalesBase.totalSalesAmount, 1));
    const previousShare = safeDivide(previous.salesAmount, Math.max(previousSeasonSalesBase.totalSalesAmount, 1));
    const yoyShare = safeDivide(yoy.salesAmount, Math.max(yoySeasonSalesBase.totalSalesAmount, 1));

    return {
      seasonKey,
      seasonLabel: SEASON_LABELS[seasonKey],
      salesAmount: current.salesAmount,
      salesQuantity: current.salesQuantity,
      shareRatio: currentShare,
      avgDiscount: current.tagAmount > 0 ? clampRatio(safeDivide(current.salesAmount, current.tagAmount)) : 0,
      wowShareDelta: previousPeriods.length > 0 ? currentShare - previousShare : null,
      yoyShareDelta: yoyPeriods.length > 0 ? currentShare - yoyShare : null,
      wowSalesDelta: previousPeriods.length > 0 && previous.salesAmount > 0
        ? safeDivide(current.salesAmount - previous.salesAmount, previous.salesAmount)
        : null,
      yoySalesDelta: yoyPeriods.length > 0 && yoy.salesAmount > 0
        ? safeDivide(current.salesAmount - yoy.salesAmount, yoy.salesAmount)
        : null,
    };
  });

  const seasonNewOldBase = new Map<
    SeasonKey,
    { newAmount: number; oldAmount: number; newTagAmount: number; oldTagAmount: number; newQty: number; oldQty: number }
  >();
  let newOldAnomalyCount = 0;
  for (const row of visibleSales) {
    const current = seasonNewOldBase.get(row.seasonKey) ?? {
      newAmount: 0,
      oldAmount: 0,
      newTagAmount: 0,
      oldTagAmount: 0,
      newQty: 0,
      oldQty: 0,
    };
    const isNew = row.styleYear === row.salesYear;
    if (!isNew && row.styleYear > row.salesYear) {
      newOldAnomalyCount += 1;
    }
    if (isNew) {
      current.newAmount += row.salesAmount;
      current.newTagAmount += row.tagAmount;
      current.newQty += row.quantity;
    } else {
      current.oldAmount += row.salesAmount;
      current.oldTagAmount += row.tagAmount;
      current.oldQty += row.quantity;
    }
    seasonNewOldBase.set(row.seasonKey, current);
  }
  const seasonNewOldShare: SeasonNewOldSharePoint[] = ALL_SEASON_KEYS.map((seasonKey) => {
    const current = seasonNewOldBase.get(seasonKey) ?? {
      newAmount: 0,
      oldAmount: 0,
      newTagAmount: 0,
      oldTagAmount: 0,
      newQty: 0,
      oldQty: 0,
    };
    const totalAmount = current.newAmount + current.oldAmount;
    const totalQty = current.newQty + current.oldQty;
    return {
      seasonKey,
      seasonLabel: SEASON_LABELS[seasonKey],
      newAmount: current.newAmount,
      oldAmount: current.oldAmount,
      newAmountRatio: safeDivide(current.newAmount, Math.max(totalAmount, 1)),
      oldAmountRatio: safeDivide(current.oldAmount, Math.max(totalAmount, 1)),
      newDiscount: current.newTagAmount > 0 ? clampRatio(safeDivide(current.newAmount, current.newTagAmount)) : null,
      oldDiscount: current.oldTagAmount > 0 ? clampRatio(safeDivide(current.oldAmount, current.oldTagAmount)) : null,
      newQty: current.newQty,
      oldQty: current.oldQty,
      newQtyRatio: safeDivide(current.newQty, Math.max(totalQty, 1)),
      oldQtyRatio: safeDivide(current.oldQty, Math.max(totalQty, 1)),
    };
  });

  const scopedLifecycleOptions = buildLifecycleOptionMetrics(visibleSales, scopeInventory, catalogMap).map((item) => item.option);
  const globalLifecycleOptions = buildLifecycleOptionMetrics(allSalesFacts, allInventoryFacts, catalogMap).map((item) => item.option);

  const totalSkuCount = Math.max(inventorySkuSet.size, 1);
  const skuEfficiency: SkuEfficiencyPoint[] = Array.from(
    new Set([...Array.from(salesAggregates.keys()), ...Array.from(inventoryAggregates.keys())]),
  )
    .map((productId) => {
      const selected = salesAggregates.get(productId);
      const history = allHistorySalesAggregates.get(productId);
      const inventory = inventoryAggregates.get(productId);
      const catalogEntry = catalogMap.get(productId);
      const currentInventory = inventory?.currentInventory ?? 0;
      const skuCount = Math.max(inventory?.skuCount ?? catalogEntry?.skuCount ?? 1, 1);
      const selectedSalesAmount = selected?.salesAmount ?? 0;
      const cumulativeSalesQty = history?.salesQuantity ?? selected?.salesQuantity ?? 0;
      const selloutRate = clampRatio(safeDivide(cumulativeSalesQty, cumulativeSalesQty + currentInventory));
      const inventoryDepth = safeDivide(currentInventory, skuCount);
      const styleSoldSkuCount = selected?.skuSet.size ?? 0;
      const styleDynamicRate = safeDivide(styleSoldSkuCount, skuCount);
      const contributionRate = safeDivide(selectedSalesAmount, Math.max(totalSalesAmount, 1));

      let labelType: SkuEfficiencyPoint['labelType'] = 'balanced';
      if (inventoryDepth > 12 && contributionRate < 0.02) labelType = 'high_stock_low_sales';
      else if (inventoryDepth < 3 && contributionRate > 0.03) labelType = 'high_sales_low_stock';
      else if (selloutRate > 0.72 && contributionRate > 0.025) labelType = 'high_efficiency';

      return {
        productId,
        productName: catalogEntry?.productName ?? selected?.productName ?? inventory?.productName ?? productId,
        categoryName: selected?.categoryName ?? inventory?.categoryName ?? catalogEntry?.categoryName ?? '未分类',
        inventoryDepth,
        salesContributionRate: contributionRate,
        selloutRate,
        dynamicRate: styleDynamicRate,
        currentInventory,
        salesAmount: selectedSalesAmount,
        labelType,
        source: 'actual' as const,
      };
    })
    .sort((left, right) => right.salesAmount - left.salesAmount);

  const seasonDiscountBase = new Map<SeasonKey, { salesAmount: number; tagAmount: number }>();
  for (const row of visibleSales) {
    const current = seasonDiscountBase.get(row.seasonKey) ?? { salesAmount: 0, tagAmount: 0 };
    current.salesAmount += row.salesAmount;
    current.tagAmount += row.tagAmount;
    seasonDiscountBase.set(row.seasonKey, current);
  }

  const runtimeCurrentYear = new Date().getFullYear();
  const seasonInventoryNewOldBase = new Map<
    SeasonKey,
    {
      newInventoryValue: number;
      oldInventoryValue: number;
      newInventoryQuantity: number;
      oldInventoryQuantity: number;
    }
  >();
  let inventoryFutureYearCount = 0;
  for (const row of scopeInventory) {
    const current = seasonInventoryNewOldBase.get(row.seasonKey) ?? {
      newInventoryValue: 0,
      oldInventoryValue: 0,
      newInventoryQuantity: 0,
      oldInventoryQuantity: 0,
    };
    const isNew = row.styleYear >= runtimeCurrentYear;
    if (row.styleYear > runtimeCurrentYear) {
      inventoryFutureYearCount += 1;
    }
    if (isNew) {
      current.newInventoryValue += row.inventoryValue;
      current.newInventoryQuantity += row.availableInventory;
    } else {
      current.oldInventoryValue += row.inventoryValue;
      current.oldInventoryQuantity += row.availableInventory;
    }
    seasonInventoryNewOldBase.set(row.seasonKey, current);
  }

  const seasonInventoryNewOldShare: SeasonInventoryNewOldPoint[] = ALL_SEASON_KEYS.map((seasonKey) => {
    const current = seasonInventoryNewOldBase.get(seasonKey) ?? {
      newInventoryValue: 0,
      oldInventoryValue: 0,
      newInventoryQuantity: 0,
      oldInventoryQuantity: 0,
    };
    const totalValue = current.newInventoryValue + current.oldInventoryValue;
    const totalQuantity = current.newInventoryQuantity + current.oldInventoryQuantity;
    return {
      seasonKey,
      seasonLabel: SEASON_LABELS[seasonKey],
      newInventoryValue: current.newInventoryValue,
      oldInventoryValue: current.oldInventoryValue,
      newInventoryQuantity: current.newInventoryQuantity,
      oldInventoryQuantity: current.oldInventoryQuantity,
      newValueRatio: safeDivide(current.newInventoryValue, Math.max(totalValue, 1)),
      oldValueRatio: safeDivide(current.oldInventoryValue, Math.max(totalValue, 1)),
      newQuantityRatio: safeDivide(current.newInventoryQuantity, Math.max(totalQuantity, 1)),
      oldQuantityRatio: safeDivide(current.oldInventoryQuantity, Math.max(totalQuantity, 1)),
    };
  });

  const seasonShare: SeasonSharePoint[] = (['spring', 'summer', 'autumn', 'winter'] as SeasonKey[]).map(
    (seasonKey) => {
      const inventoryValue = scopeInventory
        .filter((row) => row.seasonKey === seasonKey)
        .reduce((sum, row) => sum + row.inventoryValue, 0);
      const seasonDiscount = seasonDiscountBase.get(seasonKey);
      const avgDiscount =
        seasonDiscount && seasonDiscount.tagAmount > 0
          ? clampRatio(safeDivide(seasonDiscount.salesAmount, seasonDiscount.tagAmount))
          : 0;

      return {
        seasonKey,
        seasonLabel: SEASON_LABELS[seasonKey],
        inventoryValue,
        ratio: safeDivide(inventoryValue, Math.max(totalInventoryValue, 1)),
        avgDiscount,
      };
    },
  );

  const selectedStoreId = filters.stores.length === 1 ? filters.stores[0] : '';
  const selectedStoreName = selectedStoreId
    ? getExtractedStores().find((item) => item.storeId === selectedStoreId)?.storeName ||
      visibleSales.find((item) => item.storeId === selectedStoreId)?.storeName ||
      ''
    : '';
  const selectedStoreRegion = selectedStoreId ? storeRegionByStoreId.get(selectedStoreId) ?? '' : '';
  const regionScopedSales =
    selectedStoreId && selectedStoreRegion
      ? allSalesFacts.filter((row) => {
          const normalizedRegion = normalizeRegionName(row.region) || storeRegionByStoreId.get(row.storeId) || '';
          if (normalizedRegion !== selectedStoreRegion) return false;
          if (!selectedPeriodSet.has(row.periodKey)) return false;
          if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) return false;
          if (filters.products.length > 0 && !filters.products.includes(row.styleId)) return false;
          return true;
        })
      : visibleSales;
  const regionScopedYoySales =
    selectedStoreId && selectedStoreRegion
      ? allSalesFacts.filter((row) => {
          const normalizedRegion = normalizeRegionName(row.region) || storeRegionByStoreId.get(row.storeId) || '';
          if (normalizedRegion !== selectedStoreRegion) return false;
          if (!yoyPeriodSet.has(row.periodKey)) return false;
          if (filters.categories.length > 0 && !filters.categories.includes(row.categoryName)) return false;
          if (filters.products.length > 0 && !filters.products.includes(row.styleId)) return false;
          return true;
        })
      : allScopeSales.filter((row) => yoyPeriodSet.has(row.periodKey));

  const regionCategoryShareFull = attachCategoryShareYoyDelta(
    buildCategoryShareSeries(regionScopedSales),
    regionScopedYoySales,
  );
  const topCategoryNames = regionCategoryShareFull.slice(0, 10).map((item) => item.categoryName);
  const regionCategoryShare = condenseCategoryShareSeries(regionCategoryShareFull, topCategoryNames);
  const salesCategoryShare: SalesCategoryShareData = {
    region: regionCategoryShare,
    compareMode: selectedStoreId && selectedStoreRegion ? 'store_vs_region' : 'region_only',
    regionName: selectedStoreRegion || (filters.regions.length === 1 ? filters.regions[0] : '当前范围'),
  };

  if (salesCategoryShare.compareMode === 'store_vs_region') {
    const storeCategoryShareFull = attachCategoryShareYoyDelta(
      buildCategoryShareSeries(
        visibleSales.filter((row) => row.storeId === selectedStoreId),
        regionCategoryShareFull.map((item) => item.categoryName),
      ),
      allScopeSales.filter((row) => row.storeId === selectedStoreId && yoyPeriodSet.has(row.periodKey)),
      regionCategoryShareFull.map((item) => item.categoryName),
    );
    salesCategoryShare.store = condenseCategoryShareSeries(storeCategoryShareFull, topCategoryNames);
    salesCategoryShare.storeName = selectedStoreName || selectedStoreId;
  }

  const inventoryValueByStyle = new Map<string, number>();
  for (const row of scopeInventory) {
    inventoryValueByStyle.set(row.styleId, (inventoryValueByStyle.get(row.styleId) ?? 0) + row.inventoryValue);
  }

  const recentPeriodsForBadInventory = selectedPeriods.slice(-BAD_INVENTORY_WEEKS);
  let badInventoryValue = 0;
  inventoryAggregates.forEach((inventory, productId) => {
    const recentQty = recentPeriodsForBadInventory.reduce(
      (sum, periodKey) => sum + (allHistorySalesAggregates.get(productId)?.weeks.get(periodKey)?.quantity ?? 0),
      0,
    );
    const currentInventory = inventory.currentInventory;
    const turnoverDays = safeDivide(currentInventory, Math.max(recentQty / (Math.max(recentPeriodsForBadInventory.length, 1) * 7), 0.01));
    if (currentInventory > 0 && (recentQty === 0 || turnoverDays > 90)) {
      badInventoryValue += inventoryValueByStyle.get(productId) ?? 0;
    }
  });
  const badInventoryRatio = safeDivide(badInventoryValue, Math.max(totalInventoryValue, 1));

  const cumulativeSalesQuantity = allScopeSales.reduce((sum, item) => sum + item.quantity, 0);
  const overallSelloutRate = clampRatio(safeDivide(cumulativeSalesQuantity, cumulativeSalesQuantity + totalInventoryQuantity));
  const overallInventoryDepth = safeDivide(totalInventoryQuantity, totalSkuCount);

  const salesKpis: MetricCardData[] = [
    {
      title: '周销售金额',
      value: Math.round(latestSummary.salesAmount),
      unit: '元',
      helper: `最新观察周：${latestPeriod.replace('-W', ' W')}`,
      change: safeDivide(latestSummary.salesAmount - previousSummary.salesAmount, Math.max(previousSummary.salesAmount, 1)),
      changeLabel: '周环比',
      tone: buildMetricTone(latestSummary.salesAmount - previousSummary.salesAmount),
      badge: '实际口径',
    },
    {
      title: '周销售件数',
      value: latestSummary.salesQuantity,
      unit: '件',
      helper: '来自销售明细实际成交',
      change: safeDivide(
        latestSummary.salesQuantity - previousSummary.salesQuantity,
        Math.max(previousSummary.salesQuantity, 1),
      ),
      changeLabel: '周环比',
      tone: buildMetricTone(latestSummary.salesQuantity - previousSummary.salesQuantity),
      badge: '实际口径',
    },
    {
      title: '周环比增长率',
      value: safeDivide(latestSummary.salesAmount - previousSummary.salesAmount, Math.max(previousSummary.salesAmount, 1)),
      unit: '%',
      helper: '按周销售金额口径',
      tone: buildMetricTone(latestSummary.salesAmount - previousSummary.salesAmount),
      badge: '实际口径',
    },
    {
      title: '周同比增长率',
      value: safeDivide(latestSummary.salesAmount - yoySummary.salesAmount, Math.max(yoySummary.salesAmount, 1)),
      unit: '%',
      helper: '对比上一年同周销售金额',
      tone: buildMetricTone(latestSummary.salesAmount - yoySummary.salesAmount),
      badge: '实际口径',
    },
    {
      title: '单店产出',
      value: Math.round(safeDivide(latestSummary.salesAmount, Math.max(latestSummary.stores.size, 1))),
      unit: '元/店',
      helper: `${latestSummary.stores.size || 0} 家活跃门店`,
      change: safeDivide(latestSummary.salesAmount - previousSummary.salesAmount, Math.max(previousSummary.salesAmount, 1)),
      changeLabel: '趋势参考',
      tone: buildMetricTone(latestSummary.salesAmount - previousSummary.salesAmount),
      badge: '实际口径',
    },
  ];

  const inventoryKpis: MetricCardData[] = [
    {
      title: '总库存金额',
      value: Math.round(totalInventoryValue),
      unit: '元',
      helper: '库存 sheet 当前可用库存 × 吊牌价',
      badge: '实际口径',
    },
    {
      title: '总库存件数',
      value: totalInventoryQuantity,
      unit: '件',
      helper: '库存 sheet 当前可用库存汇总',
      badge: '实际口径',
    },
    {
      title: '库存周转天数',
      value: Math.round(overallTurnoverDays),
      unit: '天',
      helper: '当前库存 / 近4周日均销量',
      badge: '实际口径',
    },
    {
      title: '动销率',
      value: dynamicRate,
      unit: '%',
      helper: '有销售SKU数 / 总SKU数',
      badge: '实际口径',
    },
    {
      title: '不良库存占比',
      value: badInventoryRatio,
      unit: '%',
      helper: '近8周无销或周转高风险库存价值占比',
      badge: '实际口径',
    },
  ];

  const skuKpis: MetricCardData[] = [
    {
      title: '售罄率',
      value: overallSelloutRate,
      unit: '%',
      helper: '累计销量 / （累计销量 + 当前库存）',
      badge: '现货口径',
    },
    {
      title: '动销率',
      value: dynamicRate,
      unit: '%',
      helper: '有销售SKU数量 / 总SKU数量',
      badge: '实际口径',
    },
    {
      title: '销售贡献率',
      value: topStyleProducts[0]?.contributionRate ?? 0,
      unit: '%',
      helper: `头部商品：${topStyleProducts[0]?.productName ?? '暂无'}`,
      badge: '实际口径',
    },
    {
      title: '库存深度',
      value: Number(overallInventoryDepth.toFixed(1)),
      unit: '件/SKU',
      helper: '总库存数量 / SKU数量',
      badge: '实际口径',
    },
  ];

  const activeLifecycleOptions = lifecycleScopeMode === 'global' ? globalLifecycleOptions : scopedLifecycleOptions;
  const scopedFallbackProductId =
    topProducts[0]?.productId ?? scopedLifecycleOptions[0]?.value ?? globalLifecycleOptions[0]?.value ?? '';
  const selectedProductId =
    lifecycleTargetId && activeLifecycleOptions.some((item) => item.value === lifecycleTargetId)
      ? lifecycleTargetId
      : scopedFallbackProductId;
  const selectedLifecycleOption =
    activeLifecycleOptions.find((item) => item.value === selectedProductId) ??
    scopedLifecycleOptions.find((item) => item.value === selectedProductId) ??
    globalLifecycleOptions.find((item) => item.value === selectedProductId);
  const lifecycleScopeSales = lifecycleScopeMode === 'global' ? allSalesFacts : allScopeSales;
  const lifecycleScopeInventory = lifecycleScopeMode === 'global' ? allInventoryFacts : scopeInventory;
  const lifecycleSalesFacts = lifecycleScopeSales.filter((row) => row.styleColor === selectedProductId);
  const lifecycleCurrentInventory = lifecycleScopeInventory
    .filter((row) => row.styleColor === selectedProductId)
    .reduce((sum, row) => sum + row.availableInventory, 0);
  const lifecycleSalesQuantity = lifecycleScopeSales
    .filter((row) => row.styleColor === selectedProductId)
    .reduce((sum, row) => sum + row.quantity, 0);
  const lifecycleSelloutRate = clampRatio(
    safeDivide(lifecycleSalesQuantity, Math.max(lifecycleSalesQuantity + lifecycleCurrentInventory, 1)),
  );
  const lifecycleProduct = buildLifecycleSubject(
    selectedProductId,
    selectedLifecycleOption?.label ?? selectedProductId,
    lifecycleScopeSales,
    lifecycleScopeInventory,
  );
  const lifecycleData = buildLifecycleModel(
    lifecycleProduct,
    lifecycleSalesFacts,
    lifecycleCurrentInventory,
    lifecycleSelloutRate,
    filters.endPeriod,
  );

  const alerts = buildAlertRecords({
    topProducts: topProducts.slice(0, 20),
    allFacts: allScopeSales,
    scopeInventory,
    selectedPeriods,
  });

  const notes = [
    '销售、库存、门店已切换为你提供的 Excel 真实数据源。',
    '库存结构、SKU效率、售罄率、周转天数已基于当前库存快照重算，不再使用示例库存画像。',
    '库存风险预警已统一切换为 SKC 口径，安全库存仍按统一安全区间 30-45 天执行。',
    '主尺码当前按销售贡献率 + 需求稳定性自动识别，并优先参考 M、L。',
    '生命周期模块已按款色重算：已上市周数取当前自然周与首次到货自然周之差，剩余销售周数取库存覆盖周数与季节剩余周数的较小值。',
    ...(newOldAnomalyCount > 0
      ? [`发现 ${newOldAnomalyCount} 条 styleYear > salesYear 的记录，已按老品口径纳入季节新老品分析。`]
      : []),
    ...(inventoryFutureYearCount > 0
      ? [`发现 ${inventoryFutureYearCount} 条 styleYear > ${runtimeCurrentYear} 的库存记录，已按新品口径纳入季节库存新老货分析。`]
      : []),
  ];

  const dataNeeds = [
    '周库存快照或每日库存快照：用于补齐真实库存消化轨迹，并验证销售驱动生命周期预测的偏差。',
    '如需更精细的管理策略，可继续补充门店/区域/品类差异化安全库存阈值，替代当前统一 30 天下限。',
  ];

  return {
    filterOptions: linkedFilterOptions,
    filtersAppliedLabel: buildScopeLabel(filters, options),
    latestPeriodLabel: latestPeriod.replace('-W', ' W'),
    inventorySnapshotLabel: '当前库存快照（来自库存数据 sheet）',
    lifecycleSelector: {
      scopedOptions: scopedLifecycleOptions,
      globalOptions: globalLifecycleOptions,
      selectedProductId,
      scopeMode: lifecycleScopeMode,
    },
    salesKpis,
    inventoryKpis,
    skuKpis,
    lifecycleKpis: lifecycleData.lifecycleKpis,
    weeklyTrend,
    topProducts: topProducts.slice(0, 20),
    seasonShare,
    seasonInventoryNewOldShare,
    salesSeasonShare,
    seasonNewOldShare,
    salesCategoryShare,
    skuEfficiency: skuEfficiency.slice(0, 120),
    lifecycleProduct,
    lifecycleSales: lifecycleData.lifecycleSales,
    lifecycleInventory: lifecycleData.lifecycleInventory,
    alerts,
    notes,
    dataNeeds,
  };
};


