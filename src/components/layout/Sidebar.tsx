import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Warehouse,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Settings,
  ChevronLeft,
  ChevronRight,
  Users,
  AlertTriangle,
  PieChart,
  LayoutGrid,
  RefreshCw,
  X,
} from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useAuthStore } from '../../store/useAuthStore';
import { TabType } from '../../types/inventory';
import faviconImg from '../../../favicon.webp';

interface SidebarProps {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: TabType;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

export function Sidebar({
  isCollapsed,
  setIsCollapsed,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {
    activeTab,
    setActiveTab,
    items,
    isLoadingFromSQLServer,
    isSQLServerConnected,
    sqlServerError,
    fetchFromSQLServer,
    setItemsFilterPreset,
  } = useInventoryStore();
  const { currentUser } = useAuthStore();

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  // Out of stock count
  const outOfStockCount = items.filter((item) => item.stockQuantity <= 0).length;

  const operationalItems: NavItem[] = [
    { id: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'warehouses', label: 'Kho', icon: <Warehouse className="h-4 w-4" /> },
    {
      id: 'items',
      label: 'Hàng hóa',
      icon: <Package className="h-4 w-4" />,
      badge: outOfStockCount > 0 ? outOfStockCount : undefined,
    },
    { id: 'stock-in', label: 'Nhập kho', icon: <ArrowDownLeft className="h-4 w-4 text-emerald-500" /> },
    { id: 'stock-out', label: 'Xuất kho', icon: <ArrowUpRight className="h-4 w-4 text-rose-500" /> },
    { id: 'lockers', label: 'Quản lý tủ đồ', icon: <LayoutGrid className="h-4 w-4 text-amber-500" /> },
    { id: 'statistics', label: 'Thống kê', icon: <PieChart className="h-4 w-4" /> },
    { id: 'categories', label: 'Danh mục', icon: <Boxes className="h-4 w-4" /> },
  ];

  const adminItems: NavItem[] =
    currentUser?.role === 'admin'
      ? [
          { id: 'accounts', label: 'Tài khoản', icon: <Users className="h-4 w-4 text-amber-500" /> },
          { id: 'settings', label: 'Cài đặt', icon: <Settings className="h-4 w-4" /> },
        ]
      : [];

  const handleSelectTab = (tabId: TabType) => {
    setActiveTab(tabId);
    onCloseMobile();
  };

  const renderNavItem = (item: NavItem, collapsed: boolean) => {
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectTab(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          isActive
            ? 'bg-gradient-to-r from-red-700 via-red-600 to-amber-600 text-white shadow-md shadow-red-700/20 border border-amber-400/30'
            : 'text-slate-700 dark:text-slate-300 hover:text-red-700 dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-red-950/40'
        }`}
        title={collapsed ? item.label : undefined}
      >
        <div
          className={`flex items-center justify-center shrink-0 ${
            isActive
              ? 'text-amber-200 dark:text-amber-300'
              : 'text-slate-500 dark:text-slate-400 group-hover:text-red-600 dark:group-hover:text-amber-400'
          }`}
        >
          {item.icon}
        </div>

        {!collapsed && <span className="truncate">{item.label}</span>}

        {/* Badge for Alert Counter */}
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`ml-auto flex items-center justify-center px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
              isActive
                ? 'bg-amber-300 text-red-950'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
            } ${collapsed ? 'absolute top-1 right-1 text-[10px] px-1 py-0' : ''}`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarBody = (collapsed: boolean, mobile: boolean) => (
    <>
      {/* App Brand Header - Tung Yang Red Gold Identity */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200 dark:border-amber-500/20 bg-slate-50/80 dark:bg-gradient-to-r dark:from-slate-950 dark:via-red-950/40 dark:to-slate-950">
        {!collapsed && (
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src={faviconImg}
              alt="Logo Tung Yang"
              className="h-10 w-10 rounded-full object-cover shadow-md shadow-amber-500/20 shrink-0"
            />
            <div className="truncate">
              <h1 className="text-sm font-black text-red-700 dark:text-amber-400 tracking-wider truncate leading-tight uppercase">
                TUNG YANG
              </h1>
              <p className="text-xs text-amber-800 dark:text-red-300 font-bold tracking-wide truncate">
                PM Phòng hành chính
              </p>
            </div>
          </div>
        )}

        {collapsed && !mobile && (
          <div className="flex items-center justify-center w-full">
            <img
              src={faviconImg}
              alt="Logo Tung Yang"
              className="h-9 w-9 rounded-full object-cover shadow-md shadow-amber-500/20 shrink-0"
            />
          </div>
        )}

        {/* Desktop Toggle Collapse Button */}
        {!mobile && (
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            className={`hidden md:flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 dark:border-amber-500/30 bg-white dark:bg-slate-900 text-slate-600 dark:text-amber-400 hover:text-red-700 dark:hover:text-white hover:bg-amber-50 dark:hover:bg-red-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors ${
              collapsed ? 'mx-auto mt-2' : ''
            }`}
            title={isCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          >
            {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}

        {/* Mobile Close Button */}
        {mobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
            className="flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {operationalItems.map((item) => renderNavItem(item, collapsed))}

        {adminItems.length > 0 && (
          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
            {!collapsed && (
              <div className="px-3 pb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Quản trị hệ thống
              </div>
            )}
            {adminItems.map((item) => renderNavItem(item, collapsed))}
          </div>
        )}
      </nav>

      {/* Bottom Real Sync Status Box */}
      {!collapsed && (
        <div className="p-3 m-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-300 space-y-2">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>Đồng bộ SQL</span>
            {isLoadingFromSQLServer ? (
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                Đang tải...
              </span>
            ) : isSQLServerConnected ? (
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Đã kết nối
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Dự phòng cục bộ
              </span>
            )}
          </div>

          {!isLoadingFromSQLServer && !isSQLServerConnected && (
            <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-800">
              {sqlServerError && (
                <p className="text-xs text-rose-700 dark:text-rose-400 line-clamp-2">
                  {sqlServerError}
                </p>
              )}
              <button
                type="button"
                onClick={() => fetchFromSQLServer()}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Thử kết nối lại</span>
              </button>
            </div>
          )}

          {outOfStockCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setItemsFilterPreset({ stockStatus: 'OUT' });
                handleSelectTab('items');
              }}
              className="w-full flex items-center gap-1.5 text-left text-rose-700 dark:text-rose-400 font-semibold pt-1.5 border-t border-slate-200/80 dark:border-slate-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{outOfStockCount} hàng đã hết kho</span>
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 transition-all duration-300 z-30 select-none ${
          isCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside
            aria-label="Menu điều hướng di động"
            className="relative z-10 flex flex-col w-72 max-w-[82vw] h-full border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 shadow-2xl select-none"
          >
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
