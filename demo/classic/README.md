# Snake Adventure — Classic & The Hunt demo

Demo có đăng ký/đăng nhập bằng tên và mật khẩu, hoặc chơi khách. Giữ nguyên sprite và gameplay Classic/The Hunt.

## Mở demo

1. Tại `backend`, chạy `pnpm install --frozen-lockfile`, sao chép `.env.example` thành `.env` và điền thông tin MySQL 8.0.19+.
2. Chạy `pnpm db:init`, sau đó `pnpm db:check`.
3. Chạy `pnpm demo` tại `backend`, hoặc `node demo/classic/server.mjs` tại thư mục gốc.
4. Mở `http://127.0.0.1:4173`. Dừng bằng Ctrl+C; dùng `DEMO_PORT` để đổi cổng.

Demo đọc `backend/.env` và dùng cùng adapter MySQL với API độc lập. Tài khoản/điểm không mất sau restart khi dùng MySQL. Cookie demo là `snake_demo_session`, khác cookie `snake_session` của API độc lập. Demo phục vụ cả giao diện lẫn API, không cần thêm cổng 3000.

Chỉ thử tạm không cần MySQL: đặt `$env:STORAGE_DRIVER='memory'` rồi chạy demo; dữ liệu RAM mất sau restart. Mở `index.html` trực tiếp vẫn chơi khách được mà không gọi API.

## Tài khoản và chế độ

- Chọn **Đăng nhập** hoặc **Tạo tài khoản**. Chỉ có tên đăng nhập và mật khẩu; tạo xong đăng nhập ngay.
- Tên dài 3–30 ký tự A–Z, a–z, số hoặc `_`. Mật khẩu mới dài 15–128 ký tự, hỗ trợ Unicode và dấu cách.
- Phiên còn hạn sau khi tải lại trang sẽ có nút **Chơi với tài khoản ...**; không cần nhập lại mật khẩu.
- **Chơi với tư cách khách** thu hồi phiên cũ khi có kết nối và không gửi request lưu điểm.
- Chọn Classic/The Hunt trước khi vào sân. **Tài khoản / chế độ** tạm dừng game; đổi tài khoản hoặc chế độ sẽ bắt đầu lượt mới, không chuyển điểm của lượt cũ.
- Mật khẩu chỉ dùng trong request JSON và được xóa khỏi ô nhập sau khi gửi, không lưu vào localStorage.
- API `/auth/player` chỉ nhập tên đã ngừng. Hồ sơ tên cũ không tự trở thành tài khoản có mật khẩu; chọn tên mới để đăng ký.

## Luật Classic

- Bàn 24 × 24 ô. Một hàng tường bao quanh, phần sân chơi bên trong là 22 × 22 ô.
- Rắn ban đầu dài 3 đốt, đi sang phải, tốc độ cố định 8 ô/giây.
- Mồi đầu tiên ở phía trước để dễ thử tăng trưởng. Ăn mồi tăng 1 đốt; các mồi sau sinh ngẫu nhiên trong ô trống.
- Chạm tường hoặc thân rắn: Game Over. Đi vào ô đuôi đang rời đi vẫn hợp lệ.
- Không quay ngược 180°. Hàng đợi giữ tối đa 2 lần đổi hướng.
- Phủ kín sân: hoàn thành.
- Chuyển tab hoặc mất focus cửa sổ: tự tạm dừng, người chơi chủ động tiếp tục.
- Các thông số trên phục vụ demo, chưa phải cấu hình Classic chính thức.

Điều khiển: mũi tên/WASD hoặc các nút hướng. Space/P/Esc để tạm dừng và tiếp tục. Có nút Chơi lại. Các phím điều khiển không can thiệp khi đang nhập tên.

## The Hunt

Xem [luật và cấu trúc The Hunt](../hunt/README.md). Màn 1: tổng 20 chuột. Màn 2: tổng 5 chuột + 15 ếch. Mỗi đợt sinh ngẫu nhiên 1–2 con, bắt hết đợt mới xuất hiện thêm cho đủ chỉ tiêu. Chuột đi 1 ô mỗi 1,25 giây; ếch nhảy 2 ô mỗi 3 giây. Mồi đi ngẫu nhiên khi ở xa rắn, ưu tiên né khi đầu rắn trong phạm vi 5 ô Manhattan và ưu tiên quay vào trong khi ở sát biên mà rắn ở xa. Mồi không đi xuyên tường/thân.

Rắn Hunt luôn dài 7 đốt theo cấu hình `initialSnakeLength`, kể cả ở màn giới thiệu và sau khi chơi lại. Engine tạo đủ thân trước khi sinh mồi; Classic vẫn bắt đầu với 3 đốt. Bắt hết mồi chỉ mở cổng; phải vào cổng mới hoàn thành màn và dừng giờ. Mỗi màn có 1.000 điểm thời gian, giữ nguyên trong 60 giây đầu rồi trừ 10 điểm mỗi giây hoàn chỉnh, dừng ở 0. Hết điểm thời gian vẫn được chơi tiếp. HUD hiển thị quota từng loại, điểm và thời gian vượt mốc; va chạm khi cổng đã mở vẫn thua.

## Dành cho FE

- `engine.js`: logic Classic thuần JavaScript, không phụ thuộc DOM. Namespace `ClassicSnake` có `ClassicGame` và `DIRECTIONS`.
- `game.js`: vòng lặp thời gian, Canvas, bàn phím và cập nhật giao diện.
- `player-session.js`: API đăng ký/đăng nhập/khách, khôi phục phiên, bảng xếp hạng và kiểm tra quyền lưu kết quả.
- `style.css`: giao diện đơn giản của demo.
- `server.mjs`: server demo tích hợp Backend API cùng origin; chỉ phục vụ các file demo cho phép và sprite hiện có.
- `engine.test.mjs`: kiểm thử luật bàn chơi và rắn.

Tường được xác định bằng `ClassicGame.isWall({ x, y })`: các ô có x/y bằng 0 hoặc 23 là tường. Renderer và va chạm dùng cùng quy tắc, tránh vẽ một bản đồ nhưng tính va chạm trên bản đồ khác.

Hunt đã có hệ số thật: chuột 100 điểm, ếch 150 điểm. Điểm mồi màn 1 là 2.000, màn 2 là 2.750; mỗi màn cộng thêm tối đa 1.000 điểm thời gian. Tài khoản đã đăng nhập được lưu điểm Hunt vào MySQL, khách không được lưu. Khi chủ động chọn chế độ memory, dữ liệu chỉ tồn tại trong RAM. Classic vẫn chưa có hệ số và chặn lưu bằng `SCORING_NOT_CONFIGURED`.

Kiểm thử từ thư mục gốc:

```powershell
node --test demo/classic/engine.test.mjs demo/classic/player-session.test.mjs demo/classic/server.test.mjs demo/hunt/engine.test.mjs
```
