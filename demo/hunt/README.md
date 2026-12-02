# The Hunt — hai màn và luật tính điểm

Chọn The Hunt từ `../classic/index.html`, hoặc chạy `node demo/classic/server.mjs` từ thư mục gốc và mở `http://127.0.0.1:4173`. Mở file trực tiếp vẫn chơi được bằng khách; đăng nhập/lưu điểm cần server và cấu hình MySQL theo README chính.

## Đặc trưng đã triển khai

- Rắn giữ nguyên chiều dài 7 đốt theo bản FE trong cả hai màn; bắt mồi không tăng chiều dài. Engine tạo đủ thân trước khi sinh mồi, nên mồi không thể trùng các đốt đuôi vừa thêm; chiều dài cũng đúng ngay ở màn giới thiệu và sau khi chơi lại.
- Mỗi màn có phần giới thiệu loài mồi đặc trưng trước khi đồng hồ bắt đầu chạy.
- Tổng số mồi mỗi loại được thiết kế trước. Màn bắt đầu với 1–2 con ở vị trí ngẫu nhiên trên ô trống; ăn hết đợt mới sinh thêm 1–2 con, không bổ sung khi đợt vẫn còn mồi. Loại mồi được chọn ngẫu nhiên theo số lượng còn thiếu, không vượt chỉ tiêu. Đợt cuối có thể chỉ còn 1 con.
- Chuột đi đúng 1 ô mỗi 1.250 ms. Ếch nhảy đúng 2 ô mỗi 3.000 ms. Mồi mới phải chờ đủ nhịp tính từ lúc xuất hiện. Cả hai đi ngẫu nhiên khi ở xa rắn, ưu tiên né khi ở gần và ưu tiên quay vào trong khi ở sát biên mà rắn ở xa.
- Kiểm tra cả ô trung gian và ô đáp để không trùng tường, thân hoặc mồi khác. Nếu không có bước hợp lệ thì chờ chu kỳ tiếp theo; ếch không đổi thành bước 1 ô. Khi không có hướng chạy xa hơn, mồi vẫn có thể chọn một hướng hợp lệ khác để không mắc kẹt ở góc.
- Chỉ khi đã bắt đủ tổng chỉ tiêu cả màn mới chuyển từ `hunting` sang `portal`, không tự qua màn. Ăn hết một đợt khi chưa đủ chỉ tiêu chỉ sinh đợt tiếp theo. Cổng được đặt tại ô trống có đường đi quanh thân rắn hiện tại, tìm bằng breadth-first search.
- Chỉ khi đầu rắn đi vào cổng mới ghi kết quả màn và dừng giờ. Hành trình đến cổng được tính vào thời gian màn.
- Mỗi màn bắt đầu với 1.000 điểm thời gian, giữ nguyên đến hết giây 60. Từ giây 61 trừ 10 điểm mỗi giây hoàn chỉnh, đến 0 thì dừng trừ. Hết điểm thời gian không gây Game Over; vẫn phải săn hết mồi và qua cổng.
- Tạm dừng, mất focus, chuyển tab và màn giới thiệu không làm tăng thời gian chơi.
- Màn hoàn thành hiển thị điểm mồi và điểm thời gian riêng. Tổng lượt gồm các màn đã vào cổng; màn đang dở chưa đóng góp điểm.
- Va chạm tường/thân kết thúc lượt. Có thể chơi lại toàn bộ chiến dịch.

## Cấu hình đang dùng

`shared/hunt-rules.js` ở thư mục gốc là nguồn luật dùng chung cho trình duyệt và backend:

| Màn | ID API | Mồi định trước | Điểm mồi | Thưởng thời gian tối đa | Tổng tối đa |
| --- | --- | --- | ---: | ---: | ---: |
| Đồng cỏ | `hunt-meadow` | 20 chuột | 2.000 | 1.000 | 3.000 |
| Bờ ao | `hunt-pond` | 5 chuột + 15 ếch | 2.750 | 1.000 | 3.750 |

Chuột có hệ số 100 điểm/con, ếch 150 điểm/con. Điểm ăn mồi là cố định theo quota của màn. Tổng cả hai màn tối đa 6.750 điểm. Sau này có thể thêm màn bằng cấu hình, không cần sửa số màn cố định trong engine.

```text
penaltySeconds = floor(max(0, activeDurationMs - 60000) / 1000)
timeScore = max(0, 1000 - 10 * penaltySeconds)
levelScore = foodScore + timeScore
```

Ví dụ điểm thời gian: 60 giây → 1.000; 75 giây → 850; 160 giây trở đi → 0. Đồng hồ chỉ tính lúc đang chơi, bao gồm đoạn đường từ mồi cuối cùng tới cổng. Sang màn 2, đồng hồ và thưởng thời gian được đặt lại đúng như màn 1.

`levels.js` chỉ là adapter của cấu hình chung, không giữ một bản hệ số riêng. Khi có API, giao diện ưu tiên luật từ `/api/v1/game-config`; khi mở file, dùng cùng luật từ file shared. Phiên bản cấu hình hiện tại là `hunt-v2`; các lượt cũ giữ phiên bản khác phải bắt đầu lại sau khi tải luật mới.

### Sinh mồi và chọn hướng cho FE

- `initialSnakeLength: 7`: engine đọc cấu hình chung khi tạo `HuntGame` và khởi tạo đủ thân trước khi sinh mồi ở từng màn/chơi lại. Không nối thêm thân rắn trong renderer hoặc sau `game.start()`. Classic vẫn bắt đầu với 3 đốt.
- `preySpawning`: `minPerWave: 1`, `maxPerWave: 2`, `refillCondition: 'wave_cleared'`. `preyCounts` luôn là tổng cả màn; `caught` đếm số đã bắt và `prey` chỉ chứa đợt đang hiện. Loại mồi mới được rút theo số lượng chưa bắt còn lại, giảm số lượng còn có thể sinh sau mỗi lần rút trong đợt.
- `preyCatalog[].behavior: 'wander_flee'`: mọi hướng hợp lệ đều có cơ hội được chọn. Các hướng đi ngẫu nhiên có trọng số cơ bản 1.
- `preyMovement.fleeRadius: 5`: khi khoảng cách Manhattan tới đầu rắn không quá 5 ô, hướng làm tăng khoảng cách có trọng số `fleeWeight: 4`, các hướng khác vẫn có trọng số 1.
- Khi rắn ở xa và mồi cách tường không quá `edgeMargin: 2` ô, hướng tăng khoảng cách tới tường gần nhất có trọng số `inwardWeight: 3`; các hướng khác giữ trọng số 1. Không ép mồi chạy xa rắn mãi đến rìa map.
- `lastMoveAtMs` được đặt bằng thời gian màn tại lúc mồi xuất hiện; không đặt về 0 ở mỗi đợt mới. Tạm dừng không làm mồi di chuyển hoặc sinh thêm.

## Code và tích hợp

- `../../shared/hunt-rules.js`: quota, điểm, thời gian, đợt sinh mồi, tốc độ và tham số chọn hướng chung.
- `levels.js`: adapter đưa luật dùng chung vào trình duyệt.
- `engine.js`: `HuntGame`, không phụ thuộc DOM; dùng `ClassicGame` cho di chuyển và va chạm, tách riêng mồi/cổng/thời gian/màn.
- `../classic/game.js`: vẽ bản đồ, sprite rắn, ảnh chuột/ếch từ FE xoay theo hướng di chuyển, cổng, HUD, giới thiệu và kết quả màn. Ảnh nằm trong `../classic/assets/Mouse.png` và `Frog.png`; có hình dự phòng khi ảnh chưa tải xong.
- `../classic/player-session.js`: chặn lưu cho khách; gửi kết quả bằng cookie của tài khoản đã đăng nhập.

Trạng thái: `ready → running → levelcomplete → ready`, hoặc `running → won/gameover`. `phase` tách `hunting`, `portal`, `complete`; `paused` giữ nguyên phase.

`completedLevels` giữ `levelId`, `activeDurationMs`, `enteredPortal`, `preyCaught`, `foodScore`, `timeScore`, `score`. Khi gọi API, client chỉ gửi các trường kết quả gốc, loại bỏ các trường điểm tự tính để backend tính lại. Phiên bản luật và tên người chơi được giữ từ lúc bắt đầu lượt.

Điểm Hunt đã được bật trên backend. Tài khoản đăng nhập được lưu kết quả theo các màn đã qua cổng vào MySQL; khách không được lưu thành tích. Cấu hình kho lưu trữ trong backend/.env theo README chính. Chế độ memory chỉ dùng để thử tạm. Nếu săn hết mồi nhưng va chạm trước khi vào cổng, màn đó chưa hoàn thành và không được cộng điểm.

## Kiểm thử

```powershell
node --test demo/hunt/engine.test.mjs
```

Bao gồm: sinh từng đợt 1–2 con và chỉ sinh lại khi ăn hết đợt, đợt cuối lẻ, quota 20/5+15, nhịp di chuyển tính từ lúc sinh, đi ngẫu nhiên và né rắn ở gần, thoát góc và ưu tiên quay vào trong, mô phỏng dài không dồn mồi ở rìa, chiều dài cố định, cổng có thể tiếp cận, thời gian chạy đến cổng, tạm dừng, nhịp 1,25/3 giây, ếch nhảy đủ hai ô, AI tránh ô cấm, điểm thời gian về 0 không thua, va chạm sau khi mở cổng và đối chiếu công thức với backend. `backend/test/hunt-rules.test.js` kiểm tra thêm cấu hình sinh mồi qua API và lưu điểm thực tế theo luật đã chốt.
