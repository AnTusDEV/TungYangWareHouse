import React, { useState, useMemo } from 'react';
import {
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  Layers,
  Boxes,
  CheckCircle,
  LayoutGrid,
  RefreshCw,
  Settings,
  Plus,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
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
import { useInventoryStore } from '../../store/useInventoryStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatNumber, getStockStatus } from '../../lib/formatters';
import { CategoryItemsModal } from '../common/CategoryItemsModal';
import { WarehouseItemsModal } from '../common/WarehouseItemsModal';
import { Category, Warehouse } from '../../types/inventory';

const PIE_COLORS = [
  '#b91c1c', // Tung Yang Red
  '#d97706', // Tung Yang Gold/Amber
  '#059669', // Emerald
  '#2563eb', // Blue
  '#7c3aed', // Violet
  '#db2777', // Pink
  '#0d9488', // Teal
  '#ea580c', // Orange
  '#4f46e5', // Indigo
  '#65a30d', // Lime
];

type AlertTab = 'OUT' | 'LOW' | 'HIGH';
type PieMetricMode = 'sku' | 'qty';

function parseYearMonth(dateStr: string): string | null {
  if (!dateStr) return null;
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;

  const vnMatch = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (vnMatch) return `${vnMatch[3]}-${vnMatch[2]}`;

  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function Dashboard() {
  const {
    items,
    vouchers,
    categories,
    warehouses,
    theme,
    setActiveTab,
    setItemsFilterPreset,
    setQuickStockInItemId,
    isLoadingFromSQLServer,
    isSQLServerConnected,
    sqlServerError,
    fetchFromSQLServer,
    lockerSummary,
    fetchLockerSummary,
  } = useInventoryStore();
  const { currentUser } = useAuthStore();

  const [selectedCategoryModal, setSelectedCategoryModal] = useState<Category | null>(null);
  const [selectedWarehouseModal, setSelectedWarehouseModal] = useState<Warehouse | null>(null);
  const [pieMetricMode, setPieMetricMode] = useState<PieMetricMode>('sku');
  const [alertTab, setAlertTab] = useState<AlertTab | null>(null);

  const isDark = theme === 'dark';
  const tooltipStyle = useMemo(
    () => ({
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      borderColor: isDark ? '#334155' : '#cbd5e1',
      borderRadius: '12px',
      color: isDark ? '#f8fafc' : '#0f172a',
      fontSize: '12px',
      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)',
    }),
    [isDark]
  );

  // Operational metrics
  const totalItemsCount = items.length;
  const inVouchersCount = vouchers.filter((v) => v.type === 'IN').length;
  const outVouchersCount = vouchers.filter((v) => v.type === 'OUT').length;

  const outOfStockItems = useMemo(
    () => items.filter((item) => item.stockQuantity <= 0),
    [items]
  );
  const lowStockItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.stockQuantity > 0 &&
          Boolean(item.minStockLevel && item.minStockLevel > 0) &&
          item.stockQuantity < (item.minStockLevel || 0)
      ),
    [items]
  );
  const highStockItems = useMemo(
    () =>
      items.filter(
        (item) => Boolean(item.maxStockLevel && item.maxStockLevel > 0) && item.stockQuantity >= (item.maxStockLevel || 0)
      ),
    [items]
  );

  const effectiveAlertTab: AlertTab =
    alertTab ?? (outOfStockItems.length > 0 ? 'OUT' : lowStockItems.length > 0 ? 'LOW' : 'OUT');

  const activeAlertItems =
    effectiveAlertTab === 'OUT'
      ? outOfStockItems
      : effectiveAlertTab === 'LOW'
        ? lowStockItems
        : highStockItems;

  // 1. Category breakdown (keeps 0-value categories in legend, slices render > 0)
  const allCategoryBreakdown = useMemo(() => {
    return categories.map((cat) => {
      const catItems = items.filter(
        (i) =>
          i.categoryId === cat.id ||
          (cat.name && i.categoryName?.trim().toLowerCase() === cat.name.trim().toLowerCase())
      );
      const totalQty = catItems.reduce((sum, i) => sum + i.stockQuantity, 0);
      return {
        id: cat.id,
        name: cat.name,
        skuCount: catItems.length,
        totalQty,
        value: pieMetricMode === 'sku' ? catItems.length : totalQty,
        category: cat,
      };
    });
  }, [categories, items, pieMetricMode]);

  const pieSlices = useMemo(
    () => allCategoryBreakdown.filter((entry) => entry.value > 0),
    [allCategoryBreakdown]
  );

  const totalPieValue = useMemo(
    () => pieSlices.reduce((sum, entry) => sum + entry.value, 0),
    [pieSlices]
  );

  // 2. Monthly In/Out Bar Chart Data (last 6 active months)
  const monthlyData = useMemo(() => {
    const monthlyMap = new Map<string, { Nhập: number; Xuất: number }>();
    vouchers.forEach((v) => {
      const monthKey = parseYearMonth(v.date);
      if (!monthKey) return;
      const current = monthlyMap.get(monthKey) || { Nhập: 0, Xuất: 0 };
      if (v.type === 'IN') current.Nhập += v.totalQuantity || 0;
      else if (v.type === 'OUT') current.Xuất += v.totalQuantity || 0;
      monthlyMap.set(monthKey, current);
    });

    return Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, vals]) => {
        const [year, month] = key.split('-');
        return {
          name: month && year ? `Thg ${Number(month)}/${year}` : key,
          ...vals,
        };
      });
  }, [vouchers]);

  // 3. Top 5 Outbound Items (keep fullName for Tooltip)
  const topOutboundData = useMemo(() => {
    return items
      .map((item) => {
        const totalOut = vouchers
          .filter((v) => v.type === 'OUT')
          .flatMap((v) => v.items)
          .filter((line) => line.itemId === item.id)
          .reduce((sum, line) => sum + line.quantity, 0);
        return {
          fullName: item.name,
          shortName: item.name.length > 18 ? `${item.name.slice(0, 16)}…` : item.name,
          totalOut,
        };
      })
      .filter((d) => d.totalOut > 0)
      .sort((a, b) => b.totalOut - a.totalOut)
      .slice(0, 5);
  }, [items, vouchers]);

  // Skeleton loading state when initial SQL fetch is running on empty cache
  if (isLoadingFromSQLServer && items.length === 0 && warehouses.length === 0) {
    return (
      <div className="space-y-6 pb-6" aria-busy="true" aria-label="Đang tải dữ liệu tổng quan">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 animate-pulse space-y-3"
            >
              <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-7 w-20 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-40 rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          <div className="h-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse lg:col-span-2" />
        </div>
      </div>
    );
  }

  const totalAlertsCount = outOfStockItems.length + lowStockItems.length;

  return (
    <div className="space-y-6 pb-6">
      {/* SQL Server Sync / Error / Fallback Status Banner */}
      {!isLoadingFromSQLServer && sqlServerError && (
        <div
          role="status"
          className="p-4 rounded-2xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-start gap-2.5 text-amber-950 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Đang chạy ở chế độ dự phòng cục bộ (chưa đồng bộ được SQL Server)
              </p>
              <p className="text-amber-800 dark:text-amber-300 mt-0.5">{sqlServerError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                fetchFromSQLServer();
                fetchLockerSummary();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Thử kết nối lại</span>
            </button>
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-600/40 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 hover:bg-amber-100/60 dark:hover:bg-slate-800 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Kiểm tra Cài đặt</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Empty Onboarding Card when system has no master data yet */}
      {!isLoadingFromSQLServer && items.length === 0 && warehouses.length === 0 && (
        <div className="p-6 rounded-2xl border border-amber-500/30 bg-white dark:bg-slate-900 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Hệ thống kho chưa có dữ liệu ban đầu
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isSQLServerConnected
                ? 'Kết nối SQL Server đã sẵn sàng. Hãy tạo phòng kho đầu tiên và nhập danh mục hàng hóa (hoặc import từ Excel) để bắt đầu.'
                : 'Hãy tạo phòng kho và thêm danh mục hàng hóa để bắt đầu quản lý nhập - xuất - tồn.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('warehouses')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
            >
              <WarehouseIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Tạo Phòng Kho</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('items')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-xs font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm / Import Hàng Hóa</span>
            </button>
          </div>
        </div>
      )}

      {/* 4 Focused Interactive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Master Inventory */}
        <button
          type="button"
          onClick={() => {
            setItemsFilterPreset({ categoryId: 'ALL', warehouseId: 'ALL', stockStatus: 'ALL' });
            setActiveTab('items');
          }}
          className="text-left w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-amber-500/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span className="text-xs font-semibold group-hover:text-red-700 dark:group-hover:text-amber-400 transition-colors">
              Tổng Mặt Hàng
            </span>
            <Package className="h-4 w-4 text-red-700 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatNumber(totalItemsCount)}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            Tại {formatNumber(warehouses.length)} phòng kho &bull; {formatNumber(categories.length)} nhóm hàng
          </div>
        </button>

        {/* KPI 2: Urgent Stock Alerts (Out + Low) */}
        <button
          type="button"
          onClick={() => {
            setItemsFilterPreset({
              categoryId: 'ALL',
              warehouseId: 'ALL',
              stockStatus: outOfStockItems.length > 0 ? 'OUT' : lowStockItems.length > 0 ? 'LOW' : 'ALL',
            });
            setActiveTab('items');
          }}
          className={`text-left w-full p-4 rounded-2xl border shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all group ${
            outOfStockItems.length > 0
              ? 'border-rose-500/40 bg-rose-500/5 dark:bg-rose-500/10 hover:border-rose-500/70'
              : lowStockItems.length > 0
                ? 'border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/10 hover:border-amber-500/70'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/50'
          }`}
        >
          <div
            className={`flex items-center justify-between ${
              outOfStockItems.length > 0
                ? 'text-rose-700 dark:text-rose-400'
                : lowStockItems.length > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            <span className="text-xs font-semibold">Cần Nhập Bổ Sung</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums ${
              outOfStockItems.length > 0
                ? 'text-rose-700 dark:text-rose-400'
                : lowStockItems.length > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatNumber(totalAlertsCount)}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
            <span className="text-rose-700 dark:text-rose-400 font-semibold">
              {formatNumber(outOfStockItems.length)} hết kho
            </span>
            {' · '}
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              {formatNumber(lowStockItems.length)} sắp hết
            </span>
          </div>
        </button>

        {/* KPI 3: Vouchers Summary */}
        <button
          type="button"
          onClick={() => setActiveTab('stock-in')}
          className="text-left w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-amber-500/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span className="text-xs font-semibold group-hover:text-red-700 dark:group-hover:text-amber-400 transition-colors">
              Chứng Từ Nhập / Xuất
            </span>
            <div className="flex items-center gap-1">
              <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <ArrowUpRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatNumber(inVouchersCount + outVouchersCount)}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Nhập: {formatNumber(inVouchersCount)}
            </span>
            {' · '}
            <span className="text-rose-700 dark:text-rose-400 font-semibold">
              Xuất: {formatNumber(outVouchersCount)}
            </span>
          </div>
        </button>

        {/* KPI 4: Staff Locker Summary */}
        <button
          type="button"
          onClick={() => setActiveTab('lockers')}
          className="text-left w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-amber-500/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
            <span className="text-xs font-semibold group-hover:text-red-700 dark:group-hover:text-amber-400 transition-colors">
              Tủ Đồ Nhân Sự
            </span>
            <LayoutGrid className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {lockerSummary.isLoading && lockerSummary.totalSlots === 0
              ? '—'
              : lockerSummary.totalSlots > 0
                ? `${formatNumber(lockerSummary.occupiedSlots)}/${formatNumber(lockerSummary.totalSlots)}`
                : 'Chưa đồng bộ'}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
            {lockerSummary.totalSlots > 0
              ? `Trống: ${formatNumber(lockerSummary.emptySlots)} · Bảo trì: ${formatNumber(lockerSummary.maintenanceSlots)} (${lockerSummary.totalCabinets} tủ)`
              : lockerSummary.error
                ? 'Nhấn để mở Quản lý tủ đồ'
                : 'Ô đã cấp / tổng ô tủ'}
          </div>
        </button>
      </div>

      {/* Row 1: Actionable Urgent Stock Table + Top Outbound Items */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Urgent Stock Alerts Table (OUT / LOW / HIGH) */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <AlertTriangle
                  className={`h-4 w-4 ${
                    effectiveAlertTab === 'OUT'
                      ? 'text-rose-600 dark:text-rose-400'
                      : effectiveAlertTab === 'LOW'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-blue-400'
                  }`}
                />
                <span>Cảnh Báo Định Mức Tồn Kho</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {effectiveAlertTab === 'OUT'
                  ? 'Các mặt hàng có số lượng tồn = 0, cần nhập bổ sung ngay'
                  : effectiveAlertTab === 'LOW'
                    ? 'Các mặt hàng có tồn thấp hơn định mức tối thiểu đã cài đặt'
                    : 'Các mặt hàng đã chạm hoặc vượt định mức tối đa'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setItemsFilterPreset({
                  categoryId: 'ALL',
                  warehouseId: 'ALL',
                  stockStatus: effectiveAlertTab,
                });
                setActiveTab('items');
              }}
              className="text-xs text-red-700 dark:text-amber-400 hover:underline font-semibold self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded shrink-0"
            >
              Xem tất cả ({formatNumber(activeAlertItems.length)}) &rarr;
            </button>
          </div>

          {/* Threshold Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-3" role="tablist" aria-label="Phân loại cảnh báo tồn kho">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveAlertTab === 'OUT'}
              onClick={() => setAlertTab('OUT')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 tabular-nums ${
                effectiveAlertTab === 'OUT'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Hết hàng ({formatNumber(outOfStockItems.length)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveAlertTab === 'LOW'}
              onClick={() => setAlertTab('LOW')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 tabular-nums ${
                effectiveAlertTab === 'LOW'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Sắp hết ({formatNumber(lowStockItems.length)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveAlertTab === 'HIGH'}
              onClick={() => setAlertTab('HIGH')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 tabular-nums ${
                effectiveAlertTab === 'HIGH'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Tồn nhiều ({formatNumber(highStockItems.length)})
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold uppercase">
                <tr>
                  <th className="p-3">Mã Hàng</th>
                  <th className="p-3">Tên Sản Phẩm</th>
                  <th className="p-3">Kho</th>
                  <th className="p-3 text-right">
                    {effectiveAlertTab === 'HIGH' ? 'Tồn / Tối đa' : 'Tồn / Tối thiểu'}
                  </th>
                  <th className="p-3 text-center">Trạng Thái</th>
                  {effectiveAlertTab !== 'HIGH' && <th className="p-3 text-right">Thao Tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeAlertItems.length > 0 ? (
                  activeAlertItems.slice(0, 6).map((item) => {
                    const st = getStockStatus(item.stockQuantity, item.minStockLevel, item.maxStockLevel);
                    const thresholdVal =
                      effectiveAlertTab === 'HIGH' ? item.maxStockLevel : item.minStockLevel;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="p-3 font-medium text-slate-900 dark:text-slate-100">
                          {item.name}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {item.warehouseName}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap tabular-nums">
                          <span className={`font-bold ${st.textClass}`}>
                            {formatNumber(item.stockQuantity)}
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {' '}
                            / {thresholdVal ? formatNumber(thresholdVal) : '—'} {item.unitName}
                          </span>
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                        </td>
                        {effectiveAlertTab !== 'HIGH' && (
                          <td className="p-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickStockInItemId(item.id);
                                setActiveTab('stock-in');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Nhập ngay</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={effectiveAlertTab !== 'HIGH' ? 6 : 5} className="p-8 text-center text-slate-600 dark:text-slate-400">
                      <div className="flex flex-col items-center gap-1.5">
                        <CheckCircle className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-xs font-semibold">
                          {effectiveAlertTab === 'OUT'
                            ? 'Tất cả hàng hóa đều còn tồn trong kho.'
                            : effectiveAlertTab === 'LOW'
                              ? 'Không có mặt hàng nào dưới định mức tối thiểu.'
                              : 'Không có mặt hàng nào vượt định mức tối đa.'}
                        </span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top 5 Most Consumed Items */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Top 5 Xuất Kho Nhiều Nhất
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tổng lượng xuất cấp phát theo phiếu xuất
              </p>
            </div>
          </div>

          <div className="h-64 w-full my-auto">
            {topOutboundData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topOutboundData} layout="vertical" margin={{ left: 8, right: 12 }}>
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
                  <Bar dataKey="totalOut" name="Tổng xuất" fill="#d97706" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                Chưa có dữ liệu xuất kho
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Category Distribution + Monthly In/Out */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Pie chart - Phân bổ theo Nhóm */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Phân Bổ Theo Nhóm Hàng
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {pieMetricMode === 'sku'
                  ? 'Tỷ trọng số đầu mặt hàng (SKU) theo nhóm'
                  : 'Cộng gộp số lượng tồn (đa đơn vị tính)'}
              </p>
            </div>
            <Layers className="h-4 w-4 text-red-700 dark:text-amber-400 shrink-0 mt-0.5" />
          </div>

          {/* Toggle SKU vs Total Quantity */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs mb-2 self-start">
            <button
              type="button"
              onClick={() => setPieMetricMode('sku')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                pieMetricMode === 'sku'
                  ? 'bg-white dark:bg-slate-900 text-red-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Theo số mã (SKU)
            </button>
            <button
              type="button"
              onClick={() => setPieMetricMode('qty')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                pieMetricMode === 'qty'
                  ? 'bg-white dark:bg-slate-900 text-red-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Theo tổng SL
            </button>
          </div>

          <div className="h-56 w-full relative my-auto">
            {pieSlices.length > 0 ? (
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
                      onClick={(_, index) => {
                        const clicked = pieSlices[index];
                        if (clicked?.category) {
                          setSelectedCategoryModal(clicked.category);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {pieSlices.map((entry, index) => (
                        <Cell
                          key={`cell-${entry.id}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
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
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                Chưa có dữ liệu phân bổ theo nhóm hàng
              </div>
            )}
          </div>

          {/* Interactive Legend */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs max-h-40 overflow-y-auto">
            {allCategoryBreakdown.map((entry, index) => {
              const pct =
                totalPieValue > 0 && entry.value > 0
                  ? Math.round((entry.value / totalPieValue) * 100)
                  : 0;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedCategoryModal(entry.category)}
                  className="flex items-center gap-2 text-left p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors group"
                  title="Nhấn để xem chi tiết sản phẩm thuộc nhóm này"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                  />
                  <span className="text-slate-700 dark:text-slate-300 truncate group-hover:text-red-700 dark:group-hover:text-amber-400 font-medium">
                    {entry.name}
                  </span>
                  <span className="ml-auto font-semibold text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-amber-400 tabular-nums shrink-0">
                    {formatNumber(entry.value)}
                    {entry.value > 0 ? ` (${pct}%)` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Bar chart - Biểu đồ Nhập vs Xuất theo Tháng */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Biểu Đồ Nhập - Xuất Kho Theo Tháng
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                So sánh tổng lượng nhập kho và xuất cấp phát 6 tháng gần nhất
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                <span>Nhập kho</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                <span>Xuất kho</span>
              </div>
            </div>
          </div>

          <div className="h-64 w-full my-auto">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} barGap={6}>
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
                  <Bar dataKey="Nhập" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Xuất" fill="#e11d48" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                Chưa có dữ liệu phiếu nhập / xuất theo tháng
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Warehouse Quick Breakdown Cards */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Boxes className="h-4 w-4 text-red-700 dark:text-amber-400" />
              <span>Tra Cứu Nhanh Tồn Kho Theo Phòng Kho</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Nhấn vào từng phòng kho bên dưới để xem danh sách vật tư tồn chi tiết
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('warehouses')}
            className="text-xs text-red-700 dark:text-amber-400 hover:underline font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded shrink-0"
          >
            Sơ đồ kho &rarr;
          </button>
        </div>

        {warehouses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {warehouses.map((wh) => {
              const whItems = items.filter(
                (i) =>
                  i.warehouseId === wh.id ||
                  (wh.name && i.warehouseName?.trim().toLowerCase() === wh.name.trim().toLowerCase())
              );
              const totalQty = whItems.reduce((sum, i) => sum + i.stockQuantity, 0);

              return (
                <button
                  key={wh.id}
                  type="button"
                  onClick={() => setSelectedWarehouseModal(wh)}
                  className="text-left w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 bg-slate-50/70 dark:bg-slate-800/30 hover:bg-amber-50/40 dark:hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all group flex flex-col justify-between"
                >
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-amber-500/15 text-red-800 dark:text-amber-300 border border-amber-500/30">
                        {wh.code}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-400 group-hover:text-red-700 dark:group-hover:text-amber-400 font-medium">
                        Xem chi tiết &rarr;
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm group-hover:text-red-700 dark:group-hover:text-amber-400 transition-colors">
                      {wh.name}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      Quản kho: {wh.manager || 'Chưa phân công'}
                    </p>
                  </div>

                  <div className="w-full mt-3 pt-2 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-600 dark:text-slate-400">
                      {formatNumber(whItems.length)} mặt hàng
                    </span>
                    <span className="font-bold text-red-700 dark:text-amber-400">
                      {formatNumber(totalQty)} tồn
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-600 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Chưa có phòng kho nào được thiết lập.
          </div>
        )}
      </div>

      {/* Category Items Detail Modal */}
      <CategoryItemsModal
        isOpen={selectedCategoryModal !== null}
        onClose={() => setSelectedCategoryModal(null)}
        category={selectedCategoryModal}
      />

      {/* Warehouse Items Detail Modal */}
      <WarehouseItemsModal
        isOpen={selectedWarehouseModal !== null}
        onClose={() => setSelectedWarehouseModal(null)}
        warehouse={selectedWarehouseModal}
      />
    </div>
  );
}
