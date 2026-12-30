# doan

## Một lần bấm, hai lần trừ 200.000đ

Khách trả cọc 200.000đ. App chờ 8 giây, không thấy gì, nên tự gửi lại ở giây 8,5. Lần đầu server vẫn đang chờ cổng thanh toán, và nó thành công ở giây 9,2. Lần hai cũng thành công.

Handler không có dòng nào sai. Test nào cũng xanh. Hai dòng trong bảng `payment` có ID khác nhau, request ID khác nhau.

:::predict
q: Server cần gì để biết request ở giây 8,5 là **cùng một lần trả tiền** với request đầu?
- So request ID, vì mỗi request đều có một ID
* Một mã do client tạo khi khách bấm, gửi y nguyên ở mọi lần thử
- So địa chỉ IP và số tiền trong vòng một phút
- Chờ lâu hơn trước khi gọi cổng thanh toán
why: Request ID sinh mới ở mỗi lần gửi nên không nối được hai lần thử. Số tiền và IP giống nhau cũng có thể là hai lần trả thật. Chỉ client biết hai request này là một ý định.
:::

:::sim idempotency-key {}
Chọn "Gửi lại" và lần lượt đổi "Chỗ hỏng", bật rồi tắt Idempotency-Key. Sau đó xem "Hai request cùng lúc" và "Cùng key, khác body", thử tắt fingerprint.
:::

# hieu

## Khóa thuộc về ý định, không thuộc về request

**Idempotency key** là một chuỗi ngẫu nhiên, ví dụ UUID, gắn với **một ý định**: "trả cọc cho đơn 42". Client tạo nó khi khách bấm, gửi trong header `Idempotency-Key`, và **giữ lại** tới khi nhận kết quả cuối cùng. App bị tắt rồi mở lại cũng phải còn khóa đó.

Khách chủ động trả lần nữa vì thẻ bị từ chối là một ý định mới, nên có khóa mới.

Phạm vi của khóa là `(customer_id, key)`. Nhờ vậy khách này không đoán khóa để đọc kết quả của khách khác.

Header này đang được IETF soạn thành chuẩn, bản hiện tại còn là draft. Stripe và nhiều cổng thanh toán đã dùng cách này.

:::scene api-contract {"mode": "idem", "case": "none"}
So khi không có khoá và khi có idempotency key: tiền bị trừ mấy lần.
:::

## Bốn trường hợp

| Server thấy | Trả lời | Vì sao |
|---|---|---|
| Khóa chưa có | Làm việc, lưu kết quả | Lần đầu |
| Khóa đang xử lý | 409 | Chưa có kết quả để trả, thử lại sau |
| Khóa đã xong | Đúng status và body đã lưu | Client nhận được câu trả lời bị mất |
| Cùng khóa, khác nội dung | 422 | Lỗi code của client |

Để bắt trường hợp cuối, lưu một **fingerprint**: hash của các field quan trọng như đơn, số tiền, loại tiền. Kiểm tra nó **trước** các trường hợp còn lại.

Một lần từ chối thẻ cũng là kết quả. Lưu nó, và lần gửi lại nhận cùng câu trả lời.

## Giữ chỗ trước, làm việc sau

Cách sai hay gặp: `SELECT` xem khóa có chưa, chưa có thì trừ tiền, xong mới `INSERT`. Hai request cùng lúc đều thấy "chưa có". Đó lại là check-then-act.

Cách đúng: **INSERT khóa trước**, để ràng buộc duy nhất phân xử.

```sql title="Giữ chỗ khóa"
INSERT INTO idempotency (customer_id, key, fingerprint, status)
VALUES ($1, $2, $3, 'in_progress')
ON CONFLICT (customer_id, key) DO NOTHING;
```

Chèn được một dòng: bạn là người làm. Chèn được không dòng: ai đó đã làm hoặc đang làm, hãy đọc dòng đó. Lệnh này phải được **commit trước** khi gọi cổng. Nếu nó còn nằm trong transaction chưa commit, người khác phải chờ, và một lần crash xóa mất dấu vết.

Khi cổng trả lời, ghi trạng thái thanh toán và kết quả của khóa trong **cùng một transaction**. Hoặc cả hai, hoặc không gì cả.

## Khi không biết kết quả

Gọi cổng bị timeout thì **đừng** xóa khóa và đừng ghi "thất bại". Để nguyên `in_progress`. Xóa khóa là mời lần gửi lại trừ tiền lần nữa.

Process chết giữa chừng cũng để lại `in_progress`. Phải có người dọn: một job hỏi cổng rồi điền kết quả. Bài lease và reconcile làm việc đó. Hãy gửi khóa của bạn sang cổng nữa, để nếu bạn gọi lại, họ cũng nhận ra.

## Hết hạn

Bảng khóa không thể phình mãi. Stripe cho biết khóa có thể bị xóa sau ít nhất 24 giờ. Luật chung: giữ **lâu hơn** thời gian dài nhất client còn có thể gửi lại. Chỉ dọn khóa **đã xong**. Khóa còn dở là việc chưa được giải quyết.

Khóa không thay được luật nghiệp vụ. Hai khóa khác nhau cho cùng một đơn đã trả vẫn trừ tiền hai lần. Hãy kiểm tra trạng thái đơn nữa.

:::key
Một ý định, một khóa. Giữ chỗ khóa bằng ràng buộc duy nhất **trước** khi gây tác dụng. Gặp lại thì trả đúng kết quả đã lưu.
:::

# lam-theo

## Luồng đầy đủ

:::walk go pay.go
func (s *Service) Pay(ctx context.Context, cust int, key string, req PayReq) (Reply, error) {
	fp := fingerprint(req)
	won, err := s.store.Reserve(ctx, cust, key, fp)
	if err != nil {
		return Reply{}, err
	}
	if !won {
		old, err := s.store.Get(ctx, cust, key)
		if err != nil {
			return Reply{}, err
		}
		if old.Fingerprint != fp {
			return Reply{Status: 422}, nil
		}
		if !old.Done {
			return Reply{Status: 409}, nil
		}
		return old.Reply, nil
	}
	err = s.gateway.Charge(ctx, key, req)
	if err != nil && !errors.Is(err, ErrDeclined) {
		return Reply{Status: 202}, nil
	}
	reply := replyFor(err)
	return reply, s.store.Finish(context.WithoutCancel(ctx), cust, key, reply)
}
---
2-3 | `Reserve` là câu `INSERT ... ON CONFLICT DO NOTHING`, tự commit. Trả `true` nếu chèn được.
7-18 | Người thua đọc dòng có sẵn. Fingerprint được so trước, để khóa bị dùng sai không nhận kết quả của đơn khác.
20 | Khóa được gửi sang cổng. Cổng nhận khóa này lần nữa sẽ không trừ thêm.
21-23 | Không phải "bị từ chối" thì là chưa biết. Khóa vẫn `in_progress`, client được báo đang xác nhận.
24-25 | Kết quả chắc chắn thì lưu lại. Context mới để client ngắt kết nối không làm mất kết quả.
:::

:::parsons go
prompt: Xếp các bước xử lý request trả tiền có idempotency key.
đọc header Idempotency-Key, thiếu thì trả 400
tính fingerprint của request
chèn khóa với trạng thái in_progress và commit
khóa đã có thì so fingerprint rồi trả theo trạng thái
gọi cổng thanh toán, gửi kèm khóa
lưu trạng thái thanh toán và kết quả khóa trong một transaction
trả kết quả cho client
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT chưa thu tiền online và chưa dùng idempotency key. Đặt sân trùng được chặn bằng ràng buộc `EXCLUDE`, rồi đổi thành 409:

```ts
export function takenOnOverlap(error: unknown): never {
  if (isExclusionViolation(error)) throw new ConflictException(TAKEN);
  throw error;
}
```

Điều này ngăn hai đơn chồng giờ. Nhưng nếu response 201 bị mất và khách bấm lại, họ thấy "vừa có người đặt", trong khi người đó chính là họ. Khi thêm thanh toán, khóa idempotency cho `POST /bookings` sẽ trả lại đúng 201 cũ.
:::

:::pitfall Client tạo khóa mới ở mỗi lần gửi
Khi đó mọi lần thử trông như một ý định mới, và cơ chế vô dụng. Tạo khóa ở chỗ xử lý nút bấm, không tạo trong hàm gửi request.
:::

:::pitfall Chỉ lưu "đã thấy khóa này"
Lần gửi lại cần **câu trả lời** cũ, không chỉ biết là trùng. Lưu status và body.
:::

## Khi nào không cần

Đọc dữ liệu, hoặc thao tác vốn idempotent như "đặt giá sân 3 thành 200.000đ", không cần khóa. Cần khóa khi lặp lại gây hại: trừ tiền, tạo đơn, gửi tin trả phí.
