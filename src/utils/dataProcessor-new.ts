import type { SalesData, FilterOptions } from '../types';
import { getSalesData, getDataSummary } from '../data/mockData';

// 简化的过滤销售数据
export const filterSalesData = (filters: FilterOptions): SalesData[] => {
  let data = getSalesData();
  
  if (filters.regions.length > 0) {
    data = data.filter(d => filters.regions.includes(d.region));
  }
  
  if (filters.stores.length > 0) {
    data = data.filter(d => filters.stores.includes(d.storeName));
  }
  
  if (filters.categories.length > 0) {
    data = data.filter(d => filters.categories.includes(d.categoryName));
  }
  
  return data;
};

// 简化聚合
export const aggregateSalesData = (filters: FilterOptions) => {
  const filtered = filterSalesData(filters);
  const totalSales = filtered.reduce((sum, d) => sum + d.salesAmount, 0);
  
  return {
    sales: filtered,
    totalSalesAmount: totalSales,
    totalQuantity: filtered.reduce((sum, d) => sum + d.quantity, 0),
  };
};

// 简化KPI 
export const calculateKPIs = (_filters: FilterOptions) => {
  const summary = getDataSummary();
  return [
    { title: '销售总额', value: Math.round(summary.totalSalesAmount), unit: '元' },
    { title: '销售件数', value: summary.totalQuantity, unit: '件' },
    { title: '销售记录数', value: summary.salesDataCount, unit: '条' },
    { title: '平均折扣', value: summary.avgDiscount, unit: '%' },
  ];
};

// 空实现，避免错误
export const getWeeklySalesTrend = () => [];
export const getDiscountTrend = () => [];
export const getProductStructure = () => [];
export const getInventoryDigestionRate = () => [];
export const getTopSellingProducts = () => [];
export const getStorePerformance = () => [];
