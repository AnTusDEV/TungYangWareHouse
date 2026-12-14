import React, { Suspense, lazy, useState, useRef, useEffect } from 'react';
import {
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  X,
  Package,
  ArrowRight,
  User,
  KeyRound,
  LogOut,
  ChevronDown,
  Users,
  Sun,
  Moon,
  Menu,
} from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatNumber } from '../../lib/formatters';

const ProfileModal = lazy(() =>
  import('../auth/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const ChangePasswordModal = lazy(() =>
  import('../auth/ChangePasswordModal').then((m) => ({
    default: m.ChangePasswordModal,
  }))
);

interface HeaderProps {
  onOpenQuickStockIn: () => void;
  onOpenQuickStockOut: () => void;
  onOpenMobileMenu: () => void;
}

function removeAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function Header({
  onOpenQuickStockIn,
  onOpenQuickStockOut,
  onOpenMobileMenu,
}: HeaderProps) {
  const {
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    items,
    theme,
    toggleTheme,
    setItemsFilterPreset,
  } = useInventoryStore();

  const { currentUser, logout } = useAuthStore();

  const [isOpen, setIsOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const inDesktopSearch = searchRef.current && searchRef.current.contains(target);
      const inMobileSearch = mobileSearchRef.current && mobileSearchRef.current.contains(target);
      if (!inDesktopSearch && !inMobileSearch) {
        setIsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter items based on query
  const trimmedQuery = searchTerm.trim().toLowerCase();
  const normalizedQuery = removeAccents(trimmedQuery);

  const matchedItems = trimmedQuery
    ? items.filter((item) => {
        const nameNorm = removeAccents(item.name.toLowerCase());
        const codeNorm = removeAccents(item.code.toLowerCase());
        const catNorm = removeAccents((item.categoryName || '').toLowerCase());
        const whNorm = removeAccents((item.warehouseName || '').toLowerCase());
        const noteNorm = removeAccents((item.note || '').toLowerCase());

        return (
          codeNorm.includes(normalizedQuery) ||
          nameNorm.includes(normalizedQuery) ||
          catNorm.includes(normalizedQuery) ||
          whNorm.includes(normalizedQuery) ||
          noteNorm.includes(normalizedQuery)
        );
      })
    : [];

  // Tab Titles mapping
  const tabTitles: Record<string, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Tổng Quan Vận Hành Kho',
      subtitle: 'Theo dõi tồn kho vật tư, cảnh báo định mức và hoạt động nhập xuất',
    },
    warehouses: { title: 'Quản Lý Kho', subtitle: 'Danh sách các phòng kho & địa điểm lưu trữ vật tư' },
    items: { title: 'Danh Mục Hàng Hóa', subtitle: 'Quản lý thông tin, mã hàng, đơn vị tính & định mức tồn' },
    'stock-in': { title: 'Phiếu Nhập Kho', subtitle: 'Tạo phiếu nhập vật tư & tự động cộng tồn kho' },
    'stock-out': { title: 'Phiếu Xuất Kho', subtitle: 'Tạo phiếu xuất cấp phát & tự động trừ tồn kho' },
    lockers: { title: 'Quản Lý Tủ Đồ', subtitle: 'Sơ đồ tủ đồ theo khu vực, cấp phát nhân viên & lịch sử thay đổi' },
    statistics: { title: 'Thống Kê Cấp Phát', subtitle: 'Thống kê sản phẩm đã cấp phát theo bộ phận và mặt hàng theo tuần, tháng, quý, năm' },
    categories: { title: 'Quản Lý Danh Mục', subtitle: 'Phân loại nhóm hàng & danh mục đơn vị tính linh hoạt' },
    accounts: { title: 'Quản Lý Tài Khoản', subtitle: 'Quản lý người dùng, phân quyền & bảo mật hệ thống' },
    settings: { title: 'Cài Đặt & Thiết Lập', subtitle: 'Cấu hình hệ thống, kết nối CSDL & giao diện' },
  };

  const currentTabInfo = tabTitles[activeTab] || { title: 'Quản Lý Kho', subtitle: '' };

  const handleSelectItem = (itemCode: string) => {
    setItemsFilterPreset({ categoryId: 'ALL', warehouseId: 'ALL', stockStatus: 'ALL' });
    setSearchTerm(itemCode);
    setActiveTab('items');
    setIsOpen(false);
    setIsMobileSearchOpen(false);
  };

  const renderSearchDropdown = () => {
    if (!isOpen || searchTerm.trim() === '') return null;
    return (
      <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border border-slate-200 dark:border-amber-500/30 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden z-50 animate-fadeIn">
        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-amber-700 dark:text-amber-400">
          Kết quả tìm kiếm ({matchedItems.length})
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {matchedItems.length > 0 ? (
            matchedItems.slice(0, 8).map((item) => {
              const isOutOfStock = item.stockQuantity <= 0;
              const isLowStock =
                !isOutOfStock &&
                Boolean(item.minStockLevel && item.minStockLevel > 0) &&
                item.stockQuantity < (item.minStockLevel || 0);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item.code)}
                  className="w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 focus-visible:outline-none focus-visible:bg-amber-50 dark:focus-visible:bg-slate-800 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                      <Package className="h-4 w-4" />
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-red-700 dark:text-amber-400">
                          {item.code}
                        </span>
                        <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        {item.warehouseName} &bull; {item.categoryName}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {formatNumber(item.stockQuantity)} {item.unitName}
                    </div>
                    <div
                      className={`text-xs mt-0.5 font-medium ${
                        isOutOfStock
                          ? 'text-rose-700 dark:text-rose-400'
                          : isLowStock
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isOutOfStock ? 'Hết hàng' : isLowStock ? 'Sắp hết' : 'Còn hàng'}
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="p-8 text-center text-xs text-slate-600 dark:text-slate-400 flex flex-col items-center gap-2">
              <Package className="h-8 w-8 text-slate-400 dark:text-slate-600" />
              <p>Không tìm thấy sản phẩm nào phù hợp với từ khóa "{searchTerm}"</p>
            </div>
          )}
        </div>

        {matchedItems.length > 0 && (
          <div className="p-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setItemsFilterPreset({ categoryId: 'ALL', warehouseId: 'ALL', stockStatus: 'ALL' });
                setActiveTab('items');
                setIsOpen(false);
                setIsMobileSearchOpen(false);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-red-700 dark:text-amber-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg"
            >
              <span>Xem tất cả trong Danh Mục Hàng Hóa</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-20 w-full border-b border-slate-200 dark:border-b-2 dark:border-amber-500 bg-white dark:bg-gradient-to-r dark:from-slate-900 dark:via-amber-950/20 dark:to-slate-900 shadow-sm dark:shadow-md transition-colors">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-4 md:px-6">
          {/* Mobile Menu Button + Title & Subtitle */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Mở menu điều hướng"
              className="md:hidden flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-amber-500/30 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="h-8 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-red-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-amber-300 tracking-tight truncate">
                {currentTabInfo.title}
              </h2>
              <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-400 truncate">
                {currentTabInfo.subtitle}
              </p>
            </div>
          </div>

          {/* Center Search bar (Desktop lg+) */}
          <div className="hidden lg:flex items-center flex-1 max-w-md mx-6" ref={searchRef}>
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-amber-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                placeholder="Tìm theo mã hàng, tên vật tư, loại kho..."
                aria-label="Tìm kiếm nhanh hàng hóa"
                className="w-full pl-9 pr-8 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-amber-500/40 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/40 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {renderSearchDropdown()}
            </div>
          </div>

          {/* Right Actions & User Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Mobile/Tablet Search Toggle */}
            <button
              type="button"
              onClick={() => {
                setIsMobileSearchOpen((prev) => !prev);
                setIsOpen(true);
              }}
              aria-label="Mở thanh tìm kiếm nhanh"
              aria-expanded={isMobileSearchOpen}
              className="lg:hidden flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-amber-500/30 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors shrink-0"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Quick Actions (+ Nhập / + Xuất) - always accessible */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenQuickStockIn}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 shadow-sm shadow-amber-500/20 transition-all border border-yellow-200/40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                title="Tạo phiếu nhập kho mới"
              >
                <ArrowDownLeft className="h-3.5 w-3.5 text-slate-950" />
                <span className="hidden sm:inline">+ Nhập kho</span>
                <span className="sm:hidden">Nhập</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuickStockOut}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-rose-700 to-rose-600 hover:from-rose-600 hover:to-rose-500 text-white shadow-sm shadow-rose-700/20 transition-all border border-rose-500/40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                title="Tạo phiếu xuất kho mới"
              >
                <ArrowUpRight className="h-3.5 w-3.5 text-white" />
                <span className="hidden sm:inline">+ Xuất kho</span>
                <span className="sm:hidden">Xuất</span>
              </button>
            </div>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
              aria-label={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
              className="flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-amber-500/30 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* User Account Menu Dropdown */}
            {currentUser && (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  aria-expanded={isUserMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Menu tài khoản người dùng"
                  className="flex items-center gap-2 p-1 sm:p-1.5 sm:pr-2.5 rounded-xl border border-slate-200 dark:border-amber-500/30 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-all select-none"
                >
                  <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 text-red-950 flex items-center justify-center font-extrabold text-xs shadow-sm shadow-amber-500/20 border border-yellow-200">
                    {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="text-left hidden md:block">
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                      <span>{currentUser.fullName}</span>
                      <span className="text-xs px-1.5 py-0 rounded font-bold uppercase bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                        {currentUser.role === 'admin' ? 'Admin' : 'Thủ kho'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-amber-200/80 font-mono">
                      @{currentUser.username} &bull; {currentUser.position}
                    </div>
                  </div>
                  <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-slate-500 dark:text-amber-400" />
                </button>

                {/* Dropdown Menu */}
                {isUserMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-1.5 z-50 animate-fadeIn space-y-0.5"
                  >
                    <div className="p-3 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{currentUser.fullName}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Chức vụ: {currentUser.position}</p>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setIsProfileOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
                    >
                      <User className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <span>Thông tin cá nhân</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setIsPasswordOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
                    >
                      <KeyRound className="h-4 w-4 text-red-700 dark:text-amber-400" />
                      <span>Đổi mật khẩu</span>
                    </button>

                    {currentUser.role === 'admin' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          setActiveTab('accounts');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
                      >
                        <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span>Quản lý tài khoản</span>
                      </button>
                    )}

                    <div className="border-t border-slate-100 dark:border-slate-800 my-1 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Expandable Mobile/Tablet Search Bar */}
        {isMobileSearchOpen && (
          <div className="lg:hidden px-3 sm:px-4 pb-3 border-t border-slate-100 dark:border-slate-800" ref={mobileSearchRef}>
            <div className="relative w-full pt-2">
              <Search className="absolute left-3 top-[calc(50%+4px)] h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-amber-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                placeholder="Tìm theo mã hàng, tên vật tư, loại kho..."
                aria-label="Tìm kiếm nhanh hàng hóa trên thiết bị nhỏ"
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-300 dark:border-amber-500/40 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/40"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-[calc(50%+4px)] -translate-y-1/2 text-slate-500 hover:text-amber-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {renderSearchDropdown()}
            </div>
          </div>
        )}
      </header>

      {/* User Profile & Change Password Modals */}
      {isProfileOpen && (
        <Suspense fallback={null}>
          <ProfileModal isOpen onClose={() => setIsProfileOpen(false)} />
        </Suspense>
      )}
      {isPasswordOpen && (
        <Suspense fallback={null}>
          <ChangePasswordModal isOpen onClose={() => setIsPasswordOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
