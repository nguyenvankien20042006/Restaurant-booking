# Hệ thống đặt bàn và đặt trước món nhà hàng

Codebase ban đầu theo [SRS v1.2](SRS_He_thong_dat_ban_nha_hang_v1_2.docx) và công việc T03 trong [kế hoạch dự án](Ke_hoach_du_an_dat_ban_nha_hang_theo_SRS_v1_2.xlsx). Backend dùng Java 17, Spring Boot 4.2.0 và Gradle Groovy với Wrapper 9.9.3. Frontend dùng React 19.3, TypeScript 7.0 và Vite 8.4. Cấu hình production dùng MySQL 8.4.

SRS §2.3 yêu cầu Spring Boot 3.x. Dự án giữ phiên bản 4.2.0 đang cấu hình. Việc chuyển major hoặc cập nhật SRS cần được xác nhận.

## Ranh giới backend

`BackendApplication` khởi động một ứng dụng Spring Boot. Các gói dưới `com.example.backend` được tổ chức theo nghiệp vụ. Gói `health` cung cấp `GET /api/health`, trả HTTP 200 và `{"status":"UP"}` với `Cache-Control: no-store`. Đường dẫn này kiểm tra khả năng phản hồi HTTP theo phạm vi khởi tạo. API nghiệp vụ sẽ dùng tiền tố `/api/v1` theo IF-05. Production kiểm tra thêm kết nối MySQL bằng `SELECT 1` trước khi khởi động backend.

| Thành phần SRS | Gói | Trách nhiệm |
| --- | --- | --- |
| IAM | `iam` | Tài khoản, xác thực và quyền. T04–T05 |
| MENU | `menu` | Danh mục, giá và tình trạng món. T06–T07 |
| FLOOR | `floor` | Khu vực, bàn và cấu hình sơ đồ. T08–T09 |
| BOOK | `booking` | Tìm bàn, đơn khách, đặt trước món và tạm tính. T10–T15 |
| OPS | `operations` | Duyệt, đổi bàn, hủy đơn và check-in. T16–T17 |
| CHAT | `chat` | Hội thoại, nháp và tích hợp LLM phía máy chủ. T18–T19 |
| JOB | `job` | Xử lý quá hạn trong `booking` theo T17. Giám sát HTTP thuộc `health` và Actuator |
| DATA | Gói sở hữu nghiệp vụ | Mỗi module quản lý entity và repository của mình trên cùng MySQL |
| COMMON | `common` | DTO lỗi chuẩn Bảng 19, `GlobalExceptionHandler` và `TraceIdFilter` |
| WEB | `frontend` | Giao diện React gọi API qua cùng origin |

Các module trao đổi qua API Java công khai của module sở hữu. Ví dụ, `operations` yêu cầu `booking` chuyển trạng thái đơn, còn `chat` lấy thông tin bàn và món qua các API nghiệp vụ đã có.

## Đọc thực đơn và nền tảng đặt bàn

`GET /api/v1/menu/items` trả mảng món công khai từ danh mục đang hoạt động. Món ẩn hoặc đã xóa mềm bị loại khỏi danh sách. Món hết vẫn có trong kết quả với `availability: "SOLD_OUT"` và `orderable: false`. Có thể lọc theo `categoryId`, `keyword` (tên tiếng Việt hoặc tiếng Anh), `minPrice`, `maxPrice`, `vegetarian` và `excludeAllergens`.

```text
GET /api/v1/menu/items?vegetarian=true&minPrice=10000&excludeAllergens=PEANUT,MILK
```

Mã dị ứng hiện có là `GLUTEN`, `PEANUT`, `TREE_NUT`, `SHELLFISH`, `FISH`, `EGG`, `MILK`, `SOY` và `SESAME`. Kết quả dùng `allergens: null` cho món chưa khai báo và `allergens: []` khi đã khai báo danh sách trống. Bộ lọc loại trừ bỏ qua các món chưa khai báo để tránh đưa chúng vào kết quả đã lọc.

`booking` sở hữu cả đơn và dòng món đặt trước. Service nội bộ kiểm tra giao nhau theo khoảng gồm giờ bắt đầu và loại trừ giờ kết thúc, dùng các trạng thái `PENDING`, `CONFIRMED` và `CHECKED_IN`. Đây là truy vấn đọc. Kiểm tra lại và khóa khi ghi thuộc T11. Service dòng món tính tạm tính bằng đơn giá đã ghi nhân số lượng, với đơn không có món trả 0. Thời gian hẹn được lưu theo giờ địa phương `Asia/Ho_Chi_Minh`. Các ID chủ đơn và bàn sẽ được bổ sung khóa ngoại khi có bảng của `iam` và `floor`. Các thao tác ghi và nhật ký cùng giao dịch thuộc các nhiệm vụ tạo đơn, sửa món và vận hành.

### CẦN XÁC NHẬN theo SRS v1.2

| Mã | Nội dung cần chốt |
| --- | --- |
| CX-01, CX-03 | Giờ phục vụ, giới hạn đặt trước, số đơn tương lai và thứ tự phương án thay thế |
| CX-02, CX-04, CX-06 | Cửa sổ check-in, cách hiển thị sơ đồ, điều kiện đổi bàn/ngừng khu vực, hạn duyệt và giữ bàn |
| CX-05 | Đối chiếu giá theo từng dòng và quy tắc giữ, giảm hoặc bỏ món đã hết hay ẩn |
| CX-07, CX-12 | Thời hạn lưu đơn, thông tin liên hệ, nhật ký và chính sách xóa hoặc ẩn danh |
| CX-11 | Tên trường, định dạng phản hồi và phần lẻ VND. Database hiện dùng `DECIMAL` với 4 chữ số thập phân. API trả giá dưới dạng số và phép tính tạm tính chưa áp dụng quy tắc làm tròn nghiệp vụ |
| CX-13 | Mã dị ứng, nguồn xác nhận và quy ước cho món chưa khai báo. Cách biểu diễn và lọc hiện tại là phương án tạm thời |

## Chatbot

Mở trang frontend để dùng **Trợ lý nhà hàng**. Bản hiện tại xử lý câu Việt–Anh theo mẫu trên backend và đọc menu thật. Các gợi ý chỉ dùng món có thể đặt trước. Mỗi thẻ là một phương án với số suất đủ cho số khách, giá hiện hành và tổng trong ngân sách nếu khách đã cung cấp. Ví dụ có thể nhập:

- `Gợi ý món chay dưới 200k cho 2 người; không sữa`
- `Recommend mild dishes under 200k for 2 people; without milk and peanuts`
- `Đặt bàn ngày mai lúc 19:30`, sau đó gửi `2 người`

Đặt các chất cần loại trừ ở cuối câu, ngăn cách bằng dấu phẩy hoặc từ “và” / “and”. Nếu trợ lý chưa xác định được chất cần tránh, nó yêu cầu khách xác nhận với nhà hàng. Nút **Chat mới** xóa ngữ cảnh hiện tại. Chat chạy khi backend khởi động với MySQL. Database cần dữ liệu menu thật để có thẻ gợi ý.

### API chat (T18)

- Gửi `POST /api/v1/chat/messages` với `message` (1–500 ký tự) và `sessionId` nếu tiếp tục phiên. Khách vãng lai giữ cookie HttpOnly. Khách đăng nhập gửi JWT trên từng yêu cầu và dùng phiên riêng của tài khoản. Xóa phiên bằng `DELETE /api/v1/chat/sessions/{sessionId}`. Phiên hết hạn sau 30 phút không hoạt động. Mỗi instance giới hạn 10 tin/phút và 100 tin/ngày theo tài khoản hoặc IP khách vãng lai.
- Ví dụ `{"message":"Đặt bàn ngày mai 19h cho 4 người"}` trả `availability` cùng các bàn hoặc khung giờ thay thế. Khách vãng lai được hướng dẫn đăng nhập. Với tài khoản CUSTOMER, máy chủ đề xuất bàn đầu tiên còn trống nếu chưa chọn bàn. Để chọn lại, gửi cùng `sessionId` và ví dụ `{"message":"Chọn bàn","tableId":3,"items":[{"menuItemId":12,"quantity":2}]}`. Dùng ID trả về từ API và gửi đầy đủ các món muốn đặt trong lần đề xuất. Giá và tạm tính do máy chủ xác định. Hỏi `Đơn của tôi` để nhận `reservations` sắp tới của tài khoản.
- `draft` có hạn 10 phút, không giữ chỗ. Chỉ sau khi khách đồng ý, gửi `POST /api/v1/chat/drafts/{draftId}/confirm` với JWT chủ nháp và header `Idempotency-Key` UUID v4. API dùng liên hệ hồ sơ, kiểm tra lại bàn và món, trả 201 cho đơn `PENDING` nguồn `CHATBOT`, 200 khi gửi lại cùng khóa, 404 nếu sai chủ, 410 nếu hết hạn hoặc đã dùng với khóa khác. Khóa đã dùng cho nháp khác trả 409. Xóa hội thoại không thay đổi hạn nháp.
- Nếu không nhận diện được ý định bằng quy tắc, backend có thể gọi Gemini (`GEMINI_API_KEY`) để phân loại. Tối đa 10 tin gần nhất bao gồm tin hiện tại, qua bộ lọc liên hệ và bí mật. Khi mô hình không khả dụng hoặc trả kết quả ngoài danh sách cho phép, dùng `fallback` và `bookingForm`. Chính sách lưu của nhà cung cấp vẫn cần xác nhận theo CX-10. Phần hiển thị thẻ bàn, nháp và xác nhận trên widget thuộc T19.

Chi tiết kiến trúc hệ thống và lý do thiết kế xem thêm tại [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Kế hoạch công việc chi tiết theo từng ngày xem tại [docs/DAILY_WORK_PLAN.md](docs/DAILY_WORK_PLAN.md).

## Chạy local

Cần JDK 17, Node.js 24 kèm npm và Docker (tùy chọn cho MySQL). Cấu hình **Gradle JVM** trong IntelliJ là JDK 17 hoặc đặt `JAVA_HOME` về JDK 17 cho terminal. Để chạy nhanh MySQL bằng Docker:

```sh
cp .env.example .env
docker compose -f compose.local.yml up -d --wait
```

Hoặc dùng MySQL 8.4 cài sẵn trên máy, tạo `.env` tại gốc từ `.env.example`, thay hai mật khẩu mẫu và chuẩn bị database `restaurant_booking`. Dùng giá trị mật khẩu không cần dấu nháy khi chia sẻ `.env` giữa Spring Boot và Docker Compose.

Từ thư mục `backend/`, chạy `./gradlew bootRun --args="--spring.profiles.active=local"` (hoặc `.\gradlew.bat bootRun --args="--spring.profiles.active=local"` trên PowerShell) để tự động nạp dữ liệu thực đơn mẫu khi database trống. Sau khi khởi động, có thể xem tài liệu OpenAPI tại `http://localhost:8080/swagger-ui.html` (và `/v3/api-docs`). Để thử riêng màn hình kết nối khi chưa bật MySQL, thêm `--args="--spring.profiles.active=health"` vào lệnh. Profile `health` chạy HTTP với cấu hình datasource tắt và được dùng trong kiểm thử backend.

Khi khởi động với MySQL, Flyway chạy các file trong `backend/src/main/resources/db/migration/` trước khi Hibernate kiểm tra schema. Khởi tạo trên một database trống do dự án quản lý và cấp tài khoản ứng dụng quyền chạy các migration trong database đó. Nếu đã có bảng được tạo thủ công, đối chiếu schema và lập kế hoạch chuyển dữ liệu trước khi dùng các migration này. Menu của database mới trả `[]` cho tới khi có dữ liệu thật. [Tài liệu migration của Spring Boot](https://docs.spring.io/spring-boot/how-to/data-initialization.html#howto.data-initialization.migration-tool.flyway)

Mở terminal khác từ thư mục gốc.

```sh
cd frontend
npm ci
npm run dev
```

Mở `http://localhost:5173`. Vite chuyển `/api` đến `http://127.0.0.1:8080` trong cả dev và preview. Màn hình hiển thị kết quả kiểm tra và cho phép thử lại. Có thể gọi trực tiếp `curl http://localhost:8080/api/health` hoặc thử qua proxy bằng `curl http://localhost:5173/api/health`.

| Thư mục | Lệnh kiểm tra |
| --- | --- |
| `backend/` | `./gradlew test build` hoặc `./gradlew.bat test build` trên Windows |
| `frontend/` | `npm ci`, `npm test`, `npm run build` |
| Gốc dự án | `docker compose --env-file .env.example -f compose.prod.yml config --quiet` |

Để thử cả stack Docker trên máy, build hai image từ thư mục gốc rồi đặt `APP_DOMAIN=http://localhost`, `BACKEND_IMAGE=restaurant-booking-backend:local` và `FRONTEND_IMAGE=restaurant-booking-frontend:local` trong `.env` local.

```sh
docker build -t restaurant-booking-backend:local -f deployments/docker/backend.Dockerfile .
docker build -t restaurant-booking-frontend:local -f deployments/docker/frontend.Dockerfile .
docker compose -f compose.prod.yml up -d --wait
curl http://localhost/api/health
docker compose -f compose.prod.yml down
```

## CI/CD và VPS

GitHub Actions kiểm thử và build hai ứng dụng trên push và pull request. Job production chỉ chạy sau khi hai job CI thành công trên push vào `main` và repository variable `DEPLOY_ENABLED` có giá trị `true`. Hai image trên GHCR dùng tag là SHA đầy đủ của commit. Mỗi lần triển khai lưu cả digest của hai image để giữ đúng phiên bản khi chạy lại workflow cho cùng commit. Khi tạo repository, đưa cả hai ứng dụng và Gradle Wrapper JAR vào cùng repo để workflow ở thư mục gốc dùng được.

### GitHub Variables và Secrets

| Loại | Tên | Giá trị mẫu và cách dùng |
| --- | --- | --- |
| Variable | `DEPLOY_ENABLED` | `false` hoặc để trống khi chưa triển khai |
| Variable | `DEPLOY_PATH` | `/opt/restaurant-booking`, thư mục trên VPS mà tài khoản deploy có quyền ghi |
| Variable | `SSH_HOST` | DNS hoặc IPv4 của VPS, ví dụ `203.0.113.10` |
| Variable | `SSH_PORT` | `22` nếu dùng cổng mặc định |
| Variable | `SSH_USER` | `deploy`, tài khoản có quyền chạy Docker Compose trên VPS |
| Secret | `SSH_PRIVATE_KEY` | Private key dành riêng cho deploy. Đặt public key tương ứng trong `authorized_keys` |
| Secret | `SSH_KNOWN_HOSTS` | Dòng `known_hosts` chứa host key đã đối chiếu fingerprint qua console của nhà cung cấp VPS. Dùng dạng `[host]:port` cho cổng khác 22 |
| Secret tự động | `GITHUB_TOKEN` | Workflow dùng token của GitHub Actions để push image với quyền `packages: write` |

Chuẩn bị VPS Linux `amd64` có Docker, plugin Docker Compose, Bash, `flock` và `curl`. Đặt `.env` tại `$DEPLOY_PATH/.env`, giới hạn quyền đọc cho tài khoản deploy và điền `APP_DOMAIN=booking.example.com` bằng tên miền thật, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` và `MYSQL_ROOT_PASSWORD`. Workflow ghi hai image reference vào file riêng của từng lần triển khai. Với image GHCR private, chạy `docker login ghcr.io` trên VPS bằng tài khoản deploy và token `read:packages` có quyền đọc cả hai package.

| DNS | Tên mẫu | Giá trị |
| --- | --- | --- |
| `A` | `booking` | IPv4 công khai của VPS |
| `AAAA` | `booking` | IPv6 công khai nếu VPS phục vụ IPv6 |

Mở TCP 80 và 443 để Caddy cấp chứng chỉ cho domain, cùng cổng SSH đã cấu hình. Chỉ container `caddy` công bố cổng ứng dụng (`80`/`443`), chuyển `/api` cùng `/api/*` đến `backend:8080` và phần còn lại đến `frontend:80` (Nginx static SPA). MySQL và dữ liệu chứng chỉ Caddy dùng named volume. Thay mật khẩu trong `.env` sau khi volume MySQL đã khởi tạo cần đi kèm đổi mật khẩu trong MySQL. Sao lưu hằng ngày dùng `scripts/backup-db.sh`.

### Kiểm tra triển khai và quay lui

Sau khi pull image, script dùng Compose chờ MySQL và backend healthy rồi kiểm tra cả `/api/health` lẫn trang chủ qua HTTPS trên chính VPS. Mỗi lần triển khai có Compose file và cặp image riêng trong `$DEPLOY_PATH/releases/`. Symlink `$DEPLOY_PATH/current` trỏ tới bản đã qua kiểm tra. Nếu bản mới lỗi, script khởi động lại bản trước, kiểm tra lại HTTPS và báo job thất bại. Nếu lỗi ở lần deploy đầu tiên, script dừng hai container ứng dụng. MySQL tiếp tục dùng volume hiện có trong cả hai trường hợp.

Để quay về bản cũ thủ công, chọn một thư mục release đã thành công và chạy bằng tài khoản deploy. Script đọc cặp image của release đó, kiểm tra HTTPS rồi cập nhật `current`.

```sh
cd /opt/restaurant-booking
release="$PWD/releases/<sha>-<run-id>-<attempt>"
bash "$release/scripts/deploy.sh" "$PWD" "$release"
```

Giữ image và thư mục của bản đang chạy và bản trước để có thể quay lui. Quay lui image giữ nguyên dữ liệu và phiên bản schema MySQL do Flyway đã áp dụng. Phục hồi dữ liệu và tương thích schema giữa các phiên bản cần được diễn tập ở nhiệm vụ triển khai.
