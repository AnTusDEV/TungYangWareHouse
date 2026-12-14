import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { formatNumber } from '../../lib/formatters';
import { Category } from '../../types/inventory';

interface TopOutboundItem {
  fullName: string;
  shortName: string;
  totalOut: number;
}

interface PieSliceItem {
  id: string;
  name: string;
  skuCount: number;
  totalQty: number;
  value: number;
  category: Category;
}

interface MonthlyDataItem {
  name: string;
  Nhập: number;
  Xuất: number;
}

export function TopOutboundBarChart({
  data,
  isDark,
  tooltipStyle,
}: {
  data: TopOutboundItem[];
  isDark: boolean;
  tooltipStyle: React.CSSProperties;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
        Chưa có dữ liệu xuất kho
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#cbd5e1'} opacity={0.45} />
        <XAxis
          type="number"
          stroke={isDark ? '#94a3b8' : '#475569'}
          fontSize={12}
          tickLine={false}
          tickFormatter={(v) => formatNumber(Number(v))}
        />
        <YAxis
          dataKey="shortName"
          type="category"
          stroke={isDark ? '#cbd5e1' : '#334155'}
          fontSize={12}
          tickLine={false}
          width={108}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
          formatter={(val: unknown) => [formatNumber(Number(val)), 'Tổng xuất']}
        />
        <Bar
          dataKey="totalOut"
          name="Tổng xuất"
          fill="#d97706"
          radius={[0, 6, 6, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryPieChart({
  pieSlices,
  pieColors,
  totalPieValue,
  pieMetricMode,
  isDark,
  tooltipStyle,
  onSelectCategory,
}: {
  pieSlices: PieSliceItem[];
  pieColors: string[];
  totalPieValue: number;
  pieMetricMode: 'sku' | 'qty';
  isDark: boolean;
  tooltipStyle: React.CSSProperties;
  onSelectCategory: (category: Category) => void;
}) {
  if (pieSlices.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
        Chưa có dữ liệu phân bổ theo nhóm hàng
      </div>
    );
  }

  return (
    <>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pieSlices}
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={3}
            dataKey="value"
            isAnimationActive={false}
            onClick={(_, index) => {
              const clicked = pieSlices[index];
              if (clicked?.category) {
                onSelectCategory(clicked.category);
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            {pieSlices.map((entry, index) => (
              <Cell
                key={`cell-${entry.id}`}
                fill={pieColors[index % pieColors.length]}
                stroke="none"
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            itemStyle={{ color: isDark ? '#f8fafc' : '#0f172a' }}
            labelStyle={{ color: isDark ? '#f8fafc' : '#0f172a', fontWeight: 600 }}
            formatter={(val: unknown) => {
              const num = Number(val);
              const pct = totalPieValue > 0 ? Math.round((num / totalPieValue) * 100) : 0;
              return [
                `${formatNumber(num)} ${pieMetricMode === 'sku' ? 'mã hàng' : 'đơn vị'} (${pct}%)`,
                pieMetricMode === 'sku' ? 'Số mặt hàng' : 'Tổng tồn',
              ];
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums leading-tight">
          {formatNumber(totalPieValue)}
        </span>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {pieMetricMode === 'sku' ? 'mã hàng' : 'tổng tồn'}
        </span>
      </div>
    </>
  );
}

export function MonthlyInOutBarChart({
  data,
  isDark,
  tooltipStyle,
}: {
  data: MonthlyDataItem[];
  isDark: boolean;
  tooltipStyle: React.CSSProperties;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
        Chưa có dữ liệu phiếu nhập / xuất theo tháng
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} barGap={6}>
        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#cbd5e1'} opacity={0.45} />
        <XAxis dataKey="name" stroke={isDark ? '#cbd5e1' : '#334155'} fontSize={12} tickLine={false} />
        <YAxis
          stroke={isDark ? '#94a3b8' : '#475569'}
          fontSize={12}
          tickLine={false}
          tickFormatter={(v) => formatNumber(Number(v))}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(val: unknown, name: unknown) => [formatNumber(Number(val)), String(name)]}
        />
        <Bar dataKey="Nhập" fill="#10b981" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="Xuất" fill="#e11d48" radius={[6, 6, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
