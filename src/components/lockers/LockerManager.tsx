import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutGrid,
  History,
  Plus,
  Edit2,
  Trash2,
  Search,
  User,
  Wrench,
  CheckCircle,
  AlertCircle,
  X,
  UserCheck,
  UserMinus,
  RotateCcw,
  Building2,
  Clock,
  ArrowRight,
  FileDown,
  ChevronDown,
} from 'lucide-react';
import {
  LockerZone,
  LockerCabinet,
  LockerSlot,
  LockerHistoryEntry,
  LockerSlotStatus,
  LockerActionType,
} from '../../types/inventory';
import { useInventoryStore } from '../../store/useInventoryStore';
import { useAuthStore } from '../../store/useAuthStore';
import {
  fetchLockersFromSQLServer,
  saveLockerZoneToSQLServer,
  saveLockerCabinetToSQLServer,
  deleteLockerCabinetFromSQLServer,
  saveLockerSlotToSQLServer,
} from '../../lib/lockerApi';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { exportLockersByZoneToPdf } from '../../lib/lockerPdfExport';

const FACTORY_DEPARTMENTS = [
  'Sếp + Trợ lý',
  'Bảo vệ',
  'Nhân sự',
  'REICH',
  'HCNS',
  'Kế toán',
  'Kinh doanh',
  'Kế hoạch',
  'Tạp vụ',
  'Tạp vụ văn phòng',
  'Nấu ăn',
  'Lò luyện',
  'Định hình',
  'Khuôn',
  'MARK',
  'Xi mạ',
  'Sơn TĐ',
  'KCS',
  'Kho TP 1',
  'Kho TP 2',
  'Kho thô',
  'Gia công',
  'Bảo dưỡng',
];

function removeAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function formatDateTimeVN(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function getActionMeta(action: LockerActionType | string): {
  label: string;
  colorClass: string;
} {
  switch (action) {
    case 'ASSIGN':
      return { label: 'Cấp phát mới', colorClass: 'text-emerald-600 dark:text-emerald-400' };
    case 'UPDATE':
      return { label: 'Cập nhật thông tin', colorClass: 'text-sky-600 dark:text-sky-400' };
    case 'RELEASE':
      return { label: 'Trả tủ / Thu hồi', colorClass: 'text-slate-600 dark:text-slate-300' };
    case 'MAINTENANCE':
      return { label: 'Báo hỏng / Bảo trì', colorClass: 'text-amber-600 dark:text-amber-400' };
    case 'RESTORE':
      return { label: 'Hoàn tất bảo trì', colorClass: 'text-teal-600 dark:text-teal-400' };
    default:
      return { label: action, colorClass: 'text-slate-600 dark:text-slate-400' };
  }
}

interface HoveredTooltipState {
  slot: LockerSlot;
  cabinetName: string;
  zoneName: string;
  x: number;
  y: number;
  placeBelow: boolean;
}

export function LockerManager() {
  const { sqlServerConfig } = useInventoryStore();
  const { currentUser } = useAuthStore();
  const currentUserName = currentUser?.fullName || currentUser?.username || 'Admin';

  // Data state loaded from SQL Server
  const [zones, setZones] = useState<LockerZone[]>([]);
  const [cabinets, setCabinets] = useState<LockerCabinet[]>([]);
  const [slots, setSlots] = useState<LockerSlot[]>([]);
  const [history, setHistory] = useState<LockerHistoryEntry[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState<boolean>(false);
  const [alertInfo, setAlertInfo] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Navigation & Filter state
  const [subView, setSubView] = useState<'grid' | 'history'>('grid');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('zone_a');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LockerSlotStatus>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');

  // History view filters
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyActionFilter, setHistoryActionFilter] = useState<string>('ALL');
  const [historyZoneFilter, setHistoryZoneFilter] = useState<string>('ALL');

  // Floating hover tooltip state (fixed viewport coords so never clipped)
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredTooltipState | null>(null);

  // Zone rename modal
  const [editingZone, setEditingZone] = useState<LockerZone | null>(null);
  const [zoneForm, setZoneForm] = useState({ name: '', description: '' });
  const [zoneError, setZoneError] = useState<string | null>(null);

  // Cabinet add/edit modal
  const [isCabinetModalOpen, setIsCabinetModalOpen] = useState<boolean>(false);
  const [editingCabinet, setEditingCabinet] = useState<LockerCabinet | null>(null);
  const [cabinetForm, setCabinetForm] = useState({
    zoneId: 'zone_a',
    code: '',
    name: '',
    location: '',
    rowsCount: 4,
    colsCount: 5,
    description: '',
  });
  const [cabinetError, setCabinetError] = useState<string | null>(null);

  // Cabinet delete confirm
  const [deletingCabinet, setDeletingCabinet] = useState<LockerCabinet | null>(null);

  // Slot detail / setup modal
  const [selectedSlot, setSelectedSlot] = useState<LockerSlot | null>(null);
  const [slotModalTab, setSlotModalTab] = useState<'setup' | 'history'>('setup');
  const [slotActionMode, setSlotActionMode] = useState<'OCCUPIED' | 'MAINTENANCE' | 'EMPTY'>('OCCUPIED');
  const [slotForm, setSlotForm] = useState({
    label: '',
    employeeName: '',
    employeeCode: '',
    department: '',
    note: '',
  });
  const [showDeptSuggestions, setShowDeptSuggestions] = useState<boolean>(false);
  const [slotError, setSlotError] = useState<string | null>(null);

  const loadLockers = useCallback(async () => {
    setIsLoading(true);
    const res = await fetchLockersFromSQLServer(sqlServerConfig);
    if (res.success) {
      setZones(res.zones);
      setCabinets(res.cabinets);
      setSlots(res.slots);
      setHistory(res.history);
      if (res.zones.length > 0) {
        setSelectedZoneId((prev) =>
          prev === 'ALL' || res.zones.some((z) => z.id === prev) ? prev : res.zones[0].id
        );
      }
      setAlertInfo((prev) => (prev?.type === 'error' ? null : prev));
    } else {
      setAlertInfo({
        type: 'error',
        message: res.message || 'Không thể kết nối SQL Server để tải dữ liệu tủ đồ.',
      });
    }
    setIsLoading(false);
  }, [sqlServerConfig]);

  useEffect(() => {
    loadLockers();
  }, [loadLockers]);

  // Derived maps
  const zoneById = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const cabinetById = useMemo(() => new Map(cabinets.map((c) => [c.id, c])), [cabinets]);

  const slotsByCabinet = useMemo(() => {
    const map = new Map<string, LockerSlot[]>();
    slots.forEach((s) => {
      const list = map.get(s.cabinetId) || [];
      list.push(s);
      map.set(s.cabinetId, list);
    });
    map.forEach((list) => list.sort((a, b) => a.slotNumber - b.slotNumber));
    return map;
  }, [slots]);

  // All known departments (factory list + assigned in slots)
  const allDepartments = useMemo(() => {
    const set = new Set<string>(FACTORY_DEPARTMENTS);
    slots.forEach((s) => {
      if (s.department && s.department.trim()) set.add(s.department.trim());
    });
    return Array.from(set);
  }, [slots]);

  const activeAssignedDepartments = useMemo(() => {
    const set = new Set<string>();
    slots.forEach((s) => {
      if (s.status === 'OCCUPIED' && s.department && s.department.trim()) {
        set.add(s.department.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [slots]);

  // Summary metrics
  const stats = useMemo(() => {
    const totalSlots = slots.length;
    const occupied = slots.filter((s) => s.status === 'OCCUPIED').length;
    const empty = slots.filter((s) => s.status === 'EMPTY').length;
    const maintenance = slots.filter((s) => s.status === 'MAINTENANCE').length;
    return {
      zoneCount: zones.length,
      cabinetCount: cabinets.length,
      totalSlots,
      occupied,
      empty,
      maintenance,
    };
  }, [zones.length, cabinets.length, slots]);

  // Search & filter evaluation per slot
  const normalizedSearch = removeAccents(searchQuery.trim().toLowerCase());
  const hasActiveFilter =
    normalizedSearch !== '' || statusFilter !== 'ALL' || departmentFilter !== 'ALL';

  const slotMatchesFilter = useCallback(
    (slot: LockerSlot): boolean => {
      if (statusFilter !== 'ALL' && slot.status !== statusFilter) {
        return false;
      }
      if (departmentFilter !== 'ALL') {
        if (slot.status !== 'OCCUPIED' || (slot.department || '').trim() !== departmentFilter) {
          return false;
        }
      }
      if (normalizedSearch !== '') {
        const cab = cabinetById.get(slot.cabinetId);
        const fields = [
          slot.label,
          slot.employeeName || '',
          slot.employeeCode || '',
          slot.department || '',
          slot.note || '',
          cab?.name || '',
          cab?.code || '',
        ];
        const joined = removeAccents(fields.join(' ').toLowerCase());
        if (!joined.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    },
    [statusFilter, departmentFilter, normalizedSearch, cabinetById]
  );

  // Count matching slots per zone (useful if user searches while viewing Zone A and match is in Zone B)
  const matchingCountsByZone = useMemo(() => {
    const counts = new Map<string, number>();
    zones.forEach((z) => counts.set(z.id, 0));
    slots.forEach((s) => {
      if (slotMatchesFilter(s)) {
        counts.set(s.zoneId, (counts.get(s.zoneId) || 0) + 1);
      }
    });
    return counts;
  }, [zones, slots, slotMatchesFilter]);

  const totalMatchingSlots = useMemo(() => {
    let sum = 0;
    matchingCountsByZone.forEach((v) => {
      sum += v;
    });
    return sum;
  }, [matchingCountsByZone]);

  // Flat ordered list of matching slots when user types a search query
  const matchedSearchSlots = useMemo(() => {
    if (normalizedSearch === '') return [];
    return slots
      .filter((s) => slotMatchesFilter(s))
      .sort((a, b) => {
        const zoneA = zoneById.get(a.zoneId)?.sortOrder ?? 0;
        const zoneB = zoneById.get(b.zoneId)?.sortOrder ?? 0;
        if (zoneA !== zoneB) return zoneA - zoneB;
        const cabA = cabinetById.get(a.cabinetId)?.sortOrder ?? 0;
        const cabB = cabinetById.get(b.cabinetId)?.sortOrder ?? 0;
        if (cabA !== cabB) return cabA - cabB;
        return a.slotNumber - b.slotNumber;
      });
  }, [normalizedSearch, slots, slotMatchesFilter, zoneById, cabinetById]);

  // Visible zones in Grid view
  const visibleZones = useMemo(() => {
    if (selectedZoneId === 'ALL') return zones;
    return zones.filter((z) => z.id === selectedZoneId);
  }, [zones, selectedZoneId]);

  // Slot-specific history for modal
  const selectedSlotHistory = useMemo(() => {
    if (!selectedSlot) return [];
    return history.filter((h) => h.slotId === selectedSlot.id);
  }, [history, selectedSlot]);

  // Filtered global history
  const filteredHistory = useMemo(() => {
    const q = removeAccents(historySearch.trim().toLowerCase());
    return history.filter((entry) => {
      if (historyZoneFilter !== 'ALL' && entry.zoneId !== historyZoneFilter) return false;
      if (historyActionFilter !== 'ALL' && entry.actionType !== historyActionFilter) return false;
      if (q) {
        const joined = removeAccents(
          [
            entry.zoneName,
            entry.cabinetName,
            entry.slotLabel,
            entry.previousEmployeeName || '',
            entry.previousEmployeeCode || '',
            entry.previousDepartment || '',
            entry.newEmployeeName || '',
            entry.newEmployeeCode || '',
            entry.newDepartment || '',
            entry.changedBy || '',
            entry.note || '',
          ]
            .join(' ')
            .toLowerCase()
        );
        if (!joined.includes(q)) return false;
      }
      return true;
    });
  }, [history, historySearch, historyActionFilter, historyZoneFilter]);

  // Handlers - Zone Rename
  const handleOpenEditZone = (zone: LockerZone) => {
    setEditingZone(zone);
    setZoneForm({ name: zone.name, description: zone.description || '' });
    setZoneError(null);
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingZone || isSaving) return;
    if (!zoneForm.name.trim()) {
      setZoneError('Vui lòng nhập tên khu vực tủ đồ');
      return;
    }

    setIsSaving(true);
    setZoneError(null);
    const res = await saveLockerZoneToSQLServer(sqlServerConfig, {
      ...editingZone,
      name: zoneForm.name.trim(),
      description: zoneForm.description.trim(),
    });
    setIsSaving(false);

    if (res.success && res.zone) {
      setZones((prev) => prev.map((z) => (z.id === res.zone!.id ? res.zone! : z)));
      setEditingZone(null);
      setAlertInfo({ type: 'success', message: `Đã cập nhật tên khu vực "${res.zone.name}".` });
    } else {
      setZoneError(res.message || 'Không thể lưu tên khu vực');
    }
  };

  // Handlers - Cabinet Add / Edit / Delete
  const handleOpenAddCabinet = (defaultZoneId?: string) => {
    const targetZoneId =
      defaultZoneId && defaultZoneId !== 'ALL'
        ? defaultZoneId
        : selectedZoneId !== 'ALL'
          ? selectedZoneId
          : zones[0]?.id || 'zone_a';

    const zoneCabinets = cabinets.filter((c) => c.zoneId === targetZoneId);
    const zonePrefix = targetZoneId === 'zone_b' ? 'K2-T' : targetZoneId === 'zone_a' ? 'K1-T' : 'T';
    const nextNum = String(zoneCabinets.length + 1);
    const suggestedCode = `${zonePrefix}${nextNum}`;

    setEditingCabinet(null);
    setCabinetForm({
      zoneId: targetZoneId,
      code: suggestedCode,
      name: `Tủ ${nextNum}`,
      location: '',
      rowsCount: 4,
      colsCount: 5,
      description: '',
    });
    setCabinetError(null);
    setIsCabinetModalOpen(true);
  };

  const handleOpenEditCabinet = (cab: LockerCabinet) => {
    setEditingCabinet(cab);
    setCabinetForm({
      zoneId: cab.zoneId,
      code: cab.code,
      name: cab.name,
      location: cab.location || '',
      rowsCount: cab.rowsCount,
      colsCount: cab.colsCount,
      description: cab.description || '',
    });
    setCabinetError(null);
    setIsCabinetModalOpen(true);
  };

  const handleSaveCabinet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const code = cabinetForm.code.trim();
    const name = cabinetForm.name.trim();
    const rowsCount = Math.round(Number(cabinetForm.rowsCount) || 0);
    const colsCount = Math.round(Number(cabinetForm.colsCount) || 0);

    if (!code || !name) {
      setCabinetError('Vui lòng nhập đầy đủ mã tủ và tên tủ');
      return;
    }
    if (rowsCount < 1 || rowsCount > 20 || colsCount < 1 || colsCount > 20) {
      setCabinetError('Số hàng và số cột phải nằm trong khoảng từ 1 đến 20');
      return;
    }

    setIsSaving(true);
    setCabinetError(null);

    const payload: Omit<LockerCabinet, 'id'> & { id?: string } = {
      id: editingCabinet?.id,
      zoneId: cabinetForm.zoneId,
      code,
      name,
      location: cabinetForm.location.trim(),
      rowsCount,
      colsCount,
      description: cabinetForm.description.trim(),
      sortOrder: editingCabinet?.sortOrder ?? cabinets.filter((c) => c.zoneId === cabinetForm.zoneId).length + 1,
    };

    const res = await saveLockerCabinetToSQLServer(sqlServerConfig, payload);
    setIsSaving(false);

    if (res.success && res.cabinet) {
      const savedCab = res.cabinet;
      const savedCabSlots = res.slots || [];
      setCabinets((prev) => {
        const exists = prev.some((c) => c.id === savedCab.id);
        return exists
          ? prev.map((c) => (c.id === savedCab.id ? savedCab : c))
          : [...prev, savedCab];
      });
      setSlots((prev) => [
        ...prev.filter((s) => s.cabinetId !== savedCab.id),
        ...savedCabSlots,
      ]);
      setIsCabinetModalOpen(false);
      setAlertInfo({
        type: 'success',
        message: editingCabinet
          ? `Đã cập nhật "${savedCab.name}" (${savedCab.rowsCount}×${savedCab.colsCount} = ${savedCab.rowsCount * savedCab.colsCount} ô).`
          : `Đã thêm tủ "${savedCab.name}" với ${savedCab.rowsCount * savedCab.colsCount} ô tủ.`,
      });
    } else {
      setCabinetError(res.message || 'Không thể lưu thông tin tủ đồ');
    }
  };

  const handleConfirmDeleteCabinet = async () => {
    if (!deletingCabinet) return;
    setIsSaving(true);
    const res = await deleteLockerCabinetFromSQLServer(sqlServerConfig, deletingCabinet.id);
    setIsSaving(false);

    if (res.success) {
      setCabinets((prev) => prev.filter((c) => c.id !== deletingCabinet.id));
      setSlots((prev) => prev.filter((s) => s.cabinetId !== deletingCabinet.id));
      setAlertInfo({
        type: 'success',
        message: `Đã xóa "${deletingCabinet.name}" khỏi hệ thống.`,
      });
    } else {
      setAlertInfo({
        type: 'error',
        message: res.message || 'Không thể xóa tủ đồ.',
      });
    }
    setDeletingCabinet(null);
  };

  // Handlers - Slot Modal
  const handleOpenSlotModal = (slot: LockerSlot) => {
    setHoveredTooltip(null);
    setSelectedSlot(slot);
    setSlotModalTab('setup');
    setSlotActionMode(slot.status === 'MAINTENANCE' ? 'MAINTENANCE' : 'OCCUPIED');
    setSlotForm({
      label: slot.label || '',
      employeeName: slot.employeeName || '',
      employeeCode: slot.employeeCode || '',
      department: slot.department || '',
      note: slot.note || '',
    });
    setSlotError(null);
    setShowDeptSuggestions(false);
  };

  const handleSaveSlot = async (
    targetStatusOverride?: LockerSlotStatus,
    noteOverride?: string
  ) => {
    if (!selectedSlot || isSaving) return;
    const nextStatus = targetStatusOverride || slotActionMode;
    const trimmedLabel = slotForm.label.trim();

    if (!trimmedLabel) {
      setSlotError('Tên ô tủ không được để trống.');
      return;
    }

    if (nextStatus === 'OCCUPIED') {
      if (!slotForm.employeeName.trim()) {
        setSlotError('Vui lòng nhập Họ tên nhân viên.');
        return;
      }
    }

    setIsSaving(true);
    setSlotError(null);

    const payloadSlot: LockerSlot = {
      ...selectedSlot,
      label: trimmedLabel,
      status: nextStatus,
      employeeName: nextStatus === 'OCCUPIED' ? slotForm.employeeName.trim() : '',
      employeeCode: nextStatus === 'OCCUPIED' ? slotForm.employeeCode.trim() : '',
      department: nextStatus === 'OCCUPIED' ? slotForm.department.trim() : '',
      note: noteOverride !== undefined ? noteOverride : slotForm.note.trim(),
    };

    const res = await saveLockerSlotToSQLServer(sqlServerConfig, payloadSlot, currentUserName);
    setIsSaving(false);

    if (res.success && res.slot) {
      setSlots((prev) => prev.map((s) => (s.id === res.slot!.id ? res.slot! : s)));
      if (res.historyEntry) {
        setHistory((prev) => [res.historyEntry!, ...prev]);
      }
      setSelectedSlot(null);
      const personSummary = res.slot.employeeCode
        ? `${res.slot.employeeName} (${res.slot.employeeCode})`
        : res.slot.employeeName;
      const statusLabel =
        nextStatus === 'OCCUPIED'
          ? `Đã cập nhật ô ${res.slot.label} cho ${personSummary}.`
          : nextStatus === 'MAINTENANCE'
            ? `Đã chuyển ô ${res.slot.label} sang trạng thái bảo trì / hỏng khóa.`
            : selectedSlot.status === 'OCCUPIED'
              ? `Đã trả ô ${res.slot.label} về trạng thái trống.`
              : `Đã lưu thông tin ô ${res.slot.label}.`;
      setAlertInfo({ type: 'success', message: statusLabel });
    } else {
      setSlotError(res.message || 'Không thể lưu thông tin ô tủ');
    }
  };

  const handleExportPdf = async (targetZoneId: string) => {
    if (isExportingPdf || isLoading) return;
    setIsPdfMenuOpen(false);

    const targetZones =
      targetZoneId === 'ALL'
        ? zones
        : zones.filter((z) => z.id === targetZoneId);

    if (targetZones.length === 0) {
      setAlertInfo({ type: 'error', message: 'Chưa có khu vực tủ đồ nào để xuất PDF.' });
      return;
    }

    setIsExportingPdf(true);
    try {
      const result = await exportLockersByZoneToPdf({
        zones: targetZones,
        cabinets,
        slots,
        fileLabel: targetZoneId === 'ALL' ? 'tat-ca-khu-vuc' : targetZones[0].name,
      });
      setAlertInfo({
        type: 'success',
        message: `Đã xuất file PDF "${result.fileName}" (${result.pageCount} trang).`,
      });
    } catch (err: any) {
      setAlertInfo({
        type: 'error',
        message: err?.message || 'Không thể xuất file PDF sơ đồ tủ đồ.',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Tooltip positioning helper
  const handleSlotMouseEnter = (
    e: React.MouseEvent<HTMLButtonElement> | React.FocusEvent<HTMLButtonElement>,
    slot: LockerSlot,
    cabinetName: string,
    zoneName: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const placeBelow = rect.top < 150;
    const x = Math.min(Math.max(rect.left + rect.width / 2, 140), window.innerWidth - 140);
    const y = placeBelow ? rect.bottom + 8 : rect.top - 8;
    setHoveredTooltip({ slot, cabinetName, zoneName, x, y, placeBelow });
  };

  const filteredDeptSuggestions = allDepartments.filter((dept) =>
    removeAccents(dept.toLowerCase()).includes(removeAccents(slotForm.department.trim().toLowerCase()))
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Inline Feedback Banner */}
      {alertInfo && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium ${
            alertInfo.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {alertInfo.type === 'success' ? (
              <CheckCircle className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{alertInfo.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setAlertInfo(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Summary Strip + Sub-View & Primary Action Controls */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Khu vực tủ</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.zoneCount}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng số tủ</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.cabinetCount}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng ô tủ</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.totalSlots}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Đang sử dụng</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            {stats.occupied}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">Ô trống</div>
          <div className="mt-1 text-2xl font-bold text-yellow-600 dark:text-yellow-400 font-mono tabular-nums">
            {stats.empty}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">Bảo trì / Hỏng</div>
          <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            {stats.maintenance}
          </div>
        </div>
      </div>

      {/* Main Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Sub-view Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSubView('grid')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subView === 'grid'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Sơ đồ tủ đồ</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('history')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subView === 'history'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Lịch sử thay đổi</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                ({history.length})
              </span>
            </button>
          </div>

          {subView === 'grid' && zones.length > 0 && (
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {zones.map((zone) => {
                const cabCount = cabinets.filter((c) => c.zoneId === zone.id).length;
                const isActive = selectedZoneId === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedZoneId(zone.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{zone.name}</span>
                    <span className="font-mono tabular-nums text-[11px] opacity-80">
                      ({cabCount})
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSelectedZoneId('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedZoneId === 'ALL'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Tất cả 2 khu
              </button>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {subView === 'grid' && zones.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsPdfMenuOpen((prev) => !prev)}
                onBlur={() => setTimeout(() => setIsPdfMenuOpen(false), 180)}
                disabled={isExportingPdf || isLoading}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <FileDown className="h-3.5 w-3.5 text-rose-500" />
                <span>{isExportingPdf ? 'Đang xuất PDF...' : 'Xuất PDF sơ đồ'}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </button>

              {isPdfMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-30">
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                    Chọn khu vực xuất PDF
                  </div>
                  {zones.map((z) => {
                    const cabCount = cabinets.filter((c) => c.zoneId === z.id).length;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onMouseDown={() => handleExportPdf(z.id)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <span className="font-medium">{z.name}</span>
                        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {cabCount} tủ
                        </span>
                      </button>
                    );
                  })}
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onMouseDown={() => handleExportPdf('ALL')}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors"
                  >
                    <span>Tất cả {zones.length} khu vực</span>
                    <span className="text-[11px] font-mono opacity-80 tabular-nums">
                      {cabinets.length} tủ
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {subView === 'grid' && (
            <button
              type="button"
              onClick={() => handleOpenAddCabinet()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm tủ mới</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: LOCKER GRID VIEW */}
      {subView === 'grid' && (
        <div className="space-y-5">
          {/* Search & Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh theo họ tên, mã nhân viên, phòng ban, mã ô tủ..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start md:self-auto">
              {(
                [
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'OCCUPIED', label: 'Đang dùng' },
                  { id: 'EMPTY', label: 'Ô trống' },
                  { id: 'MAINTENANCE', label: 'Bảo trì' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === opt.id
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">Tất cả phòng ban ({activeAssignedDepartments.length})</option>
              {activeAssignedDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setDepartmentFilter('ALL');
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {/* Active Search Result Summary + Matching Lockers List */}
          {hasActiveFilter && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                <span>
                  Tìm thấy <strong className="font-mono tabular-nums">{totalMatchingSlots}</strong> ô tủ phù hợp trên toàn bộ hệ thống.
                </span>
                {selectedZoneId !== 'ALL' && (
                  <div className="flex flex-wrap items-center gap-3">
                    {zones
                      .filter((z) => z.id !== selectedZoneId && (matchingCountsByZone.get(z.id) || 0) > 0)
                      .map((otherZone) => (
                        <button
                          key={otherZone.id}
                          type="button"
                          onClick={() => setSelectedZoneId(otherZone.id)}
                          className="font-semibold underline hover:text-amber-900 dark:hover:text-amber-200"
                        >
                          Xem {matchingCountsByZone.get(otherZone.id)} kết quả ở {otherZone.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {normalizedSearch !== '' && (
                <div className="border-t border-amber-500/20 bg-white dark:bg-slate-900">
                  {matchedSearchSlots.length > 0 ? (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {matchedSearchSlots.map((slot) => {
                        const cab = cabinetById.get(slot.cabinetId);
                        const zone = zoneById.get(slot.zoneId);
                        const statusLabel =
                          slot.status === 'OCCUPIED'
                            ? slot.employeeName || 'Đã cấp phát'
                            : slot.status === 'MAINTENANCE'
                              ? 'Bảo trì / Hỏng khóa'
                              : 'Ô trống';
                        const statusColor =
                          slot.status === 'OCCUPIED'
                            ? 'text-slate-900 dark:text-slate-100 font-semibold'
                            : slot.status === 'MAINTENANCE'
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'text-yellow-600 dark:text-yellow-400 font-medium';

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => {
                              if (selectedZoneId !== 'ALL' && selectedZoneId !== slot.zoneId) {
                                setSelectedZoneId(slot.zoneId);
                              }
                              handleOpenSlotModal(slot);
                            }}
                            className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0 min-w-[64px]">
                                {slot.label}
                              </span>
                              <span className={`truncate ${statusColor}`}>
                                {statusLabel}
                              </span>
                              {slot.status === 'OCCUPIED' && (slot.employeeCode || slot.department) && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                                  {[slot.employeeCode, slot.department].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
                              <span className="hidden md:inline">
                                {[zone?.name, cab ? `${cab.name} (${cab.code})` : ''].filter(Boolean).join(' · ')}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                      Không có mã ô tủ hoặc người sử dụng nào khớp với từ khóa &ldquo;{searchQuery.trim()}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-emerald-500/50 bg-emerald-500/15 inline-block" />
                <span>Đang sử dụng (hover xem người dùng)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-yellow-400/80 dark:border-yellow-500/50 bg-yellow-100 dark:bg-yellow-500/20 inline-block" />
                <span>Ô trống</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded border border-rose-500/60 bg-rose-500/15 inline-block" />
                <span>Bảo trì / Hỏng khóa</span>
              </div>
            </div>
            <span>Nhấn vào từng ô tủ để cấp phát, đổi người, trả tủ hoặc báo hỏng</span>
          </div>

          {/* Loading Skeleton */}
          {isLoading ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 animate-pulse"
                >
                  <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: 15 }).map((_, idx) => (
                      <div key={idx} className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-8">
              {visibleZones.map((zone) => {
                const zoneCabinets = cabinets.filter((c) => c.zoneId === zone.id);
                const zoneSlots = slots.filter((s) => s.zoneId === zone.id);
                const zoneOccupied = zoneSlots.filter((s) => s.status === 'OCCUPIED').length;
                const zoneMaint = zoneSlots.filter((s) => s.status === 'MAINTENANCE').length;

                return (
                  <section key={zone.id} className="space-y-4">
                    {/* Zone Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              {zone.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => handleOpenEditZone(zone)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Đổi tên khu vực tủ"
                            >
                              <Edit2 className="h-3 w-3" />
                              <span>Đổi tên khu</span>
                            </button>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            {zone.description && (
                              <>
                                <span>{zone.description}</span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="tabular-nums">{zoneCabinets.length} tủ</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {zoneOccupied}/{zoneSlots.length} ô đang dùng
                            </span>
                            {zoneMaint > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                                  {zoneMaint} ô bảo trì
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleExportPdf(zone.id)}
                          disabled={isExportingPdf || isLoading}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                          title={`Xuất PDF sơ đồ ${zone.name}`}
                        >
                          <FileDown className="h-3.5 w-3.5 text-rose-500" />
                          <span>Xuất PDF {zone.name}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenAddCabinet(zone.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5 text-amber-500" />
                          <span>Thêm tủ vào {zone.name}</span>
                        </button>
                      </div>
                    </div>

                    {/* Empty Zone State */}
                    {zoneCabinets.length === 0 ? (
                      <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-center space-y-3">
                        <LayoutGrid className="h-10 w-10 mx-auto text-slate-400 dark:text-slate-600" />
                        <div>
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            {zone.name} chưa có tủ đồ nào
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            Thêm tủ đồ mới và nhập số hàng × số cột để bắt đầu cấp phát ô tủ cho nhân viên.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenAddCabinet(zone.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Thêm tủ đầu tiên cho {zone.name}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                        {zoneCabinets.map((cabinet) => {
                          const cabSlots = slotsByCabinet.get(cabinet.id) || [];
                          const cabOccupied = cabSlots.filter((s) => s.status === 'OCCUPIED').length;
                          const cabEmpty = cabSlots.filter((s) => s.status === 'EMPTY').length;
                          const cabMaint = cabSlots.filter((s) => s.status === 'MAINTENANCE').length;

                          return (
                            <div
                              key={cabinet.id}
                              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-4"
                            >
                              {/* Cabinet Header */}
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                                      {cabinet.code}
                                    </span>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                      ·
                                    </span>
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                      {cabinet.name}
                                    </h4>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    <span className="tabular-nums">
                                      {cabinet.rowsCount} hàng × {cabinet.colsCount} cột ({cabSlots.length} ô)
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                                      {cabOccupied} đang dùng
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">{cabEmpty} trống</span>
                                    {cabMaint > 0 && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                                          {cabMaint} bảo trì
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  {(cabinet.location || cabinet.description) && (
                                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {[cabinet.location, cabinet.description].filter(Boolean).join(' · ')}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditCabinet(cabinet)}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                    title="Sửa tủ (tên, mã, số hàng × cột)"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingCabinet(cabinet)}
                                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                    title="Xóa tủ"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Physical Locker Compartment Grid */}
                              <div className="overflow-x-auto pb-1">
                                <div
                                  className="grid gap-2"
                                  style={{
                                    gridTemplateColumns: `repeat(${cabinet.colsCount}, minmax(78px, 1fr))`,
                                  }}
                                >
                                  {cabSlots.map((slot) => {
                                    const isMatched = !hasActiveFilter || slotMatchesFilter(slot);
                                    const isOccupied = slot.status === 'OCCUPIED';
                                    const isMaint = slot.status === 'MAINTENANCE';

                                    let cellStyle =
                                      'border-yellow-300 dark:border-yellow-500/40 bg-yellow-50 dark:bg-yellow-500/15 hover:border-yellow-400 dark:hover:border-yellow-400/70 text-yellow-900 dark:text-yellow-100';
                                    if (isOccupied) {
                                      cellStyle =
                                        'border-emerald-500/40 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 hover:border-emerald-500 text-slate-900 dark:text-slate-100';
                                    } else if (isMaint) {
                                      cellStyle =
                                        'border-rose-500/50 dark:border-rose-500/45 bg-rose-50/80 dark:bg-rose-500/10 hover:border-rose-500 text-rose-900 dark:text-rose-200';
                                    }

                                    const highlightClass =
                                      hasActiveFilter && isMatched
                                        ? 'ring-2 ring-amber-500 shadow-sm'
                                        : hasActiveFilter && !isMatched
                                          ? 'opacity-30'
                                          : '';

                                    return (
                                      <button
                                        key={slot.id}
                                        type="button"
                                        onClick={() => handleOpenSlotModal(slot)}
                                        onMouseEnter={(e) =>
                                          handleSlotMouseEnter(e, slot, cabinet.name, zone.name)
                                        }
                                        onMouseLeave={() => setHoveredTooltip(null)}
                                        onFocus={(e) =>
                                          handleSlotMouseEnter(e, slot, cabinet.name, zone.name)
                                        }
                                        onBlur={() => setHoveredTooltip(null)}
                                        className={`relative flex flex-col justify-between p-2 rounded-lg border text-left transition-all duration-150 min-h-[72px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${cellStyle} ${highlightClass}`}
                                      >
                                        {/* Top row: Slot label + locker latch handle */}
                                        <div className="flex items-center justify-between gap-1 w-full">
                                          <span
                                            className="font-mono text-[16px] leading-none font-bold tabular-nums opacity-90 truncate"
                                            title={slot.label}
                                          >
                                            {slot.label || String(slot.slotNumber).padStart(2, '0')}
                                          </span>
                                          <span
                                            aria-hidden="true"
                                            className={`h-3.5 w-1 rounded-full shrink-0 ${
                                              isOccupied
                                                ? 'bg-emerald-500'
                                                : isMaint
                                                  ? 'bg-rose-500'
                                                  : 'bg-yellow-400 dark:bg-yellow-400/80'
                                            }`}
                                          />
                                        </div>

                                        {/* Bottom status / compact user info */}
                                        <div className="mt-1.5 w-full overflow-hidden">
                                          {isOccupied ? (
                                            <div className="space-y-0.5">
                                              <div className="text-[13px] font-semibold leading-tight truncate">
                                                {slot.employeeName}
                                              </div>
                                              <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 truncate tabular-nums">
                                                {slot.employeeCode || slot.department || 'Đang sử dụng'}
                                              </div>
                                            </div>
                                          ) : isMaint ? (
                                            <div className="flex items-center gap-1 text-[13px] font-semibold text-rose-700 dark:text-rose-400">
                                              <Wrench className="h-3.5 w-3.5 shrink-0" />
                                              <span className="truncate">Bảo trì</span>
                                            </div>
                                          ) : (
                                            <div className="text-[13px] font-medium text-yellow-700/90 dark:text-yellow-300/90">
                                              Trống
                                            </div>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: GLOBAL LOCKER CHANGE HISTORY */}
      {subView === 'history' && (
        <div className="space-y-4">
          {/* History Filters */}
          <div className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Tìm lịch sử theo tên nhân viên, mã NV, phòng ban, tủ hoặc ô tủ..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-amber-500"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={historyZoneFilter}
              onChange={(e) => setHistoryZoneFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">Tất cả khu vực</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>

            <select
              value={historyActionFilter}
              onChange={(e) => setHistoryActionFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">Tất cả thao tác</option>
              <option value="ASSIGN">Cấp phát mới</option>
              <option value="UPDATE">Cập nhật thông tin</option>
              <option value="RELEASE">Trả tủ / Thu hồi</option>
              <option value="MAINTENANCE">Báo hỏng / Bảo trì</option>
              <option value="RESTORE">Hoàn tất bảo trì</option>
            </select>
          </div>

          {/* History Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {filteredHistory.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <History className="h-9 w-9 mx-auto text-slate-400 dark:text-slate-600" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Chưa có lịch sử thay đổi nào
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mỗi lần cấp phát, đổi người sử dụng, trả tủ hoặc báo bảo trì sẽ được ghi lại tự động tại đây.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 whitespace-nowrap">Thời gian</th>
                      <th className="py-3 px-4 whitespace-nowrap">Vị trí ô tủ</th>
                      <th className="py-3 px-4 whitespace-nowrap">Thao tác</th>
                      <th className="py-3 px-4">Người dùng trước</th>
                      <th className="py-3 px-4">Người dùng mới</th>
                      <th className="py-3 px-4 whitespace-nowrap">Người cập nhật</th>
                      <th className="py-3 px-4">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredHistory.map((item) => {
                      const meta = getActionMeta(item.actionType);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {formatDateTimeVN(item.createdAt)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-slate-900 dark:text-white">
                              {item.slotLabel}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.zoneName} · {item.cabinetName}
                            </div>
                          </td>
                          <td className={`py-3 px-4 font-semibold whitespace-nowrap ${meta.colorClass}`}>
                            {meta.label}
                          </td>
                          <td className="py-3 px-4">
                            {item.previousEmployeeName ? (
                              <div>
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {item.previousEmployeeName}
                                </div>
                                {(item.previousEmployeeCode || item.previousDepartment) && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.previousEmployeeCode && (
                                      <span className="font-mono">{item.previousEmployeeCode}</span>
                                    )}
                                    {item.previousEmployeeCode && item.previousDepartment ? ' · ' : ''}
                                    {item.previousDepartment || ''}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {item.newEmployeeName ? (
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {item.newEmployeeName}
                                </div>
                                {(item.newEmployeeCode || item.newDepartment) && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.newEmployeeCode && (
                                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                        {item.newEmployeeCode}
                                      </span>
                                    )}
                                    {item.newEmployeeCode && item.newDepartment ? ' · ' : ''}
                                    {item.newDepartment || ''}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.changedBy || '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                            {item.note || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FLOATING HOVER TOOLTIP (Fixed viewport coordinates -> Zero clipping) */}
      {hoveredTooltip && (
        <div
          role="tooltip"
          style={{
            left: `${hoveredTooltip.x}px`,
            top: `${hoveredTooltip.y}px`,
            transform: hoveredTooltip.placeBelow
              ? 'translate(-50%, 0)'
              : 'translate(-50%, -100%)',
          }}
          className="fixed z-50 pointer-events-none w-64 rounded-xl border border-slate-700 bg-slate-900 text-white p-3 shadow-2xl text-xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
            <span className="font-mono font-bold text-amber-400 tabular-nums">
              Ô {hoveredTooltip.slot.label}
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              {hoveredTooltip.zoneName} · {hoveredTooltip.cabinetName}
            </span>
          </div>

          {hoveredTooltip.slot.status === 'OCCUPIED' ? (
            <div className="space-y-1">
              <div className="font-semibold text-sm text-white">
                {hoveredTooltip.slot.employeeName}
              </div>
              {hoveredTooltip.slot.employeeCode && (
                <div className="text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Mã NV:</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {hoveredTooltip.slot.employeeCode}
                  </span>
                </div>
              )}
              {hoveredTooltip.slot.department && (
                <div className="text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Phòng ban:</span>
                  <span className="font-medium text-white truncate">
                    {hoveredTooltip.slot.department}
                  </span>
                </div>
              )}
              {hoveredTooltip.slot.assignedAt && (
                <div className="text-slate-400 flex items-center justify-between gap-2 text-[11px]">
                  <span>Ngày cấp:</span>
                  <span className="font-mono tabular-nums">
                    {formatDateTimeVN(hoveredTooltip.slot.assignedAt)}
                  </span>
                </div>
              )}
              {hoveredTooltip.slot.note && (
                <div className="pt-1 text-[11px] text-slate-300 border-t border-slate-800">
                  Ghi chú: {hoveredTooltip.slot.note}
                </div>
              )}
            </div>
          ) : hoveredTooltip.slot.status === 'MAINTENANCE' ? (
            <div className="space-y-1">
              <div className="font-semibold text-rose-400 flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5" />
                <span>Đang bảo trì / hỏng khóa</span>
              </div>
              <div className="text-[11px] text-slate-300">
                {hoveredTooltip.slot.note || 'Chưa ghi lý do bảo trì. Nhấn để cập nhật.'}
              </div>
            </div>
          ) : (
            <div className="text-slate-300">
              Ô tủ đang trống. Nhấn để cấp phát cho nhân viên.
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: RENAME ZONE */}
      <Modal
        isOpen={Boolean(editingZone)}
        onClose={() => setEditingZone(null)}
        title="Đổi tên khu vực tủ đồ"
        description="Cập nhật tên gọi và mô tả cho khu vực tủ đồ."
        maxWidth="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingZone(null)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="zone-edit-form"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-60"
            >
              {isSaving ? 'Đang lưu...' : 'Lưu khu vực'}
            </button>
          </>
        }
      >
        <form id="zone-edit-form" onSubmit={handleSaveZone} className="space-y-4">
          {zoneError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {zoneError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tên khu vực <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={zoneForm.name}
              onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
              placeholder="Ví dụ: Khu A, Khu Nam, Khu Xưởng Đúc..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mô tả vị trí
            </label>
            <input
              type="text"
              value={zoneForm.description}
              onChange={(e) => setZoneForm({ ...zoneForm, description: e.target.value })}
              placeholder="Ví dụ: Cạnh cổng bảo vệ số 1..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </form>
      </Modal>

      {/* MODAL 2: ADD / EDIT CABINET */}
      <Modal
        isOpen={isCabinetModalOpen}
        onClose={() => setIsCabinetModalOpen(false)}
        title={editingCabinet ? `Chỉnh sửa ${editingCabinet.name}` : 'Thêm tủ đồ mới'}
        description="Nhập số hàng × số cột để hệ thống tự tạo lưới ô tủ khớp với tủ thực tế."
        maxWidth="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsCabinetModalOpen(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="cabinet-form"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-60"
            >
              {isSaving ? 'Đang lưu...' : editingCabinet ? 'Lưu thay đổi' : 'Tạo tủ đồ'}
            </button>
          </>
        }
      >
        <form id="cabinet-form" onSubmit={handleSaveCabinet} className="space-y-4">
          {cabinetError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
              {cabinetError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Khu vực <span className="text-rose-500">*</span>
              </label>
              <select
                value={cabinetForm.zoneId}
                onChange={(e) => setCabinetForm({ ...cabinetForm, zoneId: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mã tủ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={cabinetForm.code}
                onChange={(e) => setCabinetForm({ ...cabinetForm, code: e.target.value.toUpperCase() })}
                placeholder="VD: A01, B02"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tên tủ đồ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={cabinetForm.name}
                onChange={(e) => setCabinetForm({ ...cabinetForm, name: e.target.value })}
                placeholder="VD: Tủ 1"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Vị trí đặt tủ
              </label>
              <input
                type="text"
                value={cabinetForm.location}
                onChange={(e) => setCabinetForm({ ...cabinetForm, location: e.target.value })}
                placeholder="VD: Dãy 1 - Cạnh cửa xưởng"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số hàng <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={cabinetForm.rowsCount}
                onChange={(e) =>
                  setCabinetForm({ ...cabinetForm, rowsCount: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số cột <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={cabinetForm.colsCount}
                onChange={(e) =>
                  setCabinetForm({ ...cabinetForm, colsCount: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })
                }
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Live dimension preview */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
            <span>Tổng số ô tủ sẽ tạo:</span>
            <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
              {cabinetForm.rowsCount} hàng × {cabinetForm.colsCount} cột ={' '}
              {cabinetForm.rowsCount * cabinetForm.colsCount} ô
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Ghi chú tủ
            </label>
            <input
              type="text"
              value={cabinetForm.description}
              onChange={(e) => setCabinetForm({ ...cabinetForm, description: e.target.value })}
              placeholder="Ví dụ: Tủ sắt 20 ngăn màu xám..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </form>
      </Modal>

      {/* MODAL 3: DELETE CABINET CONFIRM */}
      <ConfirmDialog
        isOpen={Boolean(deletingCabinet)}
        onClose={() => setDeletingCabinet(null)}
        onConfirm={handleConfirmDeleteCabinet}
        title="Xác nhận xóa tủ đồ"
        message={
          deletingCabinet
            ? `Bạn có chắc chắn muốn xóa "${deletingCabinet.name}" (${deletingCabinet.rowsCount}×${deletingCabinet.colsCount} ô) khỏi hệ thống? Lịch sử thay đổi trước đây vẫn được giữ lại để tra cứu.`
            : ''
        }
        confirmLabel="Xóa tủ"
      />

      {/* MODAL 4: SLOT SETUP / DETAIL / HISTORY */}
      <Modal
        isOpen={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        title={
          selectedSlot
            ? `Ô tủ ${selectedSlot.label}`
            : 'Chi tiết ô tủ'
        }
        description={
          selectedSlot
            ? `${zoneById.get(selectedSlot.zoneId)?.name || ''} · ${cabinetById.get(selectedSlot.cabinetId)?.name || ''} · Hàng ${selectedSlot.rowIndex}, Cột ${selectedSlot.colIndex}`
            : undefined
        }
        maxWidth="xl"
        footer={
          slotModalTab === 'setup' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex flex-wrap items-center gap-2">
                {selectedSlot?.status === 'OCCUPIED' && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveSlot('EMPTY', '')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-60"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    <span>Trả tủ (Làm trống ô)</span>
                  </button>
                )}
                {selectedSlot?.status === 'MAINTENANCE' && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveSlot('EMPTY', '')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Hoàn tất bảo trì (Mở lại ô trống)</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveSlot()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>
                    {isSaving
                      ? 'Đang lưu...'
                      : slotActionMode === 'MAINTENANCE'
                        ? 'Lưu trạng thái bảo trì'
                        : slotActionMode === 'EMPTY'
                          ? 'Lưu ô trống'
                          : selectedSlot?.status === 'OCCUPIED'
                            ? 'Cập nhật thông tin'
                            : 'Cấp phát ô tủ'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Đóng
            </button>
          )
        }
      >
        {selectedSlot && (
          <div className="space-y-4">
            {/* Modal Sub-Tabs */}
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSlotModalTab('setup')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  slotModalTab === 'setup'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>Thiết lập ô tủ</span>
              </button>
              <button
                type="button"
                onClick={() => setSlotModalTab('history')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  slotModalTab === 'history'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Lịch sử ô này ({selectedSlotHistory.length})</span>
              </button>
            </div>

            {slotModalTab === 'setup' ? (
              <div className="space-y-4">
                {slotError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                    {slotError}
                  </div>
                )}

                {/* Slot Label / Name (editable for any slot state) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tên ô tủ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={slotForm.label}
                    onChange={(e) => setSlotForm({ ...slotForm, label: e.target.value })}
                    placeholder="VD: K1-T1-01, Ô 01..."
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Mode selector: Assign Person vs Empty vs Maintenance */}
                <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setSlotActionMode('OCCUPIED');
                      setSlotError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                      slotActionMode === 'OCCUPIED'
                        ? 'bg-white dark:bg-slate-950 text-emerald-700 dark:text-emerald-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Người sử dụng</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlotActionMode('EMPTY');
                      setSlotError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                      slotActionMode === 'EMPTY'
                        ? 'bg-white dark:bg-slate-950 text-yellow-700 dark:text-yellow-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserMinus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Ô trống</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlotActionMode('MAINTENANCE');
                      setSlotError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                      slotActionMode === 'MAINTENANCE'
                        ? 'bg-white dark:bg-slate-950 text-rose-700 dark:text-rose-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Wrench className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Bảo trì khóa</span>
                  </button>
                </div>

                {slotActionMode === 'OCCUPIED' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Mã nhân viên <span className="text-slate-400 font-normal">(không bắt buộc)</span>
                        </label>
                        <input
                          type="text"
                          value={slotForm.employeeCode}
                          onChange={(e) =>
                            setSlotForm({ ...slotForm, employeeCode: e.target.value })
                          }
                          placeholder="VD: NV0012 (có thể bỏ trống)"
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Họ tên nhân viên <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={slotForm.employeeName}
                          onChange={(e) =>
                            setSlotForm({ ...slotForm, employeeName: e.target.value })
                          }
                          placeholder="VD: Nguyễn Văn A"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {/* Department with factory suggestions */}
                    <div className="relative">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Phòng ban / Bộ phận <span className="text-slate-400 font-normal">(không bắt buộc)</span>
                      </label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={slotForm.department}
                          onFocus={() => setShowDeptSuggestions(true)}
                          onBlur={() => setTimeout(() => setShowDeptSuggestions(false), 160)}
                          onChange={(e) => {
                            setSlotForm({ ...slotForm, department: e.target.value });
                            setShowDeptSuggestions(true);
                          }}
                          placeholder="Chọn hoặc nhập tên phòng ban..."
                          className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      {showDeptSuggestions && filteredDeptSuggestions.length > 0 && (
                        <div className="absolute z-30 mt-1 w-full max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredDeptSuggestions.map((dept) => (
                            <button
                              key={dept}
                              type="button"
                              onMouseDown={() => {
                                setSlotForm({ ...slotForm, department: dept });
                                setShowDeptSuggestions(false);
                              }}
                              className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors"
                            >
                              {dept}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Ghi chú (số chìa khóa, tình trạng...)
                      </label>
                      <input
                        type="text"
                        value={slotForm.note}
                        onChange={(e) => setSlotForm({ ...slotForm, note: e.target.value })}
                        placeholder="Ví dụ: Đã bàn giao 2 chìa khóa gốc..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                ) : slotActionMode === 'EMPTY' ? (
                  <div className="space-y-3">
                    {selectedSlot.status === 'OCCUPIED' && (
                      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                        Lưu ý: Khi chuyển sang ô trống, thông tin người đang sử dụng ({[selectedSlot.employeeName, selectedSlot.employeeCode].filter(Boolean).join(' · ')}) sẽ được gỡ khỏi ô và ghi nhận vào lịch sử.
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Ghi chú ô tủ (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={slotForm.note}
                        onChange={(e) => setSlotForm({ ...slotForm, note: e.target.value })}
                        placeholder="Ví dụ: Ô dự phòng, chưa cấp phát..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedSlot.status === 'OCCUPIED' && (
                      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                        Lưu ý: Khi chuyển sang bảo trì, thông tin người đang sử dụng ({[selectedSlot.employeeName, selectedSlot.employeeCode].filter(Boolean).join(' · ')}) sẽ được gỡ khỏi ô và ghi nhận vào lịch sử.
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Lý do bảo trì / tình trạng hỏng
                      </label>
                      <textarea
                        rows={3}
                        value={slotForm.note}
                        onChange={(e) => setSlotForm({ ...slotForm, note: e.target.value })}
                        placeholder="Ví dụ: Kẹt ổ khóa, gãy bản lề, chờ thay khóa mới..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Slot-specific history timeline */
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {selectedSlotHistory.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Ô tủ này chưa có lịch sử thay đổi nào.
                  </div>
                ) : (
                  selectedSlotHistory.map((h) => {
                    const meta = getActionMeta(h.actionType);
                    const prevSummary = [
                      h.previousEmployeeName,
                      [h.previousEmployeeCode, h.previousDepartment].filter(Boolean).join(' · '),
                    ]
                      .filter(Boolean)
                      .join(' (') + (h.previousEmployeeName && (h.previousEmployeeCode || h.previousDepartment) ? ')' : '');
                    const newSummary = [
                      h.newEmployeeName,
                      [h.newEmployeeCode, h.newDepartment].filter(Boolean).join(' · '),
                    ]
                      .filter(Boolean)
                      .join(' (') + (h.newEmployeeName && (h.newEmployeeCode || h.newDepartment) ? ')' : '');

                    return (
                      <div
                        key={h.id}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatDateTimeVN(h.createdAt)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
                          <span className="text-slate-500 dark:text-slate-400">
                            {h.previousEmployeeName ? prevSummary : 'Trống'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {h.newEmployeeName
                              ? newSummary
                              : h.actionType === 'MAINTENANCE'
                                ? 'Bảo trì / Hỏng'
                                : 'Ô trống'}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                          <span>Thực hiện: {h.changedBy || 'Admin'}</span>
                          {h.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Ghi chú: {h.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
