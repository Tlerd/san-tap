# doan

## Một buổi tối, hai nghìn người nghe đã đi về

App có màn hình "Tìm kèo". Mỗi khi mở, server đăng ký một hàm để đẩy tin khi có kèo mới. Sáng ra mọi thứ nhanh. Tới 22:00 thì một lần tạo kèo mất 2 giây, RAM tăng đều, và log đầy lỗi "kết nối đã đóng".

```go title="hub_v1.go"
type Hub struct{ listeners []func(e Event) }

func (h *Hub) Subscribe(fn func(e Event)) {
	h.listeners = append(h.listeners, fn)
}

func (h *Hub) Publish(e Event) {
	for _, fn := range h.listeners {
		fn(e)
	}
}
```

Tối đó có khoảng 2.000 lượt mở màn hình (số ví dụ), nhưng chỉ 30 người còn đang xem.

:::predict
q: Vì sao càng về tối, một lần `Publish` càng chậm?
- Go tự giảm số goroutine khi chạy lâu
- Database khóa bảng kèo mỗi khi có người mở màn hình
* Người đã đóng màn hình vẫn nằm trong danh sách và vẫn được gọi
- Slice trong Go phải sắp xếp lại mỗi lần đọc
why: Không ai gỡ hàm ra khi màn hình đóng. Danh sách chỉ dài thêm, mỗi hàm còn giữ lại kết nối cũ trong bộ nhớ. Đây là **rò rỉ người nghe**.
:::

# hieu

## Observer: bên phát không biết bên nghe

Khi một booking được xác nhận, nhiều việc cần biết: gửi tin, làm mới danh sách kèo, ghi thống kê. Nếu `Confirm` gọi thẳng từng việc, thêm việc thứ tư là sửa `Confirm`. Lõi đặt sân phụ thuộc vào mọi thứ quanh nó.

**Observer** đảo chiều: bên phát giữ một danh sách người nghe và chỉ biết họ nhận một `Event`. Ai quan tâm thì tự đăng ký. **Sự kiện** là chuyện **đã xảy ra**, đặt tên ở thì quá khứ: `BookingConfirmed`.

Một loa phường ở sân: người thông báo không cần biết ai đang nghe. Chỗ ví dụ này gãy: loa không giữ danh sách, còn hub giữ, nên ai về phải báo để được xóa.

## Bốn chỗ hay hỏng

1. **Hủy đăng ký.** `Subscribe` nên trả về một hàm `unsubscribe`. Bên đăng ký gọi nó khi xong, thường bằng `defer`.
2. **Đụng nhau.** Nhiều goroutine cùng đăng ký và phát, nên danh sách cần `sync.Mutex`.
3. **Tự khóa mình.** Mutex của Go không cho khóa lại lần hai. Nếu `Publish` giữ khóa trong lúc gọi người nghe, người nghe tự hủy đăng ký sẽ chờ mãi. Cách sửa: khóa, **chép** danh sách, mở khóa, rồi mới gọi.
4. **Một người làm hỏng cả đám.** Người nghe `panic` thì những người sau không được gọi. Bọc từng lời gọi bằng `recover`.

Lấy hàm ra khỏi danh sách cần một cách nhận ra nó. Go không cho so sánh hai hàm với nhau, nên hãy cấp cho mỗi lần đăng ký một số thứ tự.

:::scene object-blocks {"mode":"observer"}
Chọn tình huống "Gửi tin" bị panic, rồi tắt recover: đếm ai còn được gọi.
:::

## Đồng bộ hay bất đồng bộ

Gọi **đồng bộ** nghĩa là `Publish` đợi mọi người nghe xong. Đơn giản và đúng thứ tự, nhưng một người nghe chậm 10 giây làm API xác nhận chậm 10 giây.

Gọi **bất đồng bộ** bằng goroutine hoặc channel thì bên phát không chờ. Đổi lại bạn phải trả lời: hàng đầy thì sao, lỗi đi đâu, tắt app thì việc dở dang ra sao.

Dù cách nào, sự kiện trong bộ nhớ **mất khi process chết**. Booking đã commit nhưng app sập trước khi người nghe chạy, thì tin không bao giờ được gửi. Hãy thử:

:::sim outbox-crash
Chọn "Ghi DB rồi gửi" và "Giữa hai bước". Xem thông báo mất. Bài outbox sẽ giải cách chữa.
:::

## Command: thao tác trở thành một vật

**Command** gói một việc "hãy làm X" thành giá trị, có đủ dữ liệu để chạy sau:

```go title="command.go"
type Command interface {
	Do() error
	Undo() error
}
```

Khi thao tác là một vật, bạn làm được những việc mà lời gọi hàm không làm được: xếp vào hàng đợi, ghi log, chạy lại, hoàn tác. Chủ sân lỡ khóa nhầm giờ bảo trì? Bấm "Hoàn tác".

Lịch sử hoàn tác là một **ngăn xếp**: việc làm sau được hoàn tác trước. Ba luật:

- `Do` lỗi thì **không** đưa vào lịch sử. Không thể hoàn tác việc chưa xảy ra.
- `Undo` lỗi thì **giữ lại** trên đỉnh, để còn thử lại.
- `Do` và `Undo` phải nhớ đủ trạng thái cũ, ví dụ giá trước khi đổi.

Không phải việc nào cũng hoàn tác được. SMS đã gửi thì không rút về. Khi đó bạn làm một việc **bù** (compensation), ví dụ gửi tin đính chính.

## Sự kiện khác lệnh

| | Sự kiện | Command |
|---|---|---|
| Ý nghĩa | Đã xảy ra | Hãy làm |
| Người nhận | Không giới hạn, có thể không ai | Đúng một nơi thực hiện |
| Người gửi | Không chờ kết quả | Quan tâm thành hay bại |

:::key
Ai đăng ký thì phải có đường **hủy đăng ký**. Và đừng gọi code của người khác khi đang giữ khóa.
:::

# lam-theo

## Một hub an toàn

:::walk go hub.go
type Hub struct {
	mu   sync.Mutex
	next int
	subs map[int]func(Event)
}

func (h *Hub) Subscribe(fn func(Event)) (unsubscribe func()) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.subs == nil {
		h.subs = map[int]func(Event){}
	}
	h.next++
	id := h.next
	h.subs[id] = fn
	return func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		delete(h.subs, id)
	}
}
---
1-5 | Map theo số thứ tự: xóa đúng người mà không cần so sánh hàm.
13-15 | Mỗi lần đăng ký có id riêng, kể cả khi cùng một hàm đăng ký hai lần.
16-20 | Hàm hủy nhớ `id` nhờ closure. Gọi hai lần cũng vô hại vì `delete` khóa không có thì bỏ qua.
:::

Phần `Publish` là việc của bạn trong bài tập: chép danh sách khi đang khóa, mở khóa, rồi gọi từng người. Map không giữ thứ tự, nên đừng dựa vào việc ai được gọi trước.

:::parsons go
prompt: Xếp các bước của một lần Publish an toàn.
h.mu.Lock()
chép mọi hàm trong subs sang một slice
h.mu.Unlock()
duyệt slice vừa chép
  mở một hàm con có defer recover()
    trong hàm con, gọi người nghe với sự kiện
:::

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
Lobby của MONSPORT đi qua hai process. Trigger trong Postgres gọi `pg_notify('lobby', id)` khi một trận được tạo hoặc đổi. `LobbyEvents` nghe kênh đó và đẩy vào một `Subject` của RxJS. Mỗi trình duyệt là một người nghe qua SSE (server gửi sự kiện một chiều qua HTTP).

```ts
const inner = merged.subscribe(subscriber);
return () => {
  this.open--;
  const remaining = (this.openByIp.get(bucket) ?? 1) - 1;
  if (remaining <= 0) this.openByIp.delete(bucket);
  else this.openByIp.set(bucket, remaining);
  inner.unsubscribe();
};
```

Hàm trả về chính là đường hủy đăng ký, chạy khi client ngắt. Số stream mở bị giới hạn, mặc định 40 và 4 cho mỗi IP.

Postgres chỉ giao `NOTIFY` sau khi transaction commit, và chỉ cho phiên đang `LISTEN`. Client mất kết nối có thể lỡ tin. Vì vậy sự kiện chỉ mang id, và `useLobbyStream` tải lại danh sách khi nhận tin hoặc khi tab hiện lại.
:::

:::pitfall Sự kiện kể cả câu chuyện
Nhét cả bản ghi vào sự kiện thì người nghe dùng dữ liệu cũ khi tin tới trễ. Với giao diện, gửi id rồi đọc lại thường an toàn hơn.
:::

:::pitfall Chuỗi sự kiện không lần được
A phát tin, B nghe rồi phát tin khác, C lại nghe. Không chỗ nào trong code cho thấy cả chuỗi. Nếu thứ tự và kết quả quan trọng, hãy gọi hàm trực tiếp.
:::

## Khi nào không dùng

- Chỉ có một người nghe và bạn cần kết quả của nó: gọi hàm.
- Việc bắt buộc phải xảy ra, như giữ chỗ hay trừ tiền: đừng giao cho sự kiện trong bộ nhớ.
- Không ai cần hoàn tác hay xếp hàng: Command chỉ là thêm một struct cho một lời gọi.
