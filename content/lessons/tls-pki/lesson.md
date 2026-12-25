# doan

## Nửa đêm, app không gọi được đối tác

00:00, job đối soát của bạn bắt đầu lỗi với mọi lời gọi sang cổng thanh toán:

```text
tls: failed to verify certificate: x509: certificate has expired or is not yet valid
```

Đồng nghiệp đang trực sửa trong hai phút: thêm `InsecureSkipVerify: true` vào cấu hình TLS. Lỗi biến mất. Anh ấy đi ngủ. (Chuyện ví dụ.)

:::predict
q: Sau khi thêm dòng đó, kết nối sang cổng thanh toán còn được bảo vệ gì?
- Vẫn an toàn đầy đủ, vì dữ liệu vẫn được mã hóa bằng TLS
* Có mã hóa, nhưng không biết đang nói chuyện với ai, nên kẻ đứng giữa đọc và sửa được
- Không còn mã hóa, dữ liệu đi dạng chữ thường trên mạng
- Chỉ mất kiểm tra hạn dùng, còn tên miền vẫn được kiểm
why: TLS vẫn mã hóa, nhưng client chấp nhận **bất kỳ** chứng chỉ nào. Kẻ đứng giữa đưa chứng chỉ của hắn, client mã hóa dữ liệu gửi đúng cho hắn. Cờ này tắt cả kiểm chuỗi, hạn lẫn tên.
:::

Trước hết, xem bắt tay TLS nằm ở đâu trên đường đi của một request.

:::sim tcp-http-timeline
Để "RTT (đi và về)" 200 ms, tắt "Gửi 6 request (tắt: 1 request)", bấm "Bước" và đếm lượt đi về của DNS, TCP, TLS 1.3 trước request đầu tiên. Mô hình không dùng lại phiên TLS, và không vẽ việc kiểm chứng chỉ.
:::

# hieu

## Ổ khóa chứng minh ba điều

1. **Mã hóa**: người giữa đường không đọc được nội dung.
2. **Toàn vẹn**: nội dung bị sửa thì bị phát hiện.
3. **Danh tính**: bên kia giữ khóa riêng của một chứng chỉ hợp lệ cho **tên miền** bạn gõ.

Ổ khóa **không** nói trang web là thật thà. Trang lừa đảo trên `san-gia-re.example` vẫn có chứng chỉ hợp lệ cho chính tên đó. Nó cũng không nói server được bảo vệ tốt, hay dữ liệu được lưu an toàn.

Người giữa đường vẫn thấy bạn nối tới địa chỉ IP nào. Tên miền cũng thường lộ, qua DNS và qua trường SNI trong lời chào TLS.

## Bắt tay TLS 1.3

Bài Mạng đã nói TLS 1.3 tốn thêm một RTT. Bên trong:

1. **ClientHello**: client gửi các thuật toán nó hỗ trợ, một phần khóa trao đổi, và tên miền muốn nói chuyện (**SNI**).
2. **ServerHello**: server gửi phần khóa của nó. Từ đây hai bên tính ra khóa chung, và phần còn lại được mã hóa.
3. Server gửi **chứng chỉ** và **chữ ký** lên nội dung bắt tay. Chữ ký chứng minh nó đang giữ khóa riêng, không chỉ chép chứng chỉ của người khác.
4. Client kiểm, gửi **Finished**, rồi gửi request.

Khóa chung tạo mới cho mỗi kết nối. Lộ khóa riêng của server sau này không giải mã được lưu lượng cũ đã ghi lại.

TLS 1.3 có chế độ **0-RTT** gửi dữ liệu ngay ở lời chào. Dữ liệu đó có thể bị **phát lại**, nên không dùng cho lệnh đổi dữ liệu.

:::scene request-journey
Mở tab "Thử thay đổi". Chọn nơi đặt server là "Mỹ", tắt "Keep-alive: giữ kết nối cho request sau", bấm "Gửi request" rồi "Gửi request kế tiếp". So "Request đầu" và "Request kế tiếp". Bật lại keep-alive và so lần nữa.
:::

Mỗi kết nối mới trả lại giá bắt tay. Vì vậy hãy dùng lại kết nối, nhất là khi server ở xa.

## Chuỗi chứng chỉ

**Chứng chỉ** gắn một khóa công khai với tên miền, có chữ ký của bên cấp. **CA** (Certificate Authority) là tổ chức cấp chứng chỉ.

```text title="Chuỗi tin cậy"
root CA          có sẵn trong máy của client
  ký cho  intermediate CA     server phải gửi kèm
            ký cho  leaf      chứng chỉ của api.san.example
```

Client đi từ leaf lên, kiểm từng chữ ký, tới khi gặp một **root** nó đã tin. Ở mỗi mắt xích, nó kiểm cả hạn dùng và quyền được cấp tiếp.

Lỗi hay gặp: server **quên gửi intermediate**. Vài trình duyệt tự tải bù nên trông bình thường. Go trên Linux, `curl` hay nhiều client khác thì báo `certificate signed by unknown authority`.

## Tên nằm trong SAN

Tên được bảo vệ nằm ở trường **SAN** (Subject Alternative Name). RFC 9525 bỏ việc đọc tên từ trường CN cũ, và Go chỉ xét SAN. `*.san.example` khớp `api.san.example`, nhưng không khớp `san.example` hay `a.b.san.example`.

## Hạn dùng ngày càng ngắn

Theo CA/Browser Forum, hạn tối đa của chứng chỉ TLS công khai:

| Cấp từ ngày | Tối đa |
|---|---|
| 15/03/2026 | 200 ngày |
| 15/03/2027 | 100 ngày |
| 15/03/2029 | 47 ngày |

Let's Encrypt đang cấp 90 ngày theo mặc định. Họ công bố giảm còn 64 ngày từ 10/02/2027 và 45 ngày từ 16/02/2028.

Gia hạn bằng tay sẽ không kịp. **ACME** (RFC 8555) là giao thức để máy tự chứng minh quyền với tên miền và nhận chứng chỉ. Chứng minh bằng một file qua HTTP, hoặc một bản ghi DNS.

- Gia hạn khi còn khoảng **một phần ba** hạn, như Let's Encrypt gợi ý.
- Cảnh báo theo **số ngày còn lại của chứng chỉ đang phục vụ**, đo từ ngoài. "Job gia hạn đã chạy" không chứng minh server đã nạp file mới.

## HSTS

Người dùng gõ `san.example`, request đầu có thể đi bằng HTTP và bị chặn giữa đường. Header này bảo trình duyệt từ nay chỉ dùng HTTPS:

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

Trình duyệt chỉ tin header này khi nó đến qua HTTPS. Cẩn thận với `includeSubDomains`: mọi tên miền con phải có HTTPS. Trình duyệt nhớ suốt `max-age`, nên hãy bắt đầu với số nhỏ.

## mTLS: cả hai bên trình chứng chỉ

TLS thường chỉ có server chứng minh danh tính. **mTLS** (mutual TLS) bắt client cũng trình chứng chỉ. Nó hợp cho service gọi service, thường với một CA nội bộ.

Hai câu hỏi tách nhau:

- **Xác thực**: chứng chỉ này do CA của ta cấp không?
- **Phân quyền**: service mang tên này được gọi API này không?

Nhận mọi chứng chỉ do CA nội bộ ký nghĩa là service gửi email cũng gọi được API hoàn tiền.

:::key
**Không bao giờ tắt kiểm tra chứng chỉ để hết lỗi.** Lỗi x509 nói rõ cái gì sai: hạn, tên, hay chuỗi. Sửa đúng cái đó, hoặc thêm đúng CA vào danh sách tin.
:::

# lam-theo

## Đọc và kiểm chứng chỉ bằng Go

:::walk go check.go
func DaysLeft(conn *tls.Conn, now time.Time) int {
	leaf := conn.ConnectionState().PeerCertificates[0]
	return int(leaf.NotAfter.Sub(now).Hours() / 24)
}

func Dial(host string, roots *x509.CertPool) (*tls.Conn, error) {
	return tls.Dial("tcp", net.JoinHostPort(host, "443"), &tls.Config{
		RootCAs:    roots,
		ServerName: host,
		MinVersion: tls.VersionTLS12,
	})
}
---
1-4 | Phần tử đầu là leaf. Số ngày này là thứ đáng đặt cảnh báo.
8 | `nil` nghĩa là dùng kho root của hệ điều hành. CA nội bộ thì đưa pool riêng vào đây.
9 | Tên dùng cho SNI và để so với SAN.
10 | Mức sàn. Hai đầu đều do bạn quản thì đặt `tls.VersionTLS13`.
:::

Lỗi `x509` phân loại được bằng `errors.AsType`: `x509.HostnameError` là sai tên, `x509.UnknownAuthorityError` là thiếu chuỗi hay CA lạ. `x509.CertificateInvalidError` với `Reason == x509.Expired` là ngoài hạn dùng. Ngoài hạn cũng có thể do **đồng hồ máy client** sai.

:::parsons go
prompt: Xếp các dòng kiểm một chứng chỉ server, có dùng intermediate được gửi kèm.
inters := x509.NewCertPool()
for _, c := range chain[1:] {
	inters.AddCert(c)
}
opts := x509.VerifyOptions{Roots: roots, Intermediates: inters, DNSName: host}
_, err := chain[0].Verify(opts)
return err
:::

## Trong MONSPORT

:::monsport apps/api/src/security-headers.ts
API MONSPORT gắn các header bảo mật bằng thư viện `helmet`:

```ts
app.use(
  helmet({
    contentSecurityPolicy,
    crossOriginOpenerPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);
```

File này không tắt HSTS, nên mặc định của helmet 8 được dùng: `max-age` một năm, kèm `includeSubDomains`.
:::

Bài Mạng đã nói: trên Cloud Run, TLS kết thúc ở cửa của nền tảng. Container nhận HTTP thường. Chứng chỉ cho địa chỉ công khai do nền tảng lo, code app không giữ khóa riêng.

## Bẫy thường gặp

:::pitfall InsecureSkipVerify "chỉ cho môi trường dev"
Cờ này theo code lên production qua một biến cấu hình sai. Ở dev, hãy tạo CA riêng và thêm nó vào `RootCAs`. Cách đó chạy đúng đường code như production.
:::

:::pitfall Để khóa riêng trong repo hay image
Ai đọc được repo thì giả được server của bạn. Để khóa trong kho secret. Lỡ lộ thì thu hồi chứng chỉ và cấp khóa mới, xóa file thôi không đủ.
:::

## Khi nào không cần tự làm

- Chạy sau nền tảng hay load balancer lo TLS: dùng chứng chỉ được quản lý sẵn.
- Ít service, cùng một nền tảng có xác thực danh tính sẵn: mTLS tự quản là gánh nặng. Ví dụ Cloud Run cấp token danh tính cho service gọi service.
- Đừng tự viết giao thức mã hóa. Dùng `crypto/tls` với mặc định của nó.
