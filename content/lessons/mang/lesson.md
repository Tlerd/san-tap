# doan

## Server rất nhanh, người dùng vẫn chờ

Ví dụ: server đặt sân xử lý một request trong 15 ms. Nhưng server đặt ở Mỹ, khách ở Việt Nam, mỗi lượt đi-về mất 200 ms. Khách mở app, bấm "Đặt sân", và chờ hơn nửa giây.

Một đồng nghiệp đề nghị mua gói mạng server nhanh gấp 10 lần.

:::predict
q: Request và câu trả lời đều chỉ vài KB. Gói mạng nhanh gấp 10 giúp được bao nhiêu?
- Nhanh gấp 10 lần
- Nhanh gấp đôi
* Gần như không đổi
why: Vài KB đi qua đường mạng trong chớp mắt. Thời gian nằm ở việc tín hiệu phải **đi rồi về** nhiều lượt trên quãng đường dài.
:::

:::sim tcp-http-timeline
Kéo RTT lên 200 ms. Tắt "Gửi 6 request" để xem một request. Sau đó bật lại, tắt rồi bật "Keep-alive", và thử "HTTP/2 multiplexing". So tổng thời gian. Số trong mô hình là số ví dụ.
:::

# hieu

## Địa chỉ: IP, cổng, tên miền

Hãy nghĩ tới việc gửi thư tới một cụm sân. Phải có địa chỉ tòa nhà, số phòng, và cuốn danh bạ để tra tên ra địa chỉ. Phép so sánh hỏng ở chỗ: thư đi nguyên một phong bì, còn dữ liệu mạng bị cắt thành nhiều mảnh nhỏ.

- **IP address**: địa chỉ của một máy trên mạng, như tòa nhà.
- **Port** (cổng): số chỉ chương trình nào trong máy, như số phòng. HTTPS thường dùng 443.
- **Domain** (tên miền): tên dễ nhớ, ví dụ `santap.example`.
- **DNS** (Domain Name System): danh bạ đổi tên miền thành IP.

Máy bạn hỏi một máy chủ DNS. Câu trả lời kèm **TTL**, tức số giây được phép nhớ lại. Trong thời gian đó, không cần hỏi nữa. Vì vậy đổi IP của server không có tác dụng ngay với mọi người.

**Gói tin** (packet) là một mảnh dữ liệu có ghi địa chỉ nguồn và đích. **Router** là máy đọc địa chỉ đích rồi chuyển gói sang chặng kế.

## Card mạng và khoảng cách

**NIC** (card mạng) đổi byte thành tín hiệu điện, ánh sáng hoặc sóng vô tuyến, và ngược lại. Mỗi khung Ethernet thường chở tối đa khoảng 1500 byte, nên dữ liệu lớn phải cắt ra.

Hai thứ hay bị lẫn:

| | **Latency** (độ trễ) | **Bandwidth** (băng thông) |
|---|---|---|
| Nghĩa | Một bit đi tới nơi mất bao lâu | Mỗi giây chở được bao nhiêu bit |
| Ở cụm sân | Thời gian chạy từ cổng tới sân | Số người qua cửa mỗi phút |
| Giúp khi | Request nhỏ, nhiều lượt | Tải ảnh, video, file lớn |

Ánh sáng trong cáp quang đi khoảng 200.000 km mỗi giây. Đó là trần vật lý: đường xa thì không thể nhanh. **RTT** (round-trip time) là thời gian đi rồi về một lượt.

## TCP: đường ống không mất, đúng thứ tự

Mạng có thể làm rơi, lặp, hay đảo thứ tự gói. **TCP** che những việc đó. Nó đánh số byte, bên nhận xác nhận đã tới đâu, và bên gửi gửi lại phần thiếu.

Trước khi gửi dữ liệu, hai bên **bắt tay ba bước**:

1. Client gửi `SYN`: "tôi muốn nối".
2. Server trả `SYN-ACK`: "được".
3. Client gửi `ACK`: "nhận rồi".

Client được gửi dữ liệu cùng bước 3, nên bắt tay tốn một RTT.

Điều quan trọng cho lập trình viên: TCP là một **dòng byte**, không có ranh giới tin nhắn. Bạn gửi hai request, bên kia có thể đọc được nửa request đầu, hoặc cả hai dính liền.

## TLS: khóa đường ống

**TLS** làm ba việc: mã hóa để người giữa đường không đọc được, phát hiện dữ liệu bị sửa, và kiểm tra server đúng là chủ tên miền. Việc kiểm tra dựa trên **chứng chỉ** (certificate) do một tổ chức được tin cấp. **HTTPS** là HTTP chạy trên TLS.

TLS 1.3 thường tốn thêm một RTT cho lần nối mới.

## HTTP: ngôn ngữ của request

**HTTP** quy định hình dạng của yêu cầu và trả lời. Một request HTTP/1.1 là chữ:

```text title="Một request đặt sân"
POST /api/bookings HTTP/1.1
Host: santap.example
Content-Type: application/json
Content-Length: 13

{"courtId":3}
```

Dòng đầu là **method** và đường dẫn. Sau đó là các **header** (dòng mô tả), một dòng trống, rồi **body**. `Content-Length` cho biết body dài bao nhiêu byte.

**Keep-alive** nghĩa là giữ kết nối để dùng cho request sau. HTTP/1.1 làm vậy mặc định, nên request sau khỏi bắt tay lại. Trên một kết nối HTTP/1.1, thông thường request sau chờ trả lời của request trước. **HTTP/2** cho nhiều request chạy xen nhau trên cùng một kết nối, gọi là **multiplexing**. HTTP/3 thay TCP bằng QUIC trên UDP; bài này không đi sâu.

## Phong bì lồng phong bì

Dữ liệu đặt sân được bọc nhiều lớp trước khi ra khỏi máy:

| Lớp | Thêm gì | Ai đọc |
|---|---|---|
| HTTP | Method, đường dẫn, header, JSON | App ở server |
| TLS | Mã hóa toàn bộ phần HTTP | Đầu kết thúc TLS |
| TCP | Cổng nguồn, cổng đích, số thứ tự | Kernel hai đầu |
| IP | Địa chỉ IP nguồn và đích | Mọi router trên đường |
| Ethernet hoặc Wi-Fi | Địa chỉ của chặng kế tiếp | Thiết bị ngay bên cạnh |

Router chỉ cần đọc lớp IP để chuyển gói. Nó không đọc được JSON đã mã hóa. Ở chiều nhận, server bóc từ lớp dưới lên lớp trên.

Giả sử một gói bị rơi giữa đường. Bên gửi không thấy xác nhận nên gửi lại. App không nhận lỗi nào, chỉ thấy request chậm hơn.

## Cộng lại một lượt bấm

Ví dụ: RTT 40 ms, DNS mất 20 ms, server xử lý 15 ms.

| Bước | Lần đầu | Kết nối đã mở |
|---|---|---|
| DNS | 20 | 0 |
| TCP | 40 | 0 |
| TLS | 40 | 0 |
| HTTP đi và về | 40 | 40 |
| Xử lý | 15 | 15 |
| Tổng (ms) | 155 | 55 |

:::scene request-journey
Mở tab "Thử thay đổi". Chọn "Nơi đặt server" là Mỹ rồi bấm "Gửi request". Bấm "Gửi request kế tiếp" và so hai con số. Tắt "Keep-alive" rồi làm lại.
:::

:::key
Request nhỏ bị chậm vì **số lượt đi-về nhân với khoảng cách**. Bớt lượt (giữ kết nối, gộp lời gọi) và đặt server gần người dùng.
:::

# lam-theo

## Một client biết chờ có hạn

:::walk go client.go
var client = &http.Client{Timeout: 3 * time.Second}

func FreeSlots(url string) ([]byte, error) {
	res, err := client.Get(url)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("server trả %d", res.StatusCode)
	}
	return io.ReadAll(res.Body)
}
---
1 | Tạo **một** client dùng chung, để nó giữ và dùng lại kết nối. `Timeout` tính cả lúc nối và đọc body.
4 | Một dòng này gồm DNS, TCP, TLS (nếu chưa có kết nối) và gửi request.
8 | Đóng body. Quên đóng là rò kết nối.
9-11 | Lỗi HTTP không làm `err` khác `nil`. Phải tự xem status.
12 | Đọc hết body. Đọc dở thì kết nối có thể không dùng lại được.
:::

Ba giây là số ví dụ. Chọn timeout theo việc người dùng chịu chờ được bao lâu.

:::parsons go
prompt: Xếp các chặng của request HTTPS đầu tiên tới một server mới.
hỏi DNS để đổi tên miền thành IP
bắt tay TCP với IP đó ở cổng 443
bắt tay TLS và kiểm tra chứng chỉ
gửi request HTTP qua đường đã mã hóa
server xử lý và gửi trả lời
giữ kết nối mở cho request sau
:::

:::monsport packages/client/src/api.ts
Mọi lời gọi API của app MONSPORT đi qua một hàm nhỏ:

```ts
const res = await fetch(path, {
  credentials: 'same-origin',
  ...rest,
  headers: json === undefined ? rest.headers : { 'content-type': 'application/json', ...rest.headers },
  body: json === undefined ? rest.body : JSON.stringify(json),
});
```

`path` là đường dẫn tương đối như `/api/bookings`. Web và API được phục vụ từ cùng một địa chỉ, nên trình duyệt dùng lại được kết nối đã mở. `fetch` lo DNS, TCP, TLS. Hàm này không tự đặt timeout, nên giới hạn chờ là của trình duyệt. Trên Cloud Run, TLS kết thúc ở cửa của nền tảng, rồi request vào container bằng HTTP thường.
:::

:::pitfall Tạo client mới cho mỗi lời gọi
`http.Client` với `Transport` mới mỗi lần thì không có kết nối nào để dùng lại. Mỗi request trả đủ giá DNS, TCP, TLS.
:::

:::pitfall Coi timeout là "chưa làm"
Hết giờ chờ không cho biết server đã nhận request hay chưa. Gửi lại lệnh đặt sân có thể tạo đơn thứ hai. Track sau học cách chống.
:::

## Khi nào không cần lo mạng

Hai dịch vụ chạy trong cùng một process thì gọi hàm, đừng gọi HTTP. Tách service chỉ để "cho đẹp" thêm lượt đi-về, thêm lỗi, và thêm timeout phải xử lý.
