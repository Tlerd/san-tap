# doan

## Sự cố dài 6 giây, hỏng suốt nửa tiếng

Server đặt sân làm được tối đa 100 request mỗi giây. Tối nay tải là 80. App mobile gặp lỗi thì tự gửi lại, tối đa 3 lần, mỗi lần cách nhau 1 giây (số ví dụ).

Lúc 20:00 có một đợt vọt 6 giây, tải mới lên 200. Sau đó tải mới về đúng 80. Nhưng 30 phút sau, gần như request nào cũng vẫn lỗi. Không ai deploy gì. Database không hỏng.

:::predict
q: Đợt vọt đã hết từ lâu và 80 nhỏ hơn 100. Vì sao hệ thống không tự hồi?
- Đợt vọt đã làm rò kết nối, và chỉ restart mới trả lại được
* Lỗi sinh ra retry, retry làm quá tải, quá tải lại sinh lỗi
- Server cần thời gian làm nóng lại sau đợt vọt, cứ chờ là hết
- Tải 80 trên 100 vốn đã quá sát trần, nên lúc nào cũng lỗi một nửa
why: Trước đợt vọt, cũng 80 request đó chạy tốt. Đợt vọt chỉ là **cú hích**. Thứ giữ hệ thống ở trạng thái hỏng là vòng lặp: mỗi lỗi tạo thêm tải, và tải đó tạo thêm lỗi.
:::

:::sim feedback-loop {}
Ở "Vòng phản hồi" chọn "Retry và quá tải". Giữ "Số lần retry tối đa" là 3 rồi bấm "Chạy". Sau đó kéo xuống 1 và chạy lại. Cuối cùng để 3 và bật "Retry budget: retry tối đa 10% tải mới".
:::

# hieu

## Kho và dòng chảy

Muốn hiểu một hệ thống theo thời gian, tách hai thứ. **Stock** (kho) là lượng đang tích lại: request đang chờ, kết nối đang giữ, mục đang có trong cache. **Flow** (dòng chảy) là tốc độ đổ vào và rút ra mỗi giây.

Kho chỉ đổi khi hai dòng lệch nhau. Đến 100 mỗi giây mà làm được 80 thì hàng chờ dài thêm 20 mỗi giây. Một phút sau là 1.200 việc. Khi tải về bình thường, kho đó **không biến mất ngay**. Đó là trí nhớ của hệ thống: trạng thái hiện tại phụ thuộc chuyện đã xảy ra.

## Hai loại vòng

**Vòng phản hồi** là khi kết quả quay lại làm thay đổi chính đầu vào của nó.

- **Vòng cân bằng** kéo hệ thống về một đích. Autoscaler thấy CPU cao thì thêm máy, CPU giảm.
- **Vòng khuếch đại** đẩy hệ thống đi xa thêm. Lỗi sinh retry, retry sinh thêm lỗi.

Cách nhận ra: đi một vòng theo các mũi tên. Một thay đổi quay về **cùng chiều** và lớn hơn là khuếch đại. Quay về **ngược chiều** là cân bằng.

Ví dụ ở sân cầu lông: sân đông thì người đến sau bỏ về, đó là vòng cân bằng. Loa hú vì micro thu lại tiếng loa là vòng khuếch đại. Phép so sánh hỏng ở chỗ: tắt micro là loa im ngay, còn hàng chờ đã tích thì vẫn còn.

## Đo vòng retry

Gọi `f` là tỉ lệ lượt gọi bị lỗi. Mỗi request mới sinh 1 lượt đầu, rồi `f` lượt retry thứ nhất, `f²` lượt thứ hai, và cứ thế. Với tối đa 3 retry:

```text title="Hệ số khuếch đại (số ví dụ)"
số lượt cho 1 request = 1 + f + f² + f³
f = 0,05  ->  1,05
f = 0,50  ->  1,88
f = 0,84  ->  3,15
```

Lúc khỏe, retry gần như miễn phí. Lúc hỏng, nó nhân tải lên hơn ba lần. Đúng lúc ta ít sức nhất thì việc lại nhiều nhất.

Sim dùng thêm một giả định: quá tải mà không từ chối sớm thì server chỉ làm xong `sức chứa² / tải`. Với tải 253, server làm xong 40. Vậy `f` = 1 − 40/253 = 0,84. Thay ngược vào: 80 × 3,15 = 252. Con số khép kín: hỏng ở mức này **tự nuôi chính nó**.

## Metastable failure

Bài báo HotOS 2021 đặt tên cho mẫu này là **metastable failure**: hệ thống kẹt ở trạng thái xấu, và vẫn kẹt sau khi nguyên nhân kích hoạt đã hết. **Goodput** (việc làm xong còn dùng được) thấp đến mức vô dụng. Có ba trạng thái:

| Trạng thái | Nghĩa là | Trong ví dụ, với 3 retry |
|---|---|---|
| Ổn định | bị hích vẫn tự hồi | tải tới khoảng 71 |
| Dễ tổn thương | đang khỏe, nhưng một cú hích đủ mạnh là kẹt | tải 72 đến 100 |
| Kẹt | hỏng và tự giữ mình hỏng | sau đợt vọt ở tải 80 |

**Trigger** (cú hích) có thể là deploy, mạng chập chờn, hay đợt vọt. **Sustaining effect** (hiệu ứng duy trì) là vòng giữ cho lỗi sống tiếp. Bài báo coi vòng này mới là nguyên nhân gốc. Sửa cú hích này thì cú hích khác vẫn đẩy bạn vào đúng chỗ cũ.

Có hai con số sức chứa. **Sức chứa quảng cáo** là 100, đo lúc mọi thứ khỏe. **Sức chứa ẩn** là mức tải mà hệ thống còn tự hồi: khoảng 71. Chạy ở 80 là vay an toàn để lấy hiệu suất. Nhiều hệ thống chủ động làm vậy, nhưng phải biết mình đang vay.

Retry không phải vòng duy nhất. Cache trúng 90% cho phép phục vụ gấp 10 lần sức database. Mất cache ở tải cao thì query quá hạn, cache không được nạp lại, nên vẫn trống.

Cách ra khỏi trạng thái kẹt: **phá vòng**, rồi mới mở lại. Tắt hoặc giới hạn retry, từ chối bớt request, đợi hàng chờ cạn, rồi tăng tải từng nấc. Restart giữa lúc tải vẫn gấp ba thường chỉ kẹt lại.

## Độ trễ làm vòng cân bằng dao động

Vòng cân bằng cũng gây rắc rối khi thông tin tới muộn. Autoscaler đặt máy, máy mất vài phút mới sẵn sàng. Nếu nó quên những máy **đã đặt mà chưa tới**, nó thấy vẫn thiếu và đặt nữa. Rồi mọi máy cùng tới, thừa, cắt quá tay, lại thiếu.

:::sim feedback-loop {"mode":"scale"}
Ở "Vòng phản hồi" chọn "Autoscaler trễ". Để "Độ trễ từ lệnh tới hiệu lực" là 6 giây rồi bấm "Chạy". Sau đó bật "Tính cả máy đã đặt nhưng chưa tới" và chạy lại.
:::

Kubernetes HorizontalPodAutoscaler tính `ceil(số pod × chỉ số hiện tại / chỉ số đích)`. Nó bỏ qua độ lệch dưới 10% theo mặc định. Khi giảm, nó nhìn lại 5 phút và lấy mức đề xuất cao nhất. Nó cũng tính dè dặt với pod chưa sẵn sàng. Cả ba đều là cách chống dao động.

## Nhìn cả hệ thống

**Nút thắt di chuyển.** Bạn tăng pool kết nối, request hết chờ pool. Giờ CPU database đầy. Sửa một chỗ chỉ đổi chỗ xếp hàng. Sau mỗi lần sửa, hãy đo lại cả đường.

**Tối ưu cục bộ.** Mỗi client retry nhiều hơn thì tỉ lệ thành công của chính nó tăng. Mọi client cùng làm thì cả hệ sập. Một đội tăng tỉ lệ trúng cache rồi cắt bớt database: hóa đơn đẹp hơn, sức chứa ẩn thấp đi.

**Goodhart's law**: khi một số đo thành mục tiêu, người ta tối ưu số đo thay vì thứ nó đại diện. Mục tiêu "p99 dưới 300ms" có thể đạt bằng cách trả lỗi thật nhanh. Hãy ghép số đo tốc độ với số đo việc làm đúng.

## Điểm đòn bẩy

Donella Meadows xếp 12 nơi can thiệp vào hệ thống, từ yếu tới mạnh. Đây là vài nơi, gắn với sự cố của ta:

| Bậc (1 mạnh nhất) | Nơi can thiệp | Ví dụ |
|---|---|---|
| 12, yếu nhất | con số tham số | nâng timeout từ 2 lên 5 giây |
| 11 | cỡ bộ đệm | hàng đợi dài hơn |
| 9 | độ dài độ trễ | máy mới sẵn sàng nhanh hơn |
| 8 | sức của vòng cân bằng | từ chối sớm khi quá tải |
| 7 | độ lợi của vòng khuếch đại | retry budget |
| 6 | dòng thông tin | server báo client "đang quá tải, đừng thử lại" |
| 3 | mục tiêu hệ thống | đo goodput, không đo "server còn bận" |

Ta hay bắt đầu từ bậc 12 vì nó dễ sửa. Theo Meadows, đó thường là chỗ tác động ít nhất.

:::key
Khi hệ thống không tự hồi, đừng chỉ tìm thứ đã **kích hoạt**. Hãy tìm vòng đang **duy trì**, rồi làm yếu vòng đó.
:::

# lam-theo

## Server nhận ra quá tải kéo dài

Một đợt dồn ngắn làm hàng đợi dài rồi cạn. Quá tải thật thì hàng đợi **không bao giờ cạn**. Bài báo mô tả cách xem thời gian chờ **nhỏ nhất** trong một cửa sổ. Khi nó vẫn cao, server đổi chính sách: ở đây là bỏ lượt retry trước.

:::walk go overload.go
type Guard struct {
	mu       sync.Mutex
	window   time.Duration
	target   time.Duration
	start    time.Time
	minWait  time.Duration
	overload bool
}

func (g *Guard) Observe(now time.Time, queued time.Duration) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.start.IsZero() || now.Sub(g.start) >= g.window {
		g.overload = !g.start.IsZero() && g.minWait > g.target
		g.start, g.minWait = now, queued
		return
	}
	g.minWait = min(g.minWait, queued)
}

func (g *Guard) Admit(attempt int) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	return !g.overload || attempt == 1
}
---
1-8 | `target` là mức chờ chấp nhận được, ví dụ 5ms. `window` dài hơn một đợt dồn thường gặp, ví dụ 100ms.
13-17 | Hết cửa sổ thì phán xét: nếu **ngay cả lượt chờ ít nhất** cũng quá đích, hàng đợi chưa từng cạn.
18 | Trong cửa sổ chỉ cần nhớ số nhỏ nhất.
21-25 | Khi quá tải, lượt đầu vẫn vào, lượt gửi lại bị từ chối ngay. Vòng khuếch đại mất nguồn nuôi.
:::

`attempt` do client gửi trong header. Client xấu có thể khai gian, nên đây không thay được rate limit.

:::parsons go
prompt: Xếp các dòng tính tổng số lượt tới server, khi mỗi vòng retry lại lỗi theo tỉ lệ failRate.
total, share := load, load
for range retries {
	share *= failRate
	total += share
}
return total
:::

:::monsport apps/mobile/src/features/lobby/useLobbyStream.ts
Mỗi thay đổi ở sảnh ghép trận được đẩy tới mọi màn hình đang mở. Mỗi màn hình lại tải dữ liệu. Một đợt nhiều thay đổi có thể thành một đợt request lớn. Client gộp chúng lại:

```ts
const delay = Math.min(DEBOUNCE_MS, Math.max(0, firstEventAt + MAX_WAIT_MS - now));
if (timer !== null) clearTimeout(timer);
timer = setTimeout(() => {
  timer = null;
  firstEventAt = null;
  onChangeRef.current();
}, delay);
```

Sự kiện tới dồn chỉ tạo một lần tải sau khoảng lặng 500ms, và không bị hoãn quá 1 giây. Đây là giảm độ khuếch đại, không phải vòng phản hồi khép kín. Phần server của dự án, `retryOnDeadlock`, thử lại đúng một lần, nên vòng retry ở đó có trần.
:::

:::pitfall Thêm máy giữa lúc đang kẹt
Máy mới có cache trống và phải mở kết nối mới, nên có thể làm database nặng thêm trước khi giúp. Giảm tải trước, rồi mới thêm.
:::

:::pitfall Test chỉ chạy từ trạng thái khỏe
Load test tăng tải đều tới 80 sẽ báo xanh. Hãy bơm một cú hích rồi bỏ đi, và xem hệ thống có **tự về** không.
:::

## Khi nào không cần nghĩ xa thế

Tải đỉnh dưới sức chứa ẩn thì retry thường là đủ, không cần cơ chế đổi chính sách. Một script chạy một mình không có đám đông để khuếch đại. Mỗi cơ chế thêm vào cũng là một vòng mới có thể sai: ngưỡng quá tải đặt quá chặt sẽ từ chối người dùng lúc hệ thống vẫn khỏe.
