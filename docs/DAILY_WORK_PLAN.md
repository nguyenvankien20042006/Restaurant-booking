# KẾ HOẠCH CÔNG VIỆC CHI TIẾT THEO NGÀY (DAILY WORK PLAN)

**Dự án:** Hệ thống Đặt bàn và Đặt trước món Nhà hàng (`Restaurant-booking`)  
**Người thực hiện:** Nguyễn Văn Kiên | **GVHD:** Nguyễn Quảng An  
**Đặc tả tham chiếu:** [SRS_He_thong_dat_ban_nha_hang_v1_2.docx](../SRS_He_thong_dat_ban_nha_hang_v1_2.docx)  
**Kế hoạch nguồn:** [Ke_hoach_du_an_dat_ban_nha_hang_theo_SRS_v1_2.xlsx](../Ke_hoach_du_an_dat_ban_nha_hang_theo_SRS_v1_2.xlsx)  
**Trello Board:** `https://trello.com/b/3eb8Et0n/h%E1%BB%87-th%E1%BB%91ng-%C4%91%E1%BA%B7t-b%C3%A0n-%C4%91%E1%BA%B7t-m%C3%B3n-nh%C3%A0-h%C3%A0ng`  
**GitHub Repo:** `https://github.com/nguyenvankien20042006/Restaurant-booking`

---

## 1. Quy trình chuẩn khi bạn prompt mỗi ngày

Mỗi khi bạn nhắn:
> **`"Hoàn thành công việc của ngày DD/MM/YYYY theo docs/DAILY_WORK_PLAN.md, cập nhật Trello và commit chi tiết bằng tiếng Việt lên nhánh ..."`**

Trình tự thực hiện chuẩn:
1. **Đọc đúng mục ngày `DD/MM/YYYY`** (`Txx`) trong tài liệu này và kiểm tra các điểm `CX` / rủi ro liên quan.
2. **Triển khai code Backend & Frontend** theo đúng ranh giới module Modular Monolith trong [ARCHITECTURE.md](ARCHITECTURE.md) và hợp đồng SRS v1.2.
3. **Chạy kiểm thử bắt buộc trước khi commit:**
   - Backend: `cd backend && ./gradlew.bat --no-daemon test build`
   - Frontend: `cd frontend && npm test && npm run lint && npm run build`
4. **Cập nhật tiến độ đồng bộ:**
   - Đánh dấu `[x]` và trạng thái `Hoàn thành` trong `docs/DAILY_WORK_PLAN.md`.
   - Tick hoàn thành các mục Checklist, cập nhật ghi chú nếu có, và chuyển thẻ `Txx` sang cột **`Đã xong`** trên Trello.
5. **Commit chi tiết bằng tiếng Việt & Push lên nhánh:**
   - Commit code theo chuẩn Conventional Commits tiếng Việt (ví dụ `feat(iam): ...`, `test(booking): ...`), thân commit liệt kê chi tiết các file/chức năng/test đã đạt.
   - Commit cập nhật tiến độ `docs(plan,trello): cập nhật trạng thái hoàn thành công việc ngày DD/MM/YYYY`.

---

## 2. Tổng quan lộ trình 6 tuần (22 Tasks)

| Mã | Tuần | Ngày mục tiêu | Phân hệ | Tính năng | Ước tính | Trạng thái | Trello Card |
| :---: | :---: | :---: | --- | :---: | :---: | :---: | --- |
| `T01` | 1 | 2026-12-08 | Quản lý & Kiến trúc | MVP | 2h | `Đã xong` | https://trello.com/c/jVqEayK5 |
| `T02` | 1 | 2026-12-09 | Database | MVP | 3h | `Đã xong` | https://trello.com/c/bbft2786 |
| `T03` | 1 | 2026-12-10 | Infrastructure & Kiến trúc | MVP | 2h | `Đã xong` | https://trello.com/c/t4UFhBVa |
| `T04` | 1 | 2026-12-12 | IAM (Backend) | `F01` | 3h | `Đã xong` | https://trello.com/c/bYwenM4n |
| `T05` | 1 | 2026-12-13 | IAM (Frontend) | `F01` | 2h | `Đã xong` | https://trello.com/c/r2VbaVMM |
| `T06` | 2 | 2026-12-16 | Menu (Backend) | `F02` | 3h | `Đã xong` | https://trello.com/c/Euyt7XPn |
| `T07` | 2 | 2026-12-18 | Menu (Frontend) | `F02` | 3h | `Đã xong` | https://trello.com/c/13BXniMG |
| `T08` | 2 | 2026-12-19 | Floor (Backend) | `F03` | 3h | `Đã xong` | https://trello.com/c/r7BFapD8 |
| `T09` | 2 | 2026-12-20 | Floor (Frontend) | `F03` | 3h | `Đã xong` | https://trello.com/c/l37wsHKr |
| `T10` | 3 | 2026-12-23 | Booking - Tìm bàn (Backend) | `F04` | 4h | `Đã xong` | https://trello.com/c/mwbenrB0 |
| `T11` | 3 | 2026-12-25 | Booking - Tạo/Tra cứu đơn (Backend) | `F04` | 4h | `Đã xong` | https://trello.com/c/H65hj3wN |
| `T12` | 3 | 2026-12-27 | Booking (Frontend) | `F04` | 4h | `Đã xong` | https://trello.com/c/vTLkH4XN |
| `T13` | 4 | 2026-12-30 | Pre-order - Đặt/Sửa món (Backend) | `F05` | 4h | `Đã xong` | https://trello.com/c/Ufl3NUcs |
| `T14` | 4 | 2027-01-02 | Pre-order (Frontend) | `F05` | 4h | `Đã xong` | https://trello.com/c/w6ZwHhrF |
| `T15` | 4 | 2027-01-03 | QA & Integration Testing | `F04–F05` | 3h | `Đã xong` | https://trello.com/c/uUGaH09b |
| `T16` | 5 | 2027-01-07 | Operations - Lễ tân (BE & FE) | `F06` | 4h | `Đã xong` | https://trello.com/c/kGe1klcq |
| `T17` | 5 | 2027-01-09 | Operations & Job - Check-in/Sơ đồ | `F07` | 4h | `Đã xong` | https://trello.com/c/aeWiz3sy |
| `T18` | 5 | 2027-01-10 | Chatbot AI (Backend) | `F10` | 4h | `Đã xong` | https://trello.com/c/6wE6EbaG |
| `T19` | 6 | 2027-01-13 | Chatbot AI (Frontend) | `F10` | 2h | `Cần làm` | https://trello.com/c/IgFLni5f |
| `T20` | 6 | 2027-01-14 | Nghiệm thu, Load Test & Security | Toàn hệ thống | 4h | `Cần làm` | https://trello.com/c/SIrrjmcA |
| `T21` | 6 | 2027-01-16 | DevOps VPS, OpenAPI & Backup | Hạ tầng | 3h | `Cần làm` | https://trello.com/c/WV6C9GLC |
| `T22` | 6 | 2027-01-17 | Tài liệu & Video Demo | Bàn giao | 3h | `Cần làm` | https://trello.com/c/wYQ92hmk |

---

## 3. Chi tiết công việc từng ngày

---

### TUẦN 1: Nền tảng Kiến trúc, Database & Tài khoản Phân quyền (`F01`)

#### Ngày 08/12/2026 — `T01`: Soạn SRS v1.2 và khoanh phạm vi MVP
- **Trạng thái:** `Đã xong` | **Ước tính:** 2h (Thực tế: 2h) | **Trello:** https://trello.com/c/jVqEayK5
- **Chi tiết công việc:**
  - [x] Chốt phạm vi MVP (`F01–F06` bắt buộc, `F07/F10` nên có, `F08/F09` để sau).
  - [x] Hoàn thiện đặc tả `SRS_He_thong_dat_ban_nha_hang_v1_2.docx` theo IEEE 830-1998 & ISO/IEC/IEEE 29148:2018.
  - [x] Lập 13 điểm cần xác nhận `CX-01..CX-13` và ma trận truy vết Phụ lục A.
- **Đầu ra:** `SRS_He_thong_dat_ban_nha_hang_v1_2.docx`, `Ke_hoach_du_an_dat_ban_nha_hang_theo_SRS_v1_2.xlsx`.

#### Ngày 09/12/2026 — `T02`: Thiết kế ERD MySQL và quan hệ đơn, món, bàn, tài khoản
- **Trạng thái:** `Đã xong` | **Ước tính:** 3h (Thực tế: 3h) | **Trello:** https://trello.com/c/bbft2786
- **Chi tiết công việc:**
  - [x] Thiết kế ERD MySQL 8.4 (`users`, `areas`, `dining_tables`, `menu_categories`, `menu_items`, `menu_item_allergens`, `reservations`, `reservation_items`, `reservation_logs`, `chat_sessions`, `chat_drafts`).
  - [x] Viết Flyway migrations nền `V1__create_menu.sql`, `V2__create_booking.sql`.
  - [x] Chốt chỉ mục chồng lấn khung giờ `(table_id, status, start_time, end_time)`.
- **Mã SRS:** `DR-01`, `DR-02`, `DR-03` | **Chờ chốt:** `CX-07`, `CX-12`.

#### Ngày 10/12/2026 — `T03`: Dựng khung Spring Boot, React, Docker & kết nối MySQL
- **Trạng thái:** `Đã xong` | **Ước tính:** 2h | **Trello:** https://trello.com/c/t4UFhBVa
- **Chi tiết công việc:**
  - [x] Dựng khung Spring Boot 4.2 Modular Monolith (`common`, `health`, `menu`, `booking`, `chat`, `iam`, `floor`, `operations`, `job`) + OpenAPI (`/swagger-ui.html`, `/v3/api-docs`).
  - [x] Chuẩn hóa Frontend React + Vite (`frontend/src/api`, `types`, `components`, `utils`), pass `npm test`, `npm run lint`, `npm run build`.
  - [x] Tách Docker/Nginx/Caddy vào `deployments/`, tạo `compose.local.yml`, `compose.prod.yml`, `scripts/backup-db.sh`, cập nhật CI/CD.
  - [x] Tạo `.env` local, cấu hình `RestaurantProperties` (`CX-01..CX-06`), `GeminiLlmAssistantClient`, `PiiSanitizer`, `LocalMenuDataSeeder` và đẩy lên GitHub `main`.
  - [x] Kiểm chứng backend kết nối MySQL 8.4 chạy trên Docker. Flyway áp dụng migration thành công, Swagger UI mở được qua `/swagger-ui.html` và `/v3/api-docs` trả đặc tả OpenAPI.

#### Ngày 12/12/2026 — `T04`: Xây API đăng ký, đăng nhập JWT, hồ sơ và phân quyền tài khoản (`F01`)
- **Trạng thái:** `Đã xong` | **Ước tính:** 3h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/bYwenM4n
- **Phạm vi kỹ thuật (Backend `iam/`):**
  - Flyway migration `V3__create_iam_users.sql`: bảng `users` (`id`, `email` unique case-insensitive, `password_hash`, `full_name`, `phone`, `preferred_language`, `role`, `status`, `created_at`, `updated_at`) và bổ sung khóa ngoại `fk_reservation_customer` trên `reservations(customer_id)`.
  - Thêm `spring-boot-starter-security` và thư viện JWT (`jjwt`) vào `backend/build.gradle`.
  - Cấu hình `SecurityConfig` & `JwtAuthenticationFilter`: hỗ trợ Bearer JWT (hạn 24 giờ theo `app.security`), chặn token nếu tài khoản đang `LOCKED` (`NFR-S01.2`), bảo vệ `/api/v1/admin/**` (`ADMIN`), `/api/v1/staff/**` (`RECEPTIONIST`/`ADMIN`), `/api/v1/users/me` (đã đăng nhập).
  - Controller & Service:
    - `POST /api/v1/auth/register` (ép role `CUSTOMER`, chuẩn hóa email trim/lowercase, chuẩn hóa SĐT `+84`/`0` → `0...`, BCrypt mật khẩu 8–72 byte UTF-8, trả `201` kèm token).
    - `POST /api/v1/auth/login` (cùng thông báo lỗi chung cho sai email/mật khẩu, rate limit 5 lần sai/5 phút theo IP + email trả `429` kèm `Retry-After`).
    - `GET /api/v1/auth/me`, `PUT /api/v1/users/me` (`fullName`, `phone`, `preferredLanguage`).
    - `GET /api/v1/admin/users`, `POST /api/v1/admin/users` (tạo `RECEPTIONIST`), `PATCH /api/v1/admin/users/{id}/status` (`ACTIVE`/`LOCKED`, chặn tự khóa và làm mất `ADMIN` hoạt động cuối cùng).
- **Checklist & Kiểm chứng:**
  - [x] Migration `V3__create_iam_users.sql` + khóa ngoại `reservations.customer_id`. Đã thử nâng cấp MySQL 8.4 từ V2 có đơn cũ. V3 giữ ID chủ đơn bằng tài khoản lưu trữ bị khóa và không có mật khẩu đăng nhập.
  - [x] `POST /auth/register`, `POST /auth/login` (JWT 24h), giới hạn đăng nhập sai 5 lần/5 phút theo cặp IP và email. API giới hạn 120 yêu cầu/phút/IP. Cả hai trả `429` kèm `Retry-After` khi vượt ngưỡng.
  - [x] `GET /auth/me`, `PUT /users/me`, `/admin/users/**` đầy đủ kiểm tra phân quyền, đồng bộ mã lỗi Bảng 19 (`AUTH_INVALID_CREDENTIALS`, `AUTH_TOKEN_EXPIRED`, `AUTH_TOKEN_INVALID`, `AUTH_REQUIRED`, `ACCOUNT_LOCKED` 403, `ACCESS_DENIED` 403). Bổ sung `BootstrapAdminRunner` (tạo `ADMIN` đầu tiên một lần qua `BOOTSTRAP_ADMIN_EMAIL`/`BOOTSTRAP_ADMIN_PASSWORD` khi chưa có `ADMIN`, hoặc cấp trực tiếp trong DB).
  - [x] Kiểm thử tích hợp `AC-01.1..01.5`, `AC-S.1..S.3` và `BootstrapAdminTests`. Backend `gradlew.bat --no-daemon test build` đạt (18/19 pass, 1 bài test MySQL skip khi không truyền `IAM_TEST_MYSQL_URL`; bản gốc trước bổ sung đã chạy 18/18 với MySQL 8.4), Frontend `npm test`, `npm run lint`, `npm run build` đều đạt.
- **Tình trạng triển khai:** Đã hoàn thành mã nguồn `T04` (bao gồm chuẩn hóa mã lỗi Bảng 19 và `BootstrapAdminRunner`).
- **Trello:** Đã tick đủ 4 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(iam): hoàn thành API đăng ký, đăng nhập JWT, hồ sơ và phân quyền tài khoản ngày 12/12/2026

  - Bổ sung Flyway migration V3 tạo bảng users và khóa ngoại customer_id
  - Cấu hình Spring Security, JWT 24h và kiểm tra trạng thái tài khoản LOCKED/ACTIVE
  - Triển khai API đăng ký (chuẩn hóa SĐT +84/0, ép role CUSTOMER), đăng nhập kèm rate limit 5 lần/5 phút
  - Triển khai API hồ sơ cá nhân (/auth/me, /users/me) và quản trị nhân viên (/admin/users)
  - Bổ sung integration tests cho AC-01.1..01.5 và AC-S.1..S.3
  ```

#### Ngày 13/12/2026 — `T05`: Dựng giao diện tài khoản, hồ sơ và quản trị lễ tân (`F01`)
- **Trạng thái:** `Đã xong` | **Ước tính:** 2h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/r2VbaVMM
- **Phạm vi kỹ thuật (Frontend `frontend/src/`):**
  - Cài `react-router-dom` (hoặc router gọn nhẹ) và tách layout điều hướng theo vai trò (`CUSTOMER`, `RECEPTIONIST`, `ADMIN`).
  - Tạo `src/api/authApi.ts`, `src/stores/useAuthStore.ts` (lưu token + thông tin user, tự gắn `Authorization: Bearer ...` trong `httpClient.ts`).
  - Dựng các trang: `LoginPage`, `RegisterPage`, `ProfilePage` (đổi họ tên, SĐT, ngôn ngữ `vi`/`en`), `AdminUsersPage` (lọc role/status, form tạo `RECEPTIONIST`, nút khóa/mở khóa tài khoản).
  - Đảm bảo giao diện mặc định tiếng Việt, hỗ trợ 360px (khách) và 1024px+ (admin), có focus keyboard (`NFR-U01.1–01.2`).
- **Checklist & Kiểm chứng:**
  - [x] `authApi.ts`, auth store và route guard cho `CUSTOMER`, `RECEPTIONIST`, `ADMIN`. Lưu JWT theo phiên trình duyệt và xác minh lại hồ sơ khi tải lại trang.
  - [x] Đăng ký, đăng nhập và cập nhật hồ sơ trên Chrome ở 360px. Xác minh chuẩn hóa số điện thoại, lỗi email trùng, lỗi xác nhận mật khẩu, lưu ngôn ngữ ưu tiên và focus bàn phím.
  - [x] Quản trị tài khoản trên Chrome ở 1024px. Xác minh lọc vai trò/trạng thái, tạo lễ tân, khóa/mở khóa, từ chối phiên của lễ tân bị khóa và chặn truy cập quản trị sai vai trò.
  - [x] `npm test` đạt 9/9 bài, `npm run lint` và `npm run build` đều đạt. Backend `test build` đạt 19/19 bài với MySQL 8.4. Đã đối chiếu `AC-01.1..01.5` và các màn hình tài khoản thuộc `AC-IF.1`.
- **Tình trạng triển khai:** Đã hoàn thành giao diện tài khoản `T05`, kiểm thử frontend/backend và đồng bộ Trello.
- **Trello:** Đã tick đủ 3 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,iam): hoàn thành giao diện tài khoản, hồ sơ và quản trị lễ tân ngày 13/12/2026

  - Xây dựng authApi, auth store và điều hướng bảo vệ route theo vai trò
  - Dựng màn hình Đăng nhập, Đăng ký, Hồ sơ cá nhân hỗ trợ mobile 360px
  - Dựng trang Quản trị tài khoản cho Admin (tạo lễ tân, lọc và khóa/mở khóa)
  ```

---

### TUẦN 2: Thực đơn (`F02`) & Khu vực / Bàn ăn (`F03`)

#### Ngày 16/12/2026 — `T06`: Xây API danh mục và món, phân quyền giá và tình trạng phục vụ (`F02`)
- **Trạng thái:** `Đã xong` | **Ước tính:** 3h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/Euyt7XPn
- **Phạm vi kỹ thuật (Backend `menu/`):**
  - Mở rộng public API: `GET /api/v1/menu/categories`, `GET /api/v1/menu/items/{id}`.
  - Staff API (`RECEPTIONIST`/`ADMIN`): `GET /api/v1/staff/menu/items` (hiển thị cả món ẩn), `PATCH /api/v1/staff/menu/items/{id}/availability` (`AVAILABLE`/`SOLD_OUT`).
  - Admin API (`ADMIN`): `GET/POST/PUT/DELETE /api/v1/admin/menu/categories` (chặn xóa nếu còn món chưa xóa), `GET/POST/PUT/DELETE /api/v1/admin/menu/items`, `PATCH /api/v1/admin/menu/items/{id}/visibility`.
  - Xử lý xóa mềm (`deleted_at`) khi món đã từng được tham chiếu bởi `reservation_items` (`BR-02.02`).
- **Checklist & Kiểm chứng:**
  - [x] `/menu/categories` và `/menu/items/{id}` công khai đúng theo trạng thái danh mục và món. Món hết vẫn hiển thị với `orderable=false`. Bộ lọc dị ứng phân biệt món chưa khai báo với món đã khai báo không có chất gây dị ứng.
  - [x] Lễ tân xem được món ẩn và đổi trạng thái phục vụ. API sửa giá và ẩn/hiện của quản trị trả `403` cho lễ tân.
  - [x] Admin CRUD danh mục/món, chặn xóa danh mục còn món chưa xóa và giữ nguyên dữ liệu món trong đơn khi xóa mềm. Migration `V3.1` cho phép lưu trữ danh mục chỉ còn món đã xóa mềm.
- **Kiểm chứng:** Backend `test build` đạt với MySQL 8.4, gồm 4 bài kiểm thử tích hợp về phần API Menu của `AC-02.1..02.4`. Frontend đạt 9/9 bài, lint và build. Kiểm thử giao diện thực đơn, tạo đơn từ chối món hết/ẩn và cảnh báo trên chi tiết đơn thuộc các đầu việc `T07`, `T11` và `T16`.
- **Tình trạng triển khai:** Đã hoàn thành mã nguồn `T06` (`68dd2cd`) và đồng bộ thẻ Trello sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(menu): hoàn thành API danh mục, quản lý thực đơn và phân quyền phục vụ ngày 16/12/2026

  - Bổ sung API công khai danh mục và chi tiết món ăn
  - Triển khai API nhân viên xem món ẩn và cập nhật trạng thái Còn món/Hết món
  - Triển khai API quản trị CRUD danh mục/món, xóa mềm món đã có đơn và ràng buộc BR-02.01..02
  - Bổ sung integration tests cho AC-02.1..02.4
  ```

#### Ngày 18/12/2026 — `T07`: Dựng trang thực đơn công khai, quản lý món và cập nhật Hết món (`F02`)
- **Trạng thái:** `Đã xong` ngày 15/12/2026 | **Ước tính:** 3h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/13BXniMG
- **Phạm vi kỹ thuật (Frontend `frontend/src/`):**
  - Tạo `src/api/menuApi.ts`, trang `MenuPage` (tìm theo tên, lọc danh mục, khoảng giá, món chay, loại trừ chất gây dị ứng, gắn nhãn `Hết món` và vô hiệu hóa nút thêm với `SOLD_OUT`).
  - Trang nhân viên `StaffMenuAvailabilityPage` bật/tắt `Còn món`/`Hết món`.
  - Trang quản trị `AdminMenuPage` CRUD danh mục & món, ẩn/hiện, khai báo dị ứng (`allergensDeclared` + danh sách chất).
- **Checklist & Kiểm chứng:**
  - [x] Chrome ở chiều rộng 360 px kiểm tra bộ lọc kết hợp, nhãn `Hết món` và nút thêm bị vô hiệu hóa với `SOLD_OUT`.
  - [x] Chrome kiểm tra phân quyền khách, lễ tân và quản trị, đổi `Còn món`/`Hết món`, CRUD danh mục/món, ẩn/hiện, lưu khai báo dị ứng và báo lỗi khi danh mục còn món.
  - [x] `AC-P.1` trên môi trường local với MySQL 8.4, bản build frontend, Chrome ở 1280 × 900, cache tắt, Fast 4G và 50 ảnh JPEG 400 × 240 px (trung bình 16,6 kB). Ba lượt đo từ lúc điều hướng đến khi hiển thị đủ ảnh và thông tin đạt 1,797 giây, 1,746 giây và 1,746 giây. Đo riêng 100 lượt gọi API local, p95 đạt 19,24 ms.
- **Kiểm chứng tự động:** Backend `gradlew.bat --no-daemon --rerun-tasks test build` đạt 23/23 bài với MySQL 8.4. Frontend đạt 12/12 bài, lint và build.
- **Trello:** Đã tick đủ 3 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,menu): hoàn thành trang thực đơn công khai và quản lý món ngày 18/12/2026

  - Xây dựng menuApi và trang Thực đơn công khai hỗ trợ lọc đa tiêu chí và cảnh báo dị ứng
  - Dựng giao diện Lễ tân cập nhật nhanh Còn món/Hết món và trang Admin CRUD thực đơn
  - Kiểm thử hiệu năng hiển thị danh sách món (AC-02.1..02.4, AC-P.1)
  ```

#### Ngày 19/12/2026 — `T08`: Xây API quản lý khu vực, bàn và danh sách bàn theo bộ lọc (`F03`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 3h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/r7BFapD8
- **Phạm vi kỹ thuật (Backend `floor/`):**
  - Flyway migration `V4__create_floor.sql`: bảng `areas`, `dining_tables` và bổ sung khóa ngoại `fk_reservation_table` trên `reservations(table_id)`.
  - Public API: `GET /api/v1/areas`, `GET /api/v1/tables` (lọc `areaId`, `minCapacity`, chỉ trả khu vực hoạt động & bàn `ACTIVE` chưa xóa).
  - Admin API: `GET/POST/PUT/DELETE /api/v1/admin/areas`, `/admin/tables`, `PATCH /admin/tables/{id}/status` (`ACTIVE`/`INACTIVE`).
  - Ràng buộc `BR-03.01–03`: chuẩn hóa mã bàn uppercase 2–20 ký tự `[A-Z0-9-]`, sức chứa 1–20; chặn xóa khu vực còn bàn; chặn ngừng khu vực nếu bàn chưa ngừng; chặn xóa bàn đang có đơn chưa kết thúc hoặc giảm sức chứa dưới số khách đơn tương lai; khi ngừng dùng bàn (`INACTIVE`), trả danh sách đơn tương lai bị ảnh hưởng (`Cần đổi bàn`).
- **Checklist & Kiểm chứng:**
  - [x] Migration `V4__create_floor.sql` tạo bảng khu vực, bàn và khóa ngoại `reservations.table_id`. Đã thử nâng cấp từ V2 có đơn cũ. Bàn tham chiếu trong đơn cũ được lưu trữ ở trạng thái ngừng sử dụng, giữ nguyên ID.
  - [x] API công khai chỉ trả khu vực và bàn đang hoạt động, lọc theo khu vực và sức chứa. API quản trị CRUD khu vực và bàn thực thi `BR-03.01–03`, gồm kiểm tra mã, sức chứa, đơn chưa kết thúc và xóa mềm bàn có lịch sử.
  - [x] Chặn ngừng bàn đang phục vụ. Khi ngừng bàn, API trả danh sách đơn tương lai cần đổi bàn và giữ nguyên các đơn. Kiểm thử `AC-03.1..03.3` và phân quyền đạt.
- **Kiểm chứng:** Backend `gradlew.bat --offline --no-daemon test build` đạt 28/28 bài trên MySQL 8.4.13. Frontend đạt 13/13 bài, lint và build.
- **Tình trạng triển khai:** Mã nguồn đã hoàn thành (`91d3f69`) và bổ sung bảo vệ đơn trong khung đang hiệu lực + OpenAPI `@SecurityRequirement`.
- **Trello:** Đã tick đủ 3 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(floor): hoàn thành API quản lý khu vực, bàn ăn và ràng buộc đơn tương lai ngày 19/12/2026

  - Bổ sung Flyway migration V4 tạo bảng areas, dining_tables và khóa ngoại cho reservations
  - Triển khai API công khai và quản trị CRUD khu vực, bàn ăn theo BR-03.01..03
  - Xử lý ngừng dùng bàn trả danh sách đơn bị ảnh hưởng và chặn xung đột sức chứa/xóa bàn
  - Bổ sung integration tests cho AC-03.1..03.3
  ```

#### Ngày 20/12/2026 — `T09`: Dựng giao diện quản lý khu vực, bàn và bộ lọc công khai (`F03`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 3h | **Ưu tiên:** Trung bình | **Trello:** https://trello.com/c/l37wsHKr
- **Phạm vi kỹ thuật (Frontend `frontend/src/`):**
  - Tạo `src/api/floorApi.ts`.
  - Giao diện công khai xem khu vực hoạt động và lọc bàn theo khu vực/sức chứa.
  - Giao diện Admin quản lý khu vực & bàn ăn, hiển thị hộp thoại cảnh báo các đơn tương lai cần đổi bàn khi chuyển bàn sang `Ngừng sử dụng`.
- **Checklist & Kiểm chứng:**
  - [x] `floorApi.ts` và trang `/tables` xem khu vực đang hoạt động, lọc bàn theo khu vực và sức chứa. Đã kiểm chứng áp dụng, đặt lại bộ lọc, kết quả rỗng và việc bàn ngừng sử dụng biến mất khỏi danh sách công khai trên Chrome 360 px.
  - [x] Trang `/admin/floor` cho ADMIN tạo, sửa, xóa khu vực và bàn, xem lỗi nghiệp vụ và cập nhật trạng thái bàn. Chrome 1024 px đã kiểm chứng hộp thoại hiển thị mã đơn, giờ Việt Nam, số khách và trạng thái khi ngừng bàn. Đóng bằng Escape trả focus về nút thao tác. Tài khoản khách bị từ chối khi mở trang quản trị.
  - [x] Frontend `npm test` đạt 17/17 bài, `npm run lint` và `npm run build` đạt. Backend `gradlew.bat --no-daemon test build` đạt 28/28 bài trên MySQL 8.4.13. Đã đối chiếu `AC-03.1..03.3` và phần giao diện khu vực, bàn của `AC-IF.1`.
- **Tình trạng triển khai:** Mã nguồn đã hoàn thành trong commit `8b3be94`.
- **Trello:** Đã tick đủ 2 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,floor): hoàn thành giao diện quản lý khu vực, bàn ăn và bộ lọc công khai ngày 20/12/2026

  - Xây dựng floorApi và màn hình tra cứu khu vực/bàn công khai theo sức chứa
  - Dựng trang Admin CRUD khu vực, bàn ăn và cảnh báo đơn tương lai khi ngừng dùng bàn
  ```

---

### TUẦN 3: Tìm bàn, Đặt bàn & Đơn của tôi (`F04`)

#### Ngày 23/12/2026 — `T10`: Xây API tìm bàn, kiểm tra khung giờ và gợi ý lựa chọn còn chỗ (`F04`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/mwbenrB0
- **Phạm vi kỹ thuật (Backend `booking/`):**
  - `GET /api/v1/availability?date=&time=&partySize=&areaId=` công khai.
  - Kiểm tra quy tắc thời gian `BR-04.01` từ `RestaurantProperties` (giờ nhà hàng `Asia/Ho_Chi_Minh`, mở 10:00–22:00, bước 30p, lượt 120p, đặt trước ≥ 120p, tối đa hôm nay + 30 ngày).
  - Lọc bàn thỏa `BR-04.02–03`, nhóm theo khu vực và sắp bàn vừa sức chứa nhất lên đầu.
  - Khi hết bàn đúng yêu cầu: tìm phương án thay thế (`BR-04.05`): cùng khu vực lệch ±30, ±60, ±90 phút → khu vực khác cùng giờ (ưu tiên ít nhất 2 phương án nếu đủ).
- **Checklist & Kiểm chứng:**
  - [x] `GET /api/v1/availability` công khai kiểm tra định dạng `yyyy-MM-dd` và `HH:mm`, biên mở và đóng cửa, bước 30 phút, thời gian đặt trước 119/120 phút và ngày địa phương +30/+31.
  - [x] Mảng `tables` trả các bàn liên tiếp theo khu vực và sắp sức chứa tăng dần trong từng khu vực. Đã kiểm chứng lọc trạng thái bàn, sức chứa, ba trạng thái đơn chặn bàn và thời điểm hai lượt dùng bàn tiếp giáp.
  - [x] Gợi ý lần lượt lệch −30/+30, −60/+60, −90/+90 phút trong khu vực yêu cầu rồi xét khu vực khác cùng giờ. Đã kiểm chứng các trường hợp có hai, một hoặc không có phương án theo `AC-04.1..04.3`. Khi không có phương án, API hướng dẫn đổi ngày, giờ hoặc khu vực.
  - [x] Đo `AC-P.3a` local với 100 bàn, 50.000 đơn lịch sử và 20 đơn tương lai. Sau 12 lượt làm nóng, 100 yêu cầu tuần tự qua loopback đạt p95 **20,72 ms**, ngưỡng 500 ms và 0 lỗi HTTP. Mẫu gồm 34 lượt tìm mọi khu vực, 33 lượt lọc một khu vực và 33 lượt có gợi ý. Môi trường Windows có 16 CPU logic và 15,6 GiB RAM, Docker có 16 CPU và 7,6 GiB RAM, MySQL 8.4.13.
- **Kiểm chứng tự động:** Backend `gradlew.bat --no-daemon test build` đạt 33/33 bài trên MySQL 8.4.13. Năm bài mới của T10 cũng đạt trên H2. Frontend đạt 17/17 bài, lint và build.
- **Tình trạng triển khai:** Mã nguồn đã hoàn thành trong commit `e41e3b3`.
- **Trello:** Đã tick đủ 3 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(booking): hoàn thành API tìm bàn trống, kiểm tra khung giờ và gợi ý thay thế ngày 23/12/2026

  - Triển khai GET /api/v1/availability áp dụng quy tắc thời gian BR-04.01 theo Asia/Ho_Chi_Minh
  - Lọc bàn khả dụng, nhóm theo khu vực và ưu tiên sức chứa tối thiểu phù hợp
  - Bổ sung thuật toán đề xuất phương án thay thế khi hết bàn theo BR-04.05
  - Bổ sung kiểm thử biên và gợi ý (AC-04.1..04.3)
  ```

#### Ngày 25/12/2026 — `T11`: Xây API tạo đơn, kiểm tra xung đột, `Idempotency-Key` và tra cứu đơn (`F04`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/H65hj3wN
- **Phạm vi kỹ thuật (Backend `booking/`):**
  - Flyway migration `V5__create_booking_logs_and_idempotency.sql`: bảng `reservation_logs` (append-only) & `idempotency_keys` (scope caller + endpoint + key + payload hash + response).
  - `POST /api/v1/reservations` (`CUSTOMER`): nhận `tableId`, `startTime` (`+07:00`), `partySize`, `contactName`, `contactPhone`, `note`, `items` tùy chọn, `expectedTotal`, header `Idempotency-Key` (UUID v4).
  - Dùng transaction + Pessimistic lock trên bàn (`dining_tables` row lock) chống Race Condition (`R01`, `NFR-R02`), kiểm tra giới hạn ≤ 3 đơn tương lai/khách và không chồng lấn đơn của cùng khách trên bàn khác (`BR-04.04`), sinh mã `RByyMMdd-XXXXX`, lưu `reservation_items` + log `CREATE`.
  - `GET /api/v1/reservations/me` (phân trang, lọc `status`) và `GET /api/v1/reservations/{code}` (kiểm tra chủ sở hữu — không thuộc quyền trả `404` theo `NFR-S01.2`).
- **Checklist & Kiểm chứng:**
  - [x] Flyway V5 tạo `reservation_logs` chỉ ghi thêm và `idempotency_keys` duy nhất theo người gọi, endpoint và khóa. Đơn, dòng món, tạm tính, log `CREATE` và phản hồi được lưu cùng giao dịch. Kiểm thử lỗi ghi log xác nhận giao dịch rollback.
  - [x] `POST /reservations` tái kiểm tra giờ, trạng thái và sức chứa bàn, chuẩn hóa liên hệ, đối chiếu giá từng dòng và tổng, lưu tên và giá món tại lúc đặt. Gửi lại cùng khóa và nội dung trả `200` với kết quả đã lưu, đổi nội dung trả `409 IDEMPOTENCY_KEY_REUSED` (`AC-04.4–04.5`).
  - [x] Mỗi cặp trong 50 cặp tranh cùng bàn, cùng giờ chỉ tạo một đơn và một log. Đã kiểm chứng thêm cặp lệch 30 phút, hai yêu cầu cùng khách trên hai bàn chồng lấn và hai yêu cầu khi khách đã có hai đơn tương lai. Kịch bản đặt mới đồng thời với đổi bàn được kiểm chứng khi có API đổi bàn ở T16 (`AC-NFR.3`).
  - [x] `GET /reservations/me` lọc trạng thái và phân trang từ 0. `GET /reservations/{code}` trả chi tiết cho chủ đơn hoặc nhân viên có quyền, trả `404 RESERVATION_NOT_FOUND` khi khách tra đơn của người khác (`AC-04.6`).
- **Kiểm chứng:** Backend `gradlew.bat --no-daemon test build` đạt 40/40 bài với MySQL 8.4.13. Bảy bài tích hợp T11 cũng đạt trên H2. Frontend đạt 17/17 bài, lint và build.
- **Tình trạng triển khai:** Mã nguồn đã hoàn thành trong commit `38cba3f`.
- **Trello:** Đã tick đủ 4 mục kiểm chứng, thêm ghi chú đối chiếu và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(booking): hoàn thành API tạo đơn đặt bàn, Idempotency-Key và chống xung đột đồng thời ngày 25/12/2026

  - Bổ sung Flyway migration V5 cho bảng reservation_logs và idempotency_keys
  - Triển khai POST /reservations với khóa chống đặt trùng bàn, giới hạn 3 đơn tương lai và log CREATE
  - Hỗ trợ Idempotency-Key UUID v4 chống gửi lặp và phát hiện xung đột payload
  - Triển khai GET /reservations/me, GET /reservations/{code} và test đồng thời 50 cặp (AC-04.4..04.6, AC-NFR.3)
  ```

#### Ngày 27/12/2026 — `T12`: Dựng luồng đặt bàn 4 bước và trang Đơn của tôi (`F04`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/vTLkH4XN
- **Phạm vi kỹ thuật (Frontend `frontend/src/`):**
  - Tạo `src/api/bookingApi.ts`.
  - Dựng Wizard đặt bàn tối đa 4 bước (`IF-01`): Bước 1 (Ngày, giờ, số khách, khu vực) → Bước 2 (Chọn bàn / phương án thay thế) → Bước 3 (Chọn món đặt trước tùy chọn hoặc bỏ qua) → Bước 4 (Xác nhận thông tin liên hệ + sinh `Idempotency-Key`), hiển thị mã đơn & trạng thái `Chờ duyệt`.
  - Dựng trang `MyReservationsPage` (lọc trạng thái, phân trang) & `ReservationDetailPage` (chi tiết giờ, bàn, món, tạm tính, lý do hủy/từ chối).
- **Checklist & Kiểm chứng:**
  - [x] `bookingApi.ts` và Wizard đặt bàn 4 bước chuẩn mobile 360px.
  - [x] Trang Đơn của tôi & Chi tiết đơn hiển thị đúng định dạng `dd/MM/yyyy HH:mm` và `VND` (`IF-04`).
  - [x] Pass `npm test && npm run lint && npm run build`.
- **Kiểm chứng:** Frontend đạt 20/20 bài test (`test/*.test.mjs`), `oxlint` 0 cảnh báo/lỗi trên 49 file và `tsc -b && vite build` thành công; Backend `./gradlew.bat --no-daemon test build` đạt 38/40 bài (2 bài skipped tại `AccountIntegrationTests`, 0 lỗi).
- **Trello:** Đã tick đủ 2 mục kiểm chứng, thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,booking): hoàn thành luồng đặt bàn 4 bước và trang Đơn của tôi ngày 27/12/2026

  - Xây dựng bookingApi và luồng Wizard đặt bàn tối đa 4 bước hỗ trợ mobile 360px
  - Hiển thị phương án bàn thay thế khi hết chỗ và quản lý Idempotency-Key khi gửi đơn
  - Dựng trang Đơn của tôi và Chi tiết đơn hàng đầy đủ trạng thái, món và lý do hủy
  ```

---

### TUẦN 4: Đặt trước & Sửa món (`F05`) + Kiểm thử Tích hợp (`T15`)

#### Ngày 30/12/2026 — `T13`: Xây API tạo/sửa món đặt trước, đối chiếu giá và tạm tính (`F05`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/Ufl3NUcs
- **Phạm vi kỹ thuật (Backend `booking/`):**
  - `PUT /api/v1/reservations/{id}/items` cho chủ đơn khi đơn `PENDING`/`CONFIRMED` và còn ≥ 120 phút trước `startTime`.
  - Kiểm tra `BR-05.01–04`: gộp dòng trùng `menuItemId`, tối đa 30 món/đơn, số lượng 1–50, ghi chú món ≤ 255 ký tự.
  - Đối chiếu giá từng dòng `expectedUnitPrice` + `expectedTotal`: nếu có bất kỳ món nào đổi giá (kể cả khi 2 thay đổi bù nhau giữ nguyên tổng) → trả `409 PRICE_CHANGED` kèm chi tiết chênh lệch (`CX-05`).
  - Snapshot `item_name` & `unit_price` trên dòng còn lại; món đã hết/ẩn đã có trong đơn chỉ cho giữ/giảm/bỏ, chặn thêm mới hoặc tăng số lượng (`BR-05.04`); ghi 1 log `UPDATE_ITEMS`.
- **Checklist & Kiểm chứng:**
  - [x] `PUT /reservations/{id}/items` áp dụng `BR-05.01–04`, kiểm tra chủ đơn, trạng thái và mốc 120/119 phút. Lưu danh sách món, tạm tính và một log `UPDATE_ITEMS` trong cùng giao dịch. Khóa đơn để xử lý tuần tự hai yêu cầu sửa đồng thời.
  - [x] Trả `409 PRICE_CHANGED` với đơn giá dự kiến và đơn giá áp dụng theo từng dòng, cùng tạm tính dự kiến và tạm tính mới. Dòng giữ lại đối chiếu với giá đã lưu. Món mới hoặc được thêm lại sau khi xóa dùng giá thực đơn.
  - [x] Kiểm thử tích hợp phần API của `AC-05.1..05.3`. JaCoCo đo `ReservationPricingService` đạt 48/49 dòng (97,96%), vượt ngưỡng 80% của `NFR-M01.2`.
- **Kiểm chứng:** Backend `gradlew.bat --no-daemon --rerun-tasks test build jacocoTestReport jacocoTestCoverageVerification` đạt 46/46 bài với MySQL 8.4.13, gồm 5 bài tích hợp mới cho T13. Frontend đạt 20/20 bài, lint và build.
- **Trello:** Đã tick đủ 3 mục kiểm chứng, thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(booking): hoàn thành API sửa món đặt trước, đối chiếu giá từng dòng và tính tạm tính ngày 30/12/2026

  - Triển khai PUT /reservations/{id}/items kiểm tra hạn sửa 120 phút và quy tắc BR-05.01..04
  - Đối chiếu expectedUnitPrice từng dòng, trả 409 PRICE_CHANGED kèm chênh lệch khi giá thay đổi
  - Bảo toàn snapshot tên/giá cũ, chặn tăng món hết/ẩn và ghi log UPDATE_ITEMS
  - Bổ sung unit/integration tests đạt >= 80% coverage cho phần tính giá (AC-05.1..05.3)
  ```

#### Ngày 02/01/2027 — `T14`: Dựng giỏ món, bước xác nhận lại giá và giao diện sửa món (`F05`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/w6ZwHhrF
- **Phạm vi kỹ thuật (Frontend `frontend/src/`):**
  - Xây dựng giỏ món đặt trước trong luồng đặt bàn (thêm/bớt/xóa/ghi chú, giữ trạng thái trong phiên `sessionStorage`, tự tính lại tạm tính).
  - Giao diện sửa món trên trang Chi tiết đơn (vô hiệu hóa khi quá hạn 120p hoặc đơn kết thúc).
  - Modal đối chiếu giá khi backend trả `409 PRICE_CHANGED` (hiển thị rõ từng dòng thay đổi ngay cả khi tổng tiền không đổi) để khách xác nhận lại.
- **Checklist & Kiểm chứng:**
  - [x] Giỏ hỗ trợ thêm, tăng, giảm, xóa, ghi chú từng món và khôi phục từ `sessionStorage` sau khi tải lại trang. Tạm tính VND cập nhật ngay, giỏ được xóa khi đặt bàn thành công.
  - [x] Trang chi tiết cho phép sửa món với đơn `PENDING` hoặc `CONFIRMED` còn ít nhất 120 phút. Dòng món hết hoặc ẩn giữ giá đã lưu và chỉ cho giữ, giảm hoặc bỏ.
  - [x] Hộp thoại `PRICE_CHANGED` hiển thị giá trước và sau theo từng món khi tạo hoặc sửa đơn, kể cả khi tạm tính không đổi. Chỉ gửi lại giá mới sau khi khách xác nhận.
  - [x] Kiểm chứng `AC-05.1..05.3` bằng 23 bài frontend, lint và build, cùng Playwright trên Chrome ở 360 px và 1024 px với phản hồi API mô phỏng. Backend `test build` đạt 46/46 bài trên MySQL 8.4.13, gồm ca đối chiếu giá bằng chuỗi thập phân.
- **Trello:** Đã thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ T14 sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,booking): hoàn thành giỏ món đặt trước, giao diện sửa món và xác nhận giá ngày 02/01/2027

  - Hoàn thiện giỏ chọn món đặt trước giữ trạng thái phiên và tính tạm tính VND
  - Bổ sung màn hình sửa món trên chi tiết đơn theo hạn 120 phút
  - Xây dựng Modal đối chiếu chênh lệch giá từng dòng khi nhận lỗi 409 PRICE_CHANGED
  ```

#### Ngày 03/01/2027 — `T15`: Kiểm thử tích hợp đặt bàn, đặt món và rollback giao dịch
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 3h | **Ưu tiên:** Trung bình | **Trello:** https://trello.com/c/uUGaH09b
- **Phạm vi kỹ thuật (QA & Tests):**
  - Bổ sung integration test giả lập lỗi ở bước ghi log để chứng minh toàn bộ đơn/món/tổng được rollback (`AC-NFR.2`).
  - Rà soát và bổ sung test đồng thời 50 cặp (`AC-NFR.3`), idempotency, sửa món tại biên 120/119 phút, các ca `AC-04.1..04.6`, `AC-05.1..05.3`, `AC-DR.1–2`.
- **Checklist & Kiểm chứng:**
  - [x] `AC-NFR.2` — Giả lập lỗi ghi `CREATE` và xác nhận gửi lại cùng khóa chỉ tạo một đơn. Khi lỗi ghi `UPDATE_ITEMS`, xác nhận món thêm, món xóa, số lượng, ghi chú và tạm tính đã được ghi trong giao dịch rồi bị rollback. Dữ liệu gốc và nhật ký cũ được giữ nguyên.
  - [x] `AC-04.1..04.6`, `AC-05.1..05.3` — Kiểm chứng biên giờ đặt, bàn khả dụng và phương án thay thế, tạo và tra cứu đơn theo quyền, giới hạn giỏ, giá thay đổi bù nhau và sửa món ở mốc 120/119 phút.
  - [x] `AC-NFR.3` trong luồng đặt bàn — Mỗi cặp trong 50 cặp tranh cùng bàn, cùng giờ chỉ có một đơn và một log `CREATE`. Kiểm chứng thêm ca lệch 30 phút, chồng giờ trên hai bàn của cùng một khách, giới hạn ba đơn tương lai và hai nội dung tranh cùng `Idempotency-Key`.
  - [x] `AC-DR.1–2` trong luồng tạo và sửa món — Kiểm tra khóa duy nhất và khóa ngoại do Flyway tạo, đơn có/không có món, tác nhân và thời điểm ghi log, cùng việc từ chối sửa hoặc xóa log qua API.
- **Kiểm chứng:** Backend `gradlew.bat --no-daemon --rerun-tasks test build jacocoTestReport` đạt 50/50 bài trên MySQL 8.4.13, gồm 16 ca trong `ReservationCreationIntegrationTests`. Frontend đạt 23/23 bài, lint và build. Playwright trên Chrome 360 px và 1024 px gọi API thật với MySQL thử nghiệm, xác nhận giỏ giữ phiên, xác nhận lại giá, sửa món, phân trang/lọc đơn, chủ đơn đọc được chi tiết, khách khác nhận `404` và lễ tân đọc được qua API.
- **Kiểm chứng bổ sung ở T16:** Ca đặt mới đồng thời với đổi bàn (`AC-NFR.3`) và nhật ký đổi bàn, đổi trạng thái (`AC-DR.2`) đã đạt sau khi triển khai API vận hành.
- **Trello:** Đã thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ T15 sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  test(booking): hoàn thành kiểm thử tích hợp đặt bàn, đặt món và rollback giao dịch ngày 03/01/2027

  - Bổ sung kiểm thử rollback transaction khi phát sinh lỗi ghi log (AC-NFR.2)
  - Hoàn thiện kịch bản kiểm thử đồng thời, idempotency và các mốc biên 120/119 phút
  ```

---

### TUẦN 5: Vận hành Quầy (`F06`, `F07`) & Chatbot AI (`F10`)

#### Ngày 07/01/2027 — `T16`: Xây trang lễ tân, duyệt, từ chối, đổi bàn và hủy đơn (`F06`)
- **Trạng thái:** `Đã xong` ngày 16/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/kGe1klcq
- **Phạm vi kỹ thuật (`operations/` & `booking/` & Frontend):**
  - Backend:
    - `GET /api/v1/staff/reservations` (lọc `date`, `status`, `areaId`, `keyword`, `page`, mặc định ngày hôm nay tăng dần `startTime`, 20 dòng/trang).
    - `GET /api/v1/staff/reservations/{id}` & `/logs` (kèm cảnh báo món đã hết/ẩn và cờ `Cần đổi bàn`).
    - `POST /api/v1/staff/reservations/{id}/{action}` cho `confirm`, `reject` (lý do 5–255), `cancel` (lý do 5–255), `change-table` (`tableId` đích hoạt động, đủ chỗ, không chồng lấn, trống khách nếu đang `CHECKED_IN`).
    - `POST /api/v1/reservations/{id}/cancel` cho chủ đơn tự hủy trước 120 phút.
  - Frontend: trang `StaffReservationsPage` & chi tiết đơn quầy lễ tân (1024px+).
- **Checklist & Kiểm chứng:**
  - [x] API lễ tân và chủ đơn tuân thủ SRS §5.3 (`BR-06.01`). Duyệt trước giờ hẹn cộng 15 phút theo phương án `CX-06`. Chủ đơn được hủy tại mốc 120 phút. Migration V6 lưu loại hủy và giữ lý do cho khách xem.
  - [x] Quầy lễ tân lọc theo ngày, trạng thái, khu vực, mã đơn, tên hoặc số điện thoại. Chi tiết hiện cảnh báo món hết/ẩn, cờ cần đổi bàn và nhật ký. Hộp thoại từ chối và hủy yêu cầu lý do.
  - [x] Kiểm thử `AC-06.1..06.4`, `AC-DR.2` và 10 cặp đặt mới đồng thời với đổi bàn (`AC-NFR.3`). Mỗi cặp chỉ có một yêu cầu chiếm được bàn đích. Hai lệnh chuyển trạng thái xung đột chỉ sinh một log thao tác.
- **Kiểm chứng:** Backend `gradlew.bat --no-daemon --rerun-tasks test build jacocoTestReport` đạt 56/56 bài trên MySQL 8.4.13. Frontend đạt 23/23 bài, lint và build. Playwright trên Chrome gọi API thật để kiểm tra lọc đơn, cảnh báo, đổi bàn, duyệt, từ chối, hủy và xem nhật ký ở 1024 px, cùng luồng khách tự hủy ở 360 px.
- **Trello:** Đã thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ T16 sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(operations): hoàn thành phân hệ lễ tân duyệt, từ chối, đổi bàn và hủy đơn ngày 07/01/2027

  - Triển khai API /staff/reservations (lọc, xem log, confirm, reject, cancel, change-table) và khách tự hủy
  - Áp dụng nghiêm ngặt máy trạng thái SRS §5.3 và ghi nhận nhật ký append-only
  - Dựng giao diện quầy lễ tân trên Frontend và bổ sung test AC-06.1..06.4
  ```

#### Ngày 09/01/2027 — `T17`: Xây check-in, hoàn thành, tác vụ quá hạn và sơ đồ bàn (`F07`)
- **Trạng thái:** `Đã xong` ngày 17/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Trung bình (Nên có) | **Trello:** https://trello.com/c/aeWiz3sy
- **Phạm vi kỹ thuật (`operations/`, `job/` & Frontend):**
  - Backend:
    - `GET /api/v1/staff/check-in/lookup?q=` (tra theo mã đơn hoặc SĐT chuẩn hóa).
    - `POST /api/v1/staff/reservations/{id}/check-in` (`CONFIRMED -> CHECKED_IN` trong cửa sổ -30p..+15p) và `/complete` (`CHECKED_IN -> COMPLETED`).
    - `GET /api/v1/staff/floor-map` (xác định trạng thái bàn theo thứ tự `Ngừng sử dụng` → `Đang phục vụ` → `Đã đặt` → `Trống`, kèm cảnh báo lượt kế tiếp trong 30p).
    - Hoàn thiện `ReservationExpirationJob`: chuyển `PENDING` quá hạn duyệt (`startTime + 15p`) → `CANCELLED` (`SYSTEM_EXPIRED`) và `CONFIRMED` quá hạn giữ bàn → `NO_SHOW`, idempotent trong vòng 60s (`NFR-R03.1`).
  - Frontend: trang Check-in & Sơ đồ bàn tự làm mới mỗi 30 giây, hiển thị trạng thái bằng chữ + màu (`NFR-U01.2`).
- **Checklist & Kiểm chứng:**
  - [x] Tra cứu đơn trong ngày theo mã hoặc SĐT chuẩn hóa. Check-in chỉ từ `CONFIRMED`, bàn còn trống khách và trong ngày hẹn, từ trước 30 phút đến trước giờ hẹn cộng 15 phút. Hoàn thành đơn `CHECKED_IN` giải phóng lượt phục vụ và ghi log.
  - [x] `ReservationExpirationJob` quét mặc định mỗi 30 giây, chuyển đơn chờ duyệt quá hạn sang `CANCELLED` loại `SYSTEM_EXPIRED` và đơn đã xác nhận quá hạn sang `NO_SHOW`. Khóa và kiểm tra lại đơn trong giao dịch để mỗi lần chuyển trạng thái chỉ ghi một log hệ thống. API từ chối check-in tại hạn ngay cả khi tác vụ chưa chạy.
  - [x] Sơ đồ ưu tiên Ngừng sử dụng, Đang phục vụ, Đã đặt, Trống. Hiển thị đơn chờ duyệt trong cửa sổ đặt bàn và cảnh báo lượt đã xác nhận sắp đến trong 30 phút. Giao diện dùng cả chữ và màu, tự cập nhật mỗi 30 giây.
  - [x] Bộ kiểm thử `AC-07.1..07.4` bao gồm tra cứu nhiều đơn, biên check-in, chạy tác vụ lặp hoặc đồng thời, cảnh báo, bốn trạng thái và giải phóng bàn khi hoàn thành.
- **Kiểm chứng:** Backend `gradlew.bat --no-daemon --rerun-tasks test build jacocoTestReport` đạt 60/60 bài trên MySQL 8.4.13. Frontend đạt 23/23 bài, lint và build. Playwright trên Chrome gọi API thật ở 1024 px và 360 px, xác nhận trạng thái bàn đổi ở chu kỳ làm mới 30 giây. Tác vụ mặc định xử lý cả hai đơn thử đã quá hạn sau 28,7 giây kể từ khi nạp dữ liệu, mỗi đơn có một log hệ thống.
- **Trello:** Đã thêm ghi chú đối chiếu, đánh dấu hoàn thành và chuyển thẻ T17 sang cột `Đã xong`.
- **Mẫu commit tiếng Việt:**
  ```text
  feat(operations,job): hoàn thành check-in, hoàn thành đơn, sơ đồ bàn và tác vụ quá hạn ngày 09/01/2027

  - Triển khai API tra cứu check-in, check-in, complete và sơ đồ bàn theo thứ tự ưu tiên BR-07.01
  - Hoàn thiện ReservationExpirationJob tự động xử lý quá hạn duyệt và NO_SHOW idempotent
  - Dựng giao diện Sơ đồ vận hành tự làm mới 30 giây và bổ sung test AC-07.1..07.4
  ```

#### Ngày 10/01/2027 — `T18`: Nâng cấp chatbot Gemini, tạo nháp và xác nhận đơn an toàn (`F10`)
- **Trạng thái:** `Đã xong` ngày 25/12/2026 | **Ước tính:** 4h | **Ưu tiên:** Trung bình (Nên có) | **Trello:** https://trello.com/c/6wE6EbaG
- **Phạm vi kỹ thuật (`chat/`):**
  - Lưu trữ `chat_sessions` & `chat_drafts` (ngữ cảnh 30p, nháp hết hạn 10p, tối đa 10 lượt LLM theo `DR-04`).
  - Kết hợp `GeminiLlmAssistantClient` + `PiiSanitizer` với kiểm chứng dữ liệu thật từ `MenuItemService`, `FloorService` & `AvailabilityService`: chatbot hỏi bổ sung ngày/giờ/số người, tra đơn sắp tới cho khách đã đăng nhập, tạo nháp đặt bàn (không sinh đơn thật cho tới khi khách xác nhận).
  - `POST /api/v1/chat/drafts/{draftId}/confirm` kèm `Idempotency-Key` (kiểm tra chủ nháp, còn hạn 10p, kiểm tra lại bàn/giá, tạo đơn nguồn `CHATBOT`, trả `410 DRAFT_EXPIRED` nếu đã hết hạn/đã dùng với key khác).
- **Checklist & Kiểm chứng:**
  - [x] Bảng/Store `chat_sessions` & `chat_drafts` + xác nhận nháp `Idempotency-Key`.
  - [x] Chặn LLM tự tạo đơn trái quyền (`NFR-S04`), xác thực mọi thẻ đề xuất từ DB.
  - [x] Kiểm thử 20 câu Việt–Anh (`AC-10.1..10.5`, `AC-IF.4`, `AC-S.2..S.4`).
- **Kiểm chứng ngày 25/12/2026** — Backend `gradlew.bat --no-daemon --rerun-tasks test build jacocoTestReport` đạt 66/66 bài, không bỏ qua bài nào. Migration V8 và kiểm thử giao dịch chạy trên MySQL 8.0.46 riêng. Frontend đạt 30/30 bài, lint và build.
- **Kết quả T18** — 10 câu Việt và 10 câu Anh qua HTTP cục bộ, 0 lỗi, p95 38 ms với bộ phân tích nội bộ. Kiểm thử Gemini riêng bằng máy chủ mô phỏng, gồm lọc dữ liệu, giới hạn 10 tin, từ chối lệnh trái quyền và trả liên kết biểu mẫu khi mất kết nối. Chưa đo thời gian gọi Gemini thật hoặc hiển thị widget (T19).
- **Xác nhận nháp** — Kiểm tra quyền, hết hạn, mất bàn, đổi giá, hai yêu cầu đồng thời cùng khóa (201/200) và khác khóa (201/410). Mỗi nháp chỉ tạo một đơn. Xem hợp đồng trong [README](../README.md#api-chat-t18).
- **Mẫu commit tiếng Việt:**
  ```text
  feat(chat): hoàn thành chatbot Gemini, quản lý nháp đặt bàn và xác nhận đơn an toàn ngày 10/01/2027

  - Lưu trữ phiên hội thoại 30 phút và nháp đặt bàn 10 phút kèm ràng buộc chủ sở hữu
  - Triển khai POST /chat/drafts/{draftId}/confirm với Idempotency-Key tạo đơn nguồn CHATBOT
  - Kết nối GeminiLlmAssistantClient qua PiiSanitizer và xác thực mọi dữ liệu món/bàn từ DB
  - Bổ sung bộ kiểm thử 20 câu Việt-Anh và an toàn LLM (AC-10.1..10.5, AC-IF.4)
  ```

---

### TUẦN 6: Hoàn thiện Chatbot UI (`F10`), Nghiệm thu & Triển khai Production

#### Ngày 13/01/2027 — `T19`: Hoàn thiện giao diện chat, thẻ nháp, xác nhận và fallback biểu mẫu (`F10`)
- **Trạng thái:** `Cần làm` | **Ước tính:** 2h | **Ưu tiên:** Trung bình (Nên có) | **Trello:** https://trello.com/c/IgFLni5f
- **Phạm vi kỹ thuật (Frontend `components/chat/`):**
  - Nâng cấp `ChatPanel`: hiển thị thẻ bàn trống, thẻ nháp đặt bàn (ngày giờ tuyệt đối, bàn, món, tạm tính, nút `Xác nhận đặt bàn` gọi `/chat/drafts/{draftId}/confirm` kèm `Idempotency-Key`).
  - Xử lý chuyển sang biểu mẫu đặt bàn thường (điền sẵn ngày/giờ/số khách nếu có) trong ≤ 8s khi LLM gián đoạn (`NFR-P02.2`, `NFR-R03.2`).
- **Checklist & Kiểm chứng:**
  - [ ] Thẻ nháp & xác nhận đặt bàn trực tiếp từ widget chat.
  - [ ] Fallback biểu mẫu đặt bàn khi tắt/lỗi LLM (`AC-10.5`, `AC-IF.1`).
- **Mẫu commit tiếng Việt:**
  ```text
  feat(frontend,chat): hoàn thiện giao diện thẻ nháp đặt bàn và fallback biểu mẫu ngày 13/01/2027

  - Nâng cấp ChatPanel hiển thị thẻ bàn trống, thẻ nháp và nút xác nhận kèm Idempotency-Key
  - Bổ sung điều hướng dự phòng sang biểu mẫu đặt bàn điền sẵn khi dịch vụ LLM gián đoạn
  ```

#### Ngày 14/01/2027 — `T20`: Nghiệm thu toàn luồng, đo tải 50CCU, bảo mật và coverage
- **Trạng thái:** `Cần làm` | **Ước tính:** 4h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/SIrrjmcA
- **Phạm vi kỹ thuật (QA & Performance):**
  - Viết script seed hiệu năng (100 bàn, 50.000 đơn lịch sử) & kịch bản load test (k6/JMeter) theo SRS §7.2: 50 người dùng đồng thời (1p tăng tải, 5p giữ tải, 0 lỗi `5xx`), đo `p95` từng API (`AC-P.1..P.4`).
  - Kiểm thử bảo mật (`AC-S.1..S.4`), kiểm thử bàn phím/accessibility (`AC-NFR.5`), và báo cáo JaCoCo coverage ≥ 80% cho chính sách đặt bàn, chuyển trạng thái và tính giá (`AC-NFR.6`).
- **Checklist & Kiểm chứng:**
  - [ ] Báo cáo load test 50 CCU (0 lỗi 5xx, đạt ngưỡng p95).
  - [ ] Báo cáo bảo mật & JaCoCo coverage ≥ 80%.
- **Mẫu commit tiếng Việt:**
  ```text
  test(qa): hoàn thành kiểm thử tải 50 CCU, bảo mật và báo cáo độ phủ >= 80% ngày 14/01/2027

  - Bổ sung kịch bản đo tải theo hồ sơ SRS §7.2 cho 100 bàn và 50.000 đơn lịch sử
  - Xác minh 0 lỗi 5xx ở 50 người dùng đồng thời, phân quyền 401/403/404 và rate limit 429
  - Tổng hợp báo cáo độ phủ JaCoCo đạt >= 80% cho các thành phần cốt lõi
  ```

#### Ngày 16/01/2027 — `T21`: Triển khai VPS HTTPS, hoàn thiện OpenAPI và diễn tập sao lưu/khôi phục
- **Trạng thái:** `Cần làm` | **Ước tính:** 3h | **Ưu tiên:** Cao | **Trello:** https://trello.com/c/WV6C9GLC
- **Phạm vi kỹ thuật (DevOps & Release):**
  - Cấu hình VPS, Domain DNS, GitHub Secrets/Variables (`DEPLOY_ENABLED=true`), kích hoạt pipeline `ci-cd.yml` deploy stack production (`mysql`, `backend`, `frontend`, `caddy` HTTPS).
  - Đối chiếu OpenAPI `/v3/api-docs` & `/swagger-ui.html` khớp 100% hợp đồng Bảng 17–19 (`AC-IF.2–4`).
  - Thiết lập cronjob chạy `scripts/backup-db.sh` hằng ngày & diễn tập khôi phục dữ liệu (`AC-NFR.4`).
- **Checklist & Kiểm chứng:**
  - [ ] Deploy production thành công qua HTTPS trên domain thật.
  - [ ] OpenAPI docs đồng bộ 100% và diễn tập restore DB thành công.
- **Mẫu commit tiếng Việt:**
  ```text
  chore(devops): hoàn thành triển khai production HTTPS, OpenAPI và diễn tập sao lưu DB ngày 16/01/2027

  - Kích hoạt CI/CD triển khai thành công lên VPS qua Caddy HTTPS
  - Đồng bộ tài liệu OpenAPI theo hợp đồng SRS §4.3-4.4
  - Thiết lập sao lưu MySQL hằng ngày với backup-db.sh và xác minh quy trình khôi phục
  ```

#### Ngày 17/01/2027 — `T22`: Hoàn thiện README, hồ sơ nghiệm thu và quay video demo
- **Trạng thái:** `Cần làm` | **Ước tính:** 3h | **Ưu tiên:** Trung bình | **Trello:** https://trello.com/c/wYQ92hmk
- **Phạm vi kỹ thuật (Handover):**
  - Cập nhật `README.md`, `docs/ARCHITECTURE.md`, tổng hợp báo cáo nghiệm thu `AC-01..AC-NFR`, ảnh chụp màn hình và ghi nhận các điểm `CX` đã chốt/còn mở.
  - Quay video demo end-to-end các luồng Khách hàng, Lễ tân, Quản lý & Chatbot.
- **Checklist & Kiểm chứng:**
  - [ ] Tài liệu bàn giao hoàn chỉnh trong `docs/` và `README.md`.
  - [ ] Video demo đầy đủ & rà soát lần cuối toàn bộ board Trello.
- **Mẫu commit tiếng Việt:**
  ```text
  docs(handover): hoàn thiện hồ sơ bàn giao, bằng chứng nghiệm thu và hướng dẫn demo ngày 17/01/2027

  - Hoàn thiện README.md, tổng hợp báo cáo kiểm chứng AC và cập nhật danh sách CX
  - Lưu trữ ảnh chụp màn hình và tài liệu bàn giao dự án đặt bàn nhà hàng
  ```
