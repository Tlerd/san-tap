# doan

## Một thư mục ảnh sân, mở cho cả thế giới

Đây là một app đặt sân **giả định**. Ảnh sân nằm trong một **bucket** (kho file trên cloud), đặt công khai để khách xem được. Một tối, ai đó "cất tạm" vào cùng bucket hai file: bản sao database và `.env.bak`, file chứa các mật khẩu của app.

Số điện thoại khách trong database đã được mã hóa. Nhưng khóa mở mã nằm trong `.env.bak`.

Không ai tấn công gì cả. Một người lạ chỉ tải hai file mà bucket cho phép tải.

:::predict
q: Số điện thoại đã mã hóa. Người lạ lấy được cả hai file thì đọc được gì?
- Không đọc được gì, vì cột đã mã hóa
- Chỉ đọc được số của khách đặt sau lần xoay khóa gần nhất
* Đọc được hết, vì khóa mở mã nằm ngay cạnh dữ liệu
- Đọc được hết, nhưng chỉ khi đoán được mật khẩu chủ sân
why: Mã hóa chỉ che được khi khóa nằm **ở chỗ khác**. Để khóa cạnh bản mã thì giống khóa tủ rồi treo chìa trên cửa tủ.
:::

:::sim envelope-keys
Ở "Kẻ trộm lấy được gì?" so số "Bản ghi bị lộ". Chọn lần lượt "Chỉ database", "Database và khóa K1", "Database và master key". Sau đó bấm "Xoay master key" rồi "Xoay khóa K1", xem việc nào phải mã hóa lại bản ghi. Mô hình này chỉ có hai khóa dữ liệu và tối đa 12 bản ghi.
:::

# hieu

## Cấu hình sai: code đúng, thiết lập hỏng

**Security misconfiguration** (cấu hình sai về bảo mật) là khi code có thể đúng, nhưng hệ thống được thiết lập để hở. OWASP Top 10:2025 xếp nó thứ hai (A02), tăng từ thứ năm của bản trước.

Những dạng hay gặp:

- Tính năng thừa còn bật: cổng quản trị, trang mẫu, trang gỡ lỗi.
- Tài khoản và mật khẩu mặc định chưa đổi.
- Lỗi trả về cho khách kèm **stack trace** (danh sách hàm đang chạy lúc lỗi).
- Kho file hay database mở ra internet.

Bucket công khai ở trên thuộc dạng cuối. Cách sửa gốc là tách hai việc: ảnh ở bucket công khai, backup ở bucket riêng tư, và bí mật không bao giờ là file trong bucket.

## Mặc định an toàn

**Secure default** nghĩa là: không cấu hình gì thì hệ thống ở trạng thái **đóng**. Ba luật cho code của bạn:

1. Chế độ gỡ lỗi mặc định tắt. Muốn bật phải nói rõ.
2. Thiếu bí mật thì **không khởi động**. Đừng dùng giá trị dự phòng viết sẵn trên production.
3. Giá trị lạ thì từ chối, đừng đoán.

Chết lúc khởi động là tốt. Deploy trượt ngay, bản cũ vẫn phục vụ. Chạy bằng khóa mặc định thì không ai biết, cho tới khi có người khác cũng biết khóa đó.

## Thứ không nên tới production

Go có một ví dụ rất dễ dính. Chỉ cần dòng `import _ "net/http/pprof"`, các đường dẫn `/debug/pprof/` được đăng ký vào **mux** mặc định. Mux là bảng chọn handler theo đường dẫn. Nếu server công khai của bạn dùng mux mặc định, ai cũng gọi được chúng. Chúng cho xem dòng lệnh khởi động, các goroutine, và cho chạy đo CPU.

Cách làm: server công khai dùng mux **riêng**. Công cụ gỡ lỗi nghe trên `localhost` hoặc mạng quản trị.

ASVS 5.0 (bộ tiêu chí kiểm tra bảo mật ứng dụng của OWASP) có mục 13.4 cho việc này: không để lộ thư mục `.git`, tắt debug ở production, không liệt kê thư mục, không mở tài liệu nội bộ và trang giám sát.

## Trang lỗi nói gì

Khách cần biết hai điều: việc đã hỏng, và mã để báo lại. Chi tiết thuộc về log.

| Gửi cho khách | Ghi vào log |
|---|---|
| "Có lỗi, mã `req-7f3a`" | `req-7f3a`, route, loại lỗi, stack trace |
| không tên bảng, không câu SQL | đủ để bạn tìm nguyên nhân |

Log cũng không được chứa mật khẩu hay token. Bài về log bảo mật nói kỹ.

## Kho bí mật và mã hóa phong bì

**Secret manager** là dịch vụ cất bí mật, cấp quyền đọc theo từng service, ghi lại ai đọc, và giữ nhiều phiên bản. ASVS 13.3.1 yêu cầu dùng một giải pháp như vậy, và cấm để bí mật trong mã nguồn hay trong thứ đã build.

Sim ở trên là **envelope encryption** (mã hóa phong bì). Dữ liệu mã hóa bằng **khóa dữ liệu**. Khóa dữ liệu lại được **master key** gói lại. Master key nằm trong **KMS** (dịch vụ giữ khóa) và không đi ra ngoài. Xoay master key chỉ cần gói lại vài khóa. Xoay khóa dữ liệu mới phải mã hóa lại bản ghi.

Phong bì giúp khi mất bản sao database. Nó **không** giúp khi kẻ tấn công chiếm được app đang chạy, vì app có quyền nhờ KMS mở khóa.

## Biến môi trường: tiện, có giới hạn

Biến môi trường tốt hơn hẳn việc viết bí mật vào code. Nhưng nó có thể lộ qua:

- process con, vì được thừa hưởng nguyên bộ biến;
- công cụ liệt kê process và bản chụp bộ nhớ khi app chết;
- đoạn log "in hết cấu hình" lúc khởi động.

OWASP khuyên tránh khi có cách khác: file gắn vào bộ nhớ chỉ app đọc được, hoặc đọc thẳng từ secret manager. Nếu vẫn dùng biến, đừng in `os.Environ()`, và đừng truyền cả bộ cho chương trình con.

## Xoay khóa mà không dừng app

**Rotation** (xoay khóa) là thay bí mật cũ bằng bí mật mới. Đổi một phát thì mọi phiên đăng nhập đang ký bằng khóa cũ bị đá ra. Nhiều bản app cũng không đổi cùng một giây.

Cách làm là cho hai khóa **sống chung** một thời gian:

1. Thêm khóa mới. Mọi bản app biết nó, nhưng chưa ký bằng nó.
2. Chuyển sang **ký bằng khóa mới**, vẫn **kiểm tra** được cả hai.
3. Chờ lâu hơn hạn sống dài nhất của token cũ.
4. Bỏ khóa cũ.

Mỗi token mang **key id** (tên của khóa đã ký), để server biết dùng khóa nào. Với mật khẩu database cũng theo ý đó: tạo tài khoản hoặc mật khẩu thứ hai, chuyển app sang, rồi mới hủy cái cũ.

:::scene crypto-keys {"mode": "vault", "vaultAction": "rotate", "overlap": true}
Bấm Chạy để xem xoay khóa KEK với giai đoạn sống chung, rồi thử tắt sống chung hoặc đổi sang tình huống lộ bản sao DB.
:::

## Quét bí mật

**Secret scanning** tìm chuỗi trông giống khóa trong code. Đặt nó ở ba chỗ: trước khi commit, lúc push (GitHub gọi là **push protection**), và trong CI. Công cụ nhận ra mẫu đã biết, ví dụ khóa của một nhà cung cấp. Mật khẩu tự đặt như `san123` có thể lọt. Push protection cũng có thể bị người có quyền ghi bỏ qua kèm lý do, nên vẫn cần xem lại.

## Đã lộ thì làm gì

Thứ tự quan trọng:

1. **Thu hồi và đổi** bí mật. Đây là bước duy nhất làm bản bị lộ hết dùng được.
2. Xem log: khóa đó đã bị ai dùng, từ lúc nào.
3. Thay ở mọi chỗ còn giữ bản cũ, rồi kiểm tra app chạy.
4. Ghi lại dòng thời gian và sửa nguyên nhân.

Xóa file rồi commit là **không** đủ: lịch sử git, bản clone và cache vẫn giữ. Tài liệu GitHub cũng nói: đã thu hồi khóa thì thường không cần viết lại lịch sử. Khi khóa đã lộ, không có "thời gian sống chung": hủy ngay, chấp nhận người dùng phải đăng nhập lại.

:::key
Mặc định phải đóng, bí mật phải nằm xa dữ liệu nó bảo vệ, và khóa đã lộ thì **đổi trước, dọn sau**.
:::

# lam-theo

## Cấu hình từ chối khởi động

:::walk go config.go
type Config struct {
	DBPassword string
	Debug      bool
}

func Load(env func(string) string, readFile func(string) ([]byte, error)) (Config, error) {
	var c Config
	b, err := readFile(env("DB_PASSWORD_FILE"))
	if err != nil {
		return c, errors.New("không đọc được file mật khẩu database")
	}
	c.DBPassword = strings.TrimSpace(string(b))
	if c.DBPassword == "" {
		return c, errors.New("mật khẩu database rỗng")
	}
	c.Debug = env("APP_DEBUG") == "true"
	if c.Debug && env("APP_ENV") == "production" {
		return c, errors.New("không được bật APP_DEBUG trên production")
	}
	return c, nil
}
---
6 | Nhận hàm đọc biến và đọc file, nên test được mà không đụng máy thật.
8-11 | Bí mật đến từ file được gắn vào. Thông báo lỗi không in đường dẫn hay nội dung.
12-15 | Rỗng cũng là thiếu. Không có giá trị dự phòng.
16 | Chỉ đúng chuỗi `true` mới bật. Giá trị lạ thì coi là tắt.
17-19 | Tổ hợp nguy hiểm làm app không khởi động.
:::

:::parsons bash
prompt: Xếp các bước xoay khóa ký phiên mà không ai bị đăng xuất.
tạo khóa mới trong secret manager
deploy để mọi bản app kiểm tra được cả khóa cũ và mới
chuyển sang ký token bằng khóa mới
chờ qua hạn sống dài nhất của token ký bằng khóa cũ
gỡ khóa cũ khỏi app và hủy nó
:::

:::monsport apps/api/src/modules/otp/otp-config.ts
MONSPORT kiểm tra cấu hình trước khi mở cổng. Một đoạn:

```ts
const provider = env.OTP_PROVIDER;
if (env.NODE_ENV === 'production' && provider === 'dev') {
  throw new Error('OTP_PROVIDER must not be dev in production.');
}
```

Chế độ `dev` không gửi tin nhắn thật, nên bật nhầm trên production là lỗi cấu hình. App chết lúc khởi động thay vì chạy sai. `main.ts` gọi hàm này cùng hai hàm kiểm tra khác trước khi tạo app.

Trong `.github/workflows/ci.yml`, job `secrets` chạy gitleaks trên các commit mới. Công cụ được ghim phiên bản và kiểm SHA-256 sau khi tải.
:::

:::pitfall In cấu hình để gỡ lỗi
`log.Printf("config: %+v", cfg)` đưa mật khẩu vào log. Hãy cho kiểu chứa bí mật một phương thức `String()` trả về `***`, hoặc chỉ in tên các biến đã được đặt.
:::

:::pitfall Xóa khóa cũ ngay khi đổi
Bản app chưa cập nhật và token đang sống đều còn cần khóa cũ. Xóa ngay thì sự cố là do chính bạn gây ra. Ngoại lệ duy nhất: khóa đã lộ.
:::

## Khi nào làm gọn hơn

- Chạy trên máy mình: file `.env` là đủ, miễn là nó nằm trong `.gitignore` và `.dockerignore`.
- App một bản, một người dùng nội bộ: đổi khóa rồi đăng nhập lại cũng được.
- Mã hóa phong bì đáng làm khi có dữ liệu thật sự nhạy cảm. Đừng thêm nó chỉ cho tên sân.
