# doan

## Test tải xanh, tối mở bán thì sập

Trước đợt mở đặt sân Tết, bạn chạy test tải: 10 người dùng ảo, mỗi người gửi request, **chờ trả lời**, rồi gửi tiếp. Kết quả: p99 bằng 120ms, không lỗi. Bạn yên tâm.

Tối mở bán, khoảng 150 người mở trang mỗi giây. Server chậm dần rồi trả lỗi hàng loạt. (Số ví dụ.)

:::predict
q: Vì sao test với 10 người dùng ảo không thấy trước được?
- Vì 10 người dùng ảo gửi quá ít byte để làm đầy đường truyền mạng
- Vì test tải chạy trên cùng máy nên bỏ qua độ trễ của mạng
- Vì p99 chỉ có nghĩa khi có hơn một triệu mẫu đo
* Vì khi server chậm, 10 người đó tự gửi chậm lại theo, còn khách thật thì không
why: Người dùng ảo chờ trả lời rồi mới gửi tiếp, nên tải tối đa bị khóa theo tốc độ của server. Khách mới vẫn đến đều dù server đang chậm.
:::

:::sim queue-latency
Giữ "Số worker" 10 và "Thời gian xử lý trung bình" 100ms, tức sức làm khoảng 100 request mỗi giây. Để "Tốc độ đến (λ)" 80, bấm "Chạy" và ghi p99. Đặt 110 rồi "Làm lại" và "Chạy": xem "Đang chờ" và "Goodput (kịp timeout)". Mô phỏng này gửi theo tốc độ đến, không chờ trả lời.
:::

# hieu

## Mỗi loại test trả lời một câu hỏi

| Loại | Tải | Câu hỏi |
|---|---|---|
| **Smoke** | rất nhỏ, vài phút | script đúng chưa, hệ thống còn chạy không |
| **Load** | bằng mức bận bình thường | giờ cao điểm có đạt mục tiêu không |
| **Stress** | vượt mức bình thường | quá tải thì hỏng kiểu gì |
| **Soak** | mức thường, nhiều giờ | có rò bộ nhớ, rò kết nối, đầy đĩa không |
| **Spike** | tăng vọt đột ngột | mở bán có sống không, sau đó có hồi không |
| **Breakpoint** | tăng dần tới khi gãy | giới hạn nằm ở đâu |

Luôn chạy smoke trước. Script sai mà đổ 1.000 request mỗi giây thì chỉ đo được trang lỗi.

## Mô hình đóng và mô hình mở

**Mô hình đóng**: có N người dùng ảo. Mỗi người chỉ gửi tiếp khi đã nhận trả lời. Server chậm thì tải giảm theo.

**Mô hình mở**: request đến theo **tốc độ** bạn đặt, không quan tâm server trả lời chưa. Đây là cách khách lạ đến trang web công khai.

Little's Law cho thấy trần của mô hình đóng: số xong mỗi giây bằng số người chia thời gian một vòng. 10 người, mỗi vòng 100ms, tối đa 100 request mỗi giây. Server chậm thành 1 giây một vòng thì chỉ còn 10.

Mô hình đóng vẫn đúng khi thật sự có số client cố định, ví dụ 20 worker đọc hàng đợi.

:::scene traffic-guard {"mode": "overload", "rate": 6, "limit": false}
Chạy với mô hình mở rồi mô hình đóng ở cùng số request, so thời gian chờ.
:::

## Coordinated omission: đo thiếu đúng lúc tệ nhất

Công cụ gửi 100 request mỗi giây qua một kết nối, trong 100 giây. Giữa chừng server đứng 1 giây.

- Đo từ **lúc gửi thật**: công cụ đứng chờ, nên chỉ có **một** mẫu chậm trong khoảng 9.900 mẫu. p99,9 vẫn 1ms.
- Đo từ **lúc đáng lẽ phải gửi**: khoảng 100 request bị dời lịch, mỗi cái chậm từ 1 giây trở xuống. p99,9 gần 900ms.

Khách thật trải qua con số thứ hai. Hiện tượng công cụ "phối hợp" với server để bỏ mẫu chậm gọi là **coordinated omission** (bỏ sót có phối hợp).

Cách tránh: dùng mô hình mở, và tính độ trễ từ lịch dự kiến. `wrk2` làm theo cách này.

## k6 trong một phút

**k6** là công cụ test tải, viết kịch bản bằng JavaScript. Executor `constant-arrival-rate` là mô hình mở.

```javascript title="booking.js"
import http from 'k6/http';

export const options = {
  scenarios: {
    open: {
      executor: 'constant-arrival-rate',
      rate: 150, timeUnit: '1s', duration: '5m',
      preAllocatedVUs: 200, maxVUs: 1000,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(99)<500'],
  },
};

export default function () {
  http.get('http://localhost:3000/api/venues');
}
```

**Threshold** là tiêu chí đạt. Không đạt thì k6 thoát với mã khác 0, nên CI chặn được. Đọc thêm `dropped_iterations`: số lượt k6 **không gửi được** vì hết người dùng ảo. Số này lớn nghĩa là tải thật thấp hơn tải bạn nghĩ. Nguyên nhân có thể là cấu hình thiếu, hoặc server đã quá chậm.

Chỉ đổ tải vào hệ thống **của bạn**, hoặc khi có văn bản cho phép. Đổ tải vào hệ thống người khác là tấn công.

## Đọc kết quả

Xem percentile, không xem trung bình. Xem cùng lúc ba thứ: độ trễ, tỉ lệ lỗi, và số việc hoàn thành đúng hạn. Lỗi trả về nhanh có thể làm p99 **đẹp lên** trong khi hệ thống đang hỏng.

Phía server, sách SRE gợi ý bốn tín hiệu: độ trễ, lưu lượng, lỗi, độ bão hòa. **Độ bão hòa** là tài nguyên sắp cạn: CPU, pool kết nối, hàng đợi. Máy phát tải cũng phải được theo dõi. Nó hết CPU thì số đo vô nghĩa.

## Dữ liệu test và một thay đổi mỗi lần

- Database gần cỡ thật. Query trên 100 dòng và trên 1 triệu dòng là hai chuyện.
- Dữ liệu phân tán như thật. Mọi người cùng đặt một sân đo tranh chấp khóa. Mỗi người một sân thì không thấy tranh chấp.
- Không dùng dữ liệu cá nhân thật. Không để test gửi SMS thật.
- Mỗi lần chạy đổi **một** thứ, giữ nguyên tải và dữ liệu. Ghi lại cấu hình và kết quả.

## Từ điểm gãy tới kế hoạch dung lượng

Tăng tải từng nấc, mỗi nấc giữ vài phút. **Điểm gãy** là nấc đầu tiên vi phạm mục tiêu. Nấc ngay trước đó là sức chịu dùng được.

Ví dụ: một instance đạt mục tiêu tới 300 request mỗi giây. Bạn chỉ muốn dùng 50% để còn chỗ cho đợt dồn. Đỉnh dự kiến 400.

```text
mỗi instance dùng:  300 × 50% = 150
số instance:        400 / 150 = 2,67 → 3
dự phòng hỏng một:  3 + 1     = 4
```

Kiểm lại với 4 instance thật. Database dùng chung không nhân lên theo, nên có thể gãy trước.

:::key
Phát tải theo **lịch**, đo từ **lịch**, và đếm cả lượt **không gửi được**. Thiếu một trong ba, số đẹp có thể là số giả.
:::

# lam-theo

## Tìm nấc gãy

:::walk go ramp.go
type Result struct {
	P99     time.Duration
	Errors  float64
	Dropped int
}

func Passes(r Result) bool {
	return r.P99 <= 500*time.Millisecond && r.Errors <= 0.01 && r.Dropped == 0
}

func Capacity(rates []int, run func(rate int) Result) int {
	best := 0
	for _, rate := range rates {
		if !Passes(run(rate)) {
			break
		}
		best = rate
	}
	return best
}
---
1-5 | Ba số của một nấc tải.
7-9 | Đạt khi **cả ba** đạt. Chỉ xem p99 sẽ cho qua một server trả lỗi rất nhanh.
11 | `rates` tăng dần, ví dụ 50, 100, 150. `run` chạy một nấc thật.
14-16 | Dừng ở nấc gãy đầu tiên. Một nấc cao hơn tình cờ đạt không đáng tin.
:::

:::parsons go
prompt: Xếp các dòng phát request theo lịch cố định, không chờ request trước xong.
start := time.Now()
for i := range total {
	at := start.Add(time.Duration(i) * interval)
	time.Sleep(time.Until(at))
	wg.Go(func() { record(at, call()) })
}
wg.Wait()
:::

Vòng này chưa giới hạn số request đang chạy. Bài tập 2 bắt bạn thêm giới hạn và đếm lượt bị bỏ.

## Trong MONSPORT

Trong code MONSPORT chưa thấy kịch bản test tải tự động. Nhưng có nguyên liệu cho dữ liệu test.

:::monsport apps/api/prisma/seed.ts
Script tạo dữ liệu mẫu dựng mọi dòng từ một mốc `now` đưa vào, nên dữ liệu không bị rơi về quá khứ. Nó **từ chối** chạy với database không ở localhost, vì nó xóa bảng trước:

```ts
if (!/@localhost[:/]/.test(url)) throw new Error('The seed runs only against a database on localhost.');
```

Script test tải của bạn cũng nên có chốt như vậy. Bộ dữ liệu demo quá nhỏ để đo tải: cần sinh thêm nhiều chủ sân và lượt đặt.
:::

## Bẫy thường gặp

:::pitfall Chạy một phút rồi kết luận
Cache còn lạnh, autoscaling chưa kịp, rò rỉ chưa lộ. Có giai đoạn khởi động, rồi giữ tải đủ lâu.
:::

:::pitfall Đo trên laptop rồi suy ra production
Máy khác, mạng khác, database khác. Laptop chỉ giúp so **trước và sau** một thay đổi.
:::

## Khi nào không cần

- Công cụ nội bộ vài người dùng: theo dõi số thật là đủ.
- Chưa có mục tiêu độ trễ: đặt mục tiêu trước, nếu không bạn không biết thế nào là gãy.
- Đang sửa một hàm chậm: benchmark và profile nhanh hơn nhiều.
