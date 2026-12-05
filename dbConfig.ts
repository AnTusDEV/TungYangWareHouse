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
 * KHAI BÁO CẤU HÌNH 2 DATABASE TẬP TRUNG TẠI ĐÂY (DUY NHẤT 1 CHỖ)
 * - Đổi ACTIVE_DB_KEY thành 'db1' hoặc 'db2' để chuyển nhanh DB mặc định
 *   cho cả Server (backend) lẫn Giao diện (frontend).
 * - Nếu server có cấu hình biến môi trường trong file .env (MSSQL_HOST, ...),
 *   biến .env sẽ được ưu tiên khi chưa chọn cấu hình tùy chỉnh trên UI.
 * ============================================================================
 */
export const ACTIVE_DB_KEY: DatabasePresetKey = 'db1';

export const DB_PRESETS: Record<DatabasePresetKey, DatabasePreset> = {
  db1: {
    id: 'db1',
    label: 'Database test',
    host: 'SERVER_LAN',
    port: 1433,
    user: 'antu',
    password: 'Ty2025@@',
    database: 'inventory_db_test',
    encrypt: false,
  },
  db2: {
    id: 'db2',
    label: 'Database chính',
    host: 'SERVER_LAN',
    port: 1433,
    user: 'antu',
    password: 'Ty2025@@',
    database: 'inventory_db',
    encrypt: false,
  },
};

export const DEFAULT_DB_CONFIG: DatabasePreset = DB_PRESETS[ACTIVE_DB_KEY];
