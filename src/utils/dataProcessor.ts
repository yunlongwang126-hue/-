import type { SalesData, InventoryData, FilterOptions } from '../types';
import { getSalesData, getInventoryData } from '../data/mockData';

// 简化的过滤销售数据函数
export const filterSalesData = (filters: FilterOptions): SalesData[] => {
  let data = getSalesData();
  
  // 按周过滤
  if (filters.timeRange === 'week' && filters.weeks.length > 0) {
    data = data.filter(d => filters.weeks.includes(d.salesWeek));
  }
  // 按月过滤
  else if (filters.timeRange === 'month' && filters.months.length > 0) {
    data = data.filter(d => filters.months.includes(d.salesMonth));
  }
  
  // 按年份过滤
  if (filters.years.length > 0) {
    data = data.filter(d => filters.years.includes(d.salesYear));
  }
  
  // 按季节过滤
  if (filters.seasons.length > 0) {
    data = data.filter(d => filters.seasons.includes(d.seasonName));
  }
  
  // 按地区过滤
  if (filters.regions.length > 0) {
    data = data.filter(d => filters.regions.includes(d.region));
  }
  
   // 按门店过滤
  if (filters.stores.length > 0) {
    data = data.filter(d => filters.stores.includes(d.storeName));
  }
  
  // 按品类过滤
  if (filters.categories.length > 0) {
    data = data.filter(d => filters.categories.includes(d.categoryName));
  }
  
  // 按颜色过滤
  if (filters.colors.length > 0) {
    data = data.filter(d => filters.colors.includes(d.colorName));
  }
  
  // 按尺码过滤  
  if (filters.sizes.length > 0) {
    data = data.filter(d => filters.sizes.includes(d.sizeName));
  }
  
  return data;
};

// 过滤库存数据
export const filterInventoryData = (filters: FilterOptions): InventoryData[] => {
  let data = getInventoryData();
  
  if (filters.seasons.length > 0) {
    data = data.filter(d => filters.seasons.includes(d.season));
  }
  
  if (filters.stores.length > 0) {
    data = data.filter(d => filters.stores.includes(d.storeName));
  }
  
  if (filters.categories.length > 0) {
    data = data.filter(d => filters.categories.includes(d.category));
  }
  
  return data;
};

// 聚合销售数据 - 简化版本
export const aggregateSalesData = (_filters: FilterOptions) => {
  return { sales: [], totalSalesAmount: 0, totalQuantity: 0 };
};

// 计算KPI指标 - 简化版本
export const calculateKPIs = (_filters: FilterOptions) => {
  return [];
};

// 获取周级销售趋势
export const getWeeklySalesTrend = (_filters: FilterOptions) => {
  return [];
};

// 获取折扣趋势
export const getDiscountTrend = (_filters: FilterOptions) => {
  return [];
};

// 获取商品结构
export const getProductStructure = (_filters: FilterOptions) => {
  return [];
};

// 获取库存消化率
export const getInventoryDigestionRate = (_filters: FilterOptions) => {
  return [];
};
