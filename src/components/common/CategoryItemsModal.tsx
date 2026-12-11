import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Search,
  Package,
  AlertTriangle,
  CheckCircle2,
  Layers,
  MapPin,
  ExternalLink,
  Info,
} from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { Category } from '../../types/inventory';
import { Modal } from './Modal';
import { formatNumber, getStockStatus } from '../../lib/formatters';

interface CategoryItemsModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: Category | null;
}

export function CategoryItemsModal({ isOpen, onClose, category }: CategoryItemsModalProps) {
  const { items, setActiveTab, setItemsFilterPreset } = useInventoryStore();
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setSearchTerm('');
  }, [isOpen, category?.id]);

  if (!category) return null;

  // Filter items for this category (matching by ID or Name)
  const categoryItems = items.filter(
    (item) =>
      item.categoryId === category.id ||
      (category.name && item.categoryName?.trim().toLowerCase() === category.name.trim().toLowerCase())
  );

  // Search filter
  const filteredItems = categoryItems.filter(
    (item) =>
      item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.warehouseName && item.warehouseName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Summary metrics
  const totalStockQty = categoryItems.reduce((sum, item) => sum + item.stockQuantity, 0);
  const outOfStockCount = categoryItems.filter((item) => item.stockQuantity <= 0).length;
  const lowStockCount = categoryItems.filter(
    (item) =>
      item.stockQuantity > 0 &&
      Boolean(item.minStockLevel && item.minStockLevel > 0) &&
      item.stockQuantity < (item.minStockLevel || 0)
  ).length;

  const handleNavigateToItems = () => {
    setItemsFilterPreset({ categoryId: category.id, stockStatus: 'ALL' });
    onClose();
    setActiveTab('items');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Chi Tiết Hàng Hóa Thuộc Nhóm: ${category.name}`}
      description={`Mã nhóm: ${category.code} • ${category.description || 'Chưa có mô tả'}`}
      maxWidth="4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 w-full text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Hiển thị {filteredItems.length} / {categoryItems.length} sản phẩm</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNavigateToItems}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
            >
              <span>Quản Lý Vật Tư</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 text-white font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Metric Header Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
            <div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Tổng Số Mặt Hàng</span>
              <div className="font-bold text-slate-900 dark:text-slate-100 text-base mt-0.5 tabular-nums">
                {formatNumber(categoryItems.length)} sản phẩm
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Package className="h-5 w-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
            <div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Tổng Tồn Kho Cộng Dồn</span>
              <div className="font-bold text-red-700 dark:text-amber-400 text-base mt-0.5 tabular-nums">
                {formatNumber(totalStockQty)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Layers className="h-5 w-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
            <div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">Cảnh Báo Tồn Kho</span>
              <div className="font-bold text-rose-600 dark:text-rose-400 text-base mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                <span>{outOfStockCount} hết kho</span>
                {lowStockCount > 0 && (
                  <span className="text-amber-700 dark:text-amber-400 text-xs font-semibold">
                    ({lowStockCount} sắp hết)
                  </span>
                )}
              </div>
            </div>
            <div className={`p-2.5 rounded-xl ${outOfStockCount > 0 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}>
              {outOfStockCount > 0 ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm mặt hàng theo Mã SP, Tên sản phẩm, Kho..."
            aria-label="Tìm kiếm mặt hàng trong nhóm"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
          />
        </div>

        {/* Products Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[50vh]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 font-semibold sticky top-0 backdrop-blur-md z-10">
              <tr>
                <th className="p-3">Mã SP</th>
                <th className="p-3">Tên Sản Phẩm</th>
                <th className="p-3">Kho Lưu Trữ</th>
                <th className="p-3 text-center">ĐVT</th>
                <th className="p-3 text-center">Định Mức (Min-Max)</th>
                <th className="p-3 text-right">Số Lượng Tồn Kho</th>
                <th className="p-3 text-center">Trạng Thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => {
                  const status = getStockStatus(item.stockQuantity, item.minStockLevel, item.maxStockLevel);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="p-3 font-medium text-slate-900 dark:text-slate-100 min-w-[160px]">
                        <div>{item.name}</div>
                        {item.note && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[200px]">
                            {item.note}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                          <span>{item.warehouseName || 'Chưa phân kho'}</span>
                        </div>
                      </td>
                      <td className="p-3 text-center text-slate-600 dark:text-slate-400 font-medium">
                        {item.unitName || '—'}
                      </td>
                      <td className="p-3 text-center text-slate-600 dark:text-slate-400 font-mono text-xs tabular-nums">
                        {item.minStockLevel || 0} - {item.maxStockLevel || '∞'}
                      </td>
                      <td className={`p-3 text-right font-bold font-mono text-sm tabular-nums ${status.textClass}`}>
                        {formatNumber(item.stockQuantity)}
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${status.badgeClass}`}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-600 dark:text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <Boxes className="h-8 w-8 text-slate-400 dark:text-slate-600" />
                      <span>
                        {categoryItems.length === 0
                          ? 'Nhóm hàng này hiện chưa có sản phẩm nào.'
                          : 'Không tìm thấy sản phẩm phù hợp với từ khóa.'}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
