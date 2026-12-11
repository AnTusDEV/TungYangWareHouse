import React, { useState, useEffect } from 'react';
import { useInventoryStore } from './store/useInventoryStore';
import { useAuthStore } from './store/useAuthStore';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';

import { Dashboard } from './components/dashboard/Dashboard';
import { WarehouseManager } from './components/warehouses/WarehouseManager';
import { ItemManager } from './components/items/ItemManager';
import { StockInManager } from './components/stock-in/StockInManager';
import { StockOutManager } from './components/stock-out/StockOutManager';
import { StatisticsView } from './components/statistics/StatisticsView';
import { CategoryUnitManager } from './components/categories/CategoryUnitManager';
import { SettingsView } from './components/settings/SettingsView';
import { AccountManager } from './components/auth/AccountManager';
import { LoginView } from './components/auth/LoginView';
import { LockerManager } from './components/lockers/LockerManager';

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
          <div className="max-w-7xl mx-auto">{renderContent()}</div>
        </main>
      </div>
    </div>
  );
}
