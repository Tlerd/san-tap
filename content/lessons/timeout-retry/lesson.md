# doan

## "Thanh toán thất bại", nhưng tiền đã trừ

Khách đặt sân và trả cọc qua một cổng thanh toán. Ví dụ server của bạn chờ tối đa 4 giây. Tối thứ sáu cổng chậm: nó trừ tiền xong ở giây 4,7.

```go title="Đoạn code gây chuyện"
ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
defer cancel()
if err := gateway.Charge(ctx, booking); err != nil {
	store.SetStatus(booking.ID, "failed")
}
```

Ở giây 4, khách thấy "Thanh toán thất bại" và bấm trả lại. Ở giây 4,7, lần thứ nhất thành công. Lần thứ hai cũng thành công. Khách mất tiền hai lần, và database của bạn nói lần đầu `failed`.

:::predict
q: Ở giây thứ 4, server của bạn thật sự biết điều gì?
- Cổng đã không trừ tiền
- Cổng đã trừ tiền
* Chỉ biết là chưa nhận được câu trả lời
- Request chưa từng tới cổng
why: Timeout là đồng hồ của **bạn**. Nó không hủy việc đang chạy ở máy bên kia. Ghi `failed` là khẳng định một điều bạn không biết.
:::

Một người bấm lại là một lần retry. Xem chuyện gì xảy ra khi hàng trăm client cùng làm thế.

:::sim retry-storm {}
Server sập từ giây 10 tới giây 15. Chạy với retry ngay lập tức và không giới hạn, xem đỉnh tải và thời gian hồi phục. Sau đó chọn backoff có jitter, rồi bật retry budget.
:::

# hieu

## Ba kết cục, không phải hai

| Kết cục | Bằng chứng | Ghi vào database |
|---|---|---|
| Thành công | Bên kia trả lời là đã làm | `succeeded` |
| Thất bại | Chắc chắn **chưa** làm: chưa kết nối được, bị từ chối | `failed` |
| Chưa biết | Timeout, đứt kết nối sau khi gửi, 500, 502, 504 | `unknown` |

Chỉ ghi `failed` khi có bằng chứng. Với "chưa biết", hãy nói thật với khách: "Đang xác nhận". Sau đó hỏi lại cổng, hoặc chờ webhook. Một dòng `pending` quá lâu cũng là chưa biết, vì process có thể đã chết giữa chừng.

## Timeout: đặt ở mọi lời gọi ra ngoài

Không có timeout thì một bên treo giữ goroutine, kết nối và khóa của bạn mãi. `http.Client` của Go mặc định **không** có timeout.

Chọn con số từ số đo. Nhìn thời gian trả lời ở **p99**, tức mức mà 99% request nhanh hơn, rồi cộng thêm một khoảng dư. Quá ngắn thì bạn tự tạo ra "chưa biết" và retry thừa.

**Deadline** là mốc giờ cho cả công việc. Trong Go nó đi theo `context`. Nếu khách chờ tối đa 10 giây, mọi lần thử và mọi khoảng nghỉ phải nằm trong 10 giây đó.

## Lỗi nào được gửi lại

Hỏi hai câu: lỗi này **có thể tự hết không**, và gửi lại **có gây hại không**?

| Loại lỗi | Ví dụ | Đọc | Ghi không idempotent |
|---|---|---|---|
| Tạm thời, chắc chắn chưa xử lý | từ chối kết nối, 429 | gửi lại | gửi lại |
| Chưa biết | timeout, đứt kết nối, 500, 502, 504 | gửi lại | **không** |
| Vĩnh viễn | 400, 401, 403, 422 | không | không |

RFC 9110 nói client không nên tự gửi lại method không idempotent. Ngoại lệ là khi biết chắc thao tác lặp được, hoặc biết request đầu chưa được áp dụng.

503 cần đọc kỹ. Nhiều nhà cung cấp dùng nó cho "chưa nhận việc", nhưng chuẩn HTTP không hứa vậy. Hãy đọc tài liệu của họ trước khi xếp nó vào hàng đầu. 429 (RFC 6585) nghĩa là bạn gọi quá nhiều. Cả hai có thể kèm `Retry-After`.

Muốn gửi lại an toàn một lệnh trừ tiền, bạn cần **idempotency key**. Đó là bài sau.

## Backoff, jitter và budget

Gửi lại ngay lập tức là đánh tiếp vào một server đang ngã. Ba lớp giới hạn, mỗi lớp chặn một kiểu quá tay.

**Exponential backoff**: chờ 0,5 giây, rồi 1, 2, 4, và có trần. Server được nghỉ.

**Jitter**: nếu 100 client cùng lỗi một lúc, họ cũng cùng gửi lại một lúc. Cho mỗi người chờ một số ngẫu nhiên từ 0 tới mức backoff, gọi là full jitter. Đỉnh tải được trải ra.

**Retry budget**: giới hạn retry trên **toàn bộ** client của bạn, ví dụ tối đa 10% số request mới. Khi mọi thứ đều lỗi, tải chỉ tăng khoảng 1,1 lần thay vì 3 lần. Sách SRE của Google mô tả tỉ lệ 10% này.

Và chỉ retry ở **một tầng**. SDK thử 3 lần, code bạn thử 3 lần, job thử 3 lần: một thao tác thành 27 lời gọi.

:::scene traffic-guard {"mode": "retry", "policy": "now"}
Bấm Chạy với Gửi lại ngay, rồi với Backoff, so số lời gọi đập vào cổng.
:::

:::key
Timeout nghĩa là **chưa biết**. Gửi lại chỉ khi an toàn, chờ lâu dần, chờ ngẫu nhiên, có trần số lần, deadline và ngân sách.
:::

# lam-theo

## Một lần gọi, phân loại đúng

:::walk go charge.go
func (s *Service) Pay(ctx context.Context, id int) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	err := s.gateway.Charge(ctx, id)
	state := "succeeded"
	switch {
	case err == nil:
	case errors.Is(err, ErrDeclined):
		state = "failed"
	default:
		state = "unknown"
	}
	saveCtx := context.WithoutCancel(ctx)
	if err := s.store.SetStatus(saveCtx, id, state); err != nil {
		return "", err
	}
	return state, nil
}
---
2-3 | Giới hạn riêng cho lời gọi này. Nếu `ctx` cha còn ít hơn 4 giây thì hạn ngắn hơn được dùng.
7-13 | Chỉ lỗi "bị từ chối" mới là bằng chứng. Mọi lỗi lạ rơi vào `unknown`, hướng an toàn.
14 | `ctx` có thể đã hết hạn. Nếu dùng nó để ghi, bạn không lưu được cả chữ `unknown`. `WithoutCancel` bỏ hạn cũ.
15-18 | Trả trạng thái cho tầng trên. Controller đổi `unknown` thành 202 "đang xác nhận".
:::

:::parsons go
prompt: Xếp các bước của một vòng retry an toàn.
gọi thao tác, thành công thì trả về
lỗi không nên gửi lại thì trả lỗi ngay
hết số lần thử thì trả lỗi
tính delay theo backoff, jitter và Retry-After
delay vượt deadline hoặc hết budget thì trả lỗi
ngủ, và dừng sớm nếu context bị hủy
quay lại bước gọi
:::

:::monsport apps/api/src/modules/database/prisma.service.ts
MONSPORT gửi lại một câu lệnh database ở đúng một loại lỗi, và làm vậy là an toàn:

```ts
export async function retryOnDeadlock<T>(work: () => Promise<T>, busyMessage?: string): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!isDeadlock(error)) throw error;
  }
```

Sau đó nó chạy `work()` đúng một lần nữa. Deadlock nghĩa là database **đã rollback** cả transaction, nên chắc chắn chưa có gì được ghi.

Trong `otp-sender.ts`, lời gọi eSMS có `AbortSignal.timeout(10_000)` và không retry. Đúng: khi timeout, bạn không biết SMS đã đi chưa. Gửi lại tự động có thể tốn hai tin.
:::

:::pitfall Ngủ mà quên context
`time.Sleep(delay)` vẫn ngủ dù khách đã bỏ đi. Dùng `select` giữa `ctx.Done()` và `time.After(delay)`.
:::

:::pitfall Coi mọi lỗi 4xx và 5xx như nhau
Gửi lại 400 thì một trăm lần vẫn 400. Nó chỉ làm tăng tải và che lỗi code của bạn.
:::

## Khi nào không retry

Người dùng đang nhìn màn hình và có thể tự bấm lại: thường một lần thử là đủ. Lỗi vĩnh viễn thì không. Thao tác ghi không có cách chống lặp thì không, hãy đánh dấu `unknown` và đối soát. Hệ thống phía sau đang quá tải thì retry ít đi, không phải nhiều lên.
