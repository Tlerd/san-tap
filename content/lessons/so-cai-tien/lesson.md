# doan

## Đơn 42 được hoàn tiền hai lần

Chuyện giả định, số là ví dụ. App đặt sân của bạn đã thu tiền trước và có ví. Khách trả 300.000đ cho đơn 42.

- 10:00: khách xin hủy. Admin bấm **duyệt hoàn tiền**. Yêu cầu vào hàng chờ.
- 10:03: trời mưa, chủ sân đóng sân. Luồng tự động hoàn 300.000đ cho đơn 42.
- 10:05: worker lấy yêu cầu admin đã duyệt và hoàn thêm 300.000đ.

Khách nhận 600.000đ. Cả hai lệnh đều báo thành công. Mỗi lệnh có **idempotency key** riêng, và mỗi lệnh chạy đúng một lần.

```go title="refund_v1.go"
order, err := repo.Order(ctx, id)
if err != nil {
	return err
}
if order.Status != "paid" {
	return ErrNotRefundable
}
return wallet.Refund(ctx, key, order.Amount)
```

:::predict
q: Idempotency key hoạt động đúng. Vì sao nó không chặn được lần hoàn thứ hai?
- Vì key đã hết hạn trong năm phút giữa hai lệnh
* Vì đây là hai lệnh khác nhau, và key không xem đơn còn được hoàn hay không
- Vì idempotency key chỉ dùng được cho lệnh trừ tiền, không dùng cho lệnh hoàn
- Vì database không lưu được hai key cho cùng một đơn
why: Idempotency key trả lời câu "lệnh này đã chạy chưa?". Nó không trả lời câu "lệnh này **còn đúng** không?". Hai ý định khác nhau có hai key, nên cả hai đều qua.
:::

Đoạn code trên có đúng hình dạng của lỗi đặt trùng sân: **đọc**, **quyết**, rồi mới **ghi**.

:::sim double-booking {"lock": false}
Bấm "Chạy mọi thứ tự xen kẽ" và so ba dòng kết quả. Thay "sân trống" bằng "đơn chưa hoàn": đó là hai luồng hoàn tiền của bạn.
:::

# hieu

## Mỗi lệnh đứng trên một điều kiện

Trước mỗi lệnh có tác dụng phụ, hãy viết ra một câu: "Lệnh này chỉ đúng khi ...". Với hoàn tiền, đó là "đơn đã trả và chưa hoàn". Với xác nhận đơn, đó là "đơn còn đang chờ".

| Cơ chế | Câu hỏi nó trả lời | Ví dụ nó chặn |
|---|---|---|
| Idempotency key | Lệnh này đã chạy chưa? | Client gửi lại một lần hoàn |
| Ghi có điều kiện | Điều kiện còn đúng không? | Hai luồng cùng hoàn một đơn |

Bạn cần cả hai. Một cái không thay được cái kia.

## Kiểm tra ngay trong câu ghi

`if` trong code chỉ thu hẹp khoảng hở. Cách đóng nó là đưa điều kiện vào **chính câu ghi**:

```sql title="Nhận quyền hoàn đơn 42"
UPDATE booking_order
SET status = 'refunded', version = version + 1
WHERE id = 42 AND status = 'paid' AND version = 7;
```

Database trả về số dòng bị sửa. Được **1** dòng thì bạn là người được làm. Được **0** dòng thì dừng, không trả tiền.

Vì sao hai luồng không cùng nhận 1? Trên PostgreSQL mức Read Committed, `UPDATE` thứ hai phải chờ transaction thứ nhất commit. Sau đó nó xét lại `WHERE` trên dòng mới. Lúc này `status` đã là `refunded`, nên nó sửa 0 dòng.

Cột `version` là số tăng thêm 1 mỗi lần dòng bị sửa. Nó bắt một lỗi mà `status` không thấy. Admin duyệt lúc đơn ở version 7, hoàn 300.000đ. Trước khi worker chạy, giá đơn bị sửa thành 200.000đ, version thành 8. `status` vẫn là `paid`, nhưng lời duyệt đã cũ.

Vì vậy lệnh đã duyệt phải mang theo version **lúc duyệt**, không đọc lại version mới. Lệnh cũ thì không tự thử lại. Nó quay về người duyệt.

| So sánh bằng | Được | Phải chịu |
|---|---|---|
| `version` | Đơn giản, không sót thay đổi | Sửa ghi chú cũng làm lời duyệt hết hiệu lực |
| Các field nghiệp vụ (trạng thái, số tiền) | Ít từ chối oan | Dễ quên một field |
| `SELECT ... FOR UPDATE` rồi kiểm tra | Viết được điều kiện phức tạp | Người khác phải chờ |

Luật đi kèm: **mọi** đường ghi phải tăng `version`, kể cả script sửa tay.

Nếu tiền đi qua dịch vụ ngoài, hãy đổi sang `refunding` và commit trước, rồi mới gọi. Crash giữa chừng để đơn kẹt ở `refunding`. Đó là việc của job đối soát trong bài lease.

:::scene api-contract {"mode": "guard", "case": "ifcode"}
Xem hoàn tiền hai lần với câu if, rồi đổi sang UPDATE có điều kiện.
:::

## Một cột số dư thì mất dấu

Ví đơn giản nhất là một cột `balance`. Chuyển tiền là trừ ví này, cộng ví kia. Nếu hai lệnh tự commit riêng và process chết ở giữa, tiền biến mất.

Bọc chúng vào một transaction sửa được chuyện đó. Nhưng cột số dư vẫn không nói **vì sao** nó bằng con số ấy. Một lệnh chỉ ghi một phía do bug cũng không ai phát hiện được.

## Sổ cái: chỉ ghi thêm, tổng bằng 0

**Sổ cái** (ledger) lưu từng lần tiền di chuyển, không chỉ kết quả. Mỗi lần chuyển (transfer) gồm các **bút toán** (entry). Tổng các bút toán của một lần chuyển luôn bằng 0.

| transfer | ví | amount |
|---|---|---|
| 17 (hoàn đơn 42) | khách | +300.000 |
| 17 (hoàn đơn 42) | sân | −300.000 |

Số dư là tổng bút toán của ví. Bạn không sửa, không xóa bút toán đã ghi sổ. Ghi nhầm thì thêm một lần chuyển **đảo ngược**. Lịch sử còn nguyên.

Một lần chuyển có thể phải chờ, ví dụ chờ chủ sân xác nhận. Nó ở trạng thái `pending`, sau đó thành `posted` (đã ghi sổ) hoặc `archived` (bỏ). Từ đó có hai số dư:

- **Số dư đã ghi sổ**: tổng các bút toán `posted`.
- **Số dư khả dụng**: số đã ghi sổ trừ phần tiền ra đang `pending`.

Khách có 500.000đ, đang giữ 300.000đ cho một đơn chờ. Số đã ghi sổ là 500.000đ, khả dụng là 200.000đ. Kiểm tra theo số đã ghi sổ sẽ cho khách tiêu một khoản hai lần.

Cộng hàng nghìn bút toán mỗi lần xem thì chậm. Bạn được giữ cột `balance` làm bản tính sẵn, miễn là sửa nó **trong cùng transaction** với bút toán.

## Đối soát: những câu phải trả 0 dòng

Sổ cái cho bạn thứ mà cột số dư không có: hai câu tự kiểm tra.

```sql title="Cả hai phải trả 0 dòng"
SELECT transfer_id FROM entry
GROUP BY transfer_id HAVING SUM(amount) <> 0;

SELECT w.id FROM wallet w
LEFT JOIN entry e ON e.wallet_id = w.id
LEFT JOIN transfer t ON t.id = e.transfer_id
GROUP BY w.id, w.balance
HAVING w.balance <> COALESCE(SUM(e.amount) FILTER (WHERE t.status = 'posted'), 0);
```

Chạy chúng theo lịch và báo động khi có dòng. Chúng **không** bắt được: chuyển nhầm người, sai số tiền ở cả hai phía, hoặc thiếu hẳn một lần chuyển.

Sổ cái cũng không thay idempotency key. Hai lần hoàn giống hệt nhau đều cân, và cả hai câu trên vẫn trả 0 dòng. Hãy đặt `UNIQUE` cho key của mỗi lần chuyển, và giữ điều kiện trên đơn.

:::key
Điều kiện phải được kiểm tra **trong chính câu ghi**, và số dòng bị sửa quyết định có làm tiếp không. Tiền thì ghi thêm vào sổ, tổng bằng 0, cùng một transaction.
:::

# lam-theo

## Hoàn tiền trong một transaction

:::walk go refund.go
func (s *Service) Refund(ctx context.Context, order, version int, key string, m Money) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(ctx, `UPDATE booking_order
		SET status = 'refunded', version = version + 1
		WHERE id = $1 AND status = 'paid' AND version = $2`, order, version)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil {
		return err
	} else if n == 0 {
		return ErrStale
	}
	var id int
	if err := tx.QueryRowContext(ctx, `INSERT INTO transfer (key, status)
		VALUES ($1, 'posted') RETURNING id`, key).Scan(&id); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO entry (transfer_id, wallet_id, amount)
		VALUES ($1, $2, $4), ($1, $3, -$4)`, id, m.Customer, m.Venue, m.Amount); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE wallet SET balance = balance +
		(SELECT SUM(amount) FROM entry WHERE transfer_id = $1 AND wallet_id = wallet.id)
		WHERE id IN (SELECT wallet_id FROM entry WHERE transfer_id = $1)`, id); err != nil {
		return err
	}
	return tx.Commit()
}
---
7-9 | Điều kiện nằm trong câu ghi. `version` là version lúc được duyệt.
13-17 | 0 dòng nghĩa là đơn đã đổi. Trả `ErrStale`, transaction rollback, không có đồng nào di chuyển.
19-22 | `key` có ràng buộc `UNIQUE`. Lệnh bị gửi lại không tạo được lần chuyển thứ hai.
23-26 | Hai bút toán, cùng số tiền, ngược dấu. Tổng bằng 0.
27-31 | Cột `balance` là bản tính sẵn, sửa theo đúng các bút toán vừa ghi.
32 | Đơn, bút toán và số dư cùng sống hoặc cùng mất.
:::

Khi gặp `ErrStale`, đừng đổi version rồi thử lại. Hãy đọc đơn và hỏi người duyệt. Lệnh gửi lại cùng key cũng nhận `ErrStale`. Vì vậy, trước đó hãy tra key và trả kết quả cũ, như bài idempotency.

:::parsons go
prompt: Xếp các bước hoàn tiền sao cho đơn đã đổi thì không đồng nào di chuyển.
tx := db.Begin()
n := đổi đơn sang refunded, chỉ khi còn paid và đúng version
if n == 0 { tx.Rollback(); return ErrStale }
id := chèn một transfer với key duy nhất
chèn hai bút toán của transfer id, tổng bằng 0
cộng các bút toán vừa chèn vào cột balance
return tx.Commit()
:::

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
MONSPORT chưa thu tiền trong app, nên chưa có ví hay sổ cái. Nhưng quyết định của chủ sân đã là một lệnh ghi có điều kiện:

```ts
const result = await tx.booking.updateMany({
  where: { id: bookingId, status: 'PENDING', confirmDeadline: { gte: now } },
  data: decision === 'CONFIRMED' ? { status: 'CONFIRMED', confirmedAt: now } : { status: 'REJECTED' },
});
```

`result.count` bằng 0 thì thông báo cho khách không được tạo, và chủ sân nhận lỗi 409. Đánh dấu "đã thu tiền tại sân" cũng chỉ sửa đơn còn `CONFIRMED`. Giá `priceTotal` được tính lúc đặt và lưu trên đơn.
:::

:::pitfall Bỏ qua số dòng bị sửa
`UPDATE` sửa 0 dòng **không phải lỗi**. Code không đọc `RowsAffected` sẽ đi tiếp và trả tiền, dù điều kiện đã chặn đúng.
:::

:::pitfall Sửa số dư bằng tay
Một câu `UPDATE wallet SET balance = ...` để "sửa cho khớp" làm sổ và số dư lệch nhau. Hãy ghi một lần chuyển điều chỉnh, có người duyệt và lý do.
:::

## Khi nào không cần

- Lượt xem, lượt thích: một bộ đếm là đủ, lệch một chút không ai thiệt.
- Tác dụng không phụ thuộc dữ liệu có thể đổi, ví dụ ghi một dòng log.
- Đổi trạng thái không đụng tiền: ghi có điều kiện là đủ, không cần sổ cái.

Giá của sổ cái: mỗi lần chuyển ít nhất ba dòng, và đọc số dư phức tạp hơn. Nó đáng khi bạn phải giải trình từng đồng giữa nhiều ví.
