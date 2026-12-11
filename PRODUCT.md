# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Thủ kho và nhân sự Phòng hành chính (HCNS) làm việc trên máy tính bàn tại văn phòng và khu vực kho của nhà máy qua mạng LAN nội bộ. Người dùng ưu tiên thao tác trực tiếp, ít bước thừa, không đòi hỏi nền tảng kỹ thuật.
- **Secondary users:** Quản trị viên (`admin`) phụ trách quản lý tài khoản nhân sự, phân quyền (`admin` / `user`), bảo trì kết nối cơ sở dữ liệu Microsoft SQL Server và cấu hình hệ thống.

## Product Purpose

Hệ thống quản lý kho văn phòng, vật tư doanh nghiệp và tủ đồ nhân sự nội bộ cho nhà máy nhôm **Tung Yang - Ricco**. Sản phẩm thay thế việc theo dõi rời rạc bằng Excel/sổ sách, giúp nhân sự không chuyên kỹ thuật thực hiện nhanh nghiệp vụ nhập – xuất – tồn, tra cứu hàng hóa, quản lý bàn giao tủ đồ các bộ phận, và xuất báo cáo Excel/PDF ngay trong một giao diện thống nhất, rõ ràng trên màn hình văn phòng phổ thông.

## Positioning

Công cụ vận hành nội bộ chuyên biệt cho Phòng hành chính – Nhà máy Nhôm Tung Yang - Ricco: kết hợp quản lý kho vật tư và quản lý tủ đồ theo phòng ban nhà máy với thao tác tối giản cho thủ kho, đồng bộ trực tiếp Microsoft SQL Server nội bộ nhưng vẫn tự động dự phòng (bộ nhớ tạm / `localStorage`) để công việc kho không bị gián đoạn.

## Operating Context

- **Environment:** Văn phòng hành chính và kho vật tư nhà máy, vận hành qua trình duyệt trên máy tính bàn phổ thông trong mạng LAN nội bộ.
- **Language & conventions:** Toàn bộ giao diện, chứng từ, danh mục và tìm kiếm sử dụng tiếng Việt (hỗ trợ tìm kiếm tiếng Việt không dấu).
- **Daily rituals & artifacts:** Nhập hàng theo phiếu (`PNYYYYMMxxx`), xuất hàng cho các bộ phận nhà máy (`PXYYYYMMxxx`), nhập/xuất dữ liệu Excel (`.xlsx`), in/xuất PDF danh sách tủ đồ theo khu vực, và đối chiếu tồn kho cuối ngày/cuối tháng trên màn hình Dashboard & Thống kê.
- **Database lifecycle:** Đồng bộ tập trung tới Microsoft SQL Server (`server.ts`) hoặc chạy dự phòng cục bộ khi chưa cấu hình/mất kết nối SQL Server.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - Xác thực đăng nhập (`rememberMe`), phân quyền 2 vai trò (`admin`, `user`), quản lý tài khoản (khóa/mở khóa, đặt lại mật khẩu, đổi mật khẩu).
  - Dashboard KPI vận hành (6 thẻ chỉ số, biểu đồ Recharts theo nhóm hàng, nhập-xuất 6 tháng, Top 5 xuất kho, cảnh báo hết kho).
  - Quản lý Kho (`warehouses`), Hàng hóa (`items`, tự sinh mã `HH0001`+, lọc tồn kho, Import/Export Excel & tải file mẫu), Nhóm hàng & Đơn vị tính (`categories`, `units`).
  - Nghiệp vụ Nhập kho (`PNYYYYMMxxx`, hỗ trợ sửa/xóa trong vòng 24 giờ và tự động hoàn tồn kho) và Xuất kho (`PXYYYYMMxxx`, kiểm tra chặt không xuất vượt tồn kho).
  - Quản lý tủ đồ (`lockers`: khu vực `locker_zones`, tủ `locker_cabinets`, ô tủ `locker_slots`, lịch sử `locker_history`) gắn với các bộ phận nhà máy (`Sếp + Trợ lý`, `HCNS`, `Kế toán`, `Lò luyện`, `Định hình`, `Khuôn`, `MARK`, `Xi mạ`, `Sơn TĐ`, `KCS`, `Kho TP 1/2`, `Kho thô`, `Gia công`, `Bảo dưỡng`, v.v.) và xuất PDF.
  - Tra cứu tồn kho đa tiêu chí, Lịch sử nhập xuất (`previousStock` / `newStock`), Báo cáo thống kê (`.xlsx`), và tìm kiếm nhanh không dấu trên Header.
  - Cài đặt bảo vệ bằng mật khẩu quản trị riêng để cấu hình/kiểm tra kết nối SQL Server, khởi tạo bảng và khôi phục dòng phiếu từ log.
- **Technical & operational constraints:**
  - **Không phá vỡ cấu trúc Microsoft SQL Server hiện hữu** (`users`, `categories`, `warehouses`, `units`, `items`, `stock_vouchers`, `stock_voucher_items`, `inventory_logs`, `departments`, `locker_zones`, `locker_cabinets`, `locker_slots`, `locker_history`) và các API `/api/auth/*`, `/api/users/*`, `/api/mssql/*` trong `server.ts`.
  - **Hiệu năng & hiển thị:** Phải chạy mượt, chữ và bảng biểu hiển thị rõ ràng trên màn hình máy tính văn phòng phổ thông.
  - **Ngôn ngữ:** Giữ nguyên tiếng Việt xuyên suốt giao diện và thông báo nghiệp vụ.

## Brand Commitments

- **Brand name & subtitle:** `TUNG YANG - RICCO` (*Nhà Máy Nhôm • Quản Lý Kho Doanh Nghiệp* / *PM Phòng hành chính*).
- **Existing assets:** Logo công ty tại `favicon.webp` và `public/favicon.webp`; tài nguyên hình ảnh bổ sung tại `public/assets/aistudio/`.
- **Identity constraint:** Duy trì nhận diện thương hiệu Đỏ – Vàng Gold đặc trưng của Tung Yang cùng logo hiện có.

## Evidence on Hand

- Tài liệu hướng dẫn và đặc tả kiến trúc trong `README.md` và `metadata.json`.
- Mã nguồn đầy đủ tại `server.ts` và `src/` (`src/App.tsx`, `src/store/`, `src/lib/`, `src/components/`).
- Tài sản nhận diện tại `favicon.webp`, `public/favicon.webp`, `public/assets/aistudio/`.
- **Absences (do not fabricate):** Đây là phần mềm nội bộ doanh nghiệp; không có trang tiếp thị công khai, bảng giá, đánh giá khách hàng bên ngoài hay số liệu benchmark công khai.

## Product Principles

1. **Dễ dùng ngay, tối thiểu thao tác thừa:** Mọi luồng nhập kho, xuất kho, tra cứu và gán tủ đồ phải tự giải thích bằng ngôn ngữ kho/hành chính quen thuộc để nhân sự không chuyên kỹ thuật thao tác chính xác ngay từ lần đầu.
2. **Rõ ràng và nhẹ nhàng trên phần cứng văn phòng:** Ưu tiên độ tương phản dễ đọc, bố cục bảng/số liệu thoáng và tốc độ phản hồi mượt trên máy tính bàn phổ thông thay vì hiệu ứng nặng nề.
3. **Vận hành liên tục và toàn vẹn số liệu:** Bảo vệ chặt chẽ tồn kho (chặn xuất âm, khóa sửa/xóa sau 24 giờ, tương thích schema SQL Server hiện hữu) đồng thời giữ khả năng vận hành dự phòng khi gián đoạn kết nối.
4. **Thống nhất nghiệp vụ Phòng hành chính:** Quản lý vật tư kho và tủ đồ nhân sự cùng chung một không gian làm việc tiếng Việt nhất quán.

## Accessibility & Inclusion

- Hỗ trợ đầy đủ tiếng Việt có dấu và tìm kiếm tiếng Việt không dấu; hỗ trợ chế độ Sáng/Tối (`Light` / `Dark`) phù hợp môi trường ánh sáng văn phòng.
- Đảm bảo cỡ chữ, tương phản và trạng thái cảnh báo (hết hàng, tồn nhiều, lỗi nhập liệu) dễ nhận biết trên màn hình văn phòng tiêu chuẩn; chưa có yêu cầu tuân thủ chuẩn WCAG cụ thể ngoài tính rõ ràng thực tế.
