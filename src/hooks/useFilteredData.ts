import { useState, useMemo, useCallback } from 'react';
import type { FilterOptions } from '../types';

export const useFilteredData = () => {
  // 初始化过滤条件
  const [filters, setFilters] = useState<FilterOptions>({
    timeRange: 'month',
    weeks: [],
    months: [],
    years: [],
    seasons: [],
    regions: [],
    stores: [],
    categories: [],
    colors: [],
    sizes: [],
  });
  
  // 聚合数据(简化)
  const aggregatedData = useMemo(() => ({
    sales: [],
    totalSalesAmount: 0,
    totalQuantity: 0,
  }), []);
  
  // KPI指标(简化)
  const kpis = useMemo(() => [], []);
  
  // 更新过滤条件的回调函数
  const updateTimeRange = useCallback((timeRange: 'week' | 'month') => {
    setFilters(prev => ({ ...prev, timeRange }));
  }, []);
  
  const updateWeeks = useCallback((weeks: number[]) => {
    setFilters(prev => ({ ...prev, weeks }));
  }, []);
  
  const updateMonths = useCallback((months: number[]) => {
    setFilters(prev => ({ ...prev, months }));
  }, []);
  
  const updateSeasons = useCallback((seasons: string[]) => {
    setFilters(prev => ({ ...prev, seasons }));
  }, []);
  
  const updateRegions = useCallback((regions: string[]) => {
    setFilters(prev => ({ ...prev, regions }));
  }, []);
  
  const updateStores = useCallback((stores: string[]) => {
    setFilters(prev => ({ ...prev, stores }));
  }, []);
  
  const updateCategories = useCallback((categories: string[]) => {
    setFilters(prev => ({ ...prev, categories }));
  }, []);
  
  const updateProducts = useCallback((products: string[]) => {
    setFilters(prev => ({ ...prev, categories: products }));
  }, []);
  
  const updateYears = useCallback((years: number[]) => {
    setFilters(prev => ({ ...prev, years }));
  }, []);
  
  const updateColors = useCallback((colors: string[]) => {
    setFilters(prev => ({ ...prev, colors }));
  }, []);
  
  const updateSizes = useCallback((sizes: string[]) => {
    setFilters(prev => ({ ...prev, sizes }));
  }, []);
  
  const resetFilters = useCallback(() => {
    setFilters({
      timeRange: 'month',
      weeks: [],
      months: [],
      years: [],
      seasons: [],
      regions: [],
      stores: [],
      categories: [],
      colors: [],
      sizes: [],
    });
  }, []);
  
  return {
    filters,
    aggregatedData,
    kpis,
    updateTimeRange,
    updateWeeks,
    updateMonths,
    updateSeasons,
    updateRegions,
    updateStores,
    updateCategories,
    updateProducts,
    updateYears,
    updateColors,
    updateSizes,
    resetFilters,
  };
};
