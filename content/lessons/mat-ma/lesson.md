# doan

## Webhook "đã trả tiền" mà không ai trả

Đây là một app đặt sân **giả định**. Cổng thanh toán gọi `POST /webhook/pay` khi khách trả tiền cọc. Người làm trước đã "bảo mật" nó: cổng gửi thêm header `X-Check` bằng `SHA-256(body)`, server băm lại và so.

Một sáng, ba đơn hiện trạng thái đã trả cọc 200.000 đồng mỗi đơn (số ví dụ). Sổ của cổng thanh toán không có giao dịch nào. Log cho thấy cả ba request đều có `X-Check` đúng.

:::predict
q: Vì sao request giả vẫn qua được bước kiểm băm?
- Vì SHA-256 đã bị phá, kẻ gian tìm được va chạm cho từng body
- Vì server so chuỗi bằng toán tử thường nên lộ thời gian
* Vì ai cũng tính được SHA-256 của body mình tự viết, không cần biết bí mật nào
- Vì header được gửi qua HTTPS nên server không kiểm được nguồn
why: Hàm băm **không có khóa**. Nó chỉ chứng minh body và giá trị băm khớp nhau, không chứng minh **ai** tạo ra chúng. Muốn biết người gửi, cần một bí mật mà chỉ hai bên có.
:::

:::sim envelope-keys
Chưa cần hiểu hết. Bấm "Ghi bản ghi Sân A", rồi chọn "Chỉ database" và xem kẻ trộm đọc được gì. Đổi sang "Database và master key" và so sánh. Sim chỉ đếm khóa và bản ghi, không mã hóa thật.
:::

# hieu

## Năm việc hay bị gọi chung là "mã hóa"

| Việc | Cần khóa? | Làm ngược được? | Trả lời câu hỏi |
|---|---|---|---|
| **Encode** (base64, hex) | không | ai cũng được | làm sao chở byte qua chỗ chỉ nhận chữ |
| **Hash** (SHA-256) | không | không | dữ liệu này có đúng bản tôi đã biết không |
| **MAC** (HMAC) | một khóa chung | không | người giữ khóa có tạo ra dữ liệu này không |
| **Mã hóa** (AES-GCM) | khóa bí mật | có, khi có khóa | ai được đọc |
| **Chữ ký** (Ed25519) | khóa riêng ký, khóa công khai kiểm | không | đúng người này ký không |

Base64 **không bảo vệ gì**. Một chuỗi nhìn khó đọc chưa phải là bí mật.

Hash của mật khẩu là chuyện riêng: cần hàm chậm và salt. Bài đăng nhập đã nói.

## Hash: dấu vân tay, không phải chữ ký

**Hash** biến dữ liệu dài bao nhiêu cũng được thành một chuỗi độ dài cố định. SHA-256 cho ra 32 byte. Đổi một ký tự, kết quả đổi hẳn. Không tìm ngược được, và rất khó tìm hai đầu vào cùng kết quả.

Hash hợp để kiểm file tải về với giá trị lấy từ **nguồn tin cậy**. Nếu giá trị đi cùng đường với dữ liệu, ai sửa dữ liệu cũng sửa được luôn giá trị.

`MD5` và `SHA-1` đã lỗi thời cho mục đích bảo mật. OWASP A04:2025 khuyên bỏ.

## MAC: hash có khóa

**MAC** (message authentication code) là mã xác thực thông điệp. **HMAC** là cách chuẩn để dựng MAC từ hàm băm (RFC 2104). Không có khóa thì không tạo được giá trị đúng.

Cho webhook, ba điều phải làm:

1. **Ký cả thời điểm**, ví dụ chuỗi `thời_điểm.body`. Server từ chối thông điệp quá cũ, để request bị chép không gửi lại được mãi.
2. **So bằng `hmac.Equal`**. So chuỗi thường dừng ở byte khác đầu tiên, nên thời gian trả lời lộ dần thông tin.
3. **Ký đúng byte nhận được**. Parse JSON rồi ghi lại có thể đổi thứ tự trường, và MAC sai dù dữ liệu "giống nhau".

Cửa sổ thời gian chưa đủ để chống gửi lại **bên trong** cửa sổ. Lưu id sự kiện đã xử lý, như bài idempotency đã làm.

## Mã hóa đối xứng: AES-GCM

**Mã hóa đối xứng** dùng một khóa để khóa và mở. **AES** là thuật toán chuẩn. Chế độ **GCM** là **AEAD**: vừa giấu nội dung, vừa phát hiện bị sửa. Sửa một byte thì mở ra lỗi, không ra rác.

AEAD còn nhận **AAD** (dữ liệu đi kèm): không được mã hóa nhưng được xác thực. Đặt id bản ghi vào AAD thì không ai chép bản mã của đơn này sang đơn khác được.

**Nonce** (số dùng một lần) phải **không bao giờ lặp** với cùng một khóa. Lặp nonce trong GCM làm hỏng cả tính bí mật lẫn tính chống sửa. Go có `cipher.NewGCMWithRandomNonce`: nó tự sinh nonce 96 bit, gắn vào đầu bản mã. Tài liệu Go giới hạn một khóa ở tối đa 2^32 thông điệp.

## Bất đối xứng và chữ ký

**Mã hóa bất đối xứng** có một cặp khóa. Khóa công khai đưa cho ai cũng được. Khóa riêng giữ kín.

**Chữ ký số** ký bằng khóa riêng và kiểm bằng khóa công khai. Khác HMAC ở một điểm quyết định: người kiểm **không giả được** chữ ký. Vì vậy khi một bên phát hành và nhiều bên kiểm, chữ ký hợp hơn khóa chung. JWT ở bài sau dùng đúng ý này. TLS cũng vậy, sẽ có bài riêng.

:::scene crypto-keys {"mode": "crypto", "primitive": "hmac", "tamper": true}
Đổi giữa SHA-256, HMAC, AES-GCM và Ed25519 khi kẻ gian sửa nội dung, rồi bấm Chạy để xem công cụ nào chặn được.
:::

## Ngẫu nhiên: nguồn phải đúng

Khóa, token, mã OTP và salt phải lấy từ **CSPRNG** (bộ sinh ngẫu nhiên an toàn cho mật mã). Trong Go là `crypto/rand`, không phải `math/rand`. Bộ sinh thường cho chuỗi đoán được. Cũng đừng coi UUID là bí mật: UUID bản 1 không ngẫu nhiên.

## Giữ khóa: mã hóa phong bì và xoay khóa

Mã hóa xong, câu hỏi khó là khóa nằm đâu. Khóa đặt cạnh dữ liệu thì ai lấy được database cũng mở được.

**Envelope encryption** (mã hóa phong bì) dùng hai tầng:

1. Mỗi bản ghi, hoặc mỗi khách, có một **data key** (DEK) riêng mã hóa dữ liệu.
2. Một **master key** (KEK) chỉ mã hóa các DEK. KEK nằm trong **KMS** (dịch vụ quản lý khóa), tách khỏi database.

Database lưu bản mã và DEK đã gói. Giống chìa từng tủ đồ cất trong một két: đổi ổ két không phải đổi ổ mọi tủ. Chỗ ví von gãy: chìa thật bị chép thì không ai biết, còn khóa số chép mà không để lại dấu vết gì ở bản gốc.

**Xoay khóa** (key rotation) là thay khóa theo lịch hoặc khi nghi lộ. Ghi **phiên bản khóa** cạnh mỗi bản mã, giữ khóa cũ để đọc dữ liệu cũ. Xoay master key chỉ phải gói lại DEK. Ví dụ 1 triệu bản ghi dùng 500 DEK: gói lại 500 khóa, không đụng 1 triệu dòng.

Xoay khóa **không** cứu dữ liệu đã bị chép cùng khóa cũ. Nó chỉ chặn thiệt hại về sau.

## Đừng tự chế

OWASP nói thẳng: đừng tự viết thuật toán mật mã. Cũng đừng tự ghép giao thức, ví dụ tự nối `SHA-256(secret + body)` thay cho HMAC. Dùng thư viện chuẩn, đúng chế độ, đúng tham số.

Dữ liệu cần giữ bí mật nhiều năm có thêm một rủi ro: kẻ xấu chép bản mã hôm nay, chờ máy lượng tử giải sau. OWASP khuyên hệ rủi ro cao chuẩn bị thuật toán **hậu lượng tử**, chậm nhất cuối 2030.

:::key
Chọn theo câu hỏi: ai được **đọc** thì mã hóa, ai đã **tạo ra** thì MAC hoặc chữ ký. Khóa quan trọng hơn thuật toán: tách nó khỏi dữ liệu và xoay được.
:::

# lam-theo

## Kiểm webhook bằng HMAC

:::walk go webhook.go
func Verify(secret, body []byte, ts, sig string, now time.Time) error {
	sec, err := strconv.ParseInt(ts, 10, 64)
	if err != nil {
		return ErrBadSignature
	}
	if age := now.Sub(time.Unix(sec, 0)); age > tolerance || age < -tolerance {
		return ErrStale
	}
	got, err := hex.DecodeString(sig)
	if err != nil {
		return ErrBadSignature
	}
	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(ts + "."))
	mac.Write(body)
	if !hmac.Equal(got, mac.Sum(nil)) {
		return ErrBadSignature
	}
	return nil
}
---
2-5 | Thời điểm đến từ request nên có thể hỏng. Hỏng thì từ chối.
6-8 | Từ chối cả thông điệp quá cũ lẫn quá xa trong tương lai. `tolerance` là số bạn chọn.
9-12 | Đổi chữ ký về byte trước khi so.
13-15 | MAC phủ cả thời điểm lẫn body. Sửa thời điểm để "làm mới" request sẽ làm MAC sai.
16-18 | `hmac.Equal` so trong thời gian không phụ thuộc vị trí byte sai.
:::

Test cho hàm này phải có các trường hợp **bị từ chối**: sửa body, đổi thời điểm, thông điệp cũ, khóa khác.

:::parsons go
prompt: Xếp các bước lưu một trường nhạy cảm theo kiểu phong bì.
dek := newKey()
ciphertext := seal(dek, plaintext, recordID)
wrapped := kms.Wrap(dek)
clear(dek)
db.Save(recordID, ciphertext, wrapped, kms.KeyVersion())
:::

:::monsport apps/api/src/modules/otp/otp.service.ts
Mã OTP chỉ có 6 chữ số, nên hash trần là vô nghĩa: thử một triệu giá trị là ra. MONSPORT dùng HMAC với khóa của server, và gắn cả số điện thoại vào dữ liệu:

```ts
export function otpDerivedKey(): Buffer {
  return createHmac('sha256', secret()).update('otp').digest();
}

export function hashOtpCode(phone: string, code: string): string {
  return createHmac('sha256', otpDerivedKey()).update(`${phone}:${code}`).digest('hex');
}
```

Ai chỉ có database thì không thử được mã, vì thiếu khóa. Khóa OTP được **suy ra** từ bí mật chính bằng một nhãn riêng, nên mỗi mục đích có một khóa khác. Mã sinh bằng `randomInt` của `node:crypto`.
:::

:::pitfall Mã hóa mà không xác thực
CBC hay CTR trần cho phép sửa bản mã mà không bị phát hiện. Dùng AEAD như AES-GCM.
:::

:::pitfall Khóa nằm trong repo
Khóa commit vào git coi như đã lộ. Đổi khóa, không chỉ xóa file.
:::

## Khi nào không tự mã hóa

Nếu chỉ cần chống mất ổ đĩa, mã hóa sẵn của database hay cloud là đủ. Mã hóa ở tầng app đáng làm khi người đọc được database không được đọc trường đó. Đổi lại, bạn khó tìm kiếm và sắp xếp trên trường đã mã hóa, và mất khóa là mất dữ liệu.
