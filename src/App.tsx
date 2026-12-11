import React, { Suspense, lazy, useState, useEffect } from 'react';
import { useInventoryStore } from './store/useInventoryStore';
import { useAuthStore } from './store/useAuthStore';
import { LoginView } from './components/auth/LoginView';

const Sidebar = lazy(() =>
  import('./components/layout/Sidebar').then((m) => ({ default: m.Sidebar }))
);
const Header = lazy(() =>
  import('./components/layout/Header').then((m) => ({ default: m.Header }))
);
const Dashboard = lazy(() =>
  import('./components/dashboard/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const WarehouseManager = lazy(() =>
  import('./components/warehouses/WarehouseManager').then((m) => ({
    default: m.WarehouseManager,
  }))
);
const ItemManager = lazy(() =>
  import('./components/items/ItemManager').then((m) => ({ default: m.ItemManager }))
);
const StockInManager = lazy(() =>
  import('./components/stock-in/StockInManager').then((m) => ({
    default: m.StockInManager,
  }))
);
const StockOutManager = lazy(() =>
  import('./components/stock-out/StockOutManager').then((m) => ({
    default: m.StockOutManager,
  }))
);
const LockerManager = lazy(() =>
  import('./components/lockers/LockerManager').then((m) => ({
    default: m.LockerManager,
  }))
);
const StatisticsView = lazy(() =>
  import('./components/statistics/StatisticsView').then((m) => ({
    default: m.StatisticsView,
  }))
);
const CategoryUnitManager = lazy(() =>
  import('./components/categories/CategoryUnitManager').then((m) => ({
    default: m.CategoryUnitManager,
  }))
);
const AccountManager = lazy(() =>
  import('./components/auth/AccountManager').then((m) => ({
    default: m.AccountManager,
  }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);

function ViewFallback() {
  return (
    <div className="flex items-center justify-center min-h-[240px] text-xs font-medium text-slate-500 dark:text-slate-400">
      <div className="flex items-center gap-2.5">
        <span className="h-4 w-4 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
        <span>Đang tải dữ liệu màn hình...</span>
      </div>
    </div>
  );
}

function AppShellFallback() {
  return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-100 dark:bg-[#0b132b] text-slate-600 dark:text-slate-300 text-xs font-medium">
      <div className="flex items-center gap-2.5">
        <span className="h-5 w-5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
        <span>Đang khởi tạo không gian làm việc...</span>
      </div>
    </div>
  );
}

export default function App() {
  const { activeTab, setActiveTab, theme, fetchFromSQLServer, fetchLockerSummary } = useInventoryStore();
  const { isAuthenticated, currentUser } = useAuthStore();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Ensure initial tab is dashboard on mount
  useEffect(() => {
    setActiveTab('dashboard');
  }, [setActiveTab]);

  // Load real data from SQL Server once authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchFromSQLServer();
      fetchLockerSummary();
    }
  }, [isAuthenticated, fetchFromSQLServer, fetchLockerSummary]);

  // Redirect non-admin users away from restricted tabs
  useEffect(() => {
    if (
      isAuthenticated &&
      currentUser?.role !== 'admin' &&
      (activeTab === 'settings' || activeTab === 'accounts')
    ) {
      setActiveTab('dashboard');
    }
  }, [isAuthenticated, currentUser?.role, activeTab, setActiveTab]);

  // Sync html element dark class
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // If not logged in, render authentication login view
  if (!isAuthenticated) {
    return <LoginView />;
  }

  // Render main tab view
  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'warehouses':
        return <WarehouseManager />;
      case 'items':
        return <ItemManager />;
      case 'stock-in':
        return <StockInManager />;
      case 'stock-out':
        return <StockOutManager />;
      case 'lockers':
        return <LockerManager />;
      case 'statistics':
        return <StatisticsView />;
      case 'categories':
        return <CategoryUnitManager />;
      case 'accounts':
        return currentUser?.role === 'admin' ? <AccountManager /> : <Dashboard />;
      case 'settings':
        return currentUser?.role === 'admin' ? <SettingsView /> : <Dashboard />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Suspense fallback={<AppShellFallback />}>
      <div className="h-screen flex overflow-hidden bg-slate-100 dark:bg-[#0b132b] text-slate-800 dark:text-slate-100 transition-colors duration-200 font-sans">
        {/* Left Sidebar (Desktop static + Mobile drawer) */}
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Body */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* Header */}
          <Header
            onOpenQuickStockIn={() => setActiveTab('stock-in')}
            onOpenQuickStockOut={() => setActiveTab('stock-out')}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          />

          {/* Dynamic Page Content */}
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto">
              <Suspense fallback={<ViewFallback />}>{renderContent()}</Suspense>
            </div>
          </main>
        </div>
      </div>
    </Suspense>
  );
}
