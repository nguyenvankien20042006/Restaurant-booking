# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Khách hàng (`CUSTOMER` và khách vãng lai):** Tìm kiếm thực đơn, kiểm tra thành phần dị ứng, xem sơ đồ khu vực bàn, đặt bàn kèm chọn trước món (hoặc nhờ trợ lý hội thoại gợi ý) trên điện thoại hoặc máy tính trước khi đến quán; theo dõi, chỉnh sửa hoặc hủy đơn hợp lệ.
- **Lễ tân (`RECEPTIONIST`):** Vận hành trực tiếp tại quầy: duyệt/từ chối/đổi bàn/hủy đơn, tra cứu check-in theo mã đơn hoặc số điện thoại, theo dõi sơ đồ bàn theo khung giờ và bật/tắt nhanh trạng thái còn/hết món trong ngày.
- **Quản trị viên (`ADMIN`):** Quản lý tài khoản lễ tân, cấu hình danh mục/món ăn (bao gồm thông tin dị ứng và xóa mềm món có lịch sử đơn) và quản lý khu vực/bàn ăn kèm kiểm tra đơn bị ảnh hưởng.

## Product Purpose

**Nhà hàng Mộc** là hệ thống web đặt bàn và đặt trước món ăn cho mô hình 1 nhà hàng ẩm thực Việt, 1 chi nhánh. Sản phẩm giải quyết đồng thời nhu cầu đặt chỗ chắc chắn kèm chọn món minh bạch của thực khách và nhu cầu kiểm soát công suất bàn, chống trùng lịch tại quầy lễ tân theo đặc tả SRS v1.2.

## Positioning

Khác với ứng dụng chỉ ghi nhận yêu cầu giữ chỗ đơn thuần, Nhà hàng Mộc gắn liền **đặt bàn theo khung giờ thực tế với đặt trước món ăn và lọc chất dị ứng minh bạch** (chỉ hiển thị món đã khai báo dị ứng khi khách bật bộ lọc loại trừ), kết hợp trợ lý hội thoại gợi ý món theo khẩu vị và giao dịch khóa bàn chống chồng lấn.

## Operating Context

- Triển khai trên trình duyệt web SPA giao tiếp cùng origin (`/api/*`) tới backend Spring Boot (Modular Monolith) và cơ sở dữ liệu MySQL 8.4 qua reverse proxy Caddy.
- Môi trường sử dụng thực tế gồm điện thoại của thực khách (từ chiều rộng `360px` trở lên) khi đặt bàn từ xa và máy tính để bàn tại quầy lễ tân/quản lý.
- Tài liệu kỹ thuật đối chiếu: SRS v1.2 (`SRS_He_thong_dat_ban_nha_hang_v1_2.docx`), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DAILY_WORK_PLAN.md](docs/DAILY_WORK_PLAN.md).

## Capabilities and Constraints

- **Xác thực & phân quyền (`F01`):** Đăng ký, đăng nhập JWT, hồ sơ cá nhân, giới hạn tốc độ đăng nhập (`429 Retry-After`), khóa tài khoản và phân quyền 3 vai trò `CUSTOMER`, `RECEPTIONIST`, `ADMIN`.
- **Thực đơn công khai & kiểm soát phục vụ (`F02`):** Lọc theo từ khóa, danh mục, khoảng giá, món chay và loại trừ 9 nhóm chất dị ứng. Lễ tân cập nhật nhanh `AVAILABLE`/`SOLD_OUT`; Admin CRUD danh mục/món và xóa mềm món đã phát sinh đơn.
- **Khu vực & bàn ăn (`F03`):** Công khai sơ đồ khu vực/bàn theo sức chứa; khi Admin ngừng kích hoạt bàn, hệ thống trả về danh sách đơn bị ảnh hưởng để xử lý đổi bàn.
- **Đặt bàn & đặt trước món (`F04`, `F05`):** Khung giờ phục vụ `10:00`–`20:00`, bước `30` phút, đặt trước tối thiểu `120` phút và tối đa `30` ngày; tối đa `30` món đặt trước mỗi đơn; dùng `Idempotency-Key` chống tạo trùng; cho phép khách chỉnh sửa/hủy trước giờ đến ít nhất `120` phút.
- **Vận hành quầy & tác vụ tự động (`F06`, `F07`):** Tra cứu check-in nhanh, đổi bàn/trạng thái đơn và tác vụ nền quét đơn quá hạn mỗi `30` giây (`NO_SHOW`).
- **Trợ lý hội thoại (`F10`):** Gợi ý món và dựng biểu mẫu đặt bàn nhanh (hỗ trợ tiếng Việt và tiếng Anh).
- **Quy ước định dạng (`IF-04`):** Hiển thị tiền tệ với hậu tố `VND`, giữ chính xác giá thập phân khi đối chiếu đơn, múi giờ chuẩn `Asia/Ho_Chi_Minh`, ngày giờ `dd/MM/yyyy HH:mm`.

## Brand Commitments

- **Tên thương hiệu chính thức:** **Nhà hàng Mộc** (ẩm thực Việt, 1 chi nhánh).
- **Ngôn ngữ & giọng văn:** Tiếng Việt tự nhiên, rõ ràng và lịch sự trên toàn bộ giao diện và thông báo lỗi; hỗ trợ tên món phụ tiếng Anh (`nameEn`) và hội thoại song ngữ Việt–Anh trong mục trợ lý.

## Evidence on Hand

- Bản thiết kế tham chiếu cho màn hình **F02 Khách hàng — Thực đơn công khai** do người dùng cung cấp và phê duyệt.
- Dữ liệu món ăn, danh mục, khu vực, bàn và đơn đặt bàn thật đến từ API backend (`/api/v1/*`) và các migration Flyway; giao diện không được tự bịa đặt nhận xét khách hàng, số liệu thống kê hay món ăn giả khi API lỗi hoặc vắng dữ liệu.

## Product Principles

1. **Minh bạch thực đơn và dị ứng:** Thông tin giá `VND`, tình trạng còn/hết món và khai báo chất dị ứng luôn rõ ràng trước khi khách xác nhận đặt trước.
2. **Nhất quán thời gian và công suất bàn:** Mọi thao tác tìm bàn, đặt chỗ, đổi bàn và sửa món phải tuân thủ khung giờ, ngưỡng `120` phút và khóa giao dịch chống trùng lịch.
3. **Phục vụ song song hai ngữ cảnh:** Tối ưu tốc độ tra cứu và đặt chỗ trên di động khách hàng (`360px+`), đồng thời bảo đảm mật độ thông tin và thao tác chính xác tại quầy lễ tân.
4. **Trung thực mọi trạng thái hệ thống:** Luôn có trạng thái đang tải, rỗng, không đủ quyền và lỗi kèm nút/hướng dẫn khôi phục bằng tiếng Việt.

## Accessibility & Inclusion

- Đạt chuẩn **WCAG 2.1 AA**: độ tương phản chữ và placeholder `>= 4.5:1` (`>= 3:1` cho tiêu đề lớn), nhãn trường nhập liệu và thuộc tính ARIA đầy đủ, hỗ trợ điều hướng bàn phím với vòng `focus-visible` rõ nét và kích thước vùng chạm phù hợp trên điện thoại từ `360px` trở lên.
