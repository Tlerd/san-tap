# doan

## Báo cáo 1.000 dòng mà CPU chạy đỏ

Chủ sân xuất danh sách 1.000 lượt đặt. Endpoint này được gọi 200 lần một phút vào ngày chốt sổ (số ví dụ). CPU của server nhảy lên cao. Cả nhóm đoán: "Chắc query chậm". Ai đó đề xuất thêm index.

Nhưng log cho thấy query chỉ mất 3ms. Phần còn lại nằm trong Go:

```go title="report.go"
func Report(slots []Slot) string {
	out := ""
	for _, s := range slots {
		out += "san " + strconv.Itoa(s.Court) + " luc " + strconv.Itoa(s.Hour) + "h\n"
	}
	return out
}
```

:::predict
q: Với 1.000 dòng, `out += ...` làm gì tốn nhất?
- Gọi `strconv.Itoa` 2.000 lần trong vòng lặp
* Mỗi vòng cấp một chuỗi mới và chép lại toàn bộ phần đã nối
- Chuỗi `out` nằm trên stack nên phải chép ra heap ở cuối
- Vòng `range` chép cả slice ở mỗi bước lặp
why: Chuỗi Go không sửa được. Mỗi `+=` tạo chuỗi mới, chép phần cũ sang. Phần phải chép dài dần, nên tổng công tăng theo **bình phương** số dòng.
:::

Trên máy viết bài này (i7-11800H, Go 1.27.5), bản trên mất khoảng **1,22 ms**, cấp **7,2 MB** qua **1.000** lần cấp phát. Bản dùng `strings.Builder` mất khoảng **20 µs**, cấp **20 KB** qua **1** lần. Máy bạn sẽ ra số khác.

:::sim stack-heap
Chọn "Trả về giá trị", bấm "Bước" tới hết và đếm ô trên heap. Đổi sang "Trả về con trỏ" rồi làm lại. Mô phỏng không đo thời gian: nó chỉ cho thấy khi nào phát sinh việc cho bộ dọn rác.
:::

# hieu

## Thứ tự làm việc

1. Đặt mục tiêu bằng số, ví dụ "p99 của báo cáo dưới 200ms".
2. **Đo** để biết thời gian đi đâu.
3. Sửa **một** chỗ.
4. Đo lại, so với số cũ. Không khá hơn thì bỏ thay đổi.

Đoán thường sai. Code "trông chậm" có khi chiếm 1% thời gian.

## Benchmark

**Benchmark** là một test đo tốc độ. Nó nằm trong file `_test.go`.

```go title="report_test.go"
func BenchmarkReport(b *testing.B) {
	slots := makeSlots(1000) // chuẩn bị, không bị tính giờ
	for b.Loop() {
		Report(slots)
	}
}
```

`b.Loop()` có từ Go 1.24. Nó tự quyết số vòng, chỉ tính giờ phần trong vòng lặp. Nó cũng giữ kết quả lại để compiler không xóa mất code đang đo. Code cũ viết `for i := 0; i < b.N; i++` và phải tự lo hai việc đó.

Chạy bằng `go test -run '^$' -bench . -benchmem`:

```text
BenchmarkPlus-16       1027   1222370 ns/op   7245552 B/op   1000 allocs/op
BenchmarkBuilder-16   64330     19689 ns/op     20480 B/op      1 allocs/op
```

- `ns/op`: nano giây cho một lần gọi.
- `B/op`: số byte cấp trên heap mỗi lần.
- `allocs/op`: số lần cấp phát. **Cấp phát** (allocation) là xin một vùng nhớ mới.

Một lần đo dễ nhiễu. Chạy nhiều lần với `-count=10` rồi so cả dãy, đừng so hai con số lẻ. Số trên laptop đang mở trình duyệt chỉ dùng để so tương đối.

## Profile: thời gian đi đâu

Benchmark nói **bao lâu**. **Profile** nói **ở đâu**. Profile CPU lấy mẫu chương trình đang chạy, khoảng 100 lần mỗi giây, rồi đếm xem mẫu rơi vào hàm nào.

```text
go test -run '^$' -bench . -cpuprofile cpu.out
go tool pprof -top cpu.out
go tool pprof -http=localhost:8090 cpu.out
```

Hai cột hay nhầm:

| Cột | Nghĩa |
|---|---|
| `flat` | thời gian trong **chính** hàm đó |
| `cum` | thời gian trong hàm đó **và mọi hàm nó gọi** |

Hàm `cum` lớn, `flat` nhỏ: nó chỉ gọi đi nơi khác. Hàm `flat` lớn: chính nó đang đốt CPU.

### Đọc flame graph

**Flame graph** là hình các thanh chồng lên nhau. Mỗi thanh là một hàm, thanh bên dưới là hàm nó gọi (giao diện pprof vẽ ngọn lửa ngược).

- **Bề ngang** là số mẫu, tức là thời gian. Đây là thứ cần nhìn.
- Chiều dọc là độ sâu lời gọi, không phải độ chậm.
- Thứ tự trái sang phải **không** phải thứ tự thời gian.

Tìm thanh rộng mà bạn sửa được. Nếu `runtime.scanObject` hay `runtime.mallocgc` rộng, thì bạn đang trả tiền cho cấp phát và dọn rác.

### Profile heap

Profile heap có hai góc nhìn:

- `inuse_space`: bộ nhớ **đang còn giữ**. Dùng khi tìm rò rỉ.
- `alloc_space`: tổng đã cấp từ đầu. Dùng khi muốn giảm việc cho GC.

Server đang chạy thì import `net/http/pprof`. Nó gắn các đường `/debug/pprof/` vào mux mặc định. Profile lộ tên hàm và cách app hoạt động. Vì vậy chỉ mở nó trên một cổng nội bộ, ví dụ `localhost`, không bao giờ công khai.

## Escape: cái gì lên heap

Bài Bộ nhớ đã nói về escape analysis. Khi tối ưu, bạn hỏi compiler:

```text
go build -gcflags=-m .
./r.go:37:28: moved to heap: b
./r.go:15:74: "san " + ... escapes to heap
```

Hay gặp: trả con trỏ tới biến cục bộ, cất vào biến toàn cục, truyền vào interface, slice mà compiler không biết trước cỡ. Đừng cố đuổi hết. Chỉ sửa chỗ profile chỉ ra.

## GC, GOGC và GOMEMLIMIT

GC chạy lại khi heap đạt một **mục tiêu**. Theo tài liệu GC của Go:

```text
mục tiêu = heap còn sống + (heap còn sống + gốc) × GOGC / 100
```

"Gốc" là stack và biến toàn cục. Ví dụ heap sống 100 MB, gốc không đáng kể, `GOGC=100`: mục tiêu khoảng 200 MB. `GOGC=50` cho khoảng 150 MB, tốn CPU hơn vì dọn thường hơn.

`GOMEMLIMIT` là giới hạn **mềm** cho bộ nhớ mà runtime quản lý. Gần chạm trần thì GC dọn gắt hơn. "Mềm" nghĩa là vẫn có thể vượt: Go giới hạn CPU cho GC ở khoảng 50% để chương trình không đứng. Nó cũng không biết bộ nhớ ngoài runtime, như code C. Đặt thấp hơn trần của container, chừa khoảng trống.

GC không cứu được rò rỉ. Thứ còn được tham chiếu thì không bị thu.

## Tái dùng bộ nhớ, và giới hạn của nó

`sync.Pool` giữ các vật tạm để dùng lại, ví dụ buffer mã hóa JSON. Ba điều cần biết:

- Pool có thể vứt vật bất cứ lúc nào. Đừng dùng nó làm cache.
- Trả buffer về rồi thì **không được** giữ slice trỏ vào nó.
- Một buffer phình to 10 MB sẽ nằm lại trong pool. Đừng trả vật quá cỡ.

Chỉ dùng pool khi profile cho thấy cấp phát là vấn đề thật.

## Goroutine bị rò

Goroutine kẹt mãi thì giữ luôn stack và mọi thứ nó trỏ tới. Dấu hiệu: `runtime.NumGoroutine()` chỉ tăng, không giảm.

Nguyên nhân hay gặp: gửi vào channel không còn ai nhận, chờ channel không ai đóng, gọi mạng không có hạn. Xem `/debug/pprof/goroutine` để biết chúng kẹt ở dòng nào. Go 1.27 thêm profile `goroutineleak`. Nó chỉ ra goroutine bị chặn mà không còn đường nào đánh thức. Nó bắt được nhiều trường hợp, không phải tất cả.

:::scene memory-tower
Mở tab "Thử thay đổi". Chọn "Tuần tự hay ngẫu nhiên", rồi chạy cả "Tuần tự" và "Ngẫu nhiên". So "Trúng cache" và "Trượt ra RAM". Hai cách cùng số lần đọc mà khác thời gian: `allocs/op` không cho bạn thấy điều này.
:::

:::key
**Đo, sửa một chỗ, đo lại.** Benchmark nói bao lâu, profile nói ở đâu. Không có hai thứ đó thì tối ưu chỉ là đoán.
:::

# lam-theo

## So hai cách trong một benchmark

:::walk go report_test.go
func BenchmarkReport(b *testing.B) {
	slots := makeSlots(1000)
	for name, f := range map[string]func([]Slot) string{
		"plus":    ReportPlus,
		"builder": ReportBuilder,
	} {
		b.Run(name, func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				f(slots)
			}
		})
	}
}
---
2 | Cùng một dữ liệu cho cả hai cách, cỡ giống thật.
3-6 | Bảng các ứng viên. Thêm cách thứ ba chỉ tốn một dòng.
7 | `b.Run` cho mỗi cách một dòng kết quả riêng.
8 | Giống `-benchmem`, nhưng chỉ cho benchmark này.
9-11 | Chỉ phần này bị tính giờ.
:::

## Chặn lùi bằng một test

Benchmark không tự đỏ khi chậm đi. Số lần cấp phát thì ổn định, nên test được:

```go
func TestReportAllocs(t *testing.T) {
	slots := makeSlots(1000)
	n := testing.AllocsPerRun(100, func() { ReportBuilder(slots) })
	if n > 3 {
		t.Errorf("cấp phát %v lần, muốn tối đa 3", n)
	}
}
```

:::parsons go
prompt: Xếp các dòng của một benchmark có thêm chỉ số riêng ghi số dòng báo cáo.
func BenchmarkBuilder(b *testing.B) {
	slots := makeSlots(1000)
	for b.Loop() {
		ReportBuilder(slots)
	}
	b.ReportMetric(float64(len(slots)), "lines")
}
:::

`ReportMetric` đứng sau vòng lặp. Lần gọi `b.Loop()` đầu tiên đặt lại bộ đếm, và xóa cả chỉ số bạn đã ghi trước đó.

## Trong MONSPORT

MONSPORT không có code Go. Hai thói quen chống lãng phí bộ nhớ thì ngôn ngữ nào cũng dùng được.

:::monsport apps/api/src/modules/admin/stats.service.ts
Thống kê cho quản trị viên để database đếm, không tải từng booking về rồi đếm trong code:

```ts
this.prisma.booking.groupBy({
  by: ['courtId'],
  where: { status: 'CONFIRMED', startAt: inWeek },
  _count: { _all: true },
}),
```

Kết quả chỉ có một dòng cho mỗi sân. Bộ nhớ tăng theo số sân, không theo số lượt đặt.
:::

`notifications.service.ts` chặn danh sách thông báo bằng `take: LIST_LIMIT`, với `LIST_LIMIT = 50`. Danh sách không giới hạn là cách phổ biến nhất để một request ngốn hết bộ nhớ.

## Bẫy thường gặp

:::pitfall Benchmark với dữ liệu 10 phần tử
Vấn đề bậc hai và cache miss chỉ hiện khi dữ liệu đủ lớn. Đo với cỡ giống thật, và thêm một cỡ gấp 10 để xem nó tăng ra sao.
:::

:::pitfall Sửa nhiều thứ một lượt
Thêm pool, đổi thư viện JSON, tăng `GOGC` cùng lúc. Nhanh hơn thì không biết nhờ đâu, chậm hơn thì không biết do đâu.
:::

## Khi nào không cần

- Chưa có ai kêu chậm và số đo đang đạt mục tiêu.
- Thời gian nằm ở database hay mạng: sửa query hoặc số lần gọi trước.
- Đường chạy mỗi ngày một lần, mất 2 giây, không ai chờ. Để code dễ đọc.
