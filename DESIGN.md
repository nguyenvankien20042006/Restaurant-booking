---
name: Nhà hàng Mộc
description: Hệ thống thiết kế web đặt bàn và đặt trước món ăn Nhà hàng Mộc theo tinh thần Thực đơn giấy ấm & Bếp lá mộc.
colors:
  giay-day: "#f6f2e9"
  giay-nen-nhe: "#ede7da"
  trang-su: "#ffffff"
  kem-hat-de: "#f9f6ef"
  la-rung-sau: "#15261d"
  la-rung: "#1e3528"
  xanh-reu: "#1e4d36"
  xanh-reu-dam: "#163b29"
  la-non-nhe: "#e8f1eb"
  ho-phach-nang: "#e89b2d"
  ho-phach-dam: "#d4871b"
  muc-than: "#1b2b23"
  xam-reu: "#59685f"
  vien-cat: "#e2ddd2"
  vien-dam: "#c5bdb0"
  do-gach: "#c53929"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.84rem"
    fontWeight: 600
    lineHeight: 1.35
rounded:
  sm: "0.45rem"
  card: "0.75rem"
  pill: "9999px"
spacing:
  xs: "0.4rem"
  sm: "0.75rem"
  md: "1.25rem"
  lg: "1.85rem"
components:
  button-primary:
    backgroundColor: "{colors.xanh-reu}"
    textColor: "{colors.trang-su}"
    rounded: "{rounded.sm}"
    padding: "0.45rem 0.9rem"
    height: "2.8rem"
  button-primary-hover:
    backgroundColor: "{colors.xanh-reu-dam}"
  button-secondary:
    backgroundColor: "{colors.trang-su}"
    textColor: "{colors.xanh-reu}"
    rounded: "{rounded.sm}"
    padding: "0.45rem 0.9rem"
    height: "2.65rem"
  button-amber-cta:
    backgroundColor: "{colors.ho-phach-nang}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1.2rem"
    height: "2.65rem"
  card-surface:
    backgroundColor: "{colors.trang-su}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.card}"
    padding: "1.25rem"
  input-field:
    backgroundColor: "{colors.trang-su}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.7rem"
    height: "2.75rem"
  hero-banner:
    backgroundColor: "{colors.la-rung}"
    textColor: "{colors.kem-hat-de}"
    rounded: "{rounded.card}"
    padding: "1.85rem 2rem"
  nav-header:
    backgroundColor: "{colors.la-rung}"
    textColor: "{colors.trang-su}"
    padding: "0.7rem 2rem"
---

# Design System: Nhà hàng Mộc

## Overview

**Creative North Star: "Thực đơn giấy ấm & Bếp lá mộc"**

Hệ thống giao diện **Nhà hàng Mộc** cân bằng hai nhịp sử dụng thực tế trong một quán ăn Việt: cảm giác mời gọi, ấm áp và rõ ràng như cuốn thực đơn giấy mộc khi thực khách xem món từ điện thoại, song hành cùng độ chính xác, mật độ thông tin gọn và thao tác dứt khoát tại quầy lễ tân.

Mọi bề mặt được tiết chế để nội dung món ăn, giá `VND`, cảnh báo dị ứng và lịch đặt bàn dẫn dắt thị giác thay vì kỹ xảo trang trí. Giao diện chủ động loại bỏ nhãn kicker/eyebrow phía trên tiêu đề chính, không dùng hào quang tỏa sáng hay bóng mờ trang trí trên nền tối, và giữ chữ hệ thống không chặn tải để ưu tiên tốc độ mở trang nhanh.

**Key Characteristics:**
- Nền giấy đay ấm `#f6f2e9` kết hợp thẻ trắng sứ `#ffffff` tạo độ tương phản tự nhiên, dịu mắt khi đọc thực đơn dài.
- Sắc xanh lá rừng `#1e3528` và xanh rêu `#1e4d36` làm trụ cột thương hiệu và hành động chính; hổ phách nắng `#e89b2d` chỉ dành cho điểm nhấn điều hướng và CTA đặt bàn.
- Phân lớp phẳng bằng viền mảnh `1px solid #e2ddd2`, chỉ dành đổ bóng nâng tầng cho lớp phủ nổi như popover chọn chất dị ứng.
- Số liệu tiền tệ `VND` và mã đặt bàn sử dụng `tabular-nums` để căn hàng thẳng cột ở mọi bảng biểu và thẻ món.

## Colors

Bảng màu kết hợp nền giấy ấm hữu cơ với cặp xanh rừng – hổ phách có độ tương phản đạt chuẩn WCAG 2.1 AA trên cả nền sáng và nền tối.

### Primary
- **Lá Rừng Sâu** (`#15261d`): Điểm khởi đầu của dải chuyển màu tuyến tính cho khối hero trên trang chủ và trang thực đơn.
- **Lá Rừng** (`#1e3528`): Nền thanh điều hướng đầu trang, màu tiêu đề `h1` trên nền sáng và điểm kết thúc dải hero.
- **Xanh Rêu** (`#1e4d36`): Màu hành động chính cho nút xác nhận, nút `+ Thêm món`, liên kết nội bộ, vòng `focus-visible` trên nền sáng và `accent-color`.
- **Xanh Rêu Đậm** (`#163b29`): Trạng thái hover cho các nút chính xanh rêu.
- **Lá Non Nhẹ** (`#e8f1eb`): Nền nhấn dịu cho bước đặt bàn hiện tại, trạng thái món `Đã chọn` và huy hiệu trạng thái còn món.

### Secondary
- **Hổ Phách Nắng** (`#e89b2d`): Nút CTA `Đặt bàn ngay` trên hero, dấu nhận diện chữ `M` ở thanh đầu trang, gạch chân mục đang mở trên header và vòng `focus-visible` trên nền tối.
- **Hổ Phách Đậm** (`#d4871b`): Trạng thái hover của nút CTA hổ phách.

### Neutral & Semantic
- **Giấy Đay** (`#f6f2e9`): Nền trang chủ đạo toàn hệ thống (`body`).
- **Giấy Nền Nhẹ** (`#ede7da`): Bề mặt phụ làm nền hiệu ứng chờ skeleton khi tải thực đơn.
- **Trắng Sứ** (`#ffffff`): Bề mặt thẻ nội dung (`.account-card`, `.menu-dish`, `.restaurant-chat`) và ô nhập biểu mẫu chuẩn.
- **Kem Hạt Dẻ** (`#f9f6ef`): Nền phụ dịu cho tiêu đề bảng, hộp tóm tắt, ô nhập tìm kiếm thực đơn và hộp chat trước khi focus.
- **Mực Than** (`#1b2b23`): Màu chữ chính trên nền sáng và màu chữ đậm trên nền hổ phách.
- **Xám Rêu** (`#59685f`): Màu chữ mô tả phụ, nhãn chú thích và `::placeholder` để bảo đảm tỷ lệ tương phản `>= 4.5:1`.
- **Viền Cát** (`#e2ddd2`): Đường viền mảnh `1px` mặc định của thẻ và vạch ngăn trong thẻ món.
- **Viền Đậm** (`#c5bdb0`): Viền cho input, nút phụ và trạng thái hover của thẻ món.
- **Đỏ Gạch** (`#c53929`): Cảnh báo `Hết món`, lỗi xác thực và tài khoản bị khóa (đi kèm nền dịu `#fff0ec` và chữ `#902f20`).

### Named Rules
**The Botanical Restraint Rule.** Chỉ dùng **Hổ Phách Nắng** (`#e89b2d`) cho tối đa một nút CTA chuyển đổi chính trong mỗi vùng nhìn thấy hoặc trạng thái đang chọn trên header tối; không dùng hổ phách làm nền cảnh báo hay đường viền trang trí lặp lại.

**The Contrast Placeholder Rule.** Không để trình duyệt tự suy đoán màu `::placeholder` mặc định; mọi placeholder đều bắt buộc kế thừa **Xám Rêu** (`#59685f`) với `opacity: 1` để vượt ngưỡng WCAG AA trên cả nền trắng sứ và kem hạt dẻ.

## Typography

**Display / Body / Label-Mono Fonts:** Sử dụng ngăn xếp font hệ thống `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` (không chặn hiển thị bởi web font ngoài, tối ưu LCP và hỗ trợ đầy đủ dấu tiếng Việt), kết hợp `font-variant-numeric: tabular-nums` cho giá `VND` và mã đơn đặt bàn.

### Hierarchy
- **Display** (`700`, `clamp(1.75rem, 3.2vw, 2.25rem)`, line-height `1.15`, tracking `-0.025em`): Tiêu đề `<h1>` trên hero của `/` và `/menu`, hoặc `clamp(1.7rem, 4vw, 2.35rem)` trên các trang quy trình đặt bàn và quản trị.
- **Headline** (`700`, `1.2rem`–`1.5rem`, line-height `1.2`–`1.25`, tracking `-0.02em`): Tiêu đề khu vực nội dung (`<h2>`) trong thẻ quy trình và bảng điều hành.
- **Title** (`700`, `1rem`, line-height `1.3`): Tên món ăn tiếng Việt trên thẻ thực đơn, tên khu vực bàn.
- **Body** (`400`, `1rem`, line-height `1.5`): Văn bản mô tả chính, nội dung hội thoại trợ lý và nhãn bảng biểu.
- **Label** (`600`–`650`, `0.84rem`–`0.925rem`, line-height `1.35`): Nhãn trường nhập liệu, nút bấm, huy hiệu món chay/hết món và chú thích dị ứng (`0.77rem`).

## Layout

Khung nội dung chính (`.site-main` và `.site-header-inner`) giới hạn chiều rộng tối đa `78rem`, căn giữa ngang với đệm biên linh hoạt `clamp(1rem, 3vw, 2rem)`. Các trang quy trình tập trung như `/booking` giới hạn chiều rộng `52rem`, còn thẻ xác thực `/login` và `/register` thu gọn ở `30rem`.

- **Lưới thực đơn (`.menu-grid`):** `4` cột đều (`repeat(4, minmax(0, 1fr))`) từ `1080px` trở lên, `2` cột trong khoảng `620px–1079px`, và `1` cột dưới `620px` với khoảng cách `1.2rem`.
- **Thanh lọc thực đơn (`.menu-filter-row`):** `4` phân đoạn (`repeat(3, minmax(0, 1fr)) auto`) trên desktop, chuyển `2` cột ở tablet và `1` cột trên di động `<= 619px`.
- **Bước đặt bàn (`.booking-progress`):** `4` cột ngang trên desktop; tự động chuyển `2` cột (`repeat(2, minmax(0, 1fr))`) khi chiều rộng `<= 34rem` (`544px`) để nhãn không bị bóp hẹp.
- **Khoảng cách dọc (Rhythm):** Các trang giữ khoảng hở giữa từng khối chức năng chính từ `1.25rem` đến `1.5rem`; bên trong form dùng `1rem` giữa các trường và `0.4rem` giữa nhãn và ô nhập.

## Elevation & Depth

Giao diện đi theo cấu trúc **phẳng phân lớp bằng viền mảnh** thay vì đổ bóng dày trên mọi thẻ. Thẻ nằm trực tiếp trên nền giấy đay chỉ dùng viền `1px solid #e2ddd2`; chỉ lớp phủ bật mở phía trên luồng đọc mới mang bóng đổ cấu trúc.

### Shadow Vocabulary
- **Flat Card (`none`):** Mặc định cho `.account-card`, `.menu-dish`, `.restaurant-chat`, `.menu-hero`, `.home-hero`.
- **Elevated Popover (`0 10px 28px rgb(21 38 29 / 12%)`):** Chỉ áp dụng cho `.menu-allergen-popover` (lơ lửng phía trên lưới món ăn, không kèm viền `1px`).

### Named Rules
**The Single-Elevation Rule.** Mỗi bề mặt chỉ khai báo đúng một cơ chế phân tầng: hoặc viền `1px` trên nền, hoặc bóng đổ nổi cho lớp phủ/popover. Không đặt bóng đổ rộng bên dưới thẻ đã có viền `1px`, và không dùng hiệu ứng `radial-gradient` phát sáng hay bóng màu phát quang trên nền tối.

## Shapes

- **Độ bo góc chuẩn:** `0.45rem` (`--radius-sm`) cho nút chức năng biểu mẫu, ô nhập liệu, ô chọn; `0.75rem` (`--radius-card`) cho tất cả thẻ nội dung, khối hero và khung chat; `9999px` (`--radius-pill`) cho nút CTA hero, nhãn món chay/hết món và vòng tròn chữ `M`.
- **Khung ảnh thẻ món (`.menu-dish-media`):** Tỷ lệ khung hình cố định `16 / 10` (`object-fit: cover`), bo sát hai góc trên của thẻ (`overflow: hidden`) để tránh dịch chuyển bố cục khi tải ảnh.
- **Huy hiệu bước đặt bàn (`.booking-step-number`):** Luôn giữ kích thước vuông cố định `1.5rem x 1.5rem` (`flex: none`, `border-radius: 50%`) ở cả hướng ngang và dọc.

## Components

- **Navigation Header (`.site-header`):** Nền Lá Rừng `#1e3528`, đường viền đáy `1px solid rgb(255 255 255 / 10%)`. Logo gồm vòng tròn Hổ Phách Nắng chữ `M` và tên **Nhà hàng Mộc**. Liên kết điều hướng có chiều cao tối thiểu `2.5rem`, nền hover `rgb(255 255 255 / 10%)`, trang hiện tại gạch chân Hổ Phách Nắng `2px` (`text-underline-offset: 0.42rem`), vòng focus Hổ Phách Nắng `2px`.
- **Hero Banner (`.menu-hero`, `.home-hero`):** Chuyển màu tuyến tính `135deg` từ `#15261d` sang `#1e3528`, viền `1px solid rgb(255 255 255 / 10%)`, padding `1.85rem 2rem` (`1.4rem 1.25rem` trên mobile). Chứa trực tiếp `<h1>`, mô tả ngắn (`text-wrap: pretty`) và tối đa 2 nút viên thuốc (`.menu-hero-btn--ghost` kính mờ nhạt và `.menu-hero-btn--amber` nổi bật).
- **Buttons:**
  - *Primary Button (`.account-button--primary`)*: Nền `#1e4d36`, chữ trắng, `min-block-size: 2.8rem`, hover sang `#163b29`, disabled `opacity: 0.65`.
  - *Secondary Button (`.account-button`)*: Nền `#ffffff`, viền `1px solid #c5bdb0`, chữ `#1e4d36`, `min-block-size: 2.65rem`, hover nền `#e8f1eb` và viền `#1e4d36`.
  - *Dish Action Button (`.menu-add-btn`)*: Cao tối thiểu `2.35rem`, bo `8px`; trạng thái mặc định nền `#1e4d36`, trạng thái `Đã chọn` chuyển sang nền `#e8f1eb` với chữ & viền `#1e4d36`, trạng thái `Hết món` dùng nền kem hạt dẻ `#f9f6ef` và `cursor: not-allowed`.
- **Menu Filter Bar & Allergen Popover:** Khối tìm kiếm `.menu-search-input-wrap` dùng flex tách ô nhập (`.menu-search-field`) khỏi nút `Tìm` (tránh che chữ ở `360px`). Nút mở bộ lọc dị ứng `.menu-popover-trigger` mở hộp `.menu-allergen-popover` (đóng bằng `Escape` hoặc click ngoài), luôn kèm dòng lưu ý SRS *"Khi chọn loại trừ, kết quả chỉ gồm món đã khai báo dị ứng."*
- **Menu Dish Card (`.menu-dish`):** Gồm 3 tầng rõ rệt: vùng ảnh `16/10` (hoặc placeholder SVG ấm khi thiếu/lỗi ảnh) kèm pill `Món chay` / `Hết món`; thân thẻ chứa tên món trái + giá `VND` phải (`tabular-nums`), mô tả tối đa 2 dòng và dòng dị ứng; chân thẻ tách viền cát hiển thị danh mục trái + nút chọn món phải.
- **Inputs & Textareas:** Chiều cao tối thiểu `2.75rem`, chữ `1rem`, bo `0.45rem`, viền `1px` sắc nét; trạng thái `:focus` chuyển nền sang `#ffffff` (nếu đang ở nền kem `#f9f6ef`) và viền sang `#1e4d36`; mọi phần tử tương tác trong `main` đều có `:focus-visible` dày `3px` màu `#1e4d36`.
- **Chat Panel (`.restaurant-chat`):** Đặt trong thẻ trắng sứ viền cát `1px`, padding linh hoạt `clamp(1.125rem, 3.2vw, 1.65rem)`, đoạn gợi ý dùng `text-wrap: pretty`, nút gửi dùng màu thương hiệu `#1e4d36`.

## Do's and Don'ts

### Do:
- **Do** giữ nguyên hậu tố `VND` (ví dụ `85.000 VND`) và `tabular-nums` cho mọi hiển thị giá và mã đặt bàn theo SRS `IF-04`.
- **Do** dùng duy nhất biến từ [tokens.css](file:///c:/AI_Driven/restaurant-booking/frontend/src/styles/tokens.css) (`var(--color-*)`, `var(--radius-*)`, `var(--shadow-*)`) khi thêm hoặc chỉnh sửa kiểu dáng bất kỳ trang nào.
- **Do** bảo đảm vùng chạm tối thiểu trên di động `360px+` (input `>= 2.75rem`, nút chọn `>= 2.35rem`, liên kết header `>= 2.5rem`) và kiểm tra tràn ngang bằng tách flex giữa ô nhập và nút gửi.
- **Do** tách rõ một trạng thái lỗi duy nhất kèm hành động khôi phục (`Tải lại`, `Thử lại`, `Xem tất cả món`) bằng tiếng Việt.

### Don't:
- **Don't** thêm nhãn kicker/eyebrow nhỏ phía trên thẻ `<h1>` ở khối hero hay đầu trang.
- **Don't** dùng `radial-gradient` phát sáng trang trí trên hero hoặc bóng đổ mang màu phát quang (`dark-glow`) trên nền tối.
- **Don't** kết hợp cả viền `1px` và bóng đổ rộng (`box-shadow`) trên cùng một thẻ nghỉ tĩnh.
- **Don't** dùng emoji Unicode làm biểu tượng UI hoặc tải font web ngoài làm chậm lần vẽ đầu tiên.
