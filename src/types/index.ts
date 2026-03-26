export interface SalesData {
  salesDate: string;
  region: string;
  parentStoreId: string;
  parentStoreName: string;
  storeId: string;
  storeName: string;
  styleYear: number;
  seasonName: string;
  categoryName: string;
  styleId: string;
  colorName: string;
  colorId: string;
  sizeName: string;
  sizeId: string;
  tagPrice: number;
  quantity: number;
  tagAmount: number;
  salesAmount: number;
  discountRate: string;
  salesYear: number;
  salesMonth: number;
  salesWeek: number;
  styleColor: string;
}

export interface InventoryData {
  date: string;
  season: string;
  storeId: string;
  storeName: string;
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  value: number;
  stockInQuantity: number;
  soldQuantity: number;
  stockTurnover: number;
}

export interface FilterOptions {
  timeRange: 'week' | 'month';
  weeks: number[];
  months: number[];
  years: number[];
  seasons: string[];
  regions: string[];
  stores: string[];
  categories: string[];
  colors: string[];
  sizes: string[];
}

export interface KPICard {
  title: string;
  value: number | string;
  unit?: string;
  change: number;
  changeType: 'yoy' | 'mom';
  trend: 'up' | 'down' | 'neutral';
}

export interface StoreSales {
  storeId: string;
  storeName: string;
  salesAmount: number;
  salesQuantity: number;
  yoyGrowth: number;
  momGrowth: number;
  avgDiscount: number;
  promotionSales: number;
  promotionCompletion: number;
}

export interface Product {
  productId: string;
  productName: string;
  category: string;
  salesAmount: number;
  salesQuantity: number;
  inventory: number;
  selloutRate: number;
  avgDiscount: number;
  turnover: number;
}

export interface PromotedProduct {
  storeId: string;
  storeName: string;
  promotionTask: number;
  actualSales: number;
  completion: number;
  yoyChange: number;
}

export interface AggregatedData {
  sales: SalesData[];
  inventory: InventoryData[];
  stores: StoreSales[];
  topProducts: Product[];
  promotedProducts: PromotedProduct[];
}

export interface DashboardFilters {
  startPeriod: string;
  endPeriod: string;
  regions: string[];
  stores: string[];
  categories: string[];
  products: string[];
}

export type LifecycleScopeMode = 'scoped' | 'global';

export interface LifecycleContext {
  targetId?: string;
  scopeMode?: LifecycleScopeMode;
}

export interface SelectOption {
  label: string;
  value: string;
  meta?: string;
}

export interface DashboardFilterOptions {
  periods: SelectOption[];
  regions: SelectOption[];
  stores: SelectOption[];
  categories: SelectOption[];
  products: SelectOption[];
}

export interface LifecycleSelectorData {
  scopedOptions: SelectOption[];
  globalOptions: SelectOption[];
  selectedProductId: string;
  scopeMode: LifecycleScopeMode;
}

export interface SalesFact {
  salesDate: string;
  periodKey: string;
  periodLabel: string;
  salesYear: number;
  region: string;
  storeId: string;
  storeName: string;
  styleId: string;
  styleColor: string;
  styleYear: number;
  seasonName: string;
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  categoryName: string;
  categoryGroup: string;
  colorName: string;
  colorId: string;
  sizeName: string;
  sizeId: string;
  tagPrice: number;
  quantity: number;
  salesAmount: number;
  tagAmount: number;
  discountRate: number;
}

export interface InventorySnapshot {
  snapshotDate: string;
  region?: string;
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  storeId: string;
  storeName: string;
  productId: string;
  productName: string;
  categoryName: string;
  categoryGroup: string;
  quantity: number;
  value: number;
  stockInQuantity: number;
  soldQuantity: number;
  stockTurnover: number;
  listingDate?: string;
  firstArrivalDate?: string;
  colorId?: string;
  colorName?: string;
  sizeId?: string;
  tagPrice?: number;
  styleColor?: string;
}

export interface ProductMaster {
  productId: string;
  productName: string;
  categoryName: string;
  categoryGroup: string;
  seasonName: string;
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  styleYear: number;
  firstSalesDate: string;
  firstPeriodKey: string;
  sizeCount: number;
  colorCount: number;
  dominantColorName: string;
  listingDate?: string;
  firstArrivalDate?: string;
  currentInventory?: number;
}

export interface LifecycleSubject {
  productId: string;
  productName: string;
  firstSalesDate: string;
  firstPeriodKey: string;
  listingDate?: string;
  firstArrivalDate?: string;
  seasonName?: string;
  seasonKey?: 'spring' | 'summer' | 'autumn' | 'winter';
  styleYear?: number;
}

export interface MetricCardData {
  title: string;
  value: number | string;
  unit?: string;
  helper?: string;
  change?: number;
  changeLabel?: string;
  tone?: 'positive' | 'negative' | 'neutral';
  badge?: string;
}

export interface WeeklyTrendPoint {
  periodKey: string;
  periodLabel: string;
  salesAmount: number;
  salesQuantity: number;
  wowGrowth: number | null;
  yoyGrowth: number | null;
  storeOutput: number;
}

export interface TopProductRow {
  productId: string;
  productName: string;
  categoryName: string;
  salesAmount: number;
  salesQuantity: number;
  contributionRate: number;
  currentInventory: number;
  selloutRate: number;
  turnoverDays: number;
  source: 'actual' | 'estimated';
}

export interface SkuEfficiencyPoint {
  productId: string;
  productName: string;
  categoryName: string;
  inventoryDepth: number;
  salesContributionRate: number;
  selloutRate: number;
  dynamicRate: number;
  currentInventory: number;
  salesAmount: number;
  labelType: 'high_efficiency' | 'high_stock_low_sales' | 'high_sales_low_stock' | 'balanced';
  source: 'actual' | 'estimated';
}

export interface LifecyclePoint {
  lifeWeek: number;
  label: string;
  salesAmount: number;
  inventoryQty: number;
  stage: '上市期' | '成长期' | '成熟期' | '衰退期';
  source: 'actual' | 'estimated';
}

export interface AlertRecord {
  id: string;
  type: '库存周转预警' | '滞销预警' | '断码预警' | '畅销预警';
  level: 'high' | 'medium' | 'info';
  subject: string;
  metricValue: string;
  ruleLabel: string;
  status: 'triggered' | 'pending';
  source: 'actual' | 'estimated' | 'pending';
  suggestion: string;
}

export interface SeasonSharePoint {
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  inventoryValue: number;
  ratio: number;
  avgDiscount: number;
}

export interface SeasonInventoryNewOldPoint {
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  newInventoryValue: number;
  oldInventoryValue: number;
  newInventoryQuantity: number;
  oldInventoryQuantity: number;
  newValueRatio: number;
  oldValueRatio: number;
  newQuantityRatio: number;
  oldQuantityRatio: number;
}

export interface SalesSeasonPoint {
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  salesAmount: number;
  salesQuantity: number;
  shareRatio: number;
  avgDiscount: number;
  wowShareDelta: number | null;
  yoyShareDelta: number | null;
  wowSalesDelta: number | null;
  yoySalesDelta: number | null;
}

export interface SeasonNewOldSharePoint {
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  newAmount: number;
  oldAmount: number;
  newAmountRatio: number;
  oldAmountRatio: number;
  newDiscount: number | null;
  oldDiscount: number | null;
  newQty: number;
  oldQty: number;
  newQtyRatio: number;
  oldQtyRatio: number;
}

export interface CategorySharePoint {
  categoryName: string;
  salesAmount: number;
  salesQuantity: number;
  amountRatio: number;
  quantityRatio: number;
  yoyAmountRatioDelta?: number | null;
  yoyQuantityRatioDelta?: number | null;
}

export interface SalesCategoryShareData {
  region: CategorySharePoint[];
  store?: CategorySharePoint[];
  compareMode: 'region_only' | 'store_vs_region';
  storeName?: string;
  regionName?: string;
}

export interface DashboardData {
  filterOptions: DashboardFilterOptions;
  filtersAppliedLabel: string;
  latestPeriodLabel: string;
  inventorySnapshotLabel: string;
  lifecycleSelector: LifecycleSelectorData;
  salesKpis: MetricCardData[];
  inventoryKpis: MetricCardData[];
  skuKpis: MetricCardData[];
  lifecycleKpis: MetricCardData[];
  weeklyTrend: WeeklyTrendPoint[];
  topProducts: TopProductRow[];
  seasonShare: SeasonSharePoint[];
  seasonInventoryNewOldShare: SeasonInventoryNewOldPoint[];
  salesSeasonShare: SalesSeasonPoint[];
  seasonNewOldShare: SeasonNewOldSharePoint[];
  salesCategoryShare: SalesCategoryShareData;
  skuEfficiency: SkuEfficiencyPoint[];
  lifecycleProduct: LifecycleSubject | null;
  lifecycleSales: LifecyclePoint[];
  lifecycleInventory: LifecyclePoint[];
  alerts: AlertRecord[];
  notes: string[];
  dataNeeds: string[];
}
