import {
  LockerZone,
  LockerCabinet,
  LockerSlot,
  LockerHistoryEntry,
} from '../types/inventory';
import { SQLServerConfig, withConfigMeta } from './sqlServerSync';

export interface LockerFetchResult {
  success: boolean;
  message?: string;
  zones: LockerZone[];
  cabinets: LockerCabinet[];
  slots: LockerSlot[];
  history: LockerHistoryEntry[];
}

export async function fetchLockersFromSQLServer(
  config: SQLServerConfig
): Promise<LockerFetchResult> {
  try {
    const res = await fetch('/api/mssql/lockers/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: withConfigMeta(config) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || 'Không thể tải dữ liệu tủ đồ từ SQL Server',
        zones: [],
        cabinets: [],
        slots: [],
        history: [],
      };
    }
    return {
      success: true,
      zones: data.zones || [],
      cabinets: data.cabinets || [],
      slots: data.slots || [],
      history: data.history || [],
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Lỗi kết nối mạng khi tải dữ liệu tủ đồ',
      zones: [],
      cabinets: [],
      slots: [],
      history: [],
    };
  }
}

export async function saveLockerZoneToSQLServer(
  config: SQLServerConfig,
  zone: LockerZone
): Promise<{ success: boolean; message?: string; zone?: LockerZone }> {
  try {
    const res = await fetch('/api/mssql/lockers/save-zone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: withConfigMeta(config), zone }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || 'Không thể lưu thông tin khu vực tủ đồ',
      };
    }
    return { success: true, zone: data.zone };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Lỗi mạng khi lưu khu vực tủ đồ',
    };
  }
}

export async function saveLockerCabinetToSQLServer(
  config: SQLServerConfig,
  cabinet: Omit<LockerCabinet, 'id'> & { id?: string }
): Promise<{
  success: boolean;
  message?: string;
  cabinet?: LockerCabinet;
  slots?: LockerSlot[];
}> {
  try {
    const res = await fetch('/api/mssql/lockers/save-cabinet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: withConfigMeta(config), cabinet }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || 'Không thể lưu cấu hình tủ đồ',
      };
    }
    return {
      success: true,
      cabinet: data.cabinet,
      slots: data.slots || [],
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Lỗi mạng khi lưu cấu hình tủ đồ',
    };
  }
}

export async function deleteLockerCabinetFromSQLServer(
  config: SQLServerConfig,
  id: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch('/api/mssql/lockers/delete-cabinet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: withConfigMeta(config), id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || 'Không thể xóa tủ đồ',
      };
    }
    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Lỗi mạng khi xóa tủ đồ',
    };
  }
}

export async function saveLockerSlotToSQLServer(
  config: SQLServerConfig,
  slot: LockerSlot,
  changedBy: string
): Promise<{
  success: boolean;
  message?: string;
  slot?: LockerSlot;
  historyEntry?: LockerHistoryEntry | null;
}> {
  try {
    const res = await fetch('/api/mssql/lockers/save-slot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: withConfigMeta(config),
        slot,
        changedBy,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || 'Không thể cập nhật ô tủ',
      };
    }
    return {
      success: true,
      slot: data.slot,
      historyEntry: data.historyEntry || null,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Lỗi mạng khi cập nhật ô tủ',
    };
  }
}
