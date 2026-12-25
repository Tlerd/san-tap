# doan

## Hóa đơn ghi 0 đồng, không một lỗi nào trong log

Giả sử app đặt sân của bạn đã tách dịch vụ tính giá ra riêng. Hai bên nói chuyện bằng **gRPC**: gọi hàm qua mạng, hợp đồng viết trong file `.proto`. Dữ liệu được mã hóa bằng **protobuf**, một định dạng nhị phân.

Một PR dọn dẹp xóa field gỡ lỗi `debug_rule` và dồn số cho "đẹp":

```protobuf title="Trước"
message Quote {
  int64 court_fee  = 1; // tiền sân
  int64 debug_rule = 2;
  int64 discount   = 3; // giảm giá
  int64 total      = 4; // phải trả
}
```

```protobuf title="Sau khi dọn"
message Quote {
  int64 court_fee = 1;
  int64 discount  = 2;
  int64 total     = 3;
}
```

Review qua, test qua. Dịch vụ tính giá triển khai trước. Dịch vụ hóa đơn vẫn chạy bản cũ. Một đơn có tiền sân 200.000, giảm 20.000, phải trả 180.000.

:::predict
q: Dịch vụ hóa đơn bản cũ đọc message của đơn này. Nó thấy gì?
- Nó báo lỗi giải mã, vì thiếu mất field số 4
- Nó đọc đúng mọi giá trị, vì tên field không đổi
* Nó thấy giảm giá 180.000 và số tiền phải trả bằng 0
- Nó thấy cả giảm giá lẫn phải trả đều bằng 0
why: Trên đường truyền chỉ có **số field**, không có tên. Bên mới ghi `total` vào số 3. Bên cũ hiểu số 3 là `discount`. Số 4 không ai gửi, nên `total` nhận giá trị mặc định là 0. Số 2 rơi vào `debug_rule` và bị bỏ qua.
:::

Đó là lỗi thứ nhất của gRPC khi chạy thật. Hai lỗi còn lại chỉ hiện khi có tải: lời gọi treo mãi, và ba bản chạy mà một bản làm hết. Nhìn lỗi cuối trước.

:::scene load-balancer-3d
Vào tab "Thử thay đổi". Kéo "Số server" về 1, giữ "Request tới mỗi nhịp" là 2, bấm "Chạy": đó là cảnh mọi lời gọi dồn một bản. Rồi kéo "Số server" lên 3. Cảnh này chia theo từng request, không vẽ kết nối.
:::

# hieu

## Số field là danh tính

Mỗi giá trị trên đường truyền đi kèm một nhãn gồm số field và **wire type**. Wire type cho biết phần dữ liệu dài bao nhiêu, ví dụ số nguyên hay chuỗi byte. Cả ba field tiền đều là `int64`, cùng wire type. Vì vậy bộ giải mã không có cách nào biết mình đang đọc nhầm.

Từ đó suy ra luật:

| Thay đổi | Trên đường truyền |
|---|---|
| Thêm field với số mới | An toàn, bản cũ bỏ qua |
| Đổi tên, giữ số | Đọc đúng, nhưng JSON và code dùng tên cũ sẽ hỏng |
| Đổi số của field | Phá vỡ |
| Xóa field rồi cấp số đó cho field khác | Phá vỡ |
| Đổi kiểu | Tùy cặp kiểu, mặc định coi là phá vỡ |

Khi xóa field, hãy giữ chỗ cả số lẫn tên bằng `reserved`. Trình biên dịch sẽ từ chối ai dùng lại.

```protobuf title="Xóa đúng cách"
message Quote {
  reserved 2;
  reserved "debug_rule";
  int64 court_fee = 1;
  int64 discount  = 3;
  int64 total     = 4;
}
```

Số bị hổng không sao cả. `reserved` cũng không chặn được việc đổi số một field đang sống. Muốn chặn, CI phải so file `.proto` mới với bản trên nhánh chính.

```yaml title="buf.yaml: kiểm tra tương thích"
breaking:
  use:
    - WIRE_JSON
```

```bash
buf breaking --against '.git#branch=main'
```

**Buf** là công cụ cho protobuf. Nhóm luật `WIRE_JSON` bảo vệ cả định dạng nhị phân lẫn JSON.

Một bẫy nữa: field số thường không phân biệt "bằng 0" với "không gửi". Cần phân biệt thì khai báo `optional`. Đổi nghĩa, ví dụ đồng sang nghìn đồng, thì không công cụ nào bắt được. Hãy thêm field mới có tên mới.

## Deadline: chờ tới lúc nào thì bỏ

**Deadline** là thời điểm mà sau đó câu trả lời không còn ích gì. gRPC mặc định **không** đặt deadline, nên người gọi có thể chờ gần như mãi.

Ví dụ: dịch vụ giữ chỗ nhận 25 lời gọi mỗi giây. Một job khác khóa dòng trong database 20 giây. Không có deadline thì 25 × 20 = 500 lời gọi xếp đống. Mỗi cái giữ một goroutine, và có thể giữ cả một kết nối database. Với deadline 500 ms, số đang chờ chỉ khoảng 25 × 0,5 ≈ 13. Đây là Little's Law bạn đã gặp.

Khi quá hạn, người gọi nhận status `DEADLINE_EXCEEDED`. Status là mã kết quả của gRPC, giống status code của HTTP.

Ba điều hay bị hiểu sai:

- **Hết giờ không có nghĩa là thất bại.** Server có thể commit ngay sau khi bạn bỏ cuộc. Kết quả là *không biết*. Gọi lại việc ghi thì cần idempotency key.
- **Server bị hủy, code của bạn chưa chắc dừng.** Code phải truyền `ctx` xuống database, hoặc tự kiểm tra `ctx.Err()`.
- **Chặng sau chỉ được phần còn lại.** Người dùng cho 800 ms, bạn đã tiêu 300 ms, chặng sau còn 500 ms. gRPC gửi đi một khoảng thời gian còn lại, không gửi giờ tuyệt đối, vì đồng hồ hai máy lệch nhau.

Trong Go, deadline nằm trong `context` và tự đi theo lời gọi kế tiếp, miễn là bạn chuyển đúng `ctx`. Viết `context.Background()` giữa chừng là cắt đứt chuỗi.

Mã lỗi cũng là hợp đồng. Sai dữ liệu vào là `INVALID_ARGUMENT`. Hết chỗ là `FAILED_PRECONDITION`. Phụ thuộc đang chết là `UNAVAILABLE`. Để mọi thứ thành `UNKNOWN` thì người gọi không biết có nên thử lại không.

## Một kết nối, một bản

gRPC chạy trên HTTP/2: nhiều lời gọi đi chung một kết nối sống lâu. Cân bằng tải **L4** (tầng kết nối TCP) chọn bản một lần, lúc mở kết nối. Sau đó mọi lời gọi đi theo kết nối ấy.

Ví dụ: hai bản của dịch vụ đặt sân mở sẵn kết nối tới dịch vụ giá. Bạn tăng dịch vụ giá từ 1 lên 3 bản. Hai kết nối cũ vẫn nối vào bản đầu. Hai bản mới ngồi không, dù CPU bản đầu đã 90%.

Giống hai đội thuê sân theo mùa: xây thêm sân mới, họ vẫn đá sân cũ. Chỗ ví dụ này sai: đội đá có thể tự đổi ý, còn kết nối thì không bao giờ tự đổi.

| Cách sửa | Được | Phải chịu |
|---|---|---|
| Proxy **L7** (hiểu HTTP/2) | Chia theo từng lời gọi, client không đổi | Thêm một chặng và một thứ phải vận hành |
| Chia ở client (`round_robin`) | Không thêm chặng | Mọi client phải cấu hình, DNS phải trả đủ IP |
| `MaxConnectionAge` ở server | Kết nối được mở lại định kỳ | Chỉ giới hạn thời gian dính, không chia đều |

Mặc định của client gRPC là `pick_first`: thử lần lượt các địa chỉ và dùng cái đầu tiên nối được. Với `round_robin`, client nối tới mọi địa chỉ rồi xoay vòng. Trên Kubernetes, DNS chỉ trả đủ IP của pod khi Service là **headless** (`clusterIP: None`).

```go title="Chia tải ở client"
conn, err := grpc.NewClient("dns:///pricing:50051",
	grpc.WithDefaultServiceConfig(`{"loadBalancingConfig":[{"round_robin":{}}]}`),
	grpc.WithTransportCredentials(creds))
```

Phát hiện bằng cách nhìn số lời gọi mỗi giây **theo từng bản**. Trung bình cả cụm che mất lỗi này.

:::key
Số field là danh tính, không dùng lại. Mỗi lời gọi có deadline, chặng sau chỉ được phần còn lại. Đơn vị cân bằng phải là lời gọi, không phải kết nối.
:::

# lam-theo

## Truyền phần thời gian còn lại

:::walk go booking_grpc.go
func (s *Server) Reserve(ctx context.Context, req *pb.ReserveRequest) (*pb.ReserveReply, error) {
	if _, ok := ctx.Deadline(); !ok {
		var cancel context.CancelFunc
		ctx, cancel = context.WithTimeout(ctx, 800*time.Millisecond)
		defer cancel()
	}
	quoteCtx, cancelQuote := context.WithTimeout(ctx, 200*time.Millisecond)
	defer cancelQuote()
	quote, err := s.pricing.Quote(quoteCtx, &pb.QuoteRequest{CourtId: req.CourtId})
	if err != nil {
		return nil, err
	}
	if d, _ := ctx.Deadline(); time.Until(d) < 100*time.Millisecond {
		return nil, status.Error(codes.DeadlineExceeded, "không đủ giờ để giữ chỗ")
	}
	return s.repo.Hold(ctx, req, quote)
}
---
2-6 | Người gọi quên đặt deadline thì server tự đặt trần. Con số là ví dụ, hãy chọn theo p99 đo được.
7-9 | Chặng tính giá được tối đa 200 ms. Context con không bao giờ sống lâu hơn context cha, nên cha còn 50 ms thì con còn 50 ms.
10-12 | Trả nguyên lỗi để status của gRPC không bị đổi thành `UNKNOWN`.
13-15 | Không bắt đầu việc ghi khi chắc chắn không kịp. Bỏ sớm rẻ hơn để database làm việc vô ích.
16 | Vẫn truyền `ctx`, để câu lệnh SQL bị hủy khi hết giờ.
:::

:::parsons go
prompt: Xếp các bước đổi kiểu của field "total" sang một kiểu khác mà không làm hỏng bên đang chạy.
thêm field mới với số chưa từng dùng
bên gửi ghi cả field cũ lẫn field mới
bên đọc chuyển sang đọc field mới
chờ đến khi không còn bản nào đọc field cũ
bên gửi ngừng ghi field cũ
xóa field cũ, reserved cả số lẫn tên
:::

## Chuyển một lời gọi từ REST sang gRPC

Đừng đổi cả hệ thống. Làm với **một** lời gọi nóng, theo thứ tự:

1. **Đo.** Profile xem việc đóng gói JSON chiếm bao nhiêu CPU.
2. **Ước lượng trần lợi ích.** Ví dụ JSON chiếm 30% CPU, giả sử protobuf nhanh gấp 5 lần. CPU còn 70 + 30 / 5 = 76%.
3. **Chạy song song.** Hai cửa REST và gRPC gọi chung một hàm nghiệp vụ.
4. **So sánh công bằng.** Cùng máy, cùng bộ request phát lại, mỗi lần một giao thức.
5. **Chuyển dần bằng cờ:** 5%, 25%, 100%. Nhìn tỉ lệ lỗi, p99 và độ lệch tải giữa các bản.
6. **Giữ đường lùi.** Chỉ xóa cửa REST khi một thời gian dài không còn ai gọi.

Nếu 90% thời gian là câu SQL, bước 1 đã bảo bạn dừng.

:::monsport apps/api/src/rust-proxy.ts
MONSPORT không có gRPC hay file `.proto` nào. Nhưng nó đang làm đúng kiểu chuyển đổi này, từ NestJS sang Rust, từng nhóm đường dẫn một.

```ts
export function parseRustRoutes(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((route) => route.trim())
    .filter((route) => route.startsWith('/'));
}
```

Danh sách lấy từ biến môi trường `RUST_ROUTES`. Trong `main.ts`, danh sách rỗng thì proxy không được cài, và mọi request về NestJS. Đó là đường lùi không cần sửa code. ADR 0011 ghi lại quyết định này. File `apps/api/test/oracle-target.ts` cho một bộ test e2e chạy vào server khác qua `ORACLE_BASE_URL`, để so hai bản. `PROGRESS.md` đặt một cổng go/no-go, đo NestJS trước rồi mới quyết định đi tiếp.
:::

:::pitfall Tin rằng "test qua" nghĩa là tương thích
Test của một PR thường dựng cả hai phía từ cùng một file `.proto`. Lỗi đổi số chỉ hiện khi hai phiên bản khác nhau gặp nhau, tức là giữa lúc triển khai.
:::

:::pitfall Gọi lại ngay khi DEADLINE_EXCEEDED
Ngân sách thời gian đã hết, nên lần gọi lại trong cùng request gần như chắc chắn trễ. Nó còn chất thêm việc lên đúng dịch vụ đang chậm.
:::

## Khi nào không cần

- Lời gọi hiếm, và người đọc lỗi là người: REST với JSON dễ thử hơn.
- Phần đóng gói chiếm ít CPU: đổi giao thức không đáng hai bộ hợp đồng.
- Chỉ có một bản chạy: chưa có gì để chia tải.
- Không ai vận hành proxy: đừng thêm proxy.
