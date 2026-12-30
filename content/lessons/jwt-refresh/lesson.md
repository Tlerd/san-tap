# doan

## Đã đăng xuất hết, người lạ vẫn đặt sân

Đây là một app đặt sân **giả định**. API dùng JWT sống 30 ngày. Thứ bảy, chủ tài khoản mất điện thoại. Họ lên máy khác, đổi mật khẩu, bấm "Đăng xuất mọi thiết bị". Màn hình báo thành công.

Chủ nhật, điện thoại bị mất vẫn đặt ba sân bằng tài khoản đó. Log cho thấy token hợp lệ, chữ ký đúng, còn hạn tới tháng sau.

:::predict
q: Đổi mật khẩu rồi, sao token cũ vẫn dùng được?
- Vì JWT được mã hóa bằng mật khẩu cũ nên còn hiệu lực
- Vì điện thoại cũ lưu mật khẩu và đăng nhập lại
* Vì server chỉ kiểm chữ ký và hạn, không tra chỗ nào để biết token đã bị hủy
- Vì "Đăng xuất" chỉ cần xóa cookie ở máy đang bấm, máy khác tự mất
why: Token **tự chứa** nên kiểm nhanh mà không tra gì. Đó cũng là lý do thu hồi khó. Muốn hủy trước hạn phải có trạng thái ở server, hoặc hạn thật ngắn.
:::

:::sim oauth-flow {"mode": "refresh"}
Tắt "Xoay vòng refresh token", bấm "Kẻ gian chép token" rồi "Kẻ gian làm mới token". Bật lại cả hai công tắc và làm lại, rồi cho "App làm mới token". Sim không mô phỏng hạn dùng của token.
:::

# hieu

## JWT gồm ba phần

**JWT** (RFC 7519) là ba chuỗi base64url nối bằng dấu chấm:

```text title="Header . Payload . Chữ ký"
{"alg":"EdDSA","kid":"2026-12"}
{"sub":"7","iss":"https://datsan.example","aud":"api","exp":1800000900}
<chữ ký của hai phần trên>
```

Hai phần đầu **đọc được bởi bất kỳ ai**. Chữ ký chống sửa, không giấu nội dung. Đừng để số điện thoại hay bí mật vào payload. Base64url chỉ là cách viết, không phải mã hóa.

Các **claim** (trường) hay dùng: `iss` ai phát, `sub` về ai, `aud` cho ai, `exp` hết hạn lúc nào, `jti` mã riêng của token.

## Kiểm cho chặt

RFC 8725 là bộ khuyến nghị an toàn cho JWT. Những điều chính:

1. **Chốt thuật toán ở server.** Header do người gửi viết. Nếu code làm theo `alg` trong header, kẻ gian chọn `none` hay đổi sang thuật toán khác để qua mặt.
2. **Mỗi khóa chỉ dùng cho một thuật toán.**
3. **`kid` chỉ để tra** trong danh sách khóa bạn đã biết. Không nối nó vào đường dẫn hay câu truy vấn. Đừng tải khóa từ URL ghi trong token.
4. **Kiểm `iss` và `aud`.** Token của dịch vụ khác, hay cho dịch vụ khác, phải bị từ chối.
5. **Phân loại token**, ví dụ bằng `typ`, để token của việc này không dùng được cho việc kia.
6. **Kiểm `exp`.** Cho lệch đồng hồ tối đa vài phút.

Với khóa HMAC, dùng khóa ngẫu nhiên dài, không dùng mật khẩu dễ nhớ.

## Xoay khóa ký bằng `kid`

Khóa ký nào cũng phải thay được. Mỗi token ghi `kid` của khóa đã ký. Khi xoay:

1. Thêm khóa mới vào danh sách **kiểm**, chưa ký bằng nó.
2. Chuyển sang **ký** bằng khóa mới.
3. Chờ hết hạn của token cũ, rồi bỏ khóa cũ.

Ví dụ token sống 15 phút thì sau bước 2 chờ hơn 15 phút là bỏ được khóa cũ. Nghi lộ khóa thì bỏ ngay, mọi người đăng nhập lại.

## Access token ngắn, refresh token dài

Cách quen dùng: **access token** sống ngắn, ví dụ 15 phút, kiểm không cần tra. **Refresh token** sống lâu, chỉ gửi tới một chỗ, dùng để xin access token mới.

Refresh token tra được trong database, nên **thu hồi được**. Token lộ thì thiệt hại tối đa bằng tuổi thọ access token.

Nhưng refresh token bị chép cũng nguy. **Xoay vòng** (rotation): mỗi lần dùng, server cấp refresh token mới và vô hiệu cái cũ. Nếu cái **cũ** quay lại, có hai bên đang cầm cùng một dòng token. Server không biết bên nào thật, nên **thu hồi cả dòng**. Người dùng thật phải đăng nhập lại. Đó là cái giá, và là chuông báo động.

RFC 9700 yêu cầu client công khai dùng refresh token xoay vòng hoặc **gắn với người gửi**.

Một chi tiết: mạng rớt ngay khi đang xoay làm client thật gửi lại token cũ. Nhiều hệ cho một khoảng ân hạn rất ngắn. Khoảng đó đổi độ an toàn lấy sự dễ chịu.

:::scene auth-flow {"mode":"refresh","attack":"stolen"}
Chạy khi chưa xoay vòng, rồi bật xoay vòng và xem server phát hiện R1 quay lại.
:::

## Cất token ở đâu trong trình duyệt

`localStorage` đọc được bởi **mọi** script trên trang. Một lỗi XSS là mất token. OWASP khuyên không lưu mã phiên ở đó, cũng không ở IndexedDB.

Cookie có `HttpOnly`, `Secure`, `SameSite` thì script không đọc được. Đổi lại phải lo CSRF. XSS vẫn **dùng** được phiên khi người dùng đang mở trang, chỉ không lấy được token ra.

## Khi nào session tốt hơn

| | Session | JWT + refresh |
|---|---|---|
| Thu hồi ngay | xóa một dòng | chờ hết access token |
| Mỗi request | tra một lần | kiểm chữ ký |
| Nhiều service kiểm độc lập | khó hơn | dễ, chỉ cần khóa công khai |
| Phải tự lo | bảng phiên | khóa, xoay, thu hồi |

Giống vé tháng in sẵn hạn so với tên trong sổ ở cổng: vé soát nhanh, sổ thì gạch tên được ngay. Chỗ ví von gãy: vé thật khó chép, còn token là chữ, chép trong một giây.

Một app web với một server: **session** đơn giản và an toàn hơn. JWT đáng khi nhiều service cần tự kiểm, hoặc khi bên thứ ba dùng OAuth.

:::key
Server chọn thuật toán và khóa, không phải token. Token tự chứa phải sống ngắn. Muốn thu hồi thì phải có trạng thái ở đâu đó.
:::

# lam-theo

## Kiểm token EdDSA trong Go

Ví dụ này dùng chữ ký bất đối xứng: service kiểm chỉ giữ khóa công khai. Dự án thật nên dùng thư viện đã kiểm.

:::walk go verify.go
func verify(token string, keys map[string]ed25519.PublicKey, now time.Time) (Claims, error) {
	var c Claims
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return c, ErrToken
	}
	var h struct{ Alg, Kid string }
	if decode(parts[0], &h) != nil || h.Alg != "EdDSA" {
		return c, ErrToken
	}
	key, ok := keys[h.Kid]
	if !ok {
		return c, ErrToken
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil || !ed25519.Verify(key, []byte(parts[0]+"."+parts[1]), sig) {
		return c, ErrToken
	}
	if decode(parts[1], &c) != nil || c.Issuer != issuer || c.Audience != "api" || now.Unix() >= c.Expires {
		return Claims{}, ErrToken
	}
	return c, nil
}
---
3-6 | Đúng ba phần, không hơn không kém.
7-10 | Thuật toán do **server** chốt. `none` và `HS256` bị loại ngay đây.
11-14 | `kid` chỉ dùng để tra trong map đã biết.
15-18 | Chữ ký phủ đúng hai phần đầu như đã nhận.
19-21 | Chỉ sau khi chữ ký đúng mới đọc và tin claim.
:::

:::parsons go
prompt: Xếp các bước xử lý một yêu cầu làm mới token có phát hiện dùng lại.
row := store.FindByHash(hash(presented))
if row == nil || row.Expired(now) { return ErrGrant }
if row.Used { store.RevokeFamily(row.Family); return ErrGrant }
row.Used = true
next := store.Insert(row.Family, newToken())
return issueAccess(row.UserID), next
:::

:::monsport apps/api/src/modules/auth/session.ts
MONSPORT không dùng JWT cho phiên web, nhưng cookie ký của luồng Google làm đúng tinh thần RFC 8725. Mỗi loại cookie có **khóa riêng** suy ra từ tên, và một trường `typ` phải khớp:

```ts
const expected = Buffer.from(signWithKey(data, cookieKey(cookieName)));
const given = Buffer.from(mac);
if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
```

```ts
if (parsed.typ !== cookieName) return null;
```

Vì vậy cookie "đang chờ đăng ký" không thể dùng thay cookie "luồng đăng nhập". Riêng `oauth-token.service.ts` cấp token cho ứng dụng ngoài: token là chuỗi ngẫu nhiên, database chỉ giữ hash, refresh token được xoay vòng, và token cũ quay lại có thể làm cả kết nối bị thu hồi.
:::

:::pitfall Giải mã rồi tin luôn
Hàm "decode" của thư viện JWT thường không kiểm chữ ký. Chỉ dùng hàm **verify**.
:::

:::pitfall Nhét vai và quyền vào token sống lâu
Gỡ quyền rồi mà token vẫn ghi quyền cũ. Quyền dễ đổi thì tra ở server.
:::

## Khi nào không dùng

Đừng dùng JWT làm phiên chỉ vì "stateless nghe hay". Nếu đã phải tra danh sách thu hồi ở mỗi request thì một session đơn giản hơn. Đừng tự viết thư viện JWT cho bản thật.
