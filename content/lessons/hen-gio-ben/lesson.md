# doan

## 40 sân bị giữ bởi những đơn không ai trả tiền

Chuyện giả định, số là ví dụ. App đặt sân giữ chỗ 15 phút chờ khách chuyển khoản. Code hẹn giờ rất gọn:

```go title="hold_v1.go"
repo.Insert(ctx, booking) // PENDING
time.AfterFunc(15*time.Minute, func() {
	repo.Expire(context.Background(), booking.ID)
})
```

Chiều thứ bảy bạn deploy. Sáng hôm sau có 40 đơn `PENDING` từ hôm trước. Không ai trả tiền, không ai đặt được những sân đó.

:::predict
q: Vì sao 40 đơn đó không bao giờ hết hạn?
- Vì `time.AfterFunc` chỉ hẹn được tối đa vài phút
- Vì database từ chối lệnh `Expire` chạy ngoài request
- Vì đồng hồ server bị lệch sau khi deploy
* Vì lời hẹn chỉ nằm trong bộ nhớ của process đã bị thay
why: `AfterFunc` sống trong RAM. Deploy, crash hay thu hẹp số instance đều làm mất nó, và không để lại lỗi nào. Database chỉ biết có đơn `PENDING`, không biết có ai định làm gì với nó.
:::

Thêm một rắc rối: tiền có thể tới **đúng lúc** đơn hết hạn. Hãy xem trạng thái nào được phép đổi sang trạng thái nào.

:::sim booking-state-machine
Bấm "Quá hạn xác nhận" rồi "Chủ sân xác nhận". Bấm "Đặt lại", bật "Không đóng gói: code nào cũng gán được status", rồi bấm `status = EXPIRED` và `status = CONFIRMED`.
:::

# hieu

## Lời hẹn là một dòng trong bảng

**Durable timer** (hẹn giờ bền) là một dòng nói: đến giờ này, làm việc này.

```sql title="Bảng timer"
CREATE TABLE timer (
  id bigserial PRIMARY KEY,
  kind text, booking_id bigint,
  wake_at timestamptz,
  status text DEFAULT 'pending',  -- pending, fired, cancelled
  claimed_until timestamptz
);
CREATE INDEX timer_due ON timer (wake_at) WHERE status = 'pending';
```

Chèn timer **cùng transaction** với đơn: có đơn thì chắc chắn có lời hẹn. Index chỉ chứa dòng `pending`, nên nó nhỏ dù bảng đã có hàng triệu dòng cũ.

Đừng quét bảng nghiệp vụ mỗi phút để tìm thứ đến hạn. Bảng đó có thể có hàng triệu dòng, và hầu hết các lần quét chẳng thấy gì.

Worker chạy vài giây một lần. Nó nhận một lô dòng đến hạn bằng `FOR UPDATE SKIP LOCKED`, ghi `claimed_until`, commit, rồi mới làm việc. Chỉ đánh dấu `fired` **sau** khi việc xong. Worker chết thì lease hết hạn và dòng được nhận lại. Vậy việc có thể chạy hai lần, nên nó phải idempotent.

SQLite không có `SKIP LOCKED`. Ở đó chỉ một transaction được ghi tại một thời điểm, nên một câu `UPDATE` nhận việc là đủ.

## Sáu nghìn đơn cùng tới hạn một giây

Một đợt khuyến mãi mở lúc 00:00. 6.000 gói dùng thử cùng hết hạn đúng một giây, mỗi gói cần gọi cổng thu phí. Cổng cho 5 lời gọi mỗi giây.

Index không giúp gì ở đây. Hãy làm hai việc:

- **Rải giờ**: cộng một độ lệch ngẫu nhiên vào `wake_at`.
- **Tự hãm**: worker gọi tối đa 4 lần mỗi giây, chừa 1 cho luồng khác.

Cửa sổ rải phải ít nhất bằng `số việc / tốc độ`: 6.000 / 4 = 1.500 giây, tức 25 phút. Ngẫu nhiên vẫn có lúc dồn cục, nên worker vẫn phải tự hãm. Chỉ rải khi nghiệp vụ chịu được trễ. Nhả một sân giữa giờ cao điểm thì không nên trễ 25 phút.

Theo dõi số dòng `pending` quá hạn hơn 10 phút. Nó tăng nghĩa là worker chết hoặc không theo kịp.

## Chờ bên ngoài: có hạn và có token

Bạn gửi mã QR rồi chờ ngân hàng gọi **webhook** (request họ gửi ngược về bạn). Webhook có thể không bao giờ tới. Vì vậy mỗi lần chờ là một dòng `wait` riêng, gồm:

- `token` ngẫu nhiên, dùng một lần, đi cùng yêu cầu và quay về trong webhook;
- `expires_at`, kèm một timer cho việc hết hạn;
- `status`: `waiting`, `resolved`, `expired`, `cancelled`.

Vì sao không dùng luôn mã đơn? Khách đổi giờ từ 19:00 sang 20:00, bạn gửi mã QR mới. Chuyển khoản theo mã cũ vẫn mang đúng mã đơn, và sẽ xác nhận một thứ khách không còn muốn. Token mới cho mỗi lần gửi, token cũ bị `cancelled`, là cách phân biệt.

Webhook chỉ được dùng wait khi nó còn `waiting` **và** chưa quá hạn. Đừng dựa vào việc timer đã chạy chưa: timer có thể trễ. Trong PostgreSQL, `now()` là giờ **bắt đầu transaction**. Nếu transaction chờ khóa lâu, hãy so với `clock_timestamp()`.

Sửa 0 dòng thì đọc lại để trả lời đúng:

| Wait đang là | Ý nghĩa | Làm gì |
|---|---|---|
| `resolved` | Webhook trùng | Trả 200, không làm lại |
| `cancelled` hoặc `expired` | Tiền tới cho yêu cầu cũ | Ghi lại, hoàn tiền hoặc báo người xử lý |
| Không có token | Sai hoặc giả | Báo người trực |

## Thanh toán đua với hết hạn

Khách chuyển tiền lúc 08:57, hạn là 09:00. Ngân hàng báo về lúc 09:03. Job hủy chạy lúc 09:00 đã hủy đơn của người trả đúng hạn.

Hai lớp bảo vệ, mỗi lớp một việc:

1. Mọi đổi trạng thái đi qua một câu có điều kiện, như sim vừa cho thấy. Bên tới sau sửa 0 dòng.
2. Timer hủy hẹn **sau** hạn một khoảng ân hạn, chọn theo độ trễ đã đo của ngân hàng.

Hủy timer khi đơn đã trả chỉ là dọn dẹp. Thứ giữ cho đơn không bị hủy nhầm là điều kiện trạng thái. Ân hạn không xóa hết cuộc đua: tiền tới quá muộn thì phải **bù** bằng hoàn tiền.

:::scene api-contract {"mode": "guard", "case": "timer"}
Đi từng bước, xem câu có điều kiện chặn tiền tới muộn ra sao.
:::

## Đổi code khi còn đơn đang chờ

Đơn chờ nhiều ngày sẽ sống qua nhiều lần deploy. Bài trước dùng checkpoint theo tên bước. Đổi tên, tách, hay chèn bước làm bản mới không đọc được checkpoint cũ.

**Version pinning** (ghim phiên bản): ghi `definition_version` vào đơn lúc tạo, và chỉ chạy tiếp nó bằng code của bản đó. Có thể chạy một worker cho mỗi bản, hoặc một worker rẽ nhánh theo cột này. Thêm một field có giá trị mặc định thường không cần bản mới.

Khi nào gỡ được bản cũ? **Không** theo tuổi của bản deploy. Ví dụ, một lần chạy được sống tối đa 33 ngày. Bản deploy hôm thứ năm còn nhận đơn mới tới khi bản sau lên. Chỉ gỡ khi bản đó **không nhận đơn mới** và số đơn **chưa xong** bằng 0.

Quy trình lặp vô hạn, ví dụ đồng bộ lịch sân mỗi 10 phút, không bao giờ "xong". Lịch sử của nó dài mãi, replay chậm dần. Hãy kết thúc sau một số vòng, và trong cùng transaction tạo lần chạy mới chỉ mang theo con trỏ.

## Bảng Postgres hay workflow engine

**Workflow engine** (Temporal, AWS Step Functions) lo sẵn timer, lease, checkpoint và version.

| Bảng tự viết đủ khi | Cân nhắc engine khi |
|---|---|
| Một hai loại timer và wait | Nhiều loại chồng nhau |
| Thời gian chờ không quá dài so với nhịp deploy | Chờ hàng tuần, deploy hằng ngày |
| Lỗi điều phối hiếm | Lỗi điều phối lặp lại mỗi quý |

Riêng con số 100.000 đơn đang chờ chưa phải lý do. Engine không kéo dài lịch sử vô hạn: Temporal giới hạn 51.200 sự kiện, Step Functions Standard 25.000. Nó cũng không chọn key hay điểm nâng cấp thay bạn.

:::key
Hẹn giờ nằm trong database, cùng transaction với đơn. Mọi sự chờ có hạn, token và đủ các kết cục. Cuộc đua được phân xử bằng điều kiện trạng thái.
:::

# lam-theo

## Một nhịp của worker

:::walk go timer.go
func (w *Worker) Tick(ctx context.Context) error {
	due, err := w.store.Claim(ctx, w.now(), 100, 30*time.Second)
	if err != nil {
		return err
	}
	for _, t := range due {
		if err := w.limiter.Wait(ctx); err != nil {
			return err
		}
		key := fmt.Sprintf("timer-%d", t.ID)
		if err := w.handle(ctx, t, key); err != nil {
			slog.Warn("timer lỗi, sẽ thử lại", "id", t.ID, "err", err)
			continue
		}
		if err := w.store.MarkFired(ctx, t.ID); err != nil {
			return err
		}
	}
	return nil
}
---
2 | Nhận tối đa 100 dòng đến hạn, đặt lease 30 giây và commit ngay.
7-9 | Giới hạn tốc độ, ví dụ 4 lời gọi mỗi giây.
10-11 | Key theo id của timer. Chạy lại cùng timer thì gửi cùng key.
12-13 | Lỗi thì **không** đánh dấu. Lease hết hạn, dòng được nhận lại.
15 | Đánh dấu sau khi việc xong. Chết ngay trước dòng này là lý do `handle` phải idempotent.
:::

Lease 30 giây phải dài hơn thời gian làm cả lô. 100 việc ở 4 việc mỗi giây mất 25 giây. Sát quá thì giảm lô.

:::parsons go
prompt: Xếp các bước xử lý webhook báo đã nhận tiền.
kiểm tra chữ ký của webhook
tìm wait theo token để biết booking nào
tx := db.Begin() rồi khóa dòng booking
n := đổi wait sang resolved, chỉ khi còn waiting và chưa quá hạn
if n == 0 { đọc lại wait để phân loại rồi dừng }
đổi booking sang CONFIRMED, chỉ khi còn PENDING
tx.Commit()
:::

:::monsport apps/api/src/modules/venues/availability.service.ts
MONSPORT lưu hạn xác nhận ngay trên đơn, ở cột `confirmDeadline`. Hạn là mốc sớm hơn trong hai mốc: 2 giờ sau khi đặt, hoặc 1 giờ trước giờ chơi. Nó nằm trong database nên deploy không làm mất.

Câu tìm giờ bận không chờ ai đổi trạng thái. Nó tự bỏ qua đơn quá hạn:

```ts
OR: [{ status: 'CONFIRMED' }, { status: 'PENDING', confirmDeadline: { gte: now } }],
```

Khi tác dụng duy nhất của hết hạn là "sân trống lại", so sánh lúc đọc là đủ. Không cần worker nào phải đúng giờ.
:::

:::pitfall Truyền status làm tham số
Với partial index, PostgreSQL phải thấy được lúc lập kế hoạch rằng điều kiện của query khớp điều kiện của index. `WHERE status = $1` có thể làm nó bỏ qua index. Viết thẳng `status = 'pending'`.
:::

:::pitfall Gỡ worker cũ theo ngày
Một job xóa bản "cũ hơn 4 tuần" sẽ để các đơn đang chờ không còn ai chạy. Không có lỗi nào: timer chỉ nằm `pending`.
:::

## Khi nào không cần

- Hết hạn chỉ cần biết khi đọc: lưu cột hạn và lọc trong query.
- Vài trăm timer rải đều mỗi ngày: một cron đơn giản quét bảng timer là đủ.
- Việc chờ trả lời trong vài giây: dùng timeout thường.

Worker hẹn giờ là một tiến trình nữa phải chạy, theo dõi và deploy. Thêm nó khi quên một việc đến hạn gây thiệt hại thật.
