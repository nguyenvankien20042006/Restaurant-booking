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
| `iam` | Tài khoản, xác thực JWT, RBAC (`CUSTOMER`, `RECEPTIONIST`, `ADMIN`) — F01 | Đã dựng ranh giới & domain enums |
| `menu` | Danh mục, món ăn, lọc dị ứng & giá — F02 | Đã có API đọc công khai |
| `floor` | Khu vực, bàn ăn, trạng thái sơ đồ — F03 | Đã dựng ranh giới & domain enums |
| `booking` | Tìm bàn, đơn đặt, món đặt trước, kiểm tra chồng lấn — F04, F05 | Đã có Entity & Service kiểm tra xung đột/tạm tính |
| `operations` | Duyệt/từ chối/đổi bàn/hủy/check-in, sơ đồ vận hành — F06, F07 | Đã dựng ranh giới module |
| `chat` | Hội thoại, session cookie 30p, rate limit, `LlmAssistantClient` port — F10 | Đã có parser + port LLM |
| `job` | Tác vụ định kỳ xử lý quá hạn duyệt / `NO_SHOW` (`FR-07.04`, `NFR-R03.1`) | Đã dựng Scheduler skeleton |

## 4. Phân tầng Frontend (`frontend/src`)

- `src/types/`: Định nghĩa kiểu dữ liệu hợp đồng API (`ApiErrorResponse`, `ChatResponse`, `MenuItem`).
- `src/api/`: `httpClient.ts` xử lý lỗi chuẩn Bảng 19 (`Retry-After`, `code`, `status`), `healthApi.ts`, `chatApi.ts`.
- `src/utils/`: Định dạng tiền `VND` và ngày giờ `dd/MM/yyyy HH:mm` theo SRS `IF-04`.
- `src/components/`: UI component tách biệt khỏi lớp gọi API (`components/chat/ChatPanel.tsx`).
