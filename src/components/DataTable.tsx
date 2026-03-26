import React, { useState, useMemo, useEffect } from 'react';
import type { FilterOptions, SalesData } from '../types';
import { getSalesData } from '../data/mockData';
import { getUniqueValues } from '../data/mockData';

interface UniqueValues {
  regions: string[];
  stores: string[];
  categories: string[];
  colors: string[];
  sizes: string[];
}

export const DataTable: React.FC = () => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [uniqueValues, setUniqueValues] = useState<UniqueValues>({
    regions: [],
    stores: [],
    categories: [],
    colors: [],
    sizes: [],
  });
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

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = getSalesData();
        const uniques = getUniqueValues();
        setSalesData(data);
        setUniqueValues(uniques);
        setIsLoading(false);
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : String(e);
        console.error('Error loading data:', errMsg);
        setError(errMsg);
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // 过滤数据
  const filteredData = useMemo(() => {
    if (!salesData.length) return [];

    let result = salesData;

    if (filters.regions.length > 0) {
      result = result.filter(d => filters.regions.includes(d.region));
    }

    if (filters.stores.length > 0) {
      result = result.filter(d => filters.stores.includes(d.storeName));
    }

    if (filters.categories.length > 0) {
      result = result.filter(d => filters.categories.includes(d.categoryName));
    }

    return result.slice(0, 100); // 只显示前100条
  }, [filters, salesData]);

  // 统计
  const stats = useMemo(() => ({
    total: filteredData.length,
    totalSales: filteredData.reduce((sum, d) => sum + d.salesAmount, 0),
    totalQty: filteredData.reduce((sum, d) => sum + d.quantity, 0),
  }), [filteredData]);

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded">
        <h2 className="text-red-800 font-bold">加载数据失败</h2>
        <p className="text-red-600">{error}</p>
        <pre className="text-xs bg-red-100 p-2 mt-2 overflow-auto">{error}</pre>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 text-center">加载中...</div>
    );
  }

  if (!salesData || salesData.length === 0) {
    return (
      <div className="p-6 bg-yellow-50 border border-yellow-200 rounded">
        <h2 className="text-yellow-800 font-bold">没有数据</h2>
        <p className="text-yellow-600">无法加载销售数据</p>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white">
      <h1 className="text-2xl font-bold mb-4">销售数据仪表板</h1>

      {/* 过滤器 */}
      <div className="mb-6 p-4 bg-gray-50 rounded">
        <h2 className="font-semibold mb-3">筛选条件</h2>

        <div className="grid grid-cols-4 gap-4">
          {/* 地区 */}
          <div>
            <label className="text-sm font-medium">地区</label>
            <select
              multiple
              value={filters.regions}
              onChange={(e) => setFilters({...filters, regions: Array.from(e.target.selectedOptions, (o: HTMLOptionElement) => o.value)})}
              className="w-full border p-2 rounded text-sm"
              size={3}
            >
              {uniqueValues.regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          {/* 门店 */}
          <div>
            <label className="text-sm font-medium">门店</label>
            <select
              multiple
              value={filters.stores}
              onChange={(e) => setFilters({...filters, stores: Array.from(e.target.selectedOptions, (o: HTMLOptionElement) => o.value)})}
              className="w-full border p-2 rounded text-sm"
              size={3}
            >
              {uniqueValues.stores.slice(0, 10).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* 品类 */}
          <div>
            <label className="text-sm font-medium">品类</label>
            <select
              multiple
              value={filters.categories}
              onChange={(e) => setFilters({...filters, categories: Array.from(e.target.selectedOptions, (o: HTMLOptionElement) => o.value)})}
              className="w-full border p-2 rounded text-sm"
              size={3}
            >
              {uniqueValues.categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <button
            onClick={() => setFilters({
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
            })}
            className="bg-blue-500 text-white px-4 py-2 rounded self-end"
          >
            重置
          </button>
        </div>
      </div>

      {/* 统计指标 */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-blue-50 p-4 rounded">
          <div className="text-sm text-gray-600">销售总额</div>
          <div className="text-2xl font-bold">¥{Math.round(stats.totalSales).toLocaleString()}</div>
        </div>
        <div className="bg-green-50 p-4 rounded">
          <div className="text-sm text-gray-600">销售件数</div>
          <div className="text-2xl font-bold">{stats.totalQty}</div>
        </div>
        <div className="bg-purple-50 p-4 rounded">
          <div className="text-sm text-gray-600">交易笔数</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </div>
        <div className="bg-orange-50 p-4 rounded">
          <div className="text-sm text-gray-600">平均单价</div>
          <div className="text-2xl font-bold">¥{stats.total > 0 ? Math.round(stats.totalSales / stats.total) : 0}</div>
        </div>
      </div>

      {/* 数据表 */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-gray-200">
              <th className="border p-2 text-left">日期</th>
              <th className="border p-2 text-left">地区</th>
              <th className="border p-2 text-left">门店</th>
              <th className="border p-2 text-left">品类</th>
              <th className="border p-2 text-left">款式编号</th>
              <th className="border p-2 text-left">颜色</th>
              <th className="border p-2 text-right">吊牌价</th>
              <th className="border p-2 text-right">实销金额</th>
              <th className="border p-2 text-right">折扣</th>
              <th className="border p-2 text-right">数量</th>
            </tr>
          </thead>
          <tbody>
            {filteredData.map((row, idx) => (
              <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="border p-2">{row.salesDate.split('-').slice(1).join('-')}</td>
                <td className="border p-2">{row.region}</td>
                <td className="border p-2">{row.storeName}</td>
                <td className="border p-2">{row.categoryName}</td>
                <td className="border p-2 text-xs">{row.styleId}</td>
                <td className="border p-2">{row.colorName}</td>
                <td className="border p-2 text-right">¥{row.tagPrice}</td>
                <td className="border p-2 text-right font-semibold">¥{Math.round(row.salesAmount)}</td>
                <td className="border p-2 text-right">{row.discountRate}</td>
                <td className="border p-2 text-right">{row.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 text-sm text-gray-600">
        共展示 {filteredData.length} 条记录 (总共 {salesData.length} 条)
      </div>
    </div>
  );
};
