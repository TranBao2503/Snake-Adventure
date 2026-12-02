# Snake Adventure — Backend

Backend Node.js + Express cho Snake Adventure, đăng ký/đăng nhập bằng tên và mật khẩu, lưu tài khoản và thành tích vào MySQL. Demo trong `demo/classic` tích hợp cùng API và kho lưu trữ với backend, có hai chế độ Classic/The Hunt và lựa chọn chơi khách.

## Demo Classic / The Hunt và chọn người chơi

Mở `demo/classic/index.html` bằng trình duyệt để chơi khách. Để đăng nhập và lưu điểm, cấu hình MySQL theo hướng dẫn bên dưới, chạy `node demo/classic/server.mjs` từ thư mục gốc rồi truy cập `http://127.0.0.1:4173`. Server demo phục vụ cả giao diện lẫn API, không cần chạy thêm cổng 3000. Xem [hướng dẫn demo dành cho FE](demo/classic/README.md).

Classic có tường bao, tăng trưởng, va chạm và chơi lại. [The Hunt](demo/hunt/README.md) hiện có 2 màn đã cấu hình: tổng 20 chuột; sau đó tổng 5 chuột + 15 ếch. Mồi xuất hiện từng đợt ngẫu nhiên 1–2 con, ăn hết đợt mới sinh thêm cho đủ chỉ tiêu màn. Rắn Hunt giữ nguyên chiều dài 7 đốt theo bản FE, được engine khởi tạo trước khi sinh mồi; bắt đủ mồi mới mở cổng, vào cổng mới qua màn. Mỗi màn có 1.000 điểm thời gian, giữ nguyên trong 60 giây đầu, rồi trừ 10 điểm/giây đến 0. Chuột 100 điểm, ếch 150 điểm. Người chơi có tên đã lưu được điểm Hunt qua API; khách không được lưu.

## Trạng thái hiện tại

- Đăng ký chỉ cần **username và password**, không cần email hay xác nhận mật khẩu. Tạo tài khoản thành công sẽ đăng nhập ngay bằng cookie `HttpOnly`. Có thể đăng nhập lại để xem lịch sử/kỷ lục và lưu điểm vào tài khoản.
- Khách được chơi và đọc bảng xếp hạng nhưng không được lưu điểm. API lấy chủ sở hữu điểm từ phiên đăng nhập, không tin `userId` do client gửi.
- Server mặc định chọn MySQL, dùng `backend/.env` cả khi mở demo. Tài khoản, phiên và thành tích tồn tại sau khi khởi động lại khi dùng MySQL. Nếu kết nối hoặc schema sai, server dừng với thông báo cụ thể, không tự chuyển sang RAM. `STORAGE_DRIVER=memory` chỉ dành cho thử nghiệm tạm, mất dữ liệu khi restart.
- API chỉ nhập tên cũ `/auth/player` đã ngừng, trả `410 PASSWORD_REQUIRED`. Hồ sơ cũ có `password_hash = NULL` và phiên của chúng không được đăng nhập/lưu điểm. Dữ liệu được giữ nguyên, không tự nhận quyền sở hữu bằng cách đặt mật khẩu mới cho một bí danh công khai.
- Luật Hunt trong `shared/hunt-rules.js` được backend và trình duyệt dùng chung. Chuột đi 1 ô mỗi 1.250 ms; ếch nhảy đúng 2 ô mỗi 3.000 ms. Mồi đi ngẫu nhiên khi ở xa rắn, ưu tiên né khi đầu rắn trong phạm vi 5 ô Manhattan và ưu tiên quay vào trong khi sát biên mà rắn ở xa. Mọi đường đi đều tránh tường, thân rắn và mồi khác; chỉ đứng chờ khi không có bước hợp lệ.
- Hunt đã bật lưu điểm; điểm thời gian không âm, hết điểm không gây thua. Classic vẫn giữ `pointsPerFood: null` và trả `409 SCORING_NOT_CONFIGURED` khi lưu. Lịch sử và bảng xếp hạng ban đầu rỗng.
- Các hệ số trong `backend/test/helpers.js` chỉ là fixture kiểm thử, **không phải thông số của game**.

## Chạy backend

Yêu cầu Node.js 24 trở lên. Chạy lệnh tại thư mục `backend`:

```powershell
cd backend
pnpm install --frozen-lockfile
Copy-Item .env.example .env
# Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME in .env.
pnpm db:init
pnpm db:check
pnpm dev
```

Nếu dùng npm, có thể chạy `npm install`, `npm run dev`, `npm test`, `npm run check`. Lockfile đã cung cấp thuộc pnpm; dùng pnpm để cài đúng dependency đã kiểm thử.

Sau khi dependency đã cài, có thể chạy trực tiếp mà không cần lệnh npm/pnpm:

```powershell
node --env-file-if-exists=.env src/server.js
node scripts/check.js
node --test test/api.test.js test/scoring.test.js test/environment.test.js test/player.test.js test/hunt-rules.test.js
```

API mặc định: `http://127.0.0.1:3000/api/v1`. Server không phục vụ trang web. Kiểm tra hoạt động bằng:

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/v1/health
```

### MySQL và lưu điểm thật

Yêu cầu **MySQL 8.0.19+** đang chạy. `pnpm db:init` tạo database theo `DB_NAME` và các bảng còn thiếu từ [schema.sql](backend/database/schema.sql); không DROP bảng, xóa điểm hay sửa cấu trúc bảng đã có. Tài khoản MySQL dùng để khởi tạo cần quyền tạo database/bảng. Nếu dùng schema riêng đã có, đối chiếu cấu trúc trước khi chạy; script này không thay thế migration cho schema khác.

Sau khi cấu hình, `pnpm demo` tại `backend` hoặc `node demo/classic/server.mjs` tại thư mục gốc mở game với MySQL. `/api/v1/health` phải trả `storage: "mysql"`, `databaseConnected: true`. Lưu lượt hợp lệ sẽ ghi `score_runs`, chi tiết màn Hunt vào `run_level_results` và cập nhật `personal_records` trong cùng transaction. Chỉ kỷ lục đủ cao mới xuất hiện trong Top 10, nhưng các lượt hợp lệ vẫn được lưu lịch sử.

Để thử giao diện không cần MySQL, đặt `$env:STORAGE_DRIVER='memory'` rồi chạy demo. Đây là chế độ RAM tạm thời, không phải lưu database. Xóa biến môi trường này trước khi quay lại MySQL. Mở `index.html` trực tiếp chỉ hỗ trợ chơi khách.

`pnpm-workspace.yaml` cấu hình sao chép dependency để dùng được trên ổ exFAT không hỗ trợ symlink.

## Cấu hình môi trường

Sao chép `backend/.env.example` thành `backend/.env`. Không đưa `.env` vào Git.

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe |
| `STORAGE_DRIVER` | `mysql` | `mysql` để lưu bền vững; `memory` chỉ để thử tạm |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3306` | Máy chủ và cổng MySQL |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Theo `.env` | Thông tin database; `DB_NAME` bắt buộc khi dùng MySQL |
| `DB_POOL_SIZE` | `10` | Số kết nối tối đa trong pool |
| `PORT` | `3000` | Cổng API |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origin FE được phép, phân cách bằng dấu phẩy, không có path hoặc dấu `/` cuối |
| `SESSION_TTL_SECONDS` | `604800` | Thời hạn phiên, mặc định 7 ngày |
| `COOKIE_SECURE` | `false` | Chỉ cho gửi cookie qua HTTPS khi bật |
| `COOKIE_SAME_SITE` | `lax` | `lax`, `strict` hoặc `none`; `none` bắt buộc `COOKIE_SECURE=true` |
| `AUTH_RATE_LIMIT_MAX` | `20` | Tổng yêu cầu đăng ký/đăng nhập tối đa mỗi IP trong một cửa sổ |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `900` | Cửa sổ giới hạn yêu cầu xác thực |

Thêm origin thực tế của FE vào `ALLOWED_ORIGINS`. Frontend nên dùng cùng hostname với backend: cùng `localhost` hoặc cùng `127.0.0.1`, tránh trộn hai hostname vì cookie SameSite. Origin `null`, trang mở bằng `file://` và origin không được phép sẽ bị từ chối.

Nếu FE và API khác site trên HTTPS, cấu hình `COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true` và origin FE cụ thể. Chính sách chặn cookie bên thứ ba của trình duyệt vẫn có thể ảnh hưởng; có thể dùng reverse proxy để đưa API về cùng origin FE.

## Kiến trúc

```text
README.md
shared/
  hunt-rules.js                # Approved Hunt configuration for browser and backend
backend/
  src/
    app.js                     # Application factory and dependency injection
    server.js                  # Server startup and shutdown
    config/
      environment.js           # Validated environment settings
      game-rules.js            # Shared Hunt rules; undecided Classic coefficient
    core/
      errors.js                # API error types
      validation.js            # Request validation
      passwords.js             # Password hashing and verification
    http/
      middleware.js            # CORS, cookies, rate limits, error responses
      routes.js                # HTTP endpoints
    modules/
      auth/service.js          # Account and session business logic
      scores/service.js        # Score calculation, records, history, ranking
    repositories/memory.js     # Temporary repository adapters for tests
    repositories/mysql.js      # Persistent accounts, sessions, scores and transactions
    repositories/storage.js    # Shared storage selection and readiness checks
  database/schema.sql          # MySQL tables, indexes and foreign keys
  scripts/check.js             # JavaScript syntax checks
  test/                        # HTTP and business-rule tests
  docs/repositories.md         # Adapter contract for the database owner
```

Luồng backend: **HTTP route → kiểm tra đầu vào/xác thực → service → repository → MySQL → phản hồi JSON**. Service không phụ thuộc database cụ thể; adapter MySQL tuân theo [repository contract](backend/docs/repositories.md). Factory `createApp({ repositories })` vẫn cho phép kiểm thử bằng bộ nhớ.

Frontend tự xử lý di chuyển, va chạm, AI con mồi, tạm dừng và cổng. Backend không điều khiển rắn và không nhận request mỗi tick.

## Quy ước API dành cho FE

- Base URL: `http://127.0.0.1:3000/api/v1`.
- Response thành công: `{ "data": ... }`.
- Response lỗi: `{ "error": { "code", "message", "details"?, "requestId" } }`.
- Mọi POST cần `Content-Type: application/json` và JSON body. Logout gửi `{}`.
- Giới hạn JSON body: 64 KB. Trường không nằm trong contract bị từ chối.
- Ngày giờ dùng ISO 8601 UTC; thời lượng dùng millisecond.
- Chế độ gửi qua API là `classic` hoặc `hunt`; tên hiển thị có thể là “The Hunt”.
- User ID luôn lấy từ phiên đăng nhập; FE không gửi `userId` để lưu điểm.
- Gửi `credentials: 'include'` trong fetch. Backend đặt cookie `snake_session` có `HttpOnly`; FE không đọc token bằng JavaScript và không cần lưu token vào localStorage.
- Dùng `POST /auth/register` hoặc `POST /auth/login` với `{ username, password }`. Khi chọn khách, gọi `POST /auth/guest` với `{}` kể cả trước đó chưa đăng nhập.
- Khách được chơi và đọc bảng xếp hạng. Khách không được gọi API lưu điểm, đọc kỷ lục hoặc lịch sử cá nhân; server trả 401 cho các thao tác đó.

Ví dụ gọi từ FE, chỉ là đoạn hướng dẫn tích hợp:

```javascript
const API_BASE = 'http://127.0.0.1:3000/api/v1';

async function callApi(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error.message);
    error.code = payload.error.code;
    error.details = payload.error.details;
    error.requestId = payload.error.requestId;
    throw error;
  }
  return payload.data;
}

const account = await callApi('/auth/register', {
  method: 'POST',
  body: { username: 'Bao_Snake', password: 'a long snake passphrase' },
});
const session = await callApi('/auth/me');
const guest = await callApi('/auth/guest', { method: 'POST', body: {} });
```

## Danh sách endpoint

Các đường dẫn dưới đây nằm sau `/api/v1`:

| Method | Endpoint | Đăng nhập | Thành công |
| --- | --- | --- | --- |
| GET | `/health` | Không | 200, trạng thái server và loại lưu trữ |
| GET | `/game-config` | Không | 200, luật và trạng thái cấu hình điểm |
| POST | `/auth/player` | Không | Đã ngừng: 410 `PASSWORD_REQUIRED` |
| POST | `/auth/guest` | Không | 200, chuyển sang khách và thu hồi phiên cũ |
| POST | `/auth/register` | Không | 201, tài khoản mới, đăng nhập ngay và Set-Cookie |
| POST | `/auth/login` | Không | 200, thông tin tài khoản, hạn phiên và Set-Cookie |
| GET | `/auth/me` | Có | 200, tài khoản và hạn phiên |
| POST | `/auth/logout` | Có | 200, xóa phiên và cookie |
| POST | `/scores` | Có | 201 khi lưu mới, 200 khi gửi lại cùng kết quả |
| GET | `/me/records` | Có | 200, kỷ lục từng chế độ |
| GET | `/me/scores` | Có | 200, lịch sử phân trang |
| GET | `/leaderboard` | Không | 200, bảng xếp hạng theo chế độ |

### Đăng ký, đăng nhập và chơi khách

Đăng ký: `POST /auth/register`. Đăng nhập: `POST /auth/login`. Cả hai chỉ cần:

```json
{ "username": "Bao_Snake", "password": "a long snake passphrase" }
```

- Username dài 3–30 ký tự, gồm chữ ASCII, số hoặc `_`, bỏ khoảng trắng hai đầu và không phân biệt hoa/thường khi tìm hoặc kiểm tra trùng tên.
- Mật khẩu tài khoản mới dài **15–128 ký tự**, hỗ trợ Unicode và dấu cách, không tự trim hoặc yêu cầu tổ hợp hoa/thường/số. Khi đăng nhập vẫn chấp nhận mật khẩu tài khoản cũ ngắn hơn để giữ tương thích.
- Không cần email hoặc `confirmPassword`. Client cũ gửi `confirmPassword` vẫn được chấp nhận nếu trùng mật khẩu.
- Mật khẩu được băm bằng scrypt với salt ngẫu nhiên, N=65536, r=8, p=2. Hash lưu cả tham số; hash cũ vẫn xác minh được. API không trả hash hay mật khẩu.
- Mặc định tối đa 20 yêu cầu đăng ký/đăng nhập mỗi IP trong 15 phút. Vượt giới hạn trả 429 và `Retry-After`. Sai tên hoặc mật khẩu cùng trả `401 INVALID_CREDENTIALS`.

Đăng ký trả 201 và đăng nhập ngay. Đăng nhập trả 200. Cả hai đặt cookie `HttpOnly` và trả:

```text
data: { user: { id, username, createdAt }, expiresAt: <ISO UTC>, canSaveScores: true }
```

`GET /auth/me` khôi phục phiên sau khi tải lại trang, trả cùng thông tin. FE dùng `credentials: 'include'` và không lưu token/mật khẩu vào localStorage. Tên và mật khẩu không nằm trên URL. Khi triển khai thực tế cần HTTPS và `COOKIE_SECURE=true`.

**Chơi khách:** `POST /auth/guest` với `{}` trả `{ data: { user: null, canSaveScores: false } }`, thu hồi phiên cũ và xóa cookie. Khách được chơi và đọc bảng điểm nhưng gọi `/scores`, `/me/scores` hoặc `/me/records` sẽ bị từ chối bằng 401. Logout dùng `POST /auth/logout` với `{}`.

**Lưu điểm:** tài khoản đăng nhập gửi kết quả tới `/scores` theo contract bên dưới; backend tự tính điểm và lấy user ID từ cookie. Với MySQL, lượt hợp lệ được lưu bền vững vào lịch sử và cập nhật kỷ lục cá nhân. Phản hồi có `leaderboard: { limit: 10, qualified, rank }`: chỉ kỷ lục đủ cao mới vào Top 10.

Hunt đã được cấu hình điểm. Classic vẫn trả `409 SCORING_NOT_CONFIGURED` vì hệ số chưa chốt; đăng nhập không bỏ qua điều kiện này.

Luồng FE: **đăng ký/đăng nhập hoặc khách → chọn chế độ → chơi → kết thúc → chỉ gửi lưu nếu có phiên hợp lệ → hiển thị trạng thái lưu/Top 10**. Đổi tài khoản phải bắt đầu lượt mới. Mỗi lượt giữ nguyên user ID và phiên bản luật đã chụp lúc bắt đầu.

**Chuyển đổi từ bản cũ:** `/auth/player` trả `410 PASSWORD_REQUIRED` và không tạo phiên. Phiên của hồ sơ chỉ có tên không còn được lưu điểm. Hồ sơ/điểm cũ giữ nguyên; người chơi chọn tên mới để đăng ký. Không tự gán mật khẩu cho tên cũ vì không có thông tin chứng minh chủ sở hữu. Tài khoản đã có mật khẩu vẫn đăng nhập bình thường.

### Cấu hình game

`GET /game-config` trả luật hiện tại. Ví dụ rút gọn các trường chính (API còn có mô tả, màu sắc, hành vi và tốc độ con mồi):

```json
{
  "data": {
    "version": "hunt-v2",
    "classic": { "pointsPerFood": null },
    "hunt": {
      "snakeLengthPolicy": "fixed",
      "initialSnakeLength": 7,
      "completionCondition": "all_prey_caught_then_enter_portal",
      "timeGraceSeconds": 60,
      "timePenaltyRounding": "whole_seconds",
      "timeScoreFloor": 0,
      "timeBonusMax": 1000,
      "timePenaltyPerSecond": 10,
      "preySpawning": { "minPerWave": 1, "maxPerWave": 2, "refillCondition": "wave_cleared" },
      "preyMovement": { "fleeRadius": 5, "fleeWeight": 4, "edgeMargin": 2, "inwardWeight": 3 },
      "preyCatalog": [
        { "id": "mouse", "points": 100, "behavior": "wander_flee", "moveIntervalMs": 1250, "moveDistance": 1 },
        { "id": "frog", "points": 150, "behavior": "wander_flee", "moveIntervalMs": 3000, "moveDistance": 2 }
      ],
      "levels": [
        { "id": "hunt-meadow", "preyCounts": { "mouse": 20 }, "timeBonusMax": 1000, "timePenaltyPerSecond": 10 },
        { "id": "hunt-pond", "preyCounts": { "mouse": 5, "frog": 15 }, "timeBonusMax": 1000, "timePenaltyPerSecond": 10 }
      ]
    },
    "scoringConfigured": { "classic": false, "hunt": true }
  }
}
```

FE giữ `version` từ lúc bắt đầu lượt chơi và gửi lại bằng `rulesVersion` khi lưu. Nếu `scoringConfigured[mode]` là false, có thể hiển thị “Điểm số chưa được cấu hình” và vô hiệu hóa nút lưu thành tích của chế độ đó. Backend vẫn kiểm tra trạng thái này.

`preyCounts` là tổng chỉ tiêu cả màn. FE chỉ sinh 1–2 con theo `preySpawning`, chọn loại ngẫu nhiên theo số lượng còn thiếu; khi bắt hết đợt mới sinh đợt tiếp theo. Đợt cuối có thể chỉ còn 1 con. Mồi mới bắt đầu đếm nhịp di chuyển từ lúc xuất hiện, không lấy mốc bắt đầu màn. Xem [chi tiết AI và sinh mồi](demo/hunt/README.md) để dùng đúng `preyMovement`.

`initialSnakeLength` là chiều dài rắn Hunt ở đầu mỗi màn và khi chơi lại. Engine tạo đủ thân rắn trước khi chọn ô sinh mồi; giao diện không nối thêm đốt sau khi engine đã chuẩn bị màn. Demo dùng sprite `Frog.png` và `Mouse.png` từ nhánh FE, xoay theo hướng di chuyển; khi ảnh chưa tải xong thì vẽ hình dự phòng.

### Lưu thành tích Classic

```json
{
  "runId": "550e8400-e29b-41d4-a716-446655440000",
  "mode": "classic",
  "rulesVersion": "hunt-v2",
  "foodEaten": 12,
  "activeDurationMs": 85000,
  "endReason": "collision"
}
```

`runId` là UUID mới cho mỗi lượt, FE có thể tạo bằng `crypto.randomUUID()`. Chơi lại thì tạo UUID mới; gửi lại do lỗi mạng thì giữ UUID và toàn bộ kết quả cũ. Các số lượng và thời lượng là số nguyên không âm. `endReason` Classic: `collision`, `board_filled`, `quit`.

Khi hệ số đã chốt, backend tính `foodEaten × pointsPerFood`; không nhận tổng điểm do FE tự khai. Hiện tại request hợp lệ trả 409 vì hệ số chưa cấu hình.

### Lưu thành tích The Hunt

Ví dụ lưu lượt đã qua màn 1, sau đó va chạm khi đang chơi màn 2:

```json
{
  "runId": "550e8400-e29b-41d4-a716-446655440001",
  "mode": "hunt",
  "rulesVersion": "hunt-v2",
  "activeDurationMs": 100000,
  "endReason": "collision",
  "levelResults": [
    {
      "levelId": "hunt-meadow",
      "activeDurationMs": 75000,
      "enteredPortal": true,
      "preyCaught": { "mouse": 20 }
    }
  ]
}
```

Luật đã xác định:

1. Rắn không tăng chiều dài trong The Hunt.
2. Màn 1 có tổng 20 chuột; màn 2 có tổng 5 chuột và 15 ếch. Mỗi đợt chỉ có 1–2 con, bắt hết đợt mới sinh thêm theo số lượng còn thiếu. Điểm mồi lần lượt là 2.000 và 2.750, không phụ thuộc vị trí ngẫu nhiên.
3. Ăn hết mồi chỉ mở cổng. Chỉ khi đi vào cổng mới kết thúc màn và dừng thời gian.
4. `levelResults` chỉ chứa các màn **đã ăn hết mồi và đã vào cổng**, theo đúng thứ tự cấu hình, không lặp hoặc bỏ qua màn. Màn đang dở không đóng góp điểm vào tổng lưu.
5. `preyCaught` phải khớp chính xác danh sách và số lượng mồi của màn.
6. `activeDurationMs` của mỗi màn tính từ bắt đầu màn đến vào cổng, **bao gồm thời gian tìm đường tới cổng**, không tính thời gian pause, màn giới thiệu hoặc màn kết quả.
7. Thời lượng cả lượt phải lớn hơn hoặc bằng tổng thời lượng các màn hoàn thành; có thể bao gồm thời gian chơi của màn cuối đang dở.
8. Mỗi màn bắt đầu với 1.000 điểm thời gian. 60 giây đầu giữ nguyên; sau đó trừ 10 điểm mỗi giây hoàn chỉnh. Sang màn mới, đồng hồ và điểm thời gian được đặt lại như nhau.
9. Tại 60.000–60.999 ms vẫn còn 1.000 điểm; tại 61.000 ms còn 990; từ 160.000 ms còn 0. Điểm thời gian không âm và hết điểm không làm thua.
10. Chuột đi 1 ô mỗi 1,25 giây; ếch nhảy 2 ô mỗi 3 giây. Cả hai đi ngẫu nhiên và ưu tiên né rắn khi ở gần; ở sát biên và xa rắn thì ưu tiên quay vào trong. Đường đi và ô đáp không được trùng tường/thân/mồi khác. Ăn hết mồi nhưng va chạm trước khi vào cổng vẫn thua màn đó.

Công thức Hunt hiện tại:

```text
foodScore = sum(preyCount[type] * preyPoints[type])
penaltySeconds = floor(max(0, activeDurationMs - 60000) / 1000)
rawTimeScore = 1000 - penaltySeconds * 10
timeScore = max(0, rawTimeScore)
levelScore = foodScore + timeScore
runScore = sum(score of each completed level)
```

Tổng tối đa màn 1 là 3.000, màn 2 là 3.750, cả hai màn là **6.750 điểm**. Điểm chỉ chốt khi vào cổng; thời gian tìm đường đến cổng vẫn làm giảm thưởng khi đã quá 60 giây.

`endReason` Hunt: `collision`, `completed`, `quit`. `completed` nghĩa là đã qua cổng của **mọi màn hiện có trong cấu hình**. Backend không chấp nhận kết quả chứa tất cả màn nhưng khai kết thúc bằng collision/quit.

Không gửi `score`, `userId`, `foodScore` hoặc `timeScore` trong request. Backend tự tính điểm từ cấu hình và kết quả gửi lên. Việc kiểm tra này **chưa chứng minh lượt chơi là thật**: backend chưa chạy lại lịch sử thao tác hoặc mô phỏng gameplay để chống sửa số liệu client.

Sau khi được cấu hình, phản hồi lưu thành tích có dạng:

```text
data: {
  saved: true,
  duplicate: false,
  isNewRecord: true,
  personalBest: <calculated score>,
  leaderboard: { limit: 10, qualified: <boolean>, rank: <1-10 or null> },
  run: {
    id, runId, mode, rulesVersion, activeDurationMs, endReason,
    foodEaten?, score, scoreBreakdown: { foodScore, timeScore },
    levelResults: [{ levelId, activeDurationMs, enteredPortal, preyCaught, foodScore, timeScore, score }],
    createdAt
  }
}
```

Gửi lại cùng UUID và kết quả: 200, `duplicate: true`, giữ nguyên lượt đã lưu. Cùng UUID nhưng đổi kết quả: `409 RUN_ID_CONFLICT`. `isNewRecord` là false khi gửi lại, khi điểm thấp hơn hoặc bằng kỷ lục.

### Kỷ lục, lịch sử và bảng xếp hạng

`GET /me/records` trả:

```json
{ "data": { "classic": null, "hunt": null } }
```

Nếu có kỷ lục, giá trị tương ứng là `{ "mode", "score", "runId", "achievedAt" }`.

`GET /me/scores?mode=hunt&page=1&pageSize=20`: `mode` có thể bỏ để xem cả hai chế độ. `page` mặc định 1, `pageSize` mặc định 20 và tối đa 100. Response:

```json
{
  "data": {
    "items": [],
    "pagination": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }
  }
}
```

Lịch sử chỉ thuộc tài khoản đang đăng nhập, sắp xếp mới nhất trước. Mỗi item có cấu trúc `run` như phản hồi lưu thành tích.

`GET /leaderboard?mode=classic&limit=10`: `mode` bắt buộc; `limit` mặc định 10, từ 1–100. Response:

```json
{ "data": { "mode": "classic", "items": [] } }
```

Mỗi item có `{ "rank", "username", "score", "achievedAt" }`. Mỗi người xuất hiện một lần trong từng chế độ. Điểm giảm dần; bằng điểm thì ưu tiên kỷ lục đạt trước; nếu cùng thời điểm dùng user ID để ổn định thứ tự. `rank` là vị trí liên tiếp 1, 2, 3.

### Các lỗi FE cần xử lý

| HTTP | Code | Cách xử lý |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Hiển thị lỗi trường từ `details` |
| 400 | `INVALID_JSON` | Kiểm tra JSON body |
| 401 | `INVALID_CREDENTIALS` | Báo thông tin đăng nhập không đúng |
| 401 | `UNAUTHENTICATED` | Chuyển về guest hoặc yêu cầu đăng nhập |
| 403 | `ORIGIN_NOT_ALLOWED` | Kiểm tra origin FE và cấu hình backend |
| 404 | `NOT_FOUND` | Kiểm tra endpoint |
| 409 | `USERNAME_TAKEN` | Yêu cầu chọn username khác |
| 410 | `PASSWORD_REQUIRED` | Luồng chỉ nhập tên đã ngừng; chuyển sang đăng ký/đăng nhập |
| 409 | `SCORING_NOT_CONFIGURED` | Hệ số/màn chưa chốt, không báo lưu điểm thành công |
| 409 | `RULES_VERSION_MISMATCH` | Tải cấu hình mới trước lượt chơi mới; không gán phiên bản mới vào kết quả cũ |
| 409 | `RUN_ID_CONFLICT` | Giữ nguyên nội dung khi retry; lượt mới phải có UUID mới |
| 413 | `PAYLOAD_TOO_LARGE` | Giảm kích thước request dưới 64 KB |
| 415 | `JSON_REQUIRED` / `UNSUPPORTED_ENCODING` | Gửi UTF-8 JSON với Content-Type phù hợp |
| 429 | `RATE_LIMITED` | Chờ số giây trong header `Retry-After` |
| 500 | `INTERNAL_ERROR` | Ghi nhận `requestId` để đối chiếu lỗi backend |

Ví dụ lỗi:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "field": "password", "message": "Must be a string containing 15 to 128 characters." }],
    "requestId": "generated-request-id"
  }
}
```

## Kiểm thử

`pnpm test` tại `backend` kiểm thử đăng ký bằng hai trường, mật khẩu, tên trùng và đăng ký đồng thời, cookie/phiên, thu hồi quyền tên cũ, khách, phân quyền điểm, rate limit, lưu trùng, kỷ lục và Hunt. Các ca MySQL tự bỏ qua khi chưa cấu hình database test.

Chạy tất cả kiểm thử HTTP, client phiên và engine tại thư mục gốc:

```powershell
node --test --test-concurrency=2 backend/test/*.test.js demo/classic/*.test.mjs demo/hunt/engine.test.mjs
```

`pnpm check` kiểm tra cú pháp. Để chạy `backend/test/mysql.test.js`, cấu hình một database **riêng có hậu tố `_test`**, khởi tạo schema bằng `pnpm db:init`, rồi chạy file test. Bộ test tích hợp **xóa dữ liệu trong database test** trước mỗi ca; không dùng database chứa điểm thật.

## Những quyết định còn chờ

- Hệ số điểm Classic.
- Các màn mở rộng sau hai màn Hunt hiện có; hai màn đầu và hệ số của chúng đã được chốt.

## Tài liệu kỹ thuật tham khảo

- [Express API](https://expressjs.com/en/5x/api/)
- [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Node.js Crypto](https://nodejs.org/api/crypto.html)
- [Node.js Test Runner](https://nodejs.org/api/test.html)
- [pnpm settings](https://pnpm.io/settings)
