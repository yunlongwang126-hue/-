import React from 'react';
import * as echarts from 'echarts';
import { useEffect, useRef } from 'react';

interface ChartProps {
  title: string;
  option: echarts.EChartsOption;
  height?: string;
}

export const Chart: React.FC<ChartProps> = ({ title, option, height = '400px' }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);
  
  useEffect(() => {
    if (!chartRef.current) return;
    
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }
    
    chartInstance.current.setOption(option, true);
    
    const handleResize = () => {
      chartInstance.current?.resize();
    };
    
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [option]);

  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
      chartInstance.current = null;
    };
  }, []);
  
  return (
    <div className="h-fit overflow-hidden rounded-[28px] border border-stone-200 bg-white p-4 shadow-[0_14px_34px_rgba(41,37,36,0.08)]">
      {title ? (
        <div className="mb-3 flex items-center justify-between border-b border-stone-100 pb-2">
          <h3 className="text-[15px] font-semibold text-stone-900">{title}</h3>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] text-stone-500">
            CHART
          </span>
        </div>
      ) : null}
      <div ref={chartRef} style={{ height }} className="w-full" />
    </div>
  );
};
