# doan

## Tiền đã giữ, sân thì không

App đặt sân của bạn đã tách thành ba service, mỗi service một database: đặt sân, thanh toán, và chủ sân. Một lần đặt đi qua bốn bước:

1. Tạo booking ở trạng thái chờ.
2. Giữ 200.000 đồng trong ví của khách (số ví dụ).
3. Báo chủ sân giữ chỗ.
4. Xác nhận booking.

Tối nay bước 3 lỗi: chủ sân vừa khóa sân để sửa đèn. Bước 1 và 2 đã commit ở hai database khác nhau.

:::predict
q: Bước 3 lỗi sau khi bước 1 và 2 đã commit. Cách nào đưa hệ thống về trạng thái đúng?
- Gọi `ROLLBACK`, database sẽ hoàn lại cả hai bước trước
- Không cần làm gì, transaction của hai service tự hết hạn
* Chạy thêm việc mới để hủy tác dụng: nhả tiền rồi hủy booking
- Xóa dòng trong database của hai service kia bằng quyền admin
why: `ROLLBACK` chỉ có tác dụng trên transaction **chưa commit**, trong **một** database. Hai bước trước đã commit. Bạn phải làm một việc mới để bù lại, gọi là **compensation** (bù trừ). Chuỗi transaction nhỏ kèm việc bù tên là **saga**.
:::

:::sim saga-flow
Chọn "Orchestration", cho "Báo chủ sân" thất bại rồi bấm "Bước". Đổi sang "Choreography" và so xem ai biết toàn cảnh. Sau đó cho một lệnh bù lỗi và xem nó được thử lại.
:::

# hieu

## Saga: transaction nhỏ và lệnh bù

Một transaction trải qua nhiều service gần như không có trong thực tế. Giao thức two-phase commit làm được, nhưng bắt mọi bên giữ khóa chờ nhau. **Saga** chọn cách khác: mỗi bước là một transaction cục bộ, và mỗi bước có một lệnh bù.

| Bước | Lệnh bù |
|---|---|
| Tạo booking chờ | đánh dấu booking đã hủy |
| Giữ tiền | nhả tiền đã giữ |
| Báo chủ sân | gửi tin hủy |
| Xác nhận | không cần, là bước cuối |

Bước n lỗi thì bù các bước n−1, n−2, tới 1, theo **thứ tự ngược**.

Bù không phải quay ngược thời gian. Khách có thể đã thấy tiền bị giữ. Email đã gửi thì không thu lại được, chỉ gửi được email đính chính.

Ba luật cho lệnh bù:

- **Idempotent**: chạy hai lần vẫn đúng, vì nó sẽ được thử lại.
- **Không được bỏ cuộc**: lỗi thì thử lại, quá lâu thì báo người trực.
- Trạng thái saga phải được **ghi lại**, để crash xong biết làm tiếp ở đâu.

Xếp bước khó hoàn tác về **cuối**. Bước mà sau nó saga chỉ còn đi tới gọi là **pivot**.

## Saga không cô lập

Giữa chừng, người khác **thấy được** trạng thái dở dang. Booking chưa xác nhận đã nằm trong database. Cách thường dùng: trạng thái `PENDING` rõ ràng, coi như đang giữ chỗ, kèm hạn hết hiệu lực.

## Ai điều phối

**Choreography**: không ai chỉ huy. Mỗi service nghe sự kiện của service trước rồi tự làm. **Orchestration**: một thành phần giữ quy trình, gửi lệnh từng bước và nghe trả lời.

| Câu hỏi | Choreography | Orchestration |
|---|---|---|
| Đơn này đang kẹt ở đâu? | ghép log nhiều service | đọc một dòng |
| Quá hạn thì ai biết? | khó: sự kiện vắng mặt thì vô hình | orchestrator quét hạn từng bước |
| Thêm một bước | sửa nhiều service | chủ yếu sửa orchestrator |
| Giá phải trả | luồng nằm rải rác | thêm một service, dễ thành chỗ ôm mọi luật |

Luồng 2 hoặc 3 bước thì choreography gọn. Nhiều bước, có hạn và có bù thì orchestration dễ sống hơn. Lệnh bước tiếp theo nên đi qua **outbox**, ghi cùng transaction với trạng thái.

Ví dụ trọng tài điều hành giải đấu: họ biết trận nào xong, trận nào trễ. Phép so sánh hỏng ở chỗ orchestrator không nên tự quyết luật của từng service.

## CQRS: tách đường ghi và đường đọc

**CQRS** dùng một mô hình để ghi và một mô hình khác để đọc. Ví dụ đường ghi giữ bảng chuẩn hóa để bảo vệ luật. Đường đọc giữ một bảng **read model** đã gộp sẵn cho màn "lịch tuần của chủ sân".

Nó đáng khi việc đọc cần hình dạng hoặc tải rất khác việc ghi. Cái giá: read model cập nhật **sau**, nên người vừa ghi có thể chưa thấy. CQRS không bắt buộc hai database, và không bắt buộc event sourcing.

:::scene message-queue {"mode": "replay", "split": true}
Bấm Chạy, xem bảng đọc (read model) đuổi theo log: nó luôn cập nhật sau.
:::

## Event sourcing: sự kiện là sự thật

CRUD lưu **trạng thái hiện tại**. **Event sourcing** lưu **chuỗi sự kiện**, và trạng thái được tính lại từ chúng:

```text title="Ví tiền (số ví dụ)"
TopUp 500.000  ->  Spent 200.000  ->  Refunded 200.000
số dư = cộng dần từ đầu = 500.000
```

Sự kiện chỉ được nối thêm, không sửa. Để hai lệnh không ghi đè nhau, khi ghi bạn nói: "tôi đã đọc tới version 3". Nếu stream đã ở version 4, store từ chối. Đó là **expected version**. Bạn đọc lại, kiểm tra luật lại, rồi ghi.

Cái giá không nhỏ. Muốn lọc hay liệt kê phải dựng **projection**, tức bảng đọc tính từ sự kiện. Sự kiện cũ phải đọc được mãi dù code đổi. Xóa dữ liệu cá nhân khó. Stream dài cần **snapshot**, bản chụp trạng thái để khỏi tính lại từ đầu.

## Thường thì CRUD kèm audit log là đủ

Hỏi hệ thống phải trả lời câu gì:

- "Ai đổi giá sân, lúc nào, từ mấy sang mấy?" Một bảng **audit log** ghi cùng transaction là đủ.
- "Lúc 10 giờ số dư là bao nhiêu, và **vì sao** đơn bị từ chối?" Cần chuỗi sự kiện đầy đủ. Ví tiền và sổ cái hợp với cách này.

Chọn theo từng phần, đừng theo cả hệ thống.

:::key
Saga thay một transaction lớn bằng nhiều transaction nhỏ có **lệnh bù** idempotent. CQRS và event sourcing là hai quyết định **riêng**, mỗi cái cần một lý do cụ thể.
:::

# lam-theo

## Xử lý trả lời của một bước

:::walk go saga.go
func (o *Orchestrator) OnStepDone(ctx context.Context, id string, step int) error {
	tx, err := o.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx, `
		UPDATE saga SET step = step + 1, deadline = $3
		WHERE id = $1 AND step = $2 AND status = 'running'`,
		id, step, o.now().Add(o.limit[step+1]))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return nil
	}
	if err := addOutbox(ctx, tx, id, o.command[step+1]); err != nil {
		return err
	}
	return tx.Commit()
}
---
8-11 | Chỉ tiến nếu saga **đang đúng** ở bước này. Đây là kiểm tra và ghi trong một câu.
15-17 | Không dòng nào đổi nghĩa là trả lời trùng hoặc đến muộn. Bỏ qua.
18-20 | Lệnh tiếp theo ghi vào outbox **cùng transaction**. Không có khoảng hở giữa đổi trạng thái và gửi lệnh.
:::

:::parsons go
prompt: Xếp các dòng của một lệnh trên stream sự kiện, có kiểm tra expected version.
events, version := store.Load(walletID)
balance := replay(events)
if balance < amount {
	return ErrInsufficient
}
err := store.Append(walletID, version, Spent{amount})
if errors.Is(err, ErrConflict) { retry() }
:::

:::monsport apps/api/src/modules/matches/match-players.service.ts
MONSPORT là một app với **một** database, nên không cần saga. Xin vào trận, tạo thông báo và phát tín hiệu cho sảnh nằm trong cùng một transaction:

```ts
await tx.matchPlayer.upsert({
  where: { matchId_userId: { matchId, userId } },
  create: { matchId, userId, status: 'PENDING', joinedAt: now, leftAt: null },
  update: { status: 'PENDING', joinedAt: now },
});
await this.notifications?.createNotification(tx, {
  userId: current.hostId,
  type: 'MATCH_JOIN_REQUESTED',
  bookingId: found.bookingId,
  matchId,
});
await tx.$executeRaw`SELECT pg_notify('lobby', ${matchId})`;
```

Lỗi ở đâu thì tất cả cùng rollback, và `NOTIFY` chỉ được gửi khi commit. Đây là thứ bạn mất khi tách service. Đừng tách trước khi có lý do.
:::

:::pitfall Coi timeout là thất bại rồi bù ngay
Bước bị timeout có thể vẫn thành công. Hỏi lại trạng thái, hoặc gửi lệnh bù an toàn ngay cả khi bước chưa chạy.
:::

:::pitfall Coi log của broker là event store
Log broker thường xóa theo retention và không kiểm tra expected version theo từng ví. Hãy kiểm tra kỹ trước khi dùng nó làm nguồn sự thật.
:::

## Khi nào không dùng

- Mọi dữ liệu nằm trong một database: dùng transaction.
- Chỉ cần lịch sử thay đổi: audit log.
- Trang đọc chậm: thử index, cache hoặc một view trước khi dựng CQRS.

Mỗi mẫu trong bài thêm code, trạng thái trung gian và việc vận hành. Hãy bắt người đề xuất nêu câu hỏi nghiệp vụ mà cách đơn giản không trả lời được.
