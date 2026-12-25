# Kiến trúc Hệ thống Đặt bàn và Đặt trước món Nhà hàng

Tài liệu này mô tả kiến trúc sau khi chuẩn hóa của dự án, đối chiếu theo [SRS v1.2](../SRS_He_thong_dat_ban_nha_hang_v1_2.docx) và [Kế hoạch dự án](../Ke_hoach_du_an_dat_ban_nha_hang_theo_SRS_v1_2.xlsx), đồng thời kế thừa chuẩn tổ chức hạ tầng DevOps từ dự án QuickShop.

## 1. Quyết định kiến trúc cốt lõi: Modular Monolith

Theo SRS §2.2–2.3 (1 nhà hàng, 1 chi nhánh, 1 cơ sở dữ liệu MySQL 8.4, nhóm 1 người thực hiện trong 6 tuần), hệ thống áp dụng **Modular Monolith** thay vì Microservices phân tán:

- **1 ứng dụng Spring Boot (`backend/`)** chia ranh giới module nghiệp vụ rõ ràng theo Bảng 5 của SRS.
- **1 ứng dụng React SPA (`frontend/`)** giao tiếp cùng origin qua `/api/*`.
- **1 Edge Reverse Proxy (`caddy`)** tách biệt hoàn toàn khỏi container frontend.

```mermaid
flowchart TD
    Browser["Trình duyệt Khách / Lễ tân / Quản lý (React SPA)"]
    Caddy["Edge Reverse Proxy (Caddy :80/:443 SSL)"]
    Frontend["Frontend Static Container (Nginx :80)"]
    Backend["Backend Modular Monolith (Spring Boot :8080)"]
    MySQL[("MySQL 8.4 (restaurant_booking)")]

    Browser -->|HTTPS| Caddy
    Caddy -->|/api/*| Backend
    Caddy -->|Static SPA| Frontend
    Backend --> MySQL
```

## 2. Cấu trúc thư mục chuẩn hóa

- **`deployments/`** — Tập trung toàn bộ hạ tầng triển khai (tách khỏi `backend/` và `frontend/`):
  - `deployments/docker/backend.Dockerfile`: Build & runtime JDK/JRE 17 Alpine, user non-root (`appuser`), cấu hình `JAVA_OPTS` tối ưu RAM cho VPS.
  - `deployments/docker/frontend.Dockerfile`: Build Vite SPA và phục vụ tĩnh bằng `nginx:alpine` thuần túy (port `80` nội bộ).
  - `deployments/nginx/frontend-spa.conf`: Cấu hình SPA fallback (`try_files $uri /index.html`), chặn cache `index.html`, cache 1 năm `/assets/`.
  - `deployments/caddy/Caddyfile`: Reverse proxy duy nhất tiếp nhận HTTPS, điều hướng `/api/*` → `backend:8080` và `/` → `frontend:80`.
  - `deployments/mysql/init.sql`: Khởi tạo schema `restaurant_booking` charset `utf8mb4`.
- **`compose.local.yml`** — Khởi chạy nhanh MySQL 8.4 cho môi trường local development.
- **`compose.prod.yml`** — Khởi chạy stack production (`mysql`, `backend`, `frontend`, `caddy`) trên mạng cô lập `restaurant-prod-net`.
- **`scripts/`** — `deploy.sh` (atomic symlink release + health check + auto rollback) và `backup-db.sh` (sao lưu MySQL hằng ngày theo SRS `NFR-R04.1`).

## 3. Phân tầng Backend (`com.example.backend`)

| Gói | Vai trò theo SRS | Trạng thái hiện tại |
| --- | --- | --- |
| `common` | DTO lỗi chuẩn Bảng 19 (`ApiErrorResponse`), `GlobalExceptionHandler`, `TraceIdFilter` (`NFR-R04.2`) | Đã chuẩn hóa |
| `health` | `GET /api/health` + Actuator health/info | Đã có |
| `iam` | Tài khoản, xác thực JWT, RBAC (`CUSTOMER`, `RECEPTIONIST`, `ADMIN`) — F01 | T04 đã hoàn thành API đăng ký, đăng nhập, hồ sơ và quản trị lễ tân, kèm giới hạn đăng nhập và kiểm tra tài khoản bị khóa. |
| `menu` | Danh mục, món ăn, lọc dị ứng & giá — F02 | T06 đã hoàn thành API đọc và lọc công khai, CRUD danh mục và món cho quản trị, cập nhật tình trạng phục vụ cho lễ tân và quản trị, cùng xóa mềm món có lịch sử đơn. |
| `floor` | Khu vực, bàn ăn, trạng thái sơ đồ — F03 | T08 đã hoàn thành migration V4, API đọc và lọc bàn công khai, CRUD khu vực và bàn cho quản trị, cùng kiểm tra đơn liên quan và trả danh sách đơn cần đổi bàn khi ngừng sử dụng bàn. |
| `booking` | Tìm bàn, đơn đặt, món đặt trước, kiểm tra chồng lấn — F04, F05 | T10 hoàn thành API tìm bàn và gợi ý thay thế. Khi tạo đơn PENDING ở T11, giao dịch khóa bản ghi khách trước bản ghi bàn, kiểm tra xung đột và lưu món, nhật ký cùng kết quả `Idempotency-Key`. API tra cứu kiểm tra quyền chủ đơn hoặc nhân viên. |
| `operations` | Duyệt/từ chối/đổi bàn/hủy/check-in, sơ đồ vận hành — F06, F07 | T16 cung cấp API quầy lễ tân. T17 thêm tra cứu, check-in, hoàn thành và sơ đồ bàn. Module `booking` sở hữu trạng thái và khóa đơn, còn module `floor` khóa bàn khi cần kiểm tra chỗ trống hoặc đổi bàn. Cập nhật đơn và ghi nhật ký trong cùng giao dịch. |
| `chat` | Hội thoại Việt–Anh, Gemini, tra cứu và nháp đặt bàn — F10 | T18 lưu phiên 30 phút theo cookie hoặc tài khoản và nháp 10 phút theo khách hàng (V8). Gemini chỉ phân loại ý định. Dữ liệu thẻ lấy từ `menu` và `booking` thông qua các dịch vụ nghiệp vụ. Khi khách xác nhận, `booking` khóa khách, kiểm tra khóa gửi lại, gọi `chat` để khóa và dùng nháp rồi kiểm tra bàn, giá và lưu đơn trong cùng giao dịch. |
| `job` | Tác vụ định kỳ xử lý quá hạn duyệt / `NO_SHOW` (`FR-07.04`, `NFR-R03.1`) | T17 quét đơn đến hạn mỗi 30 giây. Module `booking` khóa và kiểm tra lại từng đơn trước khi chuyển trạng thái và ghi nhật ký hệ thống trong cùng giao dịch. |

## 4. Phân tầng Frontend (`frontend/src`)

- `src/types/` định nghĩa hợp đồng dữ liệu cho tài khoản, thực đơn, hội thoại và lỗi API.
- `src/api/` chứa `authApi.ts`, `menuApi.ts`, `healthApi.ts` và `chatApi.ts`. `httpClient.ts` gắn Bearer token cho yêu cầu cần xác thực và đọc `Retry-After`, `code`, `status` từ phản hồi lỗi theo Bảng 19.
- `src/utils/` định dạng tiền VND và ngày giờ `dd/MM/yyyy HH:mm` theo SRS `IF-04`. `httpErrors.ts` dùng chung thông báo tiếng Việt cho lỗi `429` ở tài khoản và thực đơn.
- `src/components/` chứa các thành phần giao diện dùng lại cho tài khoản, thực đơn và hội thoại.
- T05 đã hoàn thành giao diện đăng ký, đăng nhập, hồ sơ và quản trị lễ tân. `src/stores/` quản lý phiên và `App.tsx` kiểm tra vai trò trên các tuyến được bảo vệ.
- T07 đã hoàn thành trang thực đơn công khai có bộ lọc, trang cập nhật tình trạng phục vụ cho lễ tân và trang CRUD thực đơn cho quản trị.
- T09 hoàn thành trang công khai `/tables` để xem khu vực và lọc bàn theo sức chứa. Trang `/admin/floor` quản lý khu vực và bàn, đồng thời hiển thị các đơn cần đổi bàn sau khi ngừng sử dụng bàn.
- T12 bổ sung luồng bốn bước tại `/booking`, cùng danh sách `/reservations` và chi tiết `/reservations/:code` cho khách đã đăng nhập. `bookingApi.ts` kết nối API tìm và tạo đơn, còn trình duyệt giữ khóa gửi lặp theo nội dung đã gửi để phục hồi khi mất phản hồi.
- T16 bổ sung danh sách quầy tại `/staff` và chi tiết tại `/staff/reservations/:id` cho lễ tân và quản trị viên. Chủ đơn sử dụng trang chi tiết của mình để tự hủy trong thời hạn cho phép.
- T17 bổ sung tra cứu trong ngày tại `/staff/check-in`, thao tác check-in và hoàn thành trên chi tiết đơn, cùng sơ đồ trực tiếp tại `/staff/floor-map` làm mới mỗi 30 giây.
