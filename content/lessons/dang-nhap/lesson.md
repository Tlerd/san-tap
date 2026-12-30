# doan

## Đổi một con số trong đường dẫn

Khách tên Bình đăng nhập, mở booking của mình, và thấy đường dẫn `/bookings/41/cancel`. Bình thử đổi thành `40`. Server trả `200`. Booking của An bị hủy.

Bạn xem code. Route có kiểm tra đăng nhập đàng hoàng:

```go title="cancel_v1.go"
user, ok := currentUser(r)
if !ok {
	http.Error(w, "Cần đăng nhập", http.StatusUnauthorized)
	return
}
log.Println("cancel by", user.ID)
repo.Cancel(r.PathValue("id"))
```

:::predict
q: Code đã bắt đăng nhập. Vì sao Bình vẫn hủy được booking của An?
- Cookie của Bình bị lẫn với cookie của An
- Mật khẩu của An quá yếu
* Code biết người gọi là ai, nhưng không hỏi người đó có được đụng vào booking này không
- `id` nên là UUID, đổi sang UUID là xong
why: Đây là hai câu hỏi khác nhau. **Xác thực** (authentication) hỏi "bạn là ai". **Phân quyền** (authorization) hỏi "bạn được làm gì với đối tượng này". UUID làm khó đoán hơn, nhưng ai có được id vẫn hủy được.
:::

Đăng nhập cũng chỉ an toàn khi đường truyền an toàn. HTTPS dùng **TLS** để mã hóa trước khi mật khẩu rời máy.

:::sim tcp-http-timeline
Gửi 1 request và tìm ba chặng trước HTTP. Chặng TLS là lúc hai bên dựng đường mã hóa.
:::

# hieu

## Lưu mật khẩu: giả sử database sẽ lộ

Hãy thiết kế như thể ngày mai bảng `user` bị người khác tải về. Nếu cột mật khẩu là chữ thường, họ có ngay mọi mật khẩu. Nhiều người dùng một mật khẩu cho nhiều nơi.

Ta lưu **hash** (bản băm): kết quả của một hàm một chiều. Đăng nhập thì băm thứ người dùng gõ rồi so. Không cần giải ngược.

Nhưng `SHA-256` thuần vẫn chưa đủ, vì hai lý do:

- **Quá nhanh.** Card đồ họa thử được hàng tỉ mật khẩu mỗi giây với hàm băm nhanh.
- **Giống nhau thì ra giống nhau.** Ai cùng mật khẩu có cùng hash. Bảng tính sẵn dùng lại được.

Cách sửa gồm hai phần. **Salt** là chuỗi ngẫu nhiên riêng cho mỗi người, lưu cạnh hash. **Hàm băm chậm** được thiết kế để mỗi lần thử tốn thời gian hoặc RAM.

OWASP khuyên như sau:

| Thuật toán | Khi nào | Mức tối thiểu |
|---|---|---|
| Argon2id | ưu tiên | 19 MiB RAM, 2 vòng, song song 1 |
| scrypt | khi không có Argon2id | N = 2^17, r = 8, p = 1 |
| bcrypt | hệ cũ | work factor 10, mật khẩu tối đa 72 byte |
| PBKDF2-HMAC-SHA-256 | cần chuẩn FIPS | 600.000 vòng |

Tham số được lưu cùng hash. Nhờ vậy sau này bạn tăng chúng, rồi băm lại khi người dùng đăng nhập lần tới.

Khi đăng nhập sai, trả cùng một câu cho "không có số này" và "sai mật khẩu". Nếu khác nhau, người ngoài dò được ai có tài khoản. Cũng phải giới hạn số lần thử.

## Giữ đăng nhập: session hay JWT

HTTP không nhớ gì giữa hai request. Sau khi đăng nhập, server phải đưa cho trình duyệt một thứ để lần sau nhận ra.

**Session**: server tạo một chuỗi ngẫu nhiên, lưu bảng "chuỗi này là user 7". Trình duyệt chỉ giữ chuỗi. OWASP yêu cầu chuỗi có ít nhất 64 bit ngẫu nhiên, sinh bằng bộ sinh an toàn.

**JWT** (JSON Web Token): server ghi thông tin vào chính token rồi **ký**. Server kiểm chữ ký là tin, khỏi tra bảng. Ký không phải mã hóa: ai cầm token đều đọc được nội dung.

| | Session | JWT tự chứa |
|---|---|---|
| Server lưu gì | một dòng mỗi phiên | khóa ký |
| Mỗi request | tra database hoặc cache | chỉ kiểm chữ ký |
| Đăng xuất ngay | xóa dòng | khó, token còn hạn vẫn dùng được |

Dùng JWT thì phải kiểm chặt. Chỉ nhận đúng thuật toán đã định, không để token tự chọn, không nhận `none`. Kiểm `exp` (hạn), và kiểm `iss`, `aud` (ai phát, phát cho ai).

Một app web có một server và một database thì session thường là lựa chọn đơn giản nhất.

## Cờ cookie

**Cookie** là mẩu dữ liệu trình duyệt tự gửi kèm mỗi request tới server đã đặt nó. Ba cờ cần có:

- `HttpOnly`: JavaScript không đọc được cookie. Lỗi XSS (kẻ xấu chạy script trên trang bạn) khó lấy cắp nó hơn.
- `Secure`: chỉ gửi qua HTTPS.
- `SameSite=Lax` hoặc `Strict`: hạn chế gửi cookie khi request xuất phát từ trang web khác.

## CSRF: trang khác mượn cookie của bạn

Vì cookie **tự** đi kèm, một trang lạ có thể làm trình duyệt của bạn gửi `POST` tới app đặt sân. Đó là **CSRF** (cross-site request forgery). Server thấy cookie đúng và làm theo.

Phòng thủ chính theo OWASP là **token CSRF**: một giá trị bí mật mà trang lạ không đọc được, gửi kèm mỗi request ghi. Kiểm header `Sec-Fetch-Site` hoặc `Origin` cũng là cách được nêu. Go 1.25 có sẵn `http.NewCrossOriginProtection()` làm việc này. `SameSite` chỉ là lớp thêm. Và đừng đổi dữ liệu bằng `GET`.

## IDOR: kiểm tra trên từng đối tượng

**IDOR** (insecure direct object reference) là lỗi ở đầu bài: client đưa id, server dùng luôn. Cách chắc nhất là đưa chủ sở hữu vào **chính câu truy vấn**:

```sql
UPDATE booking SET status = 'CANCELLED'
WHERE id = ? AND created_by = ?;
```

Tham số thứ hai lấy từ session, không bao giờ từ body hay đường dẫn. Không sửa được dòng nào thì trả `404`, giống như không tồn tại.

Chủ sân cũng vậy: lọc theo sân mà họ sở hữu, không tin `venue_id` do client gửi.

:::scene auth-flow {"mode":"password","attack":"idor"}
Bấm Chạy để thấy đơn của An bị hủy, rồi bật kiểm chủ đơn và chạy lại.
:::

## Đăng xuất

Xóa cookie ở trình duyệt chưa đủ. Kẻ đã chép được cookie vẫn dùng được. Đăng xuất thật là **server** ngừng chấp nhận nó. Với session, xóa dòng. Cần "đăng xuất mọi thiết bị" thì xóa mọi phiên của user, ví dụ sau khi đổi mật khẩu.

:::key
Ai gọi: lấy từ session. Được làm gì: kiểm trên **từng đối tượng**, ngay trong câu truy vấn. Không tin id về danh tính do client gửi.
:::

# lam-theo

## Đăng nhập trong Go

:::walk go login.go
func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	phone, password := r.FormValue("phone"), r.FormValue("password")
	user, found := h.users.ByPhone(phone)
	stored := h.dummyHash
	if found {
		stored = user.PasswordHash
	}
	if !Verify(stored, password) || !found {
		http.Error(w, "Sai số điện thoại hoặc mật khẩu", http.StatusUnauthorized)
		return
	}
	token := rand.Text()
	h.sessions.Save(sha256Hex(token), user.ID, h.now().Add(24*time.Hour))
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   86400,
	})
	w.WriteHeader(http.StatusNoContent)
}
---
3-7 | Không có user thì vẫn băm và so với một hash giả. Hai trường hợp tốn thời gian gần như nhau.
8-11 | Một câu lỗi chung cho cả hai trường hợp.
12-13 | Token mới sau mỗi lần đăng nhập, từ `crypto/rand`. Bảng chỉ lưu hash của token, nên lộ bảng không cho dùng được phiên.
14-22 | Ba cờ an toàn. `MaxAge` một ngày là số ví dụ: chọn theo rủi ro của app.
23 | Đăng nhập xong không cần body.
:::

Ở đây hash của token dùng `SHA-256` thường là đủ. Token dài và ngẫu nhiên nên không đoán được, khác mật khẩu do người nghĩ ra.

:::parsons go
prompt: Xếp các bước xử lý một request hủy booking.
token := đọc cookie session
userID, ok := sessions.Lookup(hash(token))
if !ok { trả 401 và return }
n := repo.CancelOwned(r.PathValue("id"), userID)
if n == 0 { trả 404 và return }
w.WriteHeader(http.StatusNoContent)
:::

:::monsport apps/api/src/modules/auth/session.ts
MONSPORT không lưu bảng phiên. Cookie là chuỗi `userId.hạn.chữ-ký`, ký bằng HMAC-SHA-256, sống 30 ngày. Cách làm giống JWT nhưng gọn hơn. So chữ ký bằng `timingSafeEqual` để không lộ qua thời gian so.

```ts
export function issueSession(userId: string, now: Date): string {
  const payload = `${userId}.${now.getTime() + SESSION_MS}`;
  return `${payload}.${signWithKey(payload, cookieKey(SESSION_COOKIE))}`;
}
```

Để thu hồi được, `session.guard.ts` vẫn đọc user mỗi request và từ chối cookie phát trước `sessionsValidFrom`. Admin khóa hay mở khóa tài khoản sẽ đặt mốc này.

Phiên tự chứa có một giới hạn chung: server không có dòng nào để xóa khi đăng xuất. Muốn chặn bản chép cookie, server phải giữ một mốc thu hồi hoặc một bảng phiên.

Mật khẩu dùng Argon2 qua `@node-rs/argon2`. `idor.e2e.test.ts` thử cho userB hủy booking của userA và đòi bị từ chối.
:::

:::pitfall Kiểm quyền ở giao diện
Ẩn nút "Hủy" không chặn được gì. Ai cũng gửi được request bằng tay. Quyền phải kiểm ở server.
:::

:::pitfall Ghi token hay mật khẩu vào log
Log được nhiều người đọc và giữ lâu. Ghi user id và hành động, không ghi cookie, token hay body đăng nhập.
:::

## Khi nào không tự làm

Tự viết đăng nhập để học thì tốt. Khi làm thật, ưu tiên thư viện đã được kiểm, hoặc dịch vụ đăng nhập có sẵn. Luật IDOR thì không thuê ngoài được: chỉ code của bạn biết booking nào thuộc ai.
