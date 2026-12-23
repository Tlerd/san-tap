# doan

## Chủ sân A nhìn thấy khách của chủ sân B

Đây là một app đặt sân **giả định**, không phải app nào đang chạy. API cho chủ sân có đường `GET /owner/venues/{venueId}/bookings`. Server kiểm tra người gọi đã đăng nhập và có vai trò chủ sân. Rồi nó trả mọi booking của `venueId` trên URL.

Một chủ sân tò mò đổi số 12 thành 13. Danh sách khách của cụm sân đối thủ hiện ra, gồm tên và số điện thoại. Không có lỗi, không có cảnh báo. Mọi request đều trả `200`.

:::predict
q: Đăng nhập đúng, vai trò đúng. Thiếu kiểm tra gì?
- Thiếu HTTPS nên URL bị sửa trên đường đi
- Thiếu rate limit nên người này gọi được nhiều lần
* Thiếu kiểm tra cụm sân trên URL có thuộc người gọi không
- Thiếu mã hóa `venueId` để không ai đoán được
why: Server biết bạn **là ai** và bạn **là chủ sân**. Nó chưa hỏi bạn có phải chủ của **đúng cụm này** không. Đổi sang UUID làm số khó đoán hơn, nhưng id vẫn lộ qua link, log, ảnh chụp màn hình.
:::

:::scene request-journey
Đi từng bước theo một request. Ở mỗi chặng, tự hỏi: ai gửi được dữ liệu giả vào đây, và chặng nào là nơi server phải kiểm tra quyền?
:::

# hieu

## Mô hình mối đe dọa: bốn câu hỏi

Sửa từng lỗi khi bị phát hiện là đuổi theo kẻ tấn công. **Threat modeling** là ngồi xuống trước, hỏi bốn câu:

1. Ta đang xây cái gì? Vẽ luồng dữ liệu: ai gửi gì tới đâu.
2. Cái gì có thể sai? Với mỗi mũi tên, người xấu gửi được gì?
3. Ta sẽ làm gì với nó? Chặn, giảm, chuyển cho bên khác, hay chấp nhận.
4. Ta làm đủ tốt chưa?

Chỗ cần soi kỹ nhất là **trust boundary** (ranh giới tin cậy): nơi dữ liệu đi từ vùng bạn không kiểm soát vào vùng bạn kiểm soát. Ví dụ: điện thoại gửi vào API, callback từ cổng thanh toán, file người dùng tải lên. Mọi thứ qua ranh giới đều phải coi là có thể giả.

**OWASP Top 10** là danh sách nhóm rủi ro web phổ biến, do cộng đồng OWASP công bố. Bản 2025 đặt **Broken Access Control** (kiểm soát truy cập hỏng) đầu bảng, và **Software Supply Chain Failures** thứ ba. Dùng nó làm danh sách nhắc, không thay cho việc nghĩ về app của bạn.

## IDOR: kiểm tra quyền trên từng đối tượng

Lỗi ở phần đoán có tên **IDOR** (tham chiếu đối tượng trực tiếp không an toàn). OWASP API Security gọi là **BOLA**, lỗi phân quyền ở mức đối tượng.

Ba luật:

- Lấy danh tính từ phiên đã xác thực, **không** từ URL, query hay header khách tự gửi.
- Đặt điều kiện quyền **trong câu truy vấn**: `WHERE venue.owner_id = <người gọi>`. Quên một `if` thì dễ, còn hàm repository bắt buộc nhận người gọi thì khó quên.
- Kiểm tra cả lệnh **ghi**, không chỉ lệnh đọc. Job nền làm thay người dùng cũng phải mang theo danh tính đó.

Với đối tượng của người khác, nhiều app trả `404` thay vì `403` để không xác nhận là nó tồn tại.

## Injection: đừng nối chuỗi thành lệnh

**Injection** xảy ra khi dữ liệu người dùng được đọc như một phần của lệnh. Ví dụ tìm sân bằng `"... WHERE name = '" + q + "'"`. Ai đó gõ dấu nháy và viết tiếp SQL của họ.

Cách chặn là **parameterized query**: câu lệnh và dữ liệu đi riêng. Database không bao giờ phân tích dữ liệu như SQL.

Tham số chỉ thay được **giá trị**. Tên cột trong `ORDER BY` không tham số hóa được. Hãy chọn từ một danh sách cho phép viết sẵn trong code.

## SSRF: server bị mượn làm người đưa thư

Chủ sân nhập URL webhook để nhận thông báo đặt sân. Server của bạn sẽ gọi URL đó. Nếu URL trỏ vào địa chỉ **nội bộ**, server gọi vào chỗ người ngoài không tới được, ví dụ dịch vụ metadata của máy cloud. Đây là **SSRF** (server-side request forgery).

Phòng thủ nhiều lớp:

- Biết trước đích thì dùng **allowlist** (danh sách được phép). Đây là cách mạnh nhất.
- Đích tùy ý thì chỉ nhận `https`, phân giải tên miền, và từ chối nếu **bất kỳ** IP nào là loopback, private, link-local hay dải đặc biệt.
- Kết nối đúng IP vừa kiểm tra. Phân giải lần hai có thể ra IP khác (**DNS rebinding**).
- Không tự đi theo redirect.
- Chặn thêm ở tầng mạng: app không cần gọi vào mạng quản trị thì đừng cho.

So chuỗi `localhost` là vô ích: còn vô số cách viết cùng một địa chỉ.

## Bí mật, quyền tối thiểu, chuỗi cung ứng

**Secret** là mật khẩu database, khóa API, khóa ký. Không để trong code hay image. Đặt trong trình quản lý secret, cấp cho đúng service, và **xoay** (đổi định kỳ, đổi ngay khi nghi lộ). Đã lỡ commit thì phải đổi khóa: xóa commit không đủ.

**Least privilege** (quyền tối thiểu): mỗi người, mỗi service chỉ có quyền đủ làm việc của mình. User database của app không cần quyền xóa bảng.

**Supply chain** (chuỗi cung ứng) là mọi thứ bạn không viết nhưng vẫn chạy: thư viện, image nền, GitHub Action. Khóa phiên bản bằng lockfile, ghim Action bằng mã commit đầy đủ, quét lỗ hổng đã biết, ví dụ bằng `govulncheck` cho Go.

## Audit log

**Audit log** trả lời "ai làm gì, với cái gì, lúc nào, kết quả sao". Ghi đăng nhập thất bại, từ chối quyền, đổi vai trò, hủy đơn. **Không** ghi mật khẩu, token, cookie, mã OTP, và hạn chế dữ liệu cá nhân. Log nên ở nơi tài khoản của app không sửa hay xóa được. Có log mà không ai được cảnh báo thì sự cố vẫn kéo dài.

:::key
Mọi thứ qua ranh giới tin cậy đều có thể giả. Hỏi hai câu ở **server**: người này là ai, và họ được làm việc này **với đối tượng này** không.
:::

# lam-theo

## Truy vấn mang theo quyền

:::walk go bookings.go
var sortColumns = map[string]string{"time": "b.start_at", "price": "b.price_total"}

func (r *Repo) VenueBookings(ctx context.Context, ownerID, venueID, sort string) (*sql.Rows, error) {
	col, ok := sortColumns[sort]
	if !ok {
		return nil, ErrBadSort
	}
	q := `SELECT b.id, b.start_at, b.status
	      FROM booking b
	      JOIN court c ON c.id = b.court_id
	      JOIN venue v ON v.id = c.venue_id
	      WHERE v.id = $1 AND v.owner_id = $2
	      ORDER BY ` + col
	return r.db.QueryContext(ctx, q, venueID, ownerID)
}
---
1 | Danh sách cột được phép. Chuỗi người dùng chỉ là khóa tra, không bao giờ vào SQL.
3 | `ownerID` là tham số bắt buộc, nơi gọi lấy nó từ phiên đăng nhập.
4-7 | Giá trị lạ thì từ chối ngay.
12 | Quyền nằm trong `WHERE`. Cụm của người khác cho kết quả rỗng.
14 | Hai giá trị đi riêng khỏi câu lệnh, nên không thể thành SQL.
:::

:::parsons go
prompt: Xếp các bước kiểm tra một URL webhook trước khi gọi.
u, err := url.Parse(raw)
if err != nil || u.Scheme != "https" { return ErrBlocked }
ips, err := resolve(u.Hostname())
if err != nil || len(ips) == 0 { return ErrBlocked }
for _, ip := range ips {
	if !isPublic(ip) { return ErrBlocked }
}
return dialOnly(ips[0])
:::

:::monsport apps/api/src/modules/oauth/client-metadata.fetcher.ts
Khi đăng nhập OAuth, server phải tải một tài liệu từ URL do phía client đưa ra. Đây là chỗ cần nghĩ về SSRF, và file này cho thấy cách thu hẹp:

```ts
return url.protocol === 'https:' && !url.username && !url.password && cimdHosts().includes(url.hostname.toLowerCase());
```

```ts
const response = await fetch(clientId, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
```

Chỉ `https`, chỉ host trong allowlist, không theo redirect, có thời hạn, và còn giới hạn kích thước phản hồi.
:::

:::pitfall Kiểm tra quyền chỉ ở giao diện
Ẩn nút "Hủy" trên app không chặn ai gọi thẳng API. Mọi kiểm tra phải lặp lại ở server.
:::

:::pitfall Một lớp phòng thủ là đủ
Allowlist có thể cấu hình sai, code kiểm tra có thể thiếu dải. Vì vậy vẫn cần chặn ở mạng, quyền tối thiểu và cảnh báo.
:::

## Khi nào không nên làm quá

Đừng tự viết thư viện mã hóa, đừng dựng hệ phân quyền phức tạp khi chỉ có ba vai trò. Ưu tiên theo mô hình mối đe dọa: thứ lộ ra gây hại nhất và dễ bị làm nhất. Rủi ro nhỏ có thể chấp nhận, nhưng hãy ghi lại quyết định đó.
