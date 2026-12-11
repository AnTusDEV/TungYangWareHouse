import React, { useState, useEffect } from 'react';
import { Warehouse as WarehouseIcon, Plus, Edit2, Trash2, MapPin, User, AlertCircle, CheckCircle, Eye } from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore';
import { Warehouse } from '../../types/inventory';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { WarehouseItemsModal } from '../common/WarehouseItemsModal';
import { formatNumber } from '../../lib/formatters';

export function WarehouseManager() {
  const {
    warehouses,
    items,
    selectedWarehouseIdPreset,
    setSelectedWarehouseIdPreset,
    addWarehouse,
    updateWarehouse,
    deleteWarehouse,
  } = useInventoryStore();

  const [selectedWarehouseModal, setSelectedWarehouseModal] = useState<Warehouse | null>(null);

  useEffect(() => {
    if (!selectedWarehouseIdPreset) return;
    const matched = warehouses.find((w) => w.id === selectedWarehouseIdPreset);
    if (matched) {
      setSelectedWarehouseModal(matched);
    }
    setSelectedWarehouseIdPreset(null);
  }, [selectedWarehouseIdPreset, warehouses, setSelectedWarehouseIdPreset]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alertInfo, setAlertInfo] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    location: '',
    manager: '',
    description: '',
  });

  const handleOpenAdd = () => {
    setEditingWarehouse(null);
    setFormData({
      code: `KHO${warehouses.length + 1}`,
      name: '',
      location: '',
      manager: '',
      description: '',
    });
    setErrorMessage(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (wh: Warehouse) => {
    setEditingWarehouse(wh);
    setFormData({
      code: wh.code,
      name: wh.name,
      location: wh.location,
      manager: wh.manager,
      description: wh.description || '',
    });
    setErrorMessage(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!formData.name.trim()) {
      setErrorMessage('Vui lòng nhập tên phòng kho');
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      const res = editingWarehouse
        ? await updateWarehouse(editingWarehouse.id, formData)
        : await addWarehouse(formData);

      if (res.success) {
        setAlertInfo({ type: 'success', message: res.message });
        setIsModalOpen(false);
      } else {
        setErrorMessage(res.message);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId || isSaving) return;
    setIsSaving(true);
    try {
      const res = await deleteWarehouse(deletingId);
      setAlertInfo({
        type: res.success ? 'success' : 'error',
        message: res.message,
      });
      setDeletingId(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {alertInfo && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 shadow-sm ${alertInfo.type === 'success'
            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
            : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
            }`}
        >
          <div className="flex items-center gap-2">
            {alertInfo.type === 'success' ? (
              <CheckCircle className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{alertInfo.message}</span>
          </div>
          <button
            onClick={() => setAlertInfo(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <WarehouseIcon className="h-5 w-5 text-cyan-500" />
            Danh Sách Phòng Kho ({warehouses.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quản lý các điểm lưu trữ, quản kho phụ trách & phân bổ hàng hóa
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/20 transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm Kho Mới</span>
        </button>
      </div>

      {/* Warehouse Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {warehouses.map((wh) => {
          const whItems = items.filter(
            (i) =>
              i.warehouseId === wh.id ||
              (wh.name && i.warehouseName?.trim().toLowerCase() === wh.name.trim().toLowerCase())
          );
          const totalQty = whItems.reduce((sum, i) => sum + i.stockQuantity, 0);

          return (
            <div
              key={wh.id}
              className="group relative flex flex-col justify-between p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-xl hover:border-cyan-500/40 transition-all duration-300"
            >
              <div>
                {/* Badge Code & Action */}
                <div className="flex items-center justify-between mb-3">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 border border-slate-200 dark:border-slate-700">
                    {wh.code}
                  </span>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setSelectedWarehouseModal(wh)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Xem chi tiết danh sách hàng hóa trong kho"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleOpenEdit(wh)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Sửa thông tin kho"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeletingId(wh.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Xóa kho"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Warehouse Name */}
                <h3
                  onClick={() => setSelectedWarehouseModal(wh)}
                  className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 cursor-pointer hover:text-cyan-500 transition-colors flex items-center gap-1.5"
                >
                  <span>{wh.name}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-4">
                  {wh.description || 'Chưa có mô tả'}
                </p>

                {/* Details list */}
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{wh.location || 'Chưa cập nhật vị trí'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>Quản kho: <strong className="text-slate-800 dark:text-slate-200">{wh.manager || 'Chưa phân công'}</strong></span>
                  </div>
                </div>
              </div>

              {/* Stats Footer */}
              <div
                onClick={() => setSelectedWarehouseModal(wh)}
                className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-6 -mb-6 p-4 rounded-b-2xl transition-colors"
              >
                <div>
                  <span className="text-slate-400">Số mặt hàng:</span>
                  <span className="ml-1 font-bold text-slate-900 dark:text-slate-100">
                    {whItems.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">Tổng tồn kho:</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400">
                    {formatNumber(totalQty)}
                  </span>
                  <Eye className="h-3.5 w-3.5 text-cyan-500 ml-1" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Add / Edit Warehouse */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingWarehouse ? 'Cập Nhật Thông Tin Kho' : 'Thêm Phòng Kho Mới'}
        maxWidth="md"
        footer={
          <>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="warehouse-form"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm transition-colors disabled:opacity-60"
            >
              {isSaving ? 'Đang lưu SQL Server...' : editingWarehouse ? 'Lưu Thay Đổi' : 'Thêm Kho'}
            </button>
          </>
        }
      >
        <form id="warehouse-form" onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-500/10 text-rose-500 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã Kho <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="VD: KHO1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tên Kho <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="VD: Kho 1 - Tầng 2"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Người Quản Kho Phụ Trách
            </label>
            <input
              type="text"
              value={formData.manager}
              onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
              placeholder="VD: Nguyễn Văn Tuấn"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Địa Chỉ / Vị Trí Cụ Thể
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="VD: Tầng 2 - Phòng 204"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi Chú / Mô Tả
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Mô tả chức năng kho..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Confirm Modal */}
      <ConfirmDialog
        isOpen={deletingId !== null}
        onClose={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
        message="Bạn có chắc chắn muốn xóa phòng kho này không?"
      />

      {/* Warehouse Items Detail Popup Modal */}
      <WarehouseItemsModal
        isOpen={selectedWarehouseModal !== null}
        onClose={() => setSelectedWarehouseModal(null)}
        warehouse={selectedWarehouseModal}
      />
    </div>
  );
}
