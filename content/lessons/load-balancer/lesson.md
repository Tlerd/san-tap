# doan

## Một server, restart sáu lần trong một buổi tối

App đặt sân chạy một bản duy nhất, xử lý được 200 request mỗi giây (số ví dụ). Tối có giải đấu, 260 request mỗi giây đổ về. CPU lên 100%, hàng chờ dài.

Bạn từng cấu hình: endpoint kiểm tra sức khỏe không trả lời trong 5 giây thì hệ thống restart app. Endpoint đó cũng phải xếp hàng. Nó trả lời trễ, app bị restart.

Mỗi lần restart mất 30 giây. Trong 30 giây đó không ai dùng được gì. App sống lại và nhận đúng 260 request mỗi giây như cũ.

:::predict
q: Sau khi app khởi động lại, chuyện gì xảy ra tiếp theo?
- App chạy ổn, vì restart đã xóa hàng chờ và giải phóng bộ nhớ
* App quá tải lại sau ít lâu, vì lượng request đến vẫn lớn hơn sức làm
- App chạy nhanh hơn, vì người dùng đã bỏ cuộc và không quay lại nữa
- App chỉ lỗi ở lần restart đầu, các lần sau nhanh hơn nhờ cache ấm
why: Restart xóa **hàng chờ**, không đổi **tỉ số** giữa việc đến và sức làm. 260 / 200 = 130% nên hàng chờ lại dài. Cần thêm sức, hoặc bớt việc. Health check kiểu "trả lời chậm thì giết" còn làm mất thêm 30 giây mỗi lần.
:::

Giờ hãy thêm server và đặt một người chia việc phía trước.

:::scene load-balancer-3d
Mở tab "Thử thay đổi". Để 3 server, tăng "Request tới mỗi nhịp" lên 2,5. Bật "Server 1 chạy chậm gấp 4", so "Round robin" với "Ít kết nối nhất". Sau đó "Tắt server 1" khi Health check bật, rồi thử lại khi tắt Health check.
:::

# hieu

## Load balancer làm ba việc

**Load balancer** đứng trước nhiều bản app. Khách chỉ biết một địa chỉ. Với mỗi request, nó:

1. Chọn một server còn nhận việc.
2. Chuyển request tới đó và đưa response về.
3. Định kỳ kiểm tra từng server, bỏ server hỏng ra khỏi danh sách.

Nó làm việc ở một trong hai tầng:

| | L4 (tầng TCP) | L7 (tầng HTTP) |
|---|---|---|
| Nhìn thấy | địa chỉ IP, port | path, header, cookie |
| Chia theo | từng kết nối | từng request |
| Hợp khi | giao thức bất kỳ, cần rất nhanh | web API: chia theo path, thử lại, đổi header |

Ba tên hay bị lẫn. **Load balancer** chia tải cho nhiều bản của một app. **Reverse proxy** nhận request thay app: lo TLS, nén, file tĩnh, có ích cả khi chỉ có một bản. **API gateway** là cửa chung cho nhiều service: xác thực, giới hạn tốc độ, định tuyến. Một phần mềm có thể làm vài việc cùng lúc.

## Chọn server nào

**Round robin**: chia lần lượt 1, 2, 3, rồi lại 1. Đơn giản và đủ tốt khi request giống nhau và server mạnh như nhau.

**Least connections**: gửi tới server đang giữ ít request dở nhất. Server chậm giữ request lâu hơn, nên tự nhiên nhận ít hơn. Nó hợp khi có request nhẹ lẫn request nặng.

Nhớ rằng thuật toán chỉ chia việc. Nếu tổng việc lớn hơn tổng sức, không cách chia nào cứu được.

## Health check và thời gian phát hiện

**Health check** là request thử mà load balancer gửi đều đặn. Trượt vài lần liên tiếp thì server bị loại. Đạt lại vài lần thì được nhận lại.

Vì sao cần "vài lần liên tiếp"? Một gói tin rơi không có nghĩa là server chết. Nhưng chờ càng nhiều lần thì càng phát hiện chậm. Ví dụ: kiểm tra mỗi 5 giây, loại sau 2 lần trượt, thì server chết vẫn nhận request tới khoảng 10 giây.

Ba server, 150 request mỗi giây, một server chết. Trong 10 giây đó khoảng 150 / 3 × 10 = 500 request lỗi (số ví dụ). Con số này nhỏ hơn nhiều so với cả app chết 30 giây.

Cẩn thận với health check gọi vào database. Database chậm thì **mọi** server cùng trượt, và load balancer loại hết.

## N+1: tính sức khi mất một bản

**N+1** nghĩa là chạy thêm một bản ngoài số cần thiết. Hãy tính tải mỗi bản ở hai trạng thái:

| Số bản (mỗi bản 200 req/s, tải 260) | Đủ cả | Mất một bản |
|---|---|---|
| 1 | 130% | chết hẳn |
| 2 | 65% | 130% |
| 3 | 43% | 65% |

Hai bản nghe như "có dự phòng", nhưng mất một bản là quay lại vòng quá tải cũ.

## Điều kiện: app phải stateless

**Stateless** nghĩa là server không giữ gì trong bộ nhớ mà request sau cần tới. Request nào vào server nào cũng được.

Nếu session đăng nhập nằm trong một `map` của server 1, request kế tiếp vào server 2 sẽ bị đá ra. Có ba cách:

| Cách | Được | Phải chịu |
|---|---|---|
| Sticky session: luôn gửi một người về một server | không sửa code | server chết thì mất session, tải lệch |
| Session store chung (database, Redis) | server nào cũng như nhau | thêm một lượt đọc, store phải sống |
| Token tự chứa (cookie đã ký) | không cần lưu gì | khó thu hồi trước hạn |

File upload lưu trên đĩa của server, job hẹn giờ trong process, hay cache đếm số lượt cũng là state. Chúng đều gãy khi có bản thứ hai.

## Chỗ nghẽn chuyển xuống database

Bạn tăng từ 3 lên 6 bản app mà throughput không tăng, p99 còn tệ hơn. Lý do: mọi bản cùng dùng một database. Sáu bản, mỗi bản pool 20 kết nối, xin 120 kết nối trong khi database cho tối đa 100.

Phương pháp **USE** giúp tìm chỗ nghẽn. Với mỗi tài nguyên, hỏi ba câu:

- **Utilization**: nó bận bao nhiêu phần trăm?
- **Saturation**: có ai đang phải chờ nó không?
- **Errors**: nó có báo lỗi không?

| Tài nguyên (ví dụ) | Utilization | Saturation | Errors |
|---|---|---|---|
| CPU app | 35% | không | 500 do chờ kết nối |
| Pool kết nối | 100% | nhiều request chờ | timeout |
| CPU database | 96% | hàng đợi dài | "too many clients" |

Lỗi hiện ra ở app, nhưng giới hạn nằm ở database. Trần throughput tính được: database có 8 nhân, mỗi request tốn 10ms CPU, thì tối đa khoảng 8.000 / 10 = 800 request mỗi giây. Con số này không phụ thuộc số bản app.

:::key
Load balancer chỉ có ích khi app **stateless** và chỗ nghẽn **là app**. Tính đủ sức cho lúc **mất một bản**, rồi đo lại: chỗ nghẽn sẽ chuyển đi.
:::

# lam-theo

## Least connections trong vài chục dòng Go

:::walk go balancer.go
type Backend struct {
	URL      string
	inflight int
}

type Pool struct {
	mu       sync.Mutex
	backends []*Backend
}

func (p *Pool) Acquire() (*Backend, func()) {
	p.mu.Lock()
	defer p.mu.Unlock()
	var best *Backend
	for _, b := range p.backends {
		if best == nil || b.inflight < best.inflight {
			best = b
		}
	}
	if best == nil {
		return nil, func() {}
	}
	best.inflight++
	release := sync.OnceFunc(func() {
		p.mu.Lock()
		defer p.mu.Unlock()
		best.inflight--
	})
	return best, release
}
---
1-4 | `inflight` là số request đang dở ở backend này. Nó là thứ least connections so sánh.
12-13 | Chọn và tăng bộ đếm phải nằm trong **cùng một khóa**. Nếu không, hai request cùng thấy một backend rảnh.
15-19 | Tìm backend đang giữ ít việc nhất.
23-28 | `sync.OnceFunc` làm cho gọi `release` hai lần vẫn chỉ trừ một lần. Người gọi viết `defer release()`.
:::

Trong thực tế bạn thường dùng nginx hoặc load balancer của cloud. Viết tay để hiểu vì sao bộ đếm phải trả lại kể cả khi request lỗi.

:::parsons go
prompt: Xếp các bước xử lý một request qua load balancer tự viết.
b, release := pool.Acquire()
if b == nil {
	trả 503 cho khách
}
defer release()
chuyển request tới b.URL
:::

:::monsport apps/api/src/modules/auth/session.guard.ts
MONSPORT chạy tối đa 2 instance trên Cloud Run, và Cloud Run chia tải cho chúng. Session không nằm trong bộ nhớ instance. Cookie đã ký mang `userId` và thời điểm phát hành. Mỗi request đọc lại user từ database:

```ts
const session = readSession(cookieValue(req.headers.cookie, SESSION_COOKIE), this.clock.now());
const user = session ? await this.prisma.user.findUnique({ where: { id: session.userId } }) : null;
const revoked = !!user?.sessionsValidFrom && session!.issuedAt < user.sessionsValidFrom;
```

Đây là cách lai: token tự chứa, cộng một lượt đọc để thu hồi được. Instance nào nhận request cũng cho cùng kết quả. Ngược lại, giới hạn 40 kết nối SSE trong `lobby-events.service.ts` được đếm **riêng từng instance**.
:::

:::pitfall Health check làm sập cả cụm
Đừng để health check của load balancer phụ thuộc vào dịch vụ dùng chung. Một trục trặc nhỏ ở đó sẽ loại mọi server cùng lúc. Kiểm tra "process này còn nhận request được không" trước.
:::

:::pitfall Một load balancer là một điểm chết
Load balancer cũng hỏng được. Dịch vụ cloud chạy sẵn nhiều bản. Tự dựng thì bạn cần ít nhất hai và cách chuyển địa chỉ giữa chúng.
:::

## Khi nào không cần

- CPU lúc đỉnh thấp, và 30 giây downtime khi restart vẫn chấp nhận được.
- Chỗ nghẽn là database. Thêm bản app không làm nó nhanh hơn.
- Request chậm vì một câu query chậm. Chia tải không làm từng request nhanh lên.

Cái giá gồm thêm một chặng mạng, thêm một thành phần phải giám sát, và ràng buộc stateless lên code.
