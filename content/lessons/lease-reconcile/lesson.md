# doan

## 400 hóa đơn cho 250 đơn

Mỗi đêm một job lập hóa đơn phí cho các chủ sân. App chạy hai bản, nên job dùng **lease**: một cái khóa có hạn. Ai giữ lease mới được làm, mỗi lần giữ tối đa 30 giây và phải gia hạn.

Một đêm, ví dụ có 250 đơn cần lập. Sáng ra có 400 hóa đơn, 150 đơn bị tính hai lần. Log không có lỗi:

```text title="Log đêm đó"
02:00:00 A  nhận lease
02:00:31 B  nhận lease (đã hết hạn)
02:00:39 B  ghi 250 hóa đơn
02:00:46 A  ghi 150 hóa đơn
```

Máy của A bị đứng 45 giây, có thể do thu gom rác hoặc máy ảo bị tạm dừng.

:::predict
q: Worker A có code gia hạn lease mỗi 10 giây. Vì sao nó không nhận ra mình đã mất lease trước khi ghi?
- Vì đồng hồ của A chạy nhanh hơn B
- Vì B xóa dòng lease của A mà không báo
* Vì cả đồng hồ gia hạn cũng đứng khi process đứng, và A tiếp tục đúng dòng code đang dở
- Vì database không lưu thời điểm hết hạn
why: Một process bị đứng thì không chạy được gì, kể cả đoạn kiểm tra. Khi tỉnh dậy nó làm tiếp như chưa có chuyện gì. Lease hết hạn không dừng được ai.
:::

Worker đã mất quyền mà vẫn hành động gọi là **zombie worker**.

:::sim lease-fencing {}
TTL là thời hạn của lease, GC pause là lúc process đứng. Để TTL 10 giây, kéo GC pause lên 20 giây, chạy khi tắt rồi bật fencing. Sau đó giữ fencing bật và đặt pause 8 giây. Xem kỹ ai được ghi.
:::

# hieu

## Lease: khóa có hạn

Khóa không có hạn thì worker chết sẽ giữ mãi. Lease thêm hạn, nên người khác tiếp quản được. Hạn ngắn thì tiếp quản nhanh, nhưng dễ tưởng nhầm người đang chậm là đã chết. Gia hạn ở khoảng một phần ba hạn là thói quen phổ biến.

Lease trả lời "ai **nên** làm". Nó không bảo đảm chỉ một người **đang** làm. Kiểm tra lease ngay trước khi ghi chỉ thu hẹp khe hở: process có thể đứng giữa lúc kiểm tra và lúc ghi.

## Fencing token: nơi ghi phải từ chối

Mỗi lần cấp lease, tăng một số: **fencing token**. A nhận 33, B nhận 34. Mọi lần ghi phải kèm token, và **nơi ghi** so sánh nó. Giống vé gửi xe có số: bãi chỉ trả xe cho vé mới nhất, dù người cầm vé cũ tin mình vẫn đúng. Ví dụ sai ở chỗ: nhân viên bãi là người, còn ở đây việc so sánh phải nằm trong cùng transaction với lần ghi.

Fencing chặn được gì tùy vào việc nơi ghi biết token nào:

- Nơi ghi chỉ nhớ **token lớn nhất từng thấy**, như trong mô phỏng: nếu A ghi muộn **trước khi** B ghi lần nào, A vẫn được nhận.
- Dữ liệu và dòng lease ở **cùng database**: transaction đọc token hiện tại (`FOR SHARE`) rồi mới ghi. A bị từ chối ngay từ lúc B nhận lease.
- Dịch vụ ngoài không so token của bạn. Ở đó phải dùng idempotency key hoặc khóa duy nhất theo đơn.

Với hóa đơn, thêm `UNIQUE (order_id)` là lớp thứ hai. Fencing vẫn cần khi lần ghi muộn là sửa hay ghi đè, thứ mà ràng buộc duy nhất không thấy.

:::scene api-contract {"mode": "guard", "case": "fence"}
Đi từng bước, xem nơi ghi từ chối token cũ của worker A.
:::

## Chia việc: SKIP LOCKED

Khi việc là nhiều dòng nhỏ, không cần một lease cho cả job. PostgreSQL cho mỗi worker khóa vài dòng và **bỏ qua** dòng người khác đang khóa:

```sql title="Mỗi worker lấy một phần"
SELECT id FROM invoice_task
WHERE status = 'pending'
ORDER BY id
LIMIT 10
FOR UPDATE SKIP LOCKED;
```

Khóa này sống theo transaction. Nếu việc kéo dài và gọi ra ngoài, hãy ghi `claimed_until` rồi commit, như bài outbox.

## Giữ chỗ có hạn

Đơn `PENDING` cũng là một lease: nó giữ khung giờ tới `confirmDeadline`. Hết hạn thì khung giờ được nhả. Hai luật:

- Xác nhận phải là **một câu** có điều kiện: còn `PENDING` và chưa quá hạn. Cập nhật 0 dòng nghĩa là đã muộn.
- Dòng quá hạn không tự biến mất. Phải đổi nó trước khi nhận đơn mới, hoặc có job quét.

## Đối soát và bù

**Reconciliation** (đối soát) là job định kỳ so sổ của bạn với sự thật ở nơi khác, rồi sửa. Nó xử lý những đơn kẹt ở "đang xử lý", "chưa biết".

Mọi thay đổi trạng thái đi qua một hàm **so rồi đổi**: `UPDATE ... WHERE id = $1 AND status = $2`. Webhook và job cùng tới thì chỉ một bên đổi được.

Khi tiền đã trừ mà giữ chỗ đã hết, không rollback được, vì cổng thanh toán không nằm trong transaction của bạn. Phải **compensation**: làm một hành động ngược, ở đây là hoàn tiền. Nó để lại dấu vết, không xóa quá khứ. Quy tắc:

1. Ghi trạng thái "đang hoàn" **trước** khi gọi hoàn, để crash xong còn biết đường làm tiếp.
2. Gọi hoàn với idempotency key cố định, ví dụ `refund-17`.
3. Hoàn lỗi thì giữ nguyên, lần sau thử lại. Lỗi mãi thì đưa người xem.

:::key
Hết hạn lease không dừng được ai. Nơi ghi phải từ chối. Việc dở dang thì đối soát bằng sự thật bên ngoài, và bù bằng hành động lặp lại được.
:::

# lam-theo

## Lập hóa đơn có fencing

:::walk go invoice.go
func (s *Store) WriteBatch(ctx context.Context, token int64, rows []Invoice) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var current int64
	const q = `SELECT token FROM lease WHERE name = 'invoice' FOR SHARE`
	if err := tx.QueryRowContext(ctx, q).Scan(&current); err != nil {
		return err
	}
	if current != token {
		return ErrStaleToken
	}
	for _, r := range rows {
		const ins = `INSERT INTO invoice (order_id, fee) VALUES ($1, $2)
			ON CONFLICT (order_id) DO NOTHING`
		if _, err := tx.ExecContext(ctx, ins, r.OrderID, r.Fee); err != nil {
			return err
		}
	}
	return tx.Commit()
}
---
7-13 | `FOR SHARE` giữ dòng lease tới khi commit. Ai muốn nhận lease phải `UPDATE` dòng này, nên phải chờ.
14-20 | Lớp thứ hai: mỗi đơn chỉ một hóa đơn, dù ai đó ghi mà quên kiểm tra token.
21 | Kiểm tra và ghi cùng commit. Không có khe để process đứng rồi ghi bằng token cũ.
:::

Nhận `ErrStaleToken` thì dừng job. Chủ mới sẽ tự tìm đơn chưa có hóa đơn, không đoán xem chủ cũ đã làm tới đâu.

:::parsons go
prompt: Xếp các bước đối soát một thanh toán đang treo.
đọc các thanh toán pending hoặc unknown
hỏi cổng trạng thái của từng cái
cổng báo đã trừ thì thử xác nhận giữ chỗ
giữ chỗ đã hết thì ghi trạng thái refunding
gọi hoàn tiền với key refund-<id>
hoàn xong thì ghi trạng thái refunded
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
`confirmDeadline` trong `packages/shared/src/booking-time.ts` là hạn giữ chỗ: sớm hơn trong hai mốc, 2 giờ sau khi đặt hoặc 1 giờ trước giờ chơi.

MONSPORT không chạy job quét riêng. Nó dọn đơn quá hạn **ngay khi cần**, ví dụ trong transaction đặt sân, trước khi chèn:

```ts
UPDATE "Booking" SET status = 'EXPIRED'
WHERE id IN (
  SELECT id FROM "Booking" WHERE ${scope} AND status = 'PENDING' AND "confirmDeadline" < ${now}
  ORDER BY id FOR UPDATE
)
RETURNING id
```

`FOR UPDATE` theo thứ tự `id` giúp tránh deadlock. Phía chủ sân, câu xác nhận có điều kiện `status: 'PENDING'` và `confirmDeadline: { gte: now }`, nên xác nhận muộn không thành công.
:::

:::pitfall Tin vào đồng hồ để loại trừ lẫn nhau
"Lease còn 5 giây, đủ để ghi" là giả định process không đứng. Đặt kiểm tra ở nơi ghi.
:::

:::pitfall Đánh dấu failed khi cổng chưa có giao dịch
Có thể request còn đang trên đường. Với đơn đã cũ, ghi `unknown` và cho người xem.
:::

## Khi nào không cần

Job chạy đúp chỉ tốn CPU, ví dụ tính lại thống kê: lease là đủ, thậm chí không cần. Một database, một transaction bao trọn việc: không cần compensation. Đừng dựng đối soát cho dữ liệu không có nguồn sự thật thứ hai.
