# doan

## "Đã gửi mã" nhưng không ai nhận được

App đổi sang nhà cung cấp OTP (mã dùng một lần) rẻ hơn. Sáng hôm sau, 40 người (số ví dụ) không đăng ký được. Màn hình nói "Đã gửi mã", điện thoại im lặng. Log không có dòng lỗi nào. Code gọi nhà cung cấp mới trông rất bình thường:

```go title="signup.go"
res, err := vendor.Push(VendorRequest{Msisdn: phone, Body: code})
if err != nil {
	return err
}
log.Println("sent", res.RequestID)
return nil
```

Nhà cung cấp mới đòi số dạng `8490...`, còn app gửi `090...`. Và họ không báo lỗi qua `err`.

:::predict
q: Số điện thoại sai định dạng, nhà cung cấp nhận request HTTP bình thường. Vì sao code báo thành công?
* Lời từ chối nằm trong field trạng thái của `res`, còn `err` vẫn là `nil`
- Go tự bỏ qua lỗi khi hàm trả về hai giá trị
- `log.Println` nuốt lỗi của câu lệnh đứng trước nó
- Request chạy bất đồng bộ nên `err` chưa kịp được gán
why: Với nhiều API, `err` chỉ nói "không nói chuyện được với server". Server **từ chối** thì báo bằng một mã trong thân phản hồi. Ai đó phải dịch mã đó thành lỗi của app.
:::

# hieu

## Chỗ lệch giữa hai bên

Code của bạn có ngôn ngữ riêng: "gửi mã này cho số này, được hay không". Thư viện ngoài có ngôn ngữ khác. Chúng lệch nhau ở bốn chỗ:

- **Tên**: `phone` so với `Msisdn`.
- **Đơn vị và định dạng**: `090...` so với `8490...`, giây so với mili giây.
- **Lỗi**: `error` so với mã số trong phản hồi.
- **Hành vi**: cái nào thử lại được, cái nào không.

## Adapter: người phiên dịch

**Adapter** là một lớp mỏng cài đặt interface **của bạn** bằng cách gọi thư viện **của họ**. Thứ tự làm quan trọng:

1. Viết interface theo nhu cầu của app, không nhìn tài liệu nhà cung cấp.
2. Viết adapter dịch bốn chỗ lệch ở trên.
3. Lắp adapter vào ở `main`.

```go title="port.go"
type OtpSender interface {
	Send(phone, code string) error
}
```

Dịch lỗi là phần dễ làm ẩu nhất. App cần biết **quyết định** tiếp theo: thử lại, bảo người dùng sửa số, hay báo động. Nên hãy trả vài lỗi có tên, và giữ lại mã gốc trong thông điệp để còn điều tra. Đừng để mã của nhà cung cấp lọt ra ngoài adapter. Nếu service viết `if res.Status == 7`, bạn chưa có adapter.

Đừng bịa thông tin. Nếu nhà cung cấp dùng một mã cho cả "số bị chặn" và "hết tiền tài khoản", adapter không thể tách hai việc đó.

Một người anh em là **Facade**: một hàm của bạn gói nhiều bước của thư viện, ví dụ resize, upload rồi đặt quyền cho ảnh sân. Adapter giấu chỗ **lệch**. Facade giấu chỗ **rườm rà**.

## Decorator: bọc thêm việc, giữ nguyên kiểu

Bạn muốn ghi log và thử lại khi mạng chập chờn. Nhét vào adapter thì mỗi nhà cung cấp phải viết lại. Thay vào đó, viết một hàm **nhận** một `OtpSender` và **trả** một `OtpSender`:

```go title="log.go"
type loggingSender struct{ next OtpSender }

func (s loggingSender) Send(phone, code string) error {
	err := s.next.Send(phone, code)
	log.Printf("otp send err=%v", err)
	return err
}
```

Đó là **Decorator**. Vì đầu vào và đầu ra cùng kiểu, bạn xếp chồng được nhiều lớp. Bên gọi không biết có lớp nào. Trong Go, middleware HTTP chính là dạng này: `func(http.Handler) http.Handler`.

:::scene object-blocks {"mode":"adapter"}
Tắt Adapter rồi bật lại: nhìn lời gọi dừng ở đâu.
:::

## Thứ tự bọc là hành vi

Lớp ngoài thấy lời gọi trước và thấy kết quả sau cùng. Giả sử gửi lỗi tạm thời hai lần rồi mới được:

| Cách lắp | Số dòng log | Log trả lời câu hỏi |
|---|---|---|
| `log(retry(adapter))` | 1 | Người dùng cuối cùng nhận được gì? |
| `retry(log(adapter))` | 3 | Đã gọi nhà cung cấp mấy lần, mỗi lần ra sao? |

Không cách nào "đúng" chung. Chúng trả lời hai câu khác nhau. Nhưng có thứ tự **sai** thật: đặt cache bên ngoài lớp kiểm tra quyền, thì người đã bị khóa vẫn đọc được dữ liệu cũ.

Retry cũng có hai điều kiện. Chỉ thử lại lỗi **tạm thời**, ví dụ server bận. Số sai thì thử mười lần vẫn sai. Và thử lại có thể làm người dùng nhận hai tin, vì timeout không cho biết tin đã đi chưa.

Retry còn làm tăng tải đúng lúc server đang yếu. Hãy xem trước, bài về timeout và retry sẽ đi sâu hơn.

:::sim retry-storm
Chạy "Ngay lập tức", ghi đỉnh tải. Đổi sang "Lũy thừa + jitter", bật retry budget, rồi so lại.
:::

## Proxy và Factory

**Proxy** trông giống decorator, nhưng mục đích là **kiểm soát truy cập**: nó có quyền không gọi vào trong. Cache và kiểm tra quyền là proxy.

**Factory** là một chỗ duy nhất đọc cấu hình rồi trả ra bản cài đặt đã bọc đủ lớp. Cấu hình lạ phải thất bại to. Đừng lặng lẽ rơi về bản giả lúc chạy thật.

:::key
Adapter đổi **ngôn ngữ**, Decorator thêm **việc** mà giữ nguyên kiểu. Lỗi của nhà cung cấp phải được dịch ở adapter.
:::

# lam-theo

## Adapter rồi mới bọc

:::walk go sender.go
var ErrTemporary = errors.New("thử lại được")

type acmeSender struct{ api AcmeAPI }

func (s acmeSender) Send(phone, code string) error {
	res, err := s.api.Push("84"+phone[1:], "Mã của bạn là "+code)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrTemporary, err)
	}
	if res.Status != 0 {
		return fmt.Errorf("acme từ chối, mã %d", res.Status)
	}
	return nil
}

func NewSender(provider string, api AcmeAPI) (OtpSender, error) {
	if provider != "acme" {
		return nil, fmt.Errorf("không biết nhà cung cấp %q", provider)
	}
	return loggingSender{next: acmeSender{api}}, nil
}
---
1 | Lỗi có tên mà app hiểu. Lớp retry chỉ cần hỏi `errors.Is(err, ErrTemporary)`.
6 | Dịch định dạng số ngay tại biên. Phần còn lại của app vẫn dùng số `0...`.
7-9 | Lỗi truyền tải. `%w` giữ lỗi có tên để bên ngoài nhận ra.
10-12 | Server trả lời nhưng từ chối. Đây là chỗ sự cố ở trên lọt qua. Mã gốc nằm trong thông điệp.
16-21 | Factory: chọn bản cài đặt và lắp lớp bọc ở một chỗ. Tên lạ thì báo lỗi ngay lúc khởi động.
:::

:::parsons go
prompt: Xếp các bước của một lớp bọc retry.
nhận hàm gửi gốc và số lần tối đa
trả về một hàm mới cùng chữ ký
  lặp tối đa số lần cho phép
    gọi hàm gốc
    nếu thành công hoặc lỗi vĩnh viễn thì thoát vòng lặp
    còn lại là lỗi tạm thời: chờ một chút rồi lặp tiếp
  sau vòng lặp, trả lỗi của lần gọi cuối
:::

:::monsport apps/api/src/modules/otp/otp-sender.ts
`OtpSender` trong `otp.types.ts` là interface của app: `send(phone, code, channel)`. `EsmsOtpSender` là adapter cho eSMS. Nó kiểm tra **cả hai** loại thất bại:

```ts
if (!res.ok) {
  throw new Error(`eSMS send failed with HTTP ${res.status}`);
}

const data = (await res.json()) as { CodeResult?: string };
if (data.CodeResult !== '100') {
  throw new Error(`eSMS send failed with CodeResult ${data.CodeResult ?? 'unknown'}`);
}
```

`DevOtpSender` ghi mã vào database để test. `otp.module.ts` là factory: đọc `OTP_PROVIDER`, và nếu chưa cấu hình thì trả một sender **ném lỗi** khi được gọi. Ở module push, `WebPushSender` cũng là adapter: nó đổi lỗi của thư viện `web-push` thành `PushSendError` với ba loại `timeout`, `network`, `invalid`.
:::

:::pitfall Lớp bọc nuốt lỗi
Decorator ghi log rồi `return nil` biến mọi thất bại thành thành công. Luôn trả lại đúng lỗi nhận được, và test riêng nhánh lỗi.
:::

:::pitfall Log lộ mã OTP
Lớp log thấy mọi tham số. Đừng ghi mã, và che số điện thoại, ví dụ `090****567`. Log thường được nhiều người đọc hơn database.
:::

## Khi nào không bọc

- Một chỗ gọi, không có luật nào dựa vào kết quả chi tiết, hình dạng đã khớp.
- Một mối quan tâm, một chỗ, hiếm đổi: viết thẳng trong hàm.
- Framework đã có middleware làm đúng việc đó.
- Việc cần chen **giữa** hai bước bên trong hàm: decorator chỉ thấy trước và sau.

Mỗi lớp bọc thêm một tầng trong stack trace. Ba lớp bọc cho một hàm năm dòng là quá tay.
