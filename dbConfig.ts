export type DatabasePresetKey = 'db1' | 'db2';

export interface DatabasePreset {
  id: DatabasePresetKey;
  label: string;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  encrypt: boolean;
}

/**
 * ============================================================================
 * CẤU HÌNH DATABASE TẬP TRUNG
 * - Đổi ACTIVE_DB_KEY thành 'db1' hoặc 'db2' để chọn DB mặc định khi không
 *   cấu hình trực tiếp trên màn hình Cài đặt.
 * ============================================================================
 */
export const ACTIVE_DB_KEY: DatabasePresetKey = 'db1';

export function getDbPresets(): Record<DatabasePresetKey, DatabasePreset> {
  return {
    db1: {
      id: 'db1',
      label: 'Database Phụ',
      host: 'SERVER_LAN',
      port: 1433,
      user: 'antu',
      password: 'Ty2025@@',
      database: 'inventory_db_test',
      encrypt: false,
    },
    db2: {
      id: 'db2',
      label: 'Database Chính',
      host: 'SERVER_LAN',
      port: 1433,
      user: 'antu',
      password: 'Ty2025@@',
      database: 'inventory_db',
      encrypt: false,
    },
  };
}

export function getDefaultDbConfig(): DatabasePreset {
  return getDbPresets()[ACTIVE_DB_KEY];
}

export const DB_PRESETS: Record<DatabasePresetKey, DatabasePreset> = getDbPresets();
export const DEFAULT_DB_CONFIG: DatabasePreset = getDefaultDbConfig();
