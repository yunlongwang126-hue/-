import type { SalesData, InventoryData } from '../types';
import salesDataRaw from './sales-data.json';
import inventoryDataRaw from './inventory-data.json';

// 类型断言
const salesDataTyped: SalesData[] = salesDataRaw as SalesData[];
const inventoryDataTyped: InventoryData[] = inventoryDataRaw as InventoryData[];

// 缓存
let cachedSalesData: SalesData[] | null = null;
let cachedInventoryData: InventoryData[] | null = null;

// 获取销售数据
export const getSalesData = (): SalesData[] => {
  if (!cachedSalesData) {
    cachedSalesData = salesDataTyped;
  }
  return cachedSalesData;
};

// 获取库存数据
export const getInventoryData = (): InventoryData[] => {
  if (!cachedInventoryData) {
    cachedInventoryData = inventoryDataTyped;
  }
  return cachedInventoryData;
};

// 获取所有唯一值，用于筛选器
export const getUniqueValues = () => {
  const salesData = getSalesData();
  
  // 从销售数据中提取唯一值
  const weeks = Array.from(new Set(salesData.map(d => d.salesWeek))).sort((a, b) => a - b);
  const months = Array.from(new Set(salesData.map(d => d.salesMonth))).sort((a, b) => a - b);
  const years = Array.from(new Set(salesData.map(d => d.salesYear))).sort((a, b) => b - a);
  const seasons = Array.from(new Set(salesData.map(d => d.seasonName))).sort();
  const regions = Array.from(new Set(salesData.map(d => d.region))).sort();
  const stores = Array.from(new Set(salesData.map(d => d.storeName))).sort();
  const categories = Array.from(new Set(salesData.map(d => d.categoryName))).sort();
  const colors = Array.from(new Set(salesData.map(d => d.colorName))).sort();
  const sizes = Array.from(new Set(salesData.map(d => d.sizeName))).sort();
  
  return {
    weeks,
    months,
    years,
    seasons,
    regions,
    stores,
    categories,
    colors,
    sizes,
  };
};

// 生成统计信息
export const getDataSummary = () => {
  const salesData = getSalesData();
  const inventoryData = getInventoryData();
  const uniqueValues = getUniqueValues();
  
  const totalSalesAmount = salesData.reduce((sum, d) => sum + d.salesAmount, 0);
  const totalQuantity = salesData.reduce((sum, d) => sum + d.quantity, 0);
  const avgDiscount = salesData.length > 0 
    ? salesData.reduce((sum, d) => {
        const discountPercent = parseFloat(d.discountRate.replace('%', ''));
        return sum + discountPercent;
      }, 0) / salesData.length 
    : 0;
  
  return {
    salesDataCount: salesData.length,
    inventoryDataCount: inventoryData.length,
    totalSalesAmount: Math.round(totalSalesAmount * 100) / 100,
    totalQuantity,
    avgDiscount: Math.round(avgDiscount * 100) / 100,
    uniqueRegions: uniqueValues.regions.length,
    uniqueStores: uniqueValues.stores.length,
    uniqueCategories: uniqueValues.categories.length,
    uniqueStyles: new Set(salesData.map(d => d.styleId)).size,
  };
};
