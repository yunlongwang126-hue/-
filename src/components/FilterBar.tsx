import React from 'react';
import type { FilterOptions } from '../types';
import { getUniqueValues } from '../data/mockData';

interface FilterBarProps {
  filters: FilterOptions;
  onTimeRangeChange: (timeRange: 'week' | 'month') => void;
  onWeeksChange: (weeks: number[]) => void;
  onMonthsChange: (months: number[]) => void;
  onSeasonsChange: (seasons: string[]) => void;
  onRegionsChange: (regions: string[]) => void;
  onStoresChange: (stores: string[]) => void;
  onCategoriesChange: (categories: string[]) => void;
  onReset: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  onTimeRangeChange,
  onWeeksChange,
  onMonthsChange,
  onSeasonsChange,
  onRegionsChange,
  onStoresChange,
  onCategoriesChange,
  onReset,
}) => {
  const uniqueValues = getUniqueValues();
  const seasonLabels: Record<string, string> = {
    spring: '春季',
    summer: '夏季',
    autumn: '秋季',
    winter: '冬季',
  };
  
  const toggleArrayValue = (arr: (string | number)[], value: string | number): (string | number)[] => {
    if (arr.includes(value)) {
      return arr.filter(v => v !== value);
    }
    return [...arr, value];
  };
  
  const handleSelectAll = <T extends string | number>(arr: T[], allValues: T[] | undefined, setter: (values: T[]) => void) => {
    if (arr.length === allValues?.length) {
      setter([] as T[]);
    } else {
      setter(allValues || []);
    }
  };
  
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6">
      {/* 第一行：时间选择 */}
      <div className="mb-4 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-4">
          <span className="font-semibold text-gray-700 whitespace-nowrap">时间筛选：</span>
          <div className="flex gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={filters.timeRange === 'week'}
                onChange={() => onTimeRangeChange('week')}
                className="cursor-pointer"
              />
              <span className="text-sm text-gray-600">周</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={filters.timeRange === 'month'}
                onChange={() => onTimeRangeChange('month')}
                className="cursor-pointer"
              />
              <span className="text-sm text-gray-600">月</span>
            </label>
          </div>
          
          {/* 周选择 */}
          {filters.timeRange === 'week' && (
            <div className="flex gap-2">
              <button
                onClick={() => handleSelectAll(filters.weeks, uniqueValues.weeks, onWeeksChange)}
                className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
              >
                {filters.weeks.length === uniqueValues.weeks.length ? '取消全选' : '全选'}
              </button>
              <div className="flex gap-1 flex-wrap">
                {uniqueValues.weeks.map(week => (
                  <button
                    key={week}
                    onClick={() => onWeeksChange(toggleArrayValue(filters.weeks, week) as number[])}
                    className={`px-2 py-1 text-xs rounded transition ${
                      filters.weeks.includes(week)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    W{week}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {/* 月选择 */}
          {filters.timeRange === 'month' && (
            <div className="flex gap-2">
              <button
                onClick={() => handleSelectAll(filters.months, uniqueValues.months, onMonthsChange)}
                className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
              >
                {filters.months.length === uniqueValues.months.length ? '取消全选' : '全选'}
              </button>
              <div className="flex gap-1 flex-wrap">
                {uniqueValues.months.map(month => (
                  <button
                    key={month}
                    onClick={() => onMonthsChange(toggleArrayValue(filters.months, month) as number[])}
                    className={`px-2 py-1 text-xs rounded transition ${
                      filters.months.includes(month)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {month}月
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 第二行：季节、地区等多选过滤器 */}
      <div className="space-y-3">
        {/* 季节选择 */}
        <div className="flex items-start gap-4">
          <span className="font-semibold text-gray-700 whitespace-nowrap pt-1">季節：</span>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => handleSelectAll(filters.seasons, undefined, onSeasonsChange)}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
            >
              全选
            </button>
            {uniqueValues.seasons.map(season => (
              <button
                key={season}
                onClick={() => onSeasonsChange(toggleArrayValue(filters.seasons, season) as string[])}
                className={`px-2 py-1 text-xs rounded transition ${
                  filters.seasons.includes(season)
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {seasonLabels[season]}
              </button>
            ))}
          </div>
        </div>
        
        {/* 地区选择 */}
        <div className="flex items-start gap-4">
          <span className="font-semibold text-gray-700 whitespace-nowrap pt-1">地区：</span>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => handleSelectAll(filters.regions, uniqueValues.regions, onRegionsChange)}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
            >
              {filters.regions.length === uniqueValues.regions.length ? '取消全选' : '全选'}
            </button>
            {uniqueValues.regions.map(region => (
              <button
                key={region}
                onClick={() => onRegionsChange(toggleArrayValue(filters.regions, region) as string[])}
                className={`px-2 py-1 text-xs rounded transition ${
                  filters.regions.includes(region)
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {region}
              </button>
            ))}
          </div>
        </div>
        
        {/* 门店选择 */}
        <div className="flex items-start gap-4">
          <span className="font-semibold text-gray-700 whitespace-nowrap pt-1">门店：</span>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => handleSelectAll(filters.stores, uniqueValues.stores, onStoresChange)}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
            >
              {filters.stores.length === uniqueValues.stores.length ? '取消全选' : '全选'}
            </button>
            <div className="flex gap-1 flex-wrap">
              {uniqueValues.stores.map(store => (
                <button
                  key={store}
                  onClick={() => onStoresChange(toggleArrayValue(filters.stores, store) as string[])}
                  className={`px-2 py-1 text-xs rounded transition ${
                    filters.stores.includes(store)
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {store}
                </button>
              ))}
            </div>
          </div>
        </div>
        
        {/* 品类选择 */}
        <div className="flex items-start gap-4">
          <span className="font-semibold text-gray-700 whitespace-nowrap pt-1">品类：</span>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => handleSelectAll(filters.categories, uniqueValues.categories, onCategoriesChange)}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
            >
              {filters.categories.length === uniqueValues.categories.length ? '取消全选' : '全选'}
            </button>
            {uniqueValues.categories.map(category => (
              <button
                key={category}
                onClick={() => onCategoriesChange(toggleArrayValue(filters.categories, category) as string[])}
                className={`px-2 py-1 text-xs rounded transition ${
                  filters.categories.includes(category)
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
        
        {/* 商品选择 */}
        {/* 商品过滤已移除 */}
      </div>
      
      {/* 重置按钮 */}
      <div className="mt-4 pt-4 border-t border-gray-200 flex justify-end">
        <button
          onClick={onReset}
          className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition font-medium"
        >
          重置筛选
        </button>
      </div>
    </div>
  );
};
