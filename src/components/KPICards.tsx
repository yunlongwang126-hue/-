import React from 'react';
import type { KPICard } from '../types';

interface KPICardsProps {
  kpis: KPICard[];
}

export const KPICards: React.FC<KPICardsProps> = ({ kpis }) => {
  const getTrendIcon = (trend: 'up' | 'down' | 'neutral') => {
    if (trend === 'up') return '▲';
    if (trend === 'down') return '▼';
    return '→';
  };
  
  const getTrendColor = (trend: 'up' | 'down' | 'neutral') => {
    if (trend === 'up') return 'text-red-600';
    if (trend === 'down') return 'text-green-600';
    return 'text-gray-600';
  };
  
  // 显示前9个KPI（排除动销率、断码率、单款效率之后的）
  const displayKPIs = kpis.slice(0, 9);
  
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
      {displayKPIs.map((kpi, index) => (
        <div
          key={index}
          className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition"
        >
          <div className="text-xs text-gray-500 mb-2 truncate">{kpi.title}</div>
          <div className="flex items-baseline justify-between mb-3">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl md:text-xl font-bold text-gray-900">
                {typeof kpi.value === 'number' ? kpi.value.toLocaleString() : kpi.value}
              </span>
              {kpi.unit && <span className="text-xs text-gray-500">{kpi.unit}</span>}
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <div className={getTrendColor(kpi.trend)}>
              <span className="mr-1">{getTrendIcon(kpi.trend)}</span>
              <span className="font-medium">
                {kpi.change > 0 ? '+' : ''}{kpi.change.toFixed(1)}%
              </span>
            </div>
            <span className="text-gray-400">
              {kpi.changeType === 'yoy' ? '同比' : '环比'}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};
