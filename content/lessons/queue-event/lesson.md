# doan

## Một nửa số đơn không có doanh thu

Đặt sân xong, app gửi sự kiện `BookingConfirmed` vào một hàng đợi. Service thông báo đọc hàng đợi đó và nhắn khách. Mọi thứ chạy tốt nhiều tháng.

Tuần trước, đội thống kê cần dữ liệu doanh thu. Họ viết một service mới và cho nó đọc **cùng hàng đợi ấy**. Hôm nay có 1.000 đơn (số ví dụ). Báo cáo doanh thu chỉ thấy khoảng 500.

:::predict
q: Không service nào báo lỗi. Chuyện gì đã xảy ra với các sự kiện?
- Hàng đợi làm rơi một nửa vì không chịu nổi hai người đọc
- Cả hai service đều nhận đủ, nhưng service thống kê xử lý chậm hơn
* Mỗi sự kiện chỉ tới một trong hai bên, nên cả hai đều thiếu
- Service thống kê đọc trùng nên hàng đợi tự loại bớt bản lặp
why: Với một **queue**, các bên đọc là những người chia việc. Ai lấy tin và **ack** (xác nhận đã xử lý xong) thì tin bị xóa. Broker không biết đó là hai service khác nhau. Service thông báo cũng đang thiếu một nửa, chỉ là chưa ai đếm.
:::

Sự kiện cần tới nhiều nơi thì cần một mô hình khác. Hãy xem một event log chia thành nhiều phần.

:::sim partition-log
Để 3 partition, tăng consumer từ 2 lên 4 và xem ai ngồi không. Đổi sang "Key ngẫu nhiên" và đọc bộ đếm sai thứ tự. Sau đó "Gửi một message độc", so "Thử lại tại chỗ" với "Chuyển DLQ".
:::

# hieu

## Ba mô hình giao tin

**Broker** là phần mềm đứng giữa: bên gửi (**producer**) đưa tin vào, bên nhận (**consumer**) lấy ra.

| Mô hình | Ai nhận một tin | Sau khi xử lý | Đọc lại được không |
|---|---|---|---|
| Queue | **một** consumer | tin bị xóa | không |
| Pub/sub | mọi **subscription** | xóa theo từng subscription | không |
| Event log | mọi **consumer group** | tin vẫn nằm đó tới hết hạn giữ | được |

Pub/sub có loại **bền** (giữ tin cho subscriber đang tắt) và loại **không bền** (chỉ ai đang kết nối mới nhận). `NOTIFY` của PostgreSQL thuộc loại không bền.

Trong event log, mỗi **consumer group** tự nhớ mình đọc tới đâu, gọi là **offset**. Các instance trong một group chia việc như queue. Hai group khác nhau đều nhận đủ. Với sự cố trên, service thống kê cần group riêng.

**Retention** là thời gian log giữ tin. Kafka mặc định giữ 7 ngày. Consumer tắt lâu hơn thế thì mất tin. Group mới phải chọn rõ: đọc từ đầu hay chỉ đọc tin mới.

:::scene message-queue {"mode": "log"}
Đổi giữa Event log và Queue rồi bấm Một nhịp, xem tin làm xong nằm lại hay biến mất.
:::

## Partition và thứ tự

Một log được chia thành nhiều **partition**. Thứ tự chỉ được giữ **trong một partition**. Trong một consumer group thông thường, mỗi partition giao cho đúng một consumer tại một thời điểm.

Broker chọn partition bằng cách băm **key** của tin: `partition = hash(key) % số_partition`. Cùng key thì cùng partition.

Hãy chọn key từ luật bạn cần giữ. "Trạng thái của một đơn không được đi lùi" thì key là `booking_id`. Chọn `venue_id` thì một sân đông làm nóng một partition. Chọn ngẫu nhiên thì sự kiện "đã hủy" có thể được xử lý trước "đã đặt".

Hai hệ quả:

- Số partition là trần song song. 6 partition thì consumer thứ 7 ngồi không.
- Đổi số partition làm key chuyển chỗ, thứ tự có thể lệch trong lúc chuyển.

Ví dụ quầy phát vợt: mỗi số sân xếp một hàng riêng, nên từng sân được phục vụ đúng thứ tự. Phép so sánh hỏng ở chỗ: người không tự chọn hàng, hàm băm chọn.

## At-least-once: tin có thể đến hai lần

Consumer xử lý xong rồi mới commit offset. Nếu nó chết ở giữa, tin được giao lại. Đó là **at-least-once**: ít nhất một lần. Commit trước khi xử lý thì ngược lại: chết là mất tin.

Vì vậy consumer phải **idempotent**: xử lý hai lần cho cùng kết quả. Lưu ID tin đã làm, hoặc so version của bản ghi.

## Lag

**Lag** là số tin chưa được xử lý: offset cuối của partition trừ offset đã commit. Hãy đặt cảnh báo theo **lag lớn nhất** của từng partition, và theo **tuổi** của tin cũ nhất chưa xử lý. Lag trung bình của 12 partition có thể đẹp trong khi một partition đứng yên.

## Message độc và DLQ

**Poison message** là tin không bao giờ xử lý được, ví dụ giá ghi là `"150k"` trong khi code đọc số. Thử lại tại chỗ mãi thì mọi tin phía sau trong partition bị kẹt.

Phân loại lỗi trước:

- **Tạm thời** (timeout, mất kết nối): thử lại vài lần, giãn dần.
- **Vĩnh viễn** (sai định dạng, thiếu trường): thử lại vô ích.

Lỗi vĩnh viễn, hoặc hết số lần thử, thì chuyển tin sang **dead letter queue** (DLQ), rồi mới commit. DLQ là chỗ để tin hỏng chờ người xem. Bản ghi nên có tin gốc, lý do, partition, offset và số lần thử.

DLQ phá thứ tự. "Đã trả tiền" nằm trong DLQ mà "đã hoàn tiền" vẫn được xử lý thì sai. Cách chữa: ghi lại key đang bị **treo**, mọi tin sau của key đó cũng vào DLQ.

Ghi DLQ và ghi danh sách treo là **hai lần ghi rời nhau**, không nguyên tử. Tiến trình có thể chết giữa hai lần. Code phải cho kết quả đúng khi tin được giao lại. Sửa xong lỗi, **redrive**: xử lý lại các tin trong DLQ theo đúng thứ tự, rồi mới bỏ treo.

:::key
Mỗi service cần tin thì có **group riêng**. Cần thứ tự cho cái gì thì lấy cái đó làm **key**. Tin không xử lý được thì **cất riêng**, đừng để nó chặn đường.
:::

# lam-theo

## Vòng xử lý của một consumer

:::walk go consumer.go
func (c *Consumer) Run(ctx context.Context) error {
	for {
		msg, err := c.source.Fetch(ctx)
		if err != nil {
			return err
		}

		if err := c.handle(ctx, msg); err != nil {
			return fmt.Errorf("offset %d: %w", msg.Offset, err)
		}

		if err := c.source.Commit(ctx, msg); err != nil {
			return err
		}
	}
}
---
3 | Lấy tin kế tiếp. `ctx` cho phép dừng sạch khi deploy.
8-10 | `handle` trả lỗi nghĩa là tin chưa được xử lý **và** chưa được cất vào DLQ. Dừng lại, không commit.
12-14 | Commit sau cùng. Chết trước dòng này thì tin được giao lại.
:::

:::parsons go
prompt: Xếp các dòng xử lý một tin, sao cho chết ở bất kỳ đâu cũng không mất tin.
msg := source.Fetch()
if alreadyDone(msg.ID) {
	return source.Commit(msg)
}
applyAndRememberID(tx, msg) // một transaction
tx.Commit()
source.Commit(msg)
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT không chạy broker riêng. Nó dùng `LISTEN/NOTIFY` của PostgreSQL làm tín hiệu. Mọi instance đang nghe kênh `push` đều nhận cùng một ID thông báo. Để chỉ một instance gửi, nó **giành** dòng đó:

```ts
const rows = await this.prisma.$queryRaw<Claimed[]>`
  UPDATE "Notification" SET "pushedAt" = ${this.clock.now()}::timestamptz
  WHERE "id" = ${id}::uuid AND "pushedAt" IS NULL
  RETURNING "userId", "type"::text AS "type", "bookingId", "matchId"`;
return rows[0] ?? null;
```

Đây là pub/sub không bền: instance nào đang tắt thì không nghe lại được. Claim trước rồi mới gửi là **at-most-once**: gửi lỗi thì không thử lại. Thông báo trong app vẫn còn trong bảng, nên mất một lần push là chấp nhận được.
:::

:::pitfall Thêm consumer mà lag không giảm
Số consumer vượt số partition thì phần dư ngồi không. Một partition nóng cũng không chia được. Xem lại key, hoặc làm mỗi tin rẻ hơn.
:::

:::pitfall DLQ không ai xem
DLQ không người trực là thùng rác có tên đẹp. Đặt cảnh báo khi có tin mới, giao cho một đội, và giữ tin đủ lâu để sửa.
:::

## Khi nào không cần broker

- Một service, việc chạy nền ít: một bảng trong database làm hàng đợi là đủ.
- Cần câu trả lời ngay, ví dụ "sân còn trống không": gọi trực tiếp.
- Tín hiệu mất cũng không sao: `NOTIFY` là đủ.

Chọn queue khi chia việc. Chọn pub/sub bền khi nhiều service cần bản sao. Chọn event log khi cần đọc lại và giữ thứ tự theo key. Cái giá của broker là thêm hạ tầng, tin trùng, và dữ liệu đến chậm hơn.
