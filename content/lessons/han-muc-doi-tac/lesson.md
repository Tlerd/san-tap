# doan

## Email Tết làm kẹt email xác nhận đặt sân

App của bạn gửi email qua một đối tác. Hạn mức: 20 email mỗi giây cho **cả tài khoản** (số ví dụ). Vượt thì nhận `429`, mã "bạn gửi quá nhiều".

Chủ cụm sân A bấm gửi ưu đãi Tết cho 40.000 khách. Bạn chạy 4 worker, mỗi worker tự giới hạn 20 email mỗi giây. Một phút sau, khách đặt sân không nhận được email xác nhận.

:::predict
q: Mỗi worker đã tự giữ đúng 20 email mỗi giây. Vì sao vẫn hỏng?
- Vì đối tác đếm theo từng kết nối, nên 4 worker làm sai số đếm
- Vì email xác nhận dài hơn email ưu đãi nên bị đẩy lại cuối
- Vì worker gửi quá chậm so với 20 email mỗi giây được phép
* Vì hạn mức là của chung, 4 worker cộng lại gửi gấp bốn lần
why: 4 × 20 = 80 email mỗi giây, trong khi đối tác chỉ cho 20. Phần lớn bị `429`, và email xác nhận bị trộn chung một hàng với 40.000 email ưu đãi. Giới hạn phải đặt ở chỗ **mọi worker dùng chung**, như bài rate limiting.
:::

:::sim token-bucket
Coi bucket là hạn mức chung. Để "Tốc độ nạp (ví dụ)" 5 và "Burst: sức chứa của bucket" 10. Bấm "Gửi 10" (worker 1), rồi "Gửi 10" (worker 2). Xem "Retry-After của bucket". Bấm "Chờ 0,2s" vài lần rồi "Gửi 1".
:::

# hieu

## Một hạn mức, nhiều người dùng

Đối tác không biết bạn có bao nhiêu worker, bao nhiêu service. Nó đếm theo tài khoản. Vì vậy mọi lời gọi phải xin phép ở **một bộ đếm dùng chung**, ví dụ Redis hoặc database. Cả lúc deploy hai phiên bản chạy chồng cũng phải tính.

Đặt trần thấp hơn hạn mức, ví dụ 80%, tức 16 email mỗi giây. Phần còn lại chừa cho sai lệch đồng hồ, lời gọi ngoài luồng và việc gấp.

```text title="Gửi 40.000 email (số ví dụ)"
40.000 / 16 = 2.500 giây ≈ 42 phút
```

Biết trước con số này cho bạn một mốc cảnh báo. Sau 60 phút còn dòng chưa gửi là có chuyện.

:::scene traffic-guard {"mode": "bucket", "rate": 4}
Coi thùng token là hạn mức chung: kéo số request rồi xem phần nào bị trả 429.
:::

## Ngân sách cho từng khách hàng

Một trần chung chưa đủ. Chủ cụm A có 40.000 khách. Chủ cụm B chỉ cần gửi 500 email. Nếu xếp chung một hàng FIFO, B đợi sau A tới 42 phút.

Cách chữa là thêm **trần cho từng khách hàng**, và lấy việc **luân phiên** giữa các hàng của họ:

```text title="Luân phiên giữa hai hàng"
A và B chia nhau 16 email/s -> B được 8 email/s
B xong: 500 / 8 = 62,5 giây
```

Một lời gọi phải qua **cả hai** trần: trần chung và trần của khách. Nếu qua trần này mà trượt trần kia, không được trừ cái nào. Nếu không, khách bị mất lượt cho một lời gọi chưa hề gửi.

## Giữ trước, quyết toán sau

Email tốn đúng một lượt. Nhiều API khác thì không. Ví dụ trợ lý AI viết lời mời: đối tác giới hạn theo **token**, và chỉ biết số token đã dùng **sau** khi trả lời. Một lời nhắc dài có thể nặng gấp hàng chục lần một lời ngắn.

Trừ sau khi gọi thì 20 lời gọi song song cùng đi qua trước khi ai bị trừ. Làm ngược lại:

1. **Giữ trước** (reserve) phần xấu nhất: token của đầu vào cộng `max_tokens` của câu trả lời.
2. Phần giữ lớn hơn cả trần thì trả lỗi ngay. Chờ bao lâu cũng không đủ.
3. Không đủ lúc này thì trả `429` kèm `Retry-After`.
4. Gọi đối tác.
5. **Quyết toán** (settle): hoàn lại phần giữ trừ phần thật dùng.

Lời gọi **lỗi** cũng phải quyết toán, nếu không hạn mức hao dần cho đến khi cạn.

## Gửi hàng loạt: ghi lại từng người

Luồng "lặp qua danh sách rồi gửi" không trả lời được câu "ai đã nhận rồi?". Chết giữa chừng thì gửi lại từ đầu là gửi trùng. Hãy ghi **một dòng cho mỗi người nhận**:

| Cột | Ý nghĩa |
|---|---|
| `campaign_id`, `user_id` | `UNIQUE` cùng nhau |
| `status` | `pending`, `sending`, `sent`, `unknown`, `skipped` |
| `priority` | gấp hay hàng loạt |

`UNIQUE` chặn hai scheduler cùng tạo hai dòng cho một người. Worker nhận việc bằng `FOR UPDATE SKIP LOCKED`: dòng ai đang giữ thì bỏ qua, không đứng chờ.

Trước khi gửi, kiểm **danh sách chặn** (suppression list): người hủy nhận, địa chỉ bị trả về, người báo spam. Kiểm lại **ngay trước lời gọi**, vì lệnh hủy có thể đến trong lúc xếp hàng. Gửi tiếp vào địa chỉ hỏng làm tỉ lệ trả về tăng, và đối tác có thể khóa tài khoản. Email hàng loạt cũng nên có header hủy nhận một cú bấm theo RFC 8058.

Phân loại kết quả:

| Đối tác trả | Nghĩa | Làm gì |
|---|---|---|
| nhận | xong | `sent` |
| `429` | chưa nhận | về `pending`, chờ `Retry-After` |
| timeout, mất mạng | không biết đã nhận chưa | `unknown`, không tự gửi lại |

Dòng kẹt ở `sending` sau crash cũng là `unknown`. Email trùng làm khách bực hơn một email ưu đãi bị mất. Email xác nhận thanh toán thì có thể cần ngược lại. Hãy quyết theo từng loại.

## Việc gấp đi trước

Email xác nhận không được đứng sau ưu đãi. Hai cách, có thể dùng cả hai: hàng đợi riêng ưu tiên cao, và chừa một phần hạn mức chỉ cho việc gấp. Tốt hơn nữa: tài khoản gửi riêng cho email giao dịch. Khi đó một chiến dịch lỡ làm tài khoản bị khóa không kéo theo xác nhận đặt sân.

:::key
Hạn mức của đối tác là **của chung**: đếm ở một chỗ, chia phần cho từng khách, giữ trước phần xấu nhất. Gửi hàng loạt thì **ghi từng người**, đừng tin vào vòng lặp.
:::

# lam-theo

## Vòng worker

:::walk go worker.go
func (w *Worker) sendOne(ctx context.Context, m Mail) error {
	if w.suppressed(ctx, m.To) {
		return w.mark(ctx, m.ID, "skipped")
	}
	if err := w.limiter.Wait(ctx); err != nil {
		return err
	}
	if w.suppressed(ctx, m.To) {
		return w.mark(ctx, m.ID, "skipped")
	}
	err := w.mailer.Send(ctx, m)
	var busy RateLimited
	switch {
	case err == nil:
		return w.mark(ctx, m.ID, "sent")
	case errors.As(err, &busy):
		return w.requeue(ctx, m.ID, busy.RetryAfter)
	default:
		return w.mark(ctx, m.ID, "unknown")
	}
}
---
2-4 | Kiểm sớm, trước khi xin lượt, để không phí hạn mức.
5-7 | Chờ tới lượt ở bộ đếm chung. Có thể chờ lâu.
8-10 | Kiểm lần nữa vì người ta có thể vừa hủy nhận trong lúc chờ.
16-17 | `429` nghĩa là đối tác chưa nhận. Trả về hàng, đợi đúng thời gian.
18-19 | Lỗi khác: không biết đã gửi chưa. Không tự gửi lại.
:::

`w.limiter` phải là bộ đếm dùng chung giữa các instance. `golang.org/x/time/rate` chỉ đếm trong một process.

:::parsons go
prompt: Xếp các bước của một lời gọi có giữ trước và quyết toán.
cost := countInput(prompt) + maxTokens
r, wait, ok := budget.Reserve(venue, cost)
if !ok { return tooMany(wait) }
reply, used, err := api.Call(ctx, prompt, maxTokens)
if err != nil { used = 0 }
r.Settle(used)
return reply, err
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT không gửi email hàng loạt, và không có chiến dịch. Thông báo đẩy có một mẫu gần giống: mỗi thông báo được một instance **nhận** trước khi gửi.

```ts
UPDATE "Notification" SET "pushedAt" = ${this.clock.now()}::timestamptz
WHERE "id" = ${id}::uuid AND "pushedAt" IS NULL
RETURNING "userId", "type"::text AS "type", "bookingId", "matchId"
```

Ghi có điều kiện này làm mỗi thông báo chỉ được một instance xử lý, giống dòng `pending` chuyển sang `sending`. Khi dịch vụ đẩy trả `404` hoặc `410`, thiết bị đó bị xóa. Đó là phiên bản nhỏ của danh sách chặn.
:::

:::pitfall Thử lại ngay khi gặp 429
Mỗi lần thử lại tốn thêm một lượt, nên càng dội càng kẹt. Đợi đúng `Retry-After`, rồi mới thử.
:::

:::pitfall Một hàng cho mọi loại email
Chiến dịch 40.000 dòng đứng trước email mật khẩu. Tách hàng và đặt ưu tiên.
:::

## Khi nào không cần

Vài nghìn email, hạn mức thừa nhiều: chỉ cần `UNIQUE` và danh sách chặn. Ngân sách theo khách chỉ đáng khi nhiều khách chung một hạn mức. Giữ trước rồi hoàn chỉ cần khi chi phí mỗi lời gọi chênh nhau nhiều.
