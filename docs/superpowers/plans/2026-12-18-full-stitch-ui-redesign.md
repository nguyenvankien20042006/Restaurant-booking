# Kế hoạch Hoàn thiện Giao diện Toàn ứng dụng theo Stitch Prototype

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng cấp toàn bộ các màn hình còn lại của **Nhà hàng Mộc** (`/` Điểm bắt đầu 3 vai trò, Trợ lý `F10`, Khách hàng `F01/F03/F04–F06`, Lễ tân `F06–F07`, Quản trị `F01–F03` và Mobile `360–390px`) dựa trên bố cục/tài sản của 14 màn hình Stitch (`projects/13015303173582868441`), tuân thủ chặt chẽ chuẩn mực trong [PRODUCT.md](../../../PRODUCT.md) và [DESIGN.md](../../../DESIGN.md).

**Architecture:** Khai thác ảnh thực và cấu trúc bố cục từ các màn hình HTML trên Stitch MCP (giải mã ảnh base64 thành tệp tĩnh trong `frontend/public/images/` thay vì nhúng chuỗi lớn), ánh xạ sang React 19 components dùng chung biến từ `frontend/src/styles/tokens.css`, bảo toàn toàn bộ logic API, JWT RBAC (`App.tsx`), giỏ món (`bookingCart.ts`) và quy tắc thời gian SRS v1.2.

**Tech Stack:** React 19, TypeScript (`tsc -b`), Vite 8, CSS Custom Properties (`tokens.css`), Node built-in test runner (`node --test`), `oxlint`, Impeccable CLI (`detect`, `shot`, `audit`).

**Spec:** [PRODUCT.md](../../../PRODUCT.md), [DESIGN.md](../../../DESIGN.md), Stitch Project `projects/13015303173582868441`.

## Global Constraints

- **Thương hiệu & ngôn ngữ:** **Nhà hàng Mộc** — tiếng Việt nhất quán, hiển thị giá hậu tố `VND` kèm `tabular-nums`, ngày giờ `dd/MM/yyyy HH:mm` múi giờ `Asia/Ho_Chi_Minh`.
- **Hệ thống token ([DESIGN.md](../../../DESIGN.md)):** Chỉ dùng biến từ `frontend/src/styles/tokens.css` (nền `#f6f2e9`, lá rừng `#1e3528`, xanh rêu `#1e4d36`, hổ phách `#e89b2d`, font hệ thống không chặn tải); tuyệt đối **không** dùng nhãn eyebrow trên `<h1>`, **không** dùng `radial-spotlight-glow` / `dark-glow`, giữ elevation đơn nguồn (`1px` border cho thẻ tĩnh, shadow cho popover/dialog).
- **Bảo toàn nghiệp vụ & bảo mật:** Không đưa dữ liệu/nút giả lập `RB-001` từ Stitch HTML vào ứng dụng; mọi luồng Khách hàng / Lễ tân / Quản lý tuân thủ JWT + `destination()` trong `App.tsx`, ngưỡng `120` phút và `Idempotency-Key`.
- **Tối ưu tài nguyên & WCAG 2.1 AA:** Mọi ảnh trích xuất từ Stitch lưu tĩnh dưới `frontend/public/images/`, dùng `loading="lazy"` (trừ ảnh hero trên màn hình đầu) và `aspect-ratio` cố định; placeholder `>= 4.5:1`, vùng chạm `>= 44px`/`2.75rem`, sạch tràn ngang ở `360px`.

## Review Focus

1. **Điều hướng từ thẻ Vai trò khi chưa đăng nhập hoặc sai vai trò (`/` -> `/login`):** Khi khách hoặc nhân viên bấm vào lối vào Lễ tân (`/staff`) hoặc Quản lý (`/admin/users`) khi chưa đăng nhập hoặc đang giữ phiên `CUSTOMER`, luồng phải chuyển đúng qua `/login` (kèm `state.from`) hoặc chặn quyền theo `App.tsx`, không lộ dữ liệu nội bộ hay làm kẹt vòng lặp redirect.
2. **Ảnh tải chậm / lỗi đường dẫn hoặc không có dữ liệu từ API (`offline` / `empty`):** Ảnh không gian và ảnh món xem trước ở `/` hay `/booking` cần `aspect-ratio` ổn định + fallback gradient SVG khi lỗi tải, không gây giật layout (`CLS`) hay hộp rỗng.
3. **Ngưỡng `120 phút` & `Idempotency-Key` trong giao diện Đặt bàn / Đơn của tôi (`F04–F06`):** Sau khi nâng cấp layout 4 bước và trang chi tiết đơn, nút chỉnh sửa món / hủy đơn phải khóa đúng mốc `< 120 phút` (`canEditReservationItems`), và lỗi trùng bàn / đổi giá (`BookingPriceDialog`) vẫn hiển thị đầy đủ lý do bằng tiếng Việt.
4. **Bảng dữ liệu Lễ tân & Quản trị ở `360px`:** Bảng danh sách đơn `/staff`, tài khoản `/admin/users`, thực đơn `/admin/menu`, khu vực/bàn `/admin/floor` không được vỡ lề ngang hay che mất nút thao tác `Duyệt` / `Đổi bàn` / `Cảnh báo đơn ảnh hưởng`.
5. **Tác vụ nền & React Compiler (`oxlint`):** Mọi component mới (`HomePage`, `RolePortalSection`, card lễ tân/khách hàng) phải vượt qua `oxlint` (`0 warnings, 0 errors`, không gọi `setState` đồng bộ trong `useEffect`, không mutate biến cục bộ trong render).

---

## File Structure Map

- **Tài sản tĩnh mới:** `frontend/public/images/moc-hero-space.jpg`, `frontend/public/images/moc-com-ga.jpg`, `frontend/public/images/moc-tra-dao.jpg` (giải mã từ Stitch `node_1751717167316403050`).
- **Trang chủ & Trợ lý (Phase 1):**
  - Create: `frontend/src/pages/HomePage.tsx`, `frontend/src/components/home/RolePortalSection.tsx`, `frontend/src/components/home/HomePages.css`, `frontend/src/utils/rolePortal.ts`
  - Modify: `frontend/src/App.tsx`, `frontend/src/components/chat/ChatPanel.tsx`, `frontend/src/components/chat/ChatPanel.css`
  - Test: `frontend/test/rolePortal.test.mjs`
- **Luồng Khách hàng (Phase 2):**
  - Modify: `frontend/src/pages/LoginPage.tsx`, `frontend/src/pages/RegisterPage.tsx`, `frontend/src/pages/ProfilePage.tsx`, `frontend/src/pages/FloorPage.tsx`, `frontend/src/pages/BookingPage.tsx`, `frontend/src/pages/MyReservationsPage.tsx`, `frontend/src/pages/ReservationDetailPage.tsx`
  - Modify: `frontend/src/components/account/AccountPages.css`, `frontend/src/components/floor/FloorPages.css`, `frontend/src/components/booking/BookingPages.css`, `frontend/src/components/booking/BookingSearchStep.tsx`, `frontend/src/components/booking/BookingTablesStep.tsx`, `frontend/src/components/booking/BookingMenuStep.tsx`, `frontend/src/components/booking/BookingReviewStep.tsx`, `frontend/src/components/booking/ReservationFacts.tsx`
- **Luồng Lễ tân & Quản trị (Phase 3):**
  - Modify: `frontend/src/pages/StaffReservationsPage.tsx`, `frontend/src/pages/StaffReservationDetailPage.tsx`, `frontend/src/pages/StaffCheckInPage.tsx`, `frontend/src/pages/StaffFloorMapPage.tsx`, `frontend/src/pages/StaffMenuAvailabilityPage.tsx`
  - Modify: `frontend/src/pages/AdminUsersPage.tsx`, `frontend/src/pages/AdminMenuPage.tsx`, `frontend/src/pages/AdminFloorPage.tsx`
  - Modify: `frontend/src/components/booking/BookingPages.css`, `frontend/src/components/menu/MenuPages.css`, `frontend/src/components/floor/FloorPages.css`

---

### Phase 1: Trang chủ Điểm bắt đầu 3 Vai trò (`/`), Ảnh cục bộ & Trợ lý (`F10`)

#### Task 1.1: Giải mã tài sản ảnh từ Stitch & helper điều hướng theo vai trò

**Files:**
- Create: `frontend/public/images/moc-hero-space.jpg`, `frontend/public/images/moc-com-ga.jpg`, `frontend/public/images/moc-tra-dao.jpg`
- Create: `frontend/src/utils/rolePortal.ts`
- Test: `frontend/test/rolePortal.test.mjs`

**Interfaces:**
- Produces:
  - `export type RolePortalKey = 'CUSTOMER' | 'RECEPTIONIST' | 'ADMIN'`
  - `export type RolePortalLink = { label: string; to: string; requiresRole?: UserRole }`
  - `export type RolePortalCard = { key: RolePortalKey; title: string; summary: string; primaryCta: RolePortalLink; links: RolePortalLink[] }`
  - `export function getRolePortalCards(currentRole?: UserRole): RolePortalCard[]`
  - `export function resolveRoleLinkTarget(link: RolePortalLink, currentRole?: UserRole): { to: string; state?: { from: string } }`

- [ ] **Step 1: Viết unit test kiểm tra logic định tuyến cổng 3 vai trò (`frontend/test/rolePortal.test.mjs`)**
  - Khẳng định khách chưa đăng nhập bấm vào link cần `RECEPTIONIST` hoặc `ADMIN` trả về `{ to: '/login', state: { from: targetPath } }`.
  - Khẳng định tài khoản đúng vai trò (hoặc `ADMIN` truy cập luồng `RECEPTIONIST`) đi thẳng tới `link.to`.
  - Khẳng định tài khoản `CUSTOMER` truy cập link nội bộ vẫn giữ đường dẫn hoặc chuyển qua `/login` theo đúng ranh giới quyền.
- [ ] **Step 2: Chạy `node --test test/rolePortal.test.mjs` xác nhận fail (chưa có module)**
- [ ] **Step 3: Giải mã các ảnh `data:image/jpeg;base64,...` trong Stitch HTML `node_1751717167316403050` thành tệp `.jpg` thật trong `frontend/public/images/`** (dùng ảnh `Không gian Nhà hàng Mộc`, `Cơm gà Hội An`, `Trà đào cam sả`; kiểm tra kích thước hợp lý)
- [ ] **Step 4: Cài đặt `frontend/src/utils/rolePortal.ts` với đủ 3 nhóm `Khách hàng`, `Lễ tân`, `Quản lý` khớp các route thực trong `App.tsx`**
- [ ] **Step 5: Chạy `cd frontend && npm test` xác nhận toàn bộ test pass**

#### Task 1.2: Dựng `HomePage.tsx` & `RolePortalSection.tsx` với ảnh không gian thật

**Files:**
- Create: `frontend/src/pages/HomePage.tsx`, `frontend/src/components/home/RolePortalSection.tsx`, `frontend/src/components/home/HomePages.css`
- Modify: `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `checkConnection` (`healthApi.ts`), `useAuthStore` (`useAuthStore.ts`), `getRolePortalCards`, `resolveRoleLinkTarget` (`rolePortal.ts`), `ChatPanel` (`ChatPanel.tsx`).
- Produces: Default export `HomePage` component thay thế `HomePage` nội tuyến trong `App.tsx`.

- [ ] **Step 1: Tạo `RolePortalSection.tsx`** hiển thị 3 cột trên desktop (`1` cột dưới `720px`) cho **Khách hàng**, **Lễ tân**, **Quản lý** với danh sách lối vào trực tiếp (`/menu`, `/booking`, `/tables`, `/reservations`, `/staff`, `/staff/check-in`, `/staff/floor-map`, `/staff/menu`, `/admin/users`, `/admin/menu`, `/admin/floor`), gắn huy hiệu trạng thái phù hợp vai trò đang đăng nhập.
- [ ] **Step 2: Tạo `HomePage.tsx` & `HomePages.css`** gồm:
  - Khối Hero 2 cột (Desktop) / xếp dọc (Mobile): tiêu đề `<h1>` rõ ràng (không dùng eyebrow), mô tả ngắn, 2 nút `Xem thực đơn` & `Đặt bàn ngay`, khung ảnh `/images/moc-hero-space.jpg` (`aspect-ratio: 16/10`, `border-radius: var(--radius-card)`, có fallback SVG khi lỗi tải).
  - Thanh trạng thái máy chủ gọn (`.home-status-bar`) giữ nguyên `data-status` và nút `Kiểm tra lại`.
  - Khối `RolePortalSection` và `<ChatPanel />`.
- [ ] **Step 3: Cập nhật `App.tsx`** tách `HomePage` ra khỏi `App.tsx` (lazy hoặc import trực tiếp) và chạy `npm run lint && npm run build`.

#### Task 1.3: Nâng cấp Trợ lý hội thoại (`F10`) trên `ChatPanel.tsx` & `ChatPanel.css`

**Files:**
- Modify: `frontend/src/components/chat/ChatPanel.tsx`, `frontend/src/components/chat/ChatPanel.css`

**Interfaces:**
- Consumes: `sendChatMessage`, `deleteChatSession` (`chatApi.ts`), `formatVnd` (`format.ts`), `readBookingCart`, `saveBookingCart` (`bookingCart.ts`), `toggleMenuCartItem` (`menu.ts`).

- [ ] **Step 1: Đọc toàn bộ `ChatPanel.tsx` (lines 61–184)** để giữ nguyên luồng `sendChatMessage`, xử lý `429 Retry-After`, `404` hết phiên và `bookingForm` dự phòng.
- [ ] **Step 2: Thêm chip gợi ý nhanh** (`"Món chay dưới 200k"`, `"Bàn 4 người tối nay lúc 19:00"`, `"Món không có đậu phộng"`) điền trực tiếp vào ô nhập, cùng layout thẻ gợi ý món ăn từ `cards` (nếu `MenuCard` có nút `+ Chọn món`, đồng bộ vào `bookingCart` hoặc chuyển sang `/booking` kèm prefill).
- [ ] **Step 3: Hoàn thiện CSS `ChatPanel.css`** (bong bóng tin nhắn Khách / Trợ lý phân biệt rõ bằng nền Kem Hạt Dẻ vs Lá Non Nhẹ, thẻ món nằm gọn 2–3 cột trên desktop và 1 cột ở `360px`) rồi chạy `npm test && npm run lint && npm run build`.

---

### Phase 2: Nâng cấp Luồng Khách hàng (`F01`, `F03`, `F04–F06`)

#### Task 2.1: Đồng bộ trang Đăng nhập, Đăng ký & Hồ sơ (`F01`) theo Stitch `node_7873597715718136113`

**Files:**
- Modify: `frontend/src/pages/LoginPage.tsx`, `frontend/src/pages/RegisterPage.tsx`, `frontend/src/pages/ProfilePage.tsx`, `frontend/src/components/account/AccountPages.css`

- [ ] **Step 1: Thiết kế bố cục Auth 2 cột nhẹ trên desktop (`>= 860px`) / 1 cột trên mobile** cho `/login` và `/register` (cột trái tóm tắt lợi ích đặt bàn & ảnh không gian nhẹ hoặc điểm nhấn thương hiệu, cột phải thẻ biểu mẫu đăng nhập/đăng ký với đầy đủ gợi ý UTF-8/SĐT hiện có).
- [ ] **Step 2: Tinh gọn `ProfilePage.tsx`** với phần tóm tắt tài khoản dạng lưới 2 cột (`.account-summary`) + liên kết nhanh `Đơn của tôi` / `Đặt bàn ngay` cho vai trò `CUSTOMER`.
- [ ] **Step 3: Kiểm tra `npm run lint && npm run build`** và rà soát đối chiếu các test ở `test/accountForms.test.mjs`.

#### Task 2.2: Nâng cấp Trang Khu vực & Bàn (`F03`) theo bố cục bảng & thẻ khu vực

**Files:**
- Modify: `frontend/src/pages/FloorPage.tsx`, `frontend/src/components/floor/FloorPages.css`

- [ ] **Step 1: Phân cấp rõ từng thẻ khu vực (`.floor-area`)** với đầu đề tên khu vực + số bàn phù hợp + mô tả sức chứa, hiển thị chip bàn (`Bàn B01 · 4 khách`) dễ quét nhanh.
- [ ] **Step 2: Giữ nguyên bộ lọc Khu vực & Sức chứa tối thiểu**, thêm nút chọn nhanh dẫn thẳng sang `/booking` với `areaId` được ghi nhớ trong router state nếu người dùng đang xem khu vực đó.
- [ ] **Step 3: Chạy `npm test && npm run lint && npm run build`**.

#### Task 2.3: Nâng cấp Luồng Đặt bàn 4 bước & Đặt trước món (`F04–F05`) theo Stitch `node_10090631322032243632`

**Files:**
- Modify: `frontend/src/pages/BookingPage.tsx`, `frontend/src/components/booking/BookingSearchStep.tsx`, `frontend/src/components/booking/BookingTablesStep.tsx`, `frontend/src/components/booking/BookingMenuStep.tsx`, `frontend/src/components/booking/BookingReviewStep.tsx`, `frontend/src/components/booking/BookingPages.css`

- [ ] **Step 1: Kiểm tra luồng 4 bước (`Thông tin đến` -> `Chọn bàn` -> `Chọn món` -> `Xác nhận`)** bảo toàn `bookingPrefill`, `bookingCart`, `Idempotency-Key` và hộp thoại thay đổi giá `BookingPriceDialog`.
- [ ] **Step 2: Nâng cấp giao diện từng bước**:
  - Bước 1 (`BookingSearchStep`): bố cục trường ngày/giờ/số khách/khu vực cân đối kèm ghi chú quy tắc giờ mở cửa `10:00–20:00`, bước `30` phút, đặt trước tối thiểu `120` phút.
  - Bước 2 (`BookingTablesStep`): phân biệt rõ phương án đúng khu vực và khung giờ gợi ý thay thế bằng thẻ chọn có trạng thái `aria-pressed` rõ ràng.
  - Bước 3 (`BookingMenuStep`): hiển thị giỏ món tổng hợp song song/dưới danh sách món kèm tổng tạm tính `VND` (`tabular-nums`) và nút tăng/giảm số lượng, ghi chú món.
  - Bước 4 (`BookingReviewStep`) & màn hình thành công: bố cục tóm tắt 2 cột gọn gàng, mã đơn nổi bật (`booking-code`).
- [ ] **Step 3: Chạy `npm test && npm run lint && npm run build`** (đảm bảo mọi test ở `test/booking.test.mjs` và `test/bookingCart.test.mjs` pass 100%).

#### Task 2.4: Nâng cấp Đơn của tôi, Sửa món & Tự hủy (`F04–F06`) theo Stitch `node_2248785688918520201`

**Files:**
- Modify: `frontend/src/pages/MyReservationsPage.tsx`, `frontend/src/pages/ReservationDetailPage.tsx`, `frontend/src/components/booking/ReservationFacts.tsx`, `frontend/src/components/booking/ReservationMenuSection.tsx`, `frontend/src/components/booking/BookingPages.css`

- [ ] **Step 1: Nâng cấp danh sách `/reservations`** thành thẻ đơn có mã đơn (`tabular-nums`), huy hiệu trạng thái chuẩn `tokens.css`, ngày giờ + khu vực bàn và nút xem chi tiết rõ ràng trên mobile `360px`.
- [ ] **Step 2: Nâng cấp `/reservations/:code`** hiển thị khối thông tin mốc `120 phút` (`useBookingDeadline`) trực quan, bảng món đặt trước gọn nhẹ và cụm nút `Sửa món` / `Hủy đơn` tách biệt rõ mức độ ưu tiên.
- [ ] **Step 3: Chạy `npm test && npm run lint && npm run build`**.

---

### Phase 3: Quầy Lễ tân (`F06–F07`) & Quản trị (`F01–F03`) + Mobile `360–390px`

#### Task 3.1: Nâng cấp Quầy Lễ tân (`F06–F07`) và giao diện Mobile `360–390px`

**Files:**
- Modify: `frontend/src/pages/StaffReservationsPage.tsx`, `frontend/src/pages/StaffReservationDetailPage.tsx`, `frontend/src/pages/StaffCheckInPage.tsx`, `frontend/src/pages/StaffFloorMapPage.tsx`, `frontend/src/pages/StaffMenuAvailabilityPage.tsx`, `frontend/src/components/booking/BookingPages.css`

- [ ] **Step 1: Hoàn thiện danh sách đơn `/staff`** trên desktop và bổ sung bố cục dạng thẻ xếp gọn (`@media (max-width: 48rem)`) cho màn hình `360–390px` theo Stitch `node_13757324693413857443`, giúp lễ tân dùng điện thoại không cần cuộn bảng ngang quá nhiều.
- [ ] **Step 2: Đồng bộ `StaffFloorMapPage.tsx` (`Sơ đồ bàn 30s`)** và `StaffCheckInPage.tsx`: làm rõ 4 trạng thái bàn (`ACTIVE`, `BOOKED`, `IN_SERVICE`, `INACTIVE`) bằng token ngữ nghĩa trong `tokens.css` (chỉ dùng `#e8f1eb`, `#fff3d6`, `#e4f0fc`, `#ede7da` đã khai báo), kèm hiển thị thời gian cập nhật gần nhất.
- [ ] **Step 3: Đồng bộ `StaffMenuAvailabilityPage.tsx`** với bộ lọc nhanh (tất cả / còn món / hết món) phía client mà không ảnh hưởng API `updateMenuAvailability`.
- [ ] **Step 4: Chạy `npm test && npm run lint && npm run build`**.

#### Task 3.2: Nâng cấp Cụm Quản trị (`F01–F03`)

**Files:**
- Modify: `frontend/src/pages/AdminUsersPage.tsx`, `frontend/src/pages/AdminMenuPage.tsx`, `frontend/src/pages/AdminFloorPage.tsx`, `frontend/src/components/menu/MenuPages.css`, `frontend/src/components/floor/FloorPages.css`

- [ ] **Step 1: Chuẩn hóa tiêu đề trang & khối biểu mẫu inline** trên `/admin/users`, `/admin/menu`, `/admin/floor` (khoảng cách rõ giữa khu vực tạo/sửa và bảng dữ liệu, giữ nguyên toàn bộ logic xóa mềm, cảnh báo danh mục còn món và hộp thoại `AffectedReservationsDialog`).
- [ ] **Step 2: Tinh chỉnh bảng `.account-table`** để nút thao tác (`Sửa`, `Ẩn/Hiện`, `Ngừng dùng`, `Xóa`) xếp gọn gàng và vẫn đủ vùng chạm `>= 40px`.
- [ ] **Step 3: Chạy `npm test && npm run lint && npm run build`**.

---

### Phase 4: Kiểm chứng tổng thể, `impeccable audit` & Bàn giao

#### Task 4.1: Kiểm thử tự động, quét Impeccable và kiểm tra ảnh chụp đa kích thước

**Files:**
- Verify only (`frontend/`, `DESIGN.md`, `PRODUCT.md`)

- [ ] **Step 1: Chạy kiểm thử tự động & build:**
  ```powershell
  Set-Location frontend; npm test; npm run lint; npm run build
  ```
  Kỳ vọng: Toàn bộ test pass (`0` fail), `oxlint` `0 warnings, 0 errors`, `tsc -b && vite build` thành công.
- [ ] **Step 2: Chạy `impeccable detect --json frontend` và quét URL dựng thật (`1280x800` và `360x800`)** trên `/`, `/menu`, `/tables`, `/booking`, `/login`, `/staff`, `/admin/menu` (khi server preview đang chạy).
- [ ] **Step 3: Chụp ảnh bằng `impeccable shot`** cho `/` (3 vai trò + Chat), `/booking`, `/tables`, `/login` tại `1280x800` và `360x800` rồi kiểm tra trực quan không bị vỡ chữ, tràn ngang hay lệch nút.
- [ ] **Step 4: Chạy lại `/impeccable audit`** xác nhận điểm tổng đạt mức **Excellent (`18–20/20`)**, `0 P0`, `0 P1`.
- [ ] **Step 5: Commit bằng tiếng Việt chi tiết và push lên `origin/main`**.
