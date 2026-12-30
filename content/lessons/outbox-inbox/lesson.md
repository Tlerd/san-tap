# doan

## Đơn đã xác nhận, khách không bao giờ biết

Chủ sân bấm "Xác nhận". Server lưu đơn rồi gửi tin cho khách:

```go title="Xác nhận đơn, bản đầu tiên"
if err := repo.Confirm(ctx, id); err != nil {
	return err
}
return notifier.Send(ctx, id)
```

Ví dụ trong một tuần có 1.200 đơn được xác nhận nhưng chỉ 1.196 tin được gửi. Bốn khách không tới sân vì tưởng đơn chưa được duyệt. Cả bốn đơn được xác nhận vài giây trước một lần deploy.

:::predict
q: Đổi thứ tự, gửi tin trước rồi mới lưu đơn, thì sao?
- Hết lỗi, vì tin chắc chắn được gửi
* Đổi lỗi mất tin thành lỗi báo tin cho một đơn chưa được lưu
- Hết lỗi nếu bọc cả hai trong một transaction database
- Tin sẽ được gửi hai lần ở mọi đơn
why: Gửi tin là việc ở **ngoài** database, transaction không rollback được nó. Thứ tự nào cũng có một khe: process chết giữa hai bước.
:::

:::sim outbox-crash {}
Với "Ghi DB rồi gửi" và "Gửi rồi ghi DB", chọn điểm sập "Giữa hai bước". Rồi chọn "Outbox + relay" và thử mọi điểm sập, bật và tắt inbox. Tìm trường hợp khách nhận hai tin.
:::

# hieu

## Bài toán ghi hai nơi

Bạn cần hai thay đổi ở hai hệ thống, ví dụ database và dịch vụ tin nhắn, cùng xảy ra hoặc cùng không. Đó là **dual write**. Không có transaction nào ôm được cả hai.

Retry trong bộ nhớ không cứu được: process chết thì vòng retry chết theo. Ý định "phải gửi tin" cần được ghi ở nơi sống sót qua crash.

:::scene message-queue {"mode": "outbox", "outbox": false}
Bấm Một nhịp tới đơn thứ hai để thấy tin mất, rồi bật outbox và inbox.
:::

## Outbox: ghi ý định cùng dữ liệu

Nơi đó là chính database. Thêm bảng `outbox`, và ghi nó **trong cùng transaction** với đơn:

```sql title="Một transaction, hai dòng"
BEGIN;
UPDATE booking SET status = 'CONFIRMED' WHERE id = 42 AND status = 'PENDING';
INSERT INTO outbox (event_id, type, booking_id, status)
VALUES ('e-7f3', 'booking_confirmed', 42, 'pending');
COMMIT;
```

Handler không gọi ra ngoài nữa. Một tiến trình riêng, gọi là **relay**, đọc các dòng `pending`, gửi đi, rồi đánh dấu `sent`. Giống cuốn sổ việc ở quầy lễ tân: ghi việc vào sổ ngay khi nhận đơn, người chạy việc làm sau. Ví dụ sai ở chỗ: người chạy việc nhớ mình đã làm gì, còn relay sau crash thì không.

Crash trước `COMMIT` thì không có cả đơn lẫn dòng outbox. Crash sau thì dòng outbox vẫn còn, relay khởi động lại và gửi.

## Gửi ít nhất một lần

Relay gửi xong rồi mới đánh dấu. Nếu nó chết giữa hai bước, dòng vẫn `pending` và được gửi **lần nữa**. `pending` nghĩa là "chưa có xác nhận đã gửi", không phải "chưa gửi".

Đảo lại, đánh dấu trước rồi gửi, thì crash làm mất tin. Bạn phải chọn:

- **At-most-once**: tối đa một lần, có thể mất.
- **At-least-once**: ít nhất một lần, có thể trùng.

Với xác nhận đơn, chọn at-least-once rồi xử lý bản trùng. Thử lại có giới hạn: dòng lỗi quá nhiều lần chuyển sang `failed` để người xem.

Nhiều relay chạy cùng lúc phải chia việc. PostgreSQL có `FOR UPDATE SKIP LOCKED`: relay bỏ qua dòng người khác đang giữ, không đứng chờ.

## Inbox: bên nhận nhớ đã làm gì

Hàng đợi cũng giao lại message. **Consumer**, tức bên nhận message, phải trả **ack**, tức lời báo "xử lý xong, xóa đi". Nếu nó chết sau khi ghi database mà chưa ack, hàng đợi không phân biệt được với chết trước khi làm. Nó giao lại.

Consumer cộng điểm thưởng vì thế cần bảng `inbox` với khóa `(consumer, event_id)`:

1. Mở transaction.
2. Chèn `event_id` với `ON CONFLICT DO NOTHING`.
3. Không chèn được dòng nào: đã làm rồi, bỏ qua.
4. Ngược lại: cộng điểm.
5. Commit, rồi mới ack.

Dấu "đã làm" và việc làm nằm chung transaction, nên không thể có cái này mà thiếu cái kia. Dùng ID sự kiện do **bên gửi** đặt. ID message của hàng đợi có thể đổi khi relay gửi lại.

Inbox chỉ bảo vệ việc ghi trong database đó. Nếu consumer gửi SMS, hãy truyền `event_id` làm idempotency key cho nhà cung cấp.

## Một relay đứng im

Outbox có một kiểu hỏng âm thầm: relay chết, handler vẫn trả 201 đều đặn. Theo dõi ít nhất hai số: tuổi của dòng `pending` cũ nhất, và số dòng `failed`. Xóa dòng đã gửi sau vài ngày. Giữ inbox lâu hơn khoảng thời gian message còn có thể được giao lại.

:::key
Ghi ý định gửi trong **cùng transaction** với dữ liệu. Gửi ít nhất một lần. Bên nhận ghi ID sự kiện **cùng transaction** với tác dụng.
:::

# lam-theo

## Relay

:::walk go relay.go
func (r *Relay) RunOnce(ctx context.Context) error {
	msgs, err := r.store.Pending(ctx, 50)
	if err != nil {
		return err
	}
	for _, m := range msgs {
		if err := r.publisher.Publish(ctx, m.EventID, m.Payload); err != nil {
			if ferr := r.store.RecordFailure(ctx, m.ID); ferr != nil {
				return ferr
			}
			continue
		}
		if err := r.store.MarkSent(ctx, m.ID); err != nil {
			return err
		}
	}
	return nil
}
---
2 | Lấy từng lô nhỏ, cũ trước. Vòng lặp ngoài gọi `RunOnce` mỗi vài giây.
6-7 | `EventID` đi cùng message. Gửi lại bao nhiêu lần thì ID vẫn vậy.
8-11 | Lỗi thì tăng số lần thử và đi tiếp, để một tin hỏng không chặn cả hàng. Đủ số lần thì store đổi nó thành `failed`.
13 | Đánh dấu **sau** khi gửi. Chết ngay trước dòng này là lý do bên nhận cần inbox.
:::

Nếu thứ tự sự kiện quan trọng, đừng `continue` qua một tin lỗi. Hãy dừng, ít nhất với các tin của cùng một đơn.

:::parsons go
prompt: Xếp các bước consumer cộng điểm an toàn khi message bị giao lại.
nhận message có event_id
mở transaction
chèn event_id vào inbox, bỏ qua nếu đã có
không chèn được thì kết thúc transaction, không cộng
cộng điểm cho khách
commit
gửi ack cho hàng đợi
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT có một dạng rút gọn của ý này. Dòng `Notification` được tạo trong cùng transaction với đơn (`createNotification(tx, ...)`). Một trigger gọi `pg_notify('push', id)`. PostgreSQL chỉ phát NOTIFY sau khi commit.

Trước khi đẩy, service "nhận" thông báo bằng một câu:

```ts
const rows = await this.prisma.$queryRaw<Claimed[]>`
  UPDATE "Notification" SET "pushedAt" = ${this.clock.now()}::timestamptz
  WHERE "id" = ${id}::uuid AND "pushedAt" IS NULL
  RETURNING "userId", "type"::text AS "type", "bookingId", "matchId"`;
```

Nhiều bản app cùng nghe thì chỉ một bản nhận được dòng. Lưu ý: `pushedAt` ghi **trước** khi gửi, nên đây là at-most-once. NOTIFY phát lúc không ai nghe cũng mất. Khách vẫn thấy thông báo trong app, nên mất một push là chấp nhận được. Với tiền thì không.
:::

:::pitfall Publish bên trong transaction
Gọi mạng trong lúc transaction mở làm giữ khóa lâu. Publish thành công rồi mà commit thất bại thì tin đã đi cho dữ liệu không tồn tại.
:::

:::pitfall Ghi inbox ở transaction riêng
Ghi inbox trước: crash làm mất việc cộng điểm. Cộng trước: crash làm cộng hai lần.
:::

## Khi nào không cần outbox

Mất tin mà không ai thiệt, ví dụ đếm lượt xem để phân tích: gọi thẳng là đủ. Outbox thêm độ trễ, một tiến trình phải theo dõi và một bảng phải dọn. Dùng khi mất tin làm ai đó mất tiền, mất sân hoặc mất việc.
