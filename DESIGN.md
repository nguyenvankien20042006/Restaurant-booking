---
name: Nhà hàng Mộc
description: Hệ thống thiết kế web đặt bàn và đặt trước món ăn Nhà hàng Mộc đồng bộ 100% Google Stitch prototype ("Thực đơn giấy ấm & Bếp lá mộc").
colors:
  light-surface: "#FAF5EC"
  light-surface-container-low: "#F5EFE4"
  light-surface-container-high: "#E8E0D1"
  light-surface-container-lowest: "#FFFFFF"
  forest-header: "#1B2E22"
  light-primary: "#2F523B"
  light-primary-container: "#D7EAD9"
  light-secondary: "#7D4E32"
  light-on-surface: "#2C2018"
  light-on-surface-variant: "#57483D"
  light-outline-variant: "#CFC5B7"
  border-warm: "#E2D6C3"
  success: "#2E6B47"
  success-container: "#D8F1E1"
  warning: "#9A5B13"
  warning-container: "#FCE8CC"
  info: "#2B5B7A"
  info-container: "#DCECF7"
  light-error: "#BA1A1A"
  light-error-container: "#FFDAD6"
typography:
  display:
    fontFamily: "\"Crimson Pro\", Georgia, serif"
    fontSize: "44px"
    fontWeight: 600
    lineHeight: "52px"
    letterSpacing: "-0.5px"
  headline:
    fontFamily: "\"Crimson Pro\", Georgia, serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: "40px"
    letterSpacing: "-0.25px"
  title:
    fontFamily: "\"Recursive\", system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "28px"
  body:
    fontFamily: "\"Recursive\", system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "\"Recursive\", system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: "16px"
  mono:
    fontFamily: "\"Spline Sans Mono\", ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
---

# Design System: Nhà hàng Mộc (Stitch 100% Fidelity)

## Overview

Giao diện **Nhà hàng Mộc** sử dụng Tailwind CSS v4 với bộ token trực tiếp từ **Google Stitch Prototype (`Restaurant Reservation Management Prototype`)**, kết hợp nền giấy ấm `#FAF5EC` (`#FBF6EE` -> `#EAE2D3`), bề mặt gỗ rừng sâu `#1B2E22` cho thanh điều hướng & hero ảnh ẩm thực, và bộ ba kiểu chữ `Crimson Pro` (tiêu đề), `Recursive` (nội dung & nhãn), `Spline Sans Mono` (giá `VND`, mã đơn, giờ hẹn).

## Layout Architecture (3 Shells)

1. **Trang chủ 3 Vai trò (`/`):** Full-bleed dark forest Hero với ảnh `/images/hero_nha_hang_moc.jpg`, thanh top bar kính mờ, thẻ nổi bật món đặc trưng (`Cơm gà Hội An`, `Trà đào cam sả`), 3 thẻ cổng vai trò (`1. Khách hàng` emerald, `2. Lễ tân` amber/orange, `3. Quản lý` rose/amber), thanh trạng thái hệ thống + tài khoản demo, và `ChatPanel`.
2. **Cổng Khách hàng (`/menu`, `/booking`, `/tables`, `/reservations*`, `/login`, `/register`, `/profile`):** Thanh điều hướng kính mờ dính trên đầu `bg-[#1B2E22]/95` (`← 3 Vai trò | [M] Nhà hàng Mộc` + menu điều hướng) kết hợp Atmospheric Sub-hero Banner ở `/menu`, `/booking`, `/tables`, `/reservations`.
3. **Vận hành Lễ tân & Quản trị (`/staff*`, `/admin/*`):** Sidebar dọc bên trái nền gradient rừng sâu `from-[#1A2F22] via-[#223B2B] to-[#17281D]` với mục đang chọn viền trái `border-l-4 border-amber-400 text-amber-300`.

## Key Rules

- Mọi đơn giá và tạm tính hiển thị hậu tố `VND` (`formatVnd`, SRS `IF-04`) cùng `tabular-nums` (`Spline Sans Mono`).
- Ảnh món ăn trong thực đơn và đặt bàn lấy từ `frontend/public/images/*.jpg` qua `resolveDishImageUrl(nameVi, imageUrl)` để tương thích ràng buộc DB `ck_menu_item_image_url`.
- Bắt buộc `npm test`, `npm run lint`, `npm run build` đều đạt 0 lỗi, 0 cảnh báo.
