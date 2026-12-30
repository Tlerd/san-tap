# doan

## Trận 4 người có 6 người

Trận cầu lông ghép đôi nhận tối đa 4 người. Tối nay sân báo có 6 người tới, cả 6 đều có tin "Bạn đã vào trận". Server của bạn viết bằng Go và kiểm tra chỗ trống rất cẩn thận:

```go title="match.go"
func (m *Match) Join(id int) error {
	if len(m.players) >= m.capacity {
		return ErrFull
	}
	m.saveSlowly(id) // gọi database, vài mili giây
	m.players = append(m.players, id)
	return nil
}
```

Server HTTP của Go xử lý mỗi kết nối trong một **goroutine** riêng, nên nhiều request chạy xen nhau. Goroutine là một luồng thực thi nhẹ do Go quản lý. Chữ `go` trước một lời gọi hàm tạo ra một goroutine. (Số người trong chuyện là ví dụ.)

:::predict
q: Trận còn 1 chỗ. Ba request `Join` tới gần như cùng lúc. Kết quả nào **có thể** xảy ra?
- Luôn chỉ một người vào, vì Go tự xếp hàng các request
- Chương trình không biên dịch được
- Luôn luôn đúng ba người vào
* Một, hai hoặc ba người vào, tùy lịch chạy của từng lần
why: Cả ba có thể đọc `len` trước khi ai kịp `append`. Bao nhiêu người lọt tùy vào lúc nào goroutine nào được chạy. Vì vậy lỗi lúc có lúc không.
:::

:::sim goroutine-scheduler
Đặt 8 goroutine, 4 P (bộ xử lý logic của Go), 50% chờ IO. Bấm "Bước" và để ý: thứ tự chạy đan xen, goroutine đang chờ IO nhường chỗ.
:::

Mô phỏng cho thấy điều quan trọng: bạn **không** quyết định thứ tự các goroutine chạy. Code đúng phải đúng với mọi thứ tự.

# hieu

## Race: hai việc đụng cùng một dữ liệu

Có hai thứ dễ lẫn:

- **Data race**: hai goroutine cùng truy cập một biến, ít nhất một bên ghi, và không có gì đồng bộ chúng. Kết quả không còn được đảm bảo.
- **Race condition**: kết quả đúng hay sai tùy thứ tự chạy. Ví dụ kiểm tra chỗ trống rồi mới thêm người (**check-then-act**).

Sửa được data race chưa chắc hết race condition. Khóa riêng lúc đọc, rồi khóa riêng lúc ghi: hết data race, nhưng vẫn lọt người thứ năm.

`joined++` trông như một bước. Thật ra là ba: đọc, cộng, ghi. Hai goroutine cùng đọc 3 thì cả hai cùng ghi 4. Ghi đồng thời vào một map còn nặng hơn: chương trình có thể dừng với `fatal error: concurrent map writes`.

## Mutex: một người vào mỗi lần

**Mutex** là khóa. `Lock` xong, goroutine khác gọi `Lock` phải chờ tới khi bạn `Unlock`. Đoạn code ở giữa gọi là **critical section** (đoạn tới hạn).

```go
m.mu.Lock()
defer m.mu.Unlock()
// kiểm tra VÀ ghi nằm chung một lần khóa
```

Ba luật:

1. Kiểm tra và hành động phải nằm trong **cùng một** lần khóa.
2. Mọi nơi đọc hay ghi dữ liệu đó đều phải dùng cùng khóa.
3. Giữ khóa ngắn. Đừng gửi SMS khi đang giữ khóa: mọi người khác sẽ chờ mạng.

Đừng chép struct chứa mutex. Dùng pointer receiver. `go vet` bắt được nhiều chỗ chép nhầm.

Mutex chỉ có tác dụng **trong một process**. Chạy hai bản app thì phải khóa ở database, như bài Transaction.

:::scene process-threads {"cores":4,"mutex":false}
Bấm Chạy và xem joined đếm thiếu, rồi bật mutex và chạy lại.
:::

## WaitGroup: chờ cho xong

`main` thoát thì mọi goroutine bị cắt ngang. `sync.WaitGroup` giúp chờ:

```go
var wg sync.WaitGroup
for _, p := range phones {
	wg.Go(func() { send(p) }) // chạy trong goroutine mới
}
wg.Wait() // đứng đây tới khi tất cả xong
```

`wg.Go` có từ Go 1.25. Code cũ viết `wg.Add(1)`, rồi `go func() { defer wg.Done(); ... }()`.

## Channel: đưa dữ liệu qua tay

**Channel** là ống truyền giá trị giữa các goroutine.

```go
jobs := make(chan string)    // không đệm: bên gửi chờ tới khi có người nhận
done := make(chan error, 10) // đệm 10: gửi không chờ khi còn chỗ

jobs <- "0901" // gửi
p := <-jobs    // nhận
close(jobs)    // báo hết hàng: for p := range jobs sẽ kết thúc
```

Chỉ **bên gửi** đóng channel. Gửi vào channel đã đóng thì panic. Không đóng thì vòng `range` chờ mãi, goroutine bị kẹt gọi là **goroutine leak**.

`select` chờ nhiều channel và chạy nhánh nào sẵn sàng trước.

Chọn gì? Dữ liệu dùng chung cần bảo vệ (đếm chỗ, map): dùng mutex. Chuyển việc từ nơi này sang nơi khác: dùng channel.

## Context: nói "thôi, dừng"

`context.Context` mang tín hiệu hủy và hạn chót xuyên qua các lời gọi. Khách đóng app thì request bị hủy.

```go
ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
defer cancel() // luôn gọi, để giải phóng

select {
case jobs <- p:
case <-ctx.Done(): // đã hủy hoặc hết giờ
	return ctx.Err()
}
```

Context không giết được goroutine. Code bên trong phải **tự kiểm tra** `ctx.Done()` hoặc `ctx.Err()`.

## Worker pool: giới hạn số việc cùng lúc

1000 tin nhắn không nên thành 1000 kết nối cùng lúc. **Worker pool** tạo một số goroutine cố định, ví dụ 4, cùng lấy việc từ một channel. Số việc đang chạy không bao giờ quá 4.

Giống quầy thuê vợt có 4 nhân viên và một hàng khách. Ví dụ này sai ở chỗ: khách đứng chờ tự bỏ về được, còn việc trong channel phải được bạn hủy bằng context.

## Test race khi không có race detector

`go test -race` là công cụ tìm data race. Nó cần cgo, tức là cần trình biên dịch C. Máy này không có gcc, nên ta không dùng được.

Thay vào đó, **mở rộng khoảng hở** cho lỗi lộ ra: repo giả ngủ 1 mili giây giữa đọc và ghi, rồi bắn 50 goroutine. Hoặc dùng channel để giữ một goroutine đứng đúng chỗ ta muốn. Test xanh không chứng minh code hết race, nên vẫn phải đọc code.

:::key
Bạn không biết goroutine nào chạy trước. **Kiểm tra và ghi trong cùng một lần khóa**, giữ khóa ngắn, và mọi goroutine phải có đường để kết thúc.
:::

# lam-theo

## Gửi tin với tối đa 3 việc cùng lúc

Đây là cách giới hạn bằng **semaphore** (bộ đếm số vé): một channel đệm 3 chỗ.

:::walk go notify.go
func NotifyAll(ctx context.Context, phones []string) error {
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		errs  []error
		slots = make(chan struct{}, 3)
	)
	for _, p := range phones {
		select {
		case slots <- struct{}{}:
		case <-ctx.Done():
			wg.Wait()
			return ctx.Err()
		}
		wg.Go(func() {
			defer func() { <-slots }()
			if err := send(ctx, p); err != nil {
				mu.Lock()
				defer mu.Unlock()
				errs = append(errs, err)
			}
		})
	}
	wg.Wait()
	return errors.Join(errs...)
}
---
2-7 | `errs` là dữ liệu dùng chung nên đi kèm mutex. `slots` chứa tối đa 3 vé. `struct{}` là kiểu không tốn bộ nhớ.
8-14 | Lấy một vé. Hết vé thì chờ ở đây. Nếu bị hủy trong lúc chờ, đợi các goroutine đang chạy rồi mới về.
15-16 | Mỗi việc một goroutine. `defer` trả vé dù `send` thành hay bại.
17-21 | Chỉ khóa lúc ghi vào `errs`, không khóa lúc gửi.
24-25 | Chờ hết rồi mới đọc `errs`. Đọc sớm hơn là data race.
:::

Từ Go 1.22, mỗi vòng `for` có biến `p` riêng. Bản cũ hơn dùng chung một biến, và goroutine thấy giá trị cuối.

## Xếp lại hàm Join

:::parsons go
prompt: Xếp các dòng để không bao giờ quá số người, và gửi tin khi đã nhả khóa.
m.mu.Lock()
if len(m.players) >= m.capacity {
	m.mu.Unlock()
	return ErrFull
}
m.players = append(m.players, id)
m.mu.Unlock()
m.notify(id)
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/matches/match-players.service.ts
MONSPORT viết bằng Node, và một trận được nhiều request cùng xin vào. JavaScript chạy một luồng, nhưng mỗi `await` là chỗ request khác chen vào. App cũng có thể chạy nhiều bản, nên khóa nằm ở database. Trong `lockMatchForPlayer`:

```ts
const locked = await tx.$executeRaw`SELECT 1 FROM "Match" WHERE "id" = ${matchId}::uuid FOR UPDATE`;
if (!locked) throw new NotFoundException(MATCH_NOT_FOUND);
```

Sau khi giữ khóa, `join` mới kiểm tra và cập nhật:

```ts
if (current.joinedCount >= current.capacity || current.status === 'FULL') return { kind: 'match_full' };
```

Cùng một ý: kiểm tra và ghi nằm trong một đoạn không ai chen được.
:::

## Bẫy thường gặp

:::pitfall Khóa hai lần trong một goroutine
`sync.Mutex` không cho khóa lồng. Method đang giữ khóa gọi method khác cũng `Lock` thì đứng mãi. Tách phần thân thành hàm không khóa, ví dụ `joinLocked`.
:::

:::pitfall Sửa race bằng time.Sleep
Thêm `Sleep` làm lỗi hiếm đi trên máy bạn, không làm nó biến mất. Dùng khóa, channel hoặc `WaitGroup`.
:::

## Khi nào không cần goroutine

- Việc ngắn và chạy lần lượt là đủ nhanh.
- Các bước phụ thuộc nhau theo thứ tự.
- Bạn chưa biết goroutine đó kết thúc khi nào và ai nhận lỗi của nó. Trả lời được rồi mới viết `go`.
