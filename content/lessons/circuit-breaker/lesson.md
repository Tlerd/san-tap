# doan

## Cổng thanh toán treo, trang xem lịch cũng chết

Checkout của app đặt sân gọi một cổng thanh toán. Bình thường cổng trả lời trong 200ms, và bạn đặt timeout 3 giây (số ví dụ).

Tối nay cổng treo. Server của bạn có 20 worker, dùng chung cho mọi endpoint. Mỗi giây có 20 lượt thanh toán và 10 lượt xem lịch sân. Xem lịch không hề gọi cổng thanh toán.

:::predict
q: Vài giây sau khi cổng thanh toán treo, người xem lịch sân thấy gì?
- Vẫn bình thường, vì xem lịch không gọi tới cổng thanh toán
- Chậm thêm đúng 3 giây, bằng timeout của thanh toán
* Cũng không được trả lời, vì thanh toán đã giữ hết worker
- Được trả nhanh hơn, vì thanh toán ít dùng database hơn
why: Mỗi lượt thanh toán giữ một worker 3 giây. 20 lượt mỗi giây × 3 giây = **60** worker cần có, mà chỉ có 20. Sau một giây mọi worker đều đang chờ cổng. Sự cố ở một dependency lan sang tính năng không liên quan. Đó là **cascading failure** (hỏng dây chuyền).
:::

:::sim circuit-breaker
Để độ trễ 5000ms rồi bấm "Chạy", so hai cột "Có breaker" và "Không breaker". Sau đó bật Bulkhead. Cuối cùng kéo độ trễ về 200ms và xem breaker đi qua half-open.
:::

# hieu

## Vì sao chậm nguy hiểm hơn lỗi

Lỗi trả nhanh giải phóng worker ngay. Trả chậm thì giữ worker, bộ nhớ và kết nối. Theo Little, số đang dở bằng tốc độ đến nhân thời gian ở lại. Thời gian tăng 15 lần thì số đang dở cũng tăng 15 lần.

**Timeout** là lớp bảo vệ đầu tiên: nó chặn trên thời gian giữ. Nhưng timeout không có trí nhớ. Request thứ một nghìn vẫn chờ đủ 3 giây, dù 999 request trước đã chờ vô ích.

## Deadline: một đồng hồ cho cả chuỗi

App mobile chờ tối đa 3 giây. Checkout đi qua ba bước: tính giá, giữ chỗ, thanh toán. Mỗi bước tự đặt timeout 3 giây thì cả chuỗi có thể chạy 9 giây. Sáu giây cuối làm cho người đã bỏ đi.

**Deadline** là thời điểm mà toàn bộ việc phải xong. Chỉ tầng ngoài cùng đặt nó. Mỗi bước được:

```text title="Timeout cho một bước"
còn_lại  = deadline − bây_giờ
dành_cho_sau = tổng p99 của các bước phía sau
timeout  = min(giới hạn riêng của bước, còn_lại − dành_cho_sau)
nếu timeout <= 0: đừng gọi, báo lỗi ngay
```

Ví dụ còn 3.000ms, phía sau cần 2.000ms: bước đầu chỉ được tối đa 1.000ms. Các lời gọi **song song** dùng chung một mốc, không chia nhỏ.

Trong Go, `context.WithDeadline` mang mốc này qua các hàm. Qua mạng thì gửi **số mili giây còn lại** trong header, vì đồng hồ hai máy có thể lệch. gRPC làm việc này sẵn.

Hủy phía bạn không chắc hủy phía bên kia. Một lệnh trừ tiền có thể vẫn chạy sau khi bạn timeout. Kết quả lúc đó là **không rõ**, phải đối soát, đừng kết luận là thất bại.

## Circuit breaker: thôi gọi một lúc

**Circuit breaker** (cầu dao) nhớ kết quả các lần gọi gần đây. Nó có ba trạng thái:

| Trạng thái | Hành vi | Chuyển khi |
|---|---|---|
| Closed (đóng) | cho gọi, ghi lại kết quả | tỉ lệ lỗi vượt ngưỡng thì sang Open |
| Open (mở) | từ chối ngay, không gọi | hết thời gian mở thì sang Half-open |
| Half-open (nửa mở) | cho vài lời gọi thử | thử đạt thì Closed, lỗi thì Open |

Khi mở, bạn được hai thứ. Request của bạn trả lời ngay, không giữ worker. Bên kia được nghỉ để hồi phục.

Chọn tham số từ số liệu:

- **Cửa sổ và số mẫu tối thiểu**: tính tỉ lệ trên 20 lần gần nhất, và chỉ khi đã có ít nhất 10. Một lỗi trên một lần gọi chưa nói gì.
- **Ngưỡng lỗi**: cao hơn nhiều so với tỉ lệ lỗi ngày thường.
- **Cái gì tính là lỗi**: timeout, 5xx, mất kết nối. Lỗi 4xx như "thẻ sai" là câu trả lời đúng, không tính.
- **Số lời thử**: ít thôi. Đổ cả tải vào một dịch vụ vừa sống lại dễ đánh sập nó lần nữa.

Dùng tỉ lệ thay vì "5 lỗi liên tiếp": một lần may mắn thành công sẽ xóa bộ đếm liên tiếp.

:::scene traffic-guard {"mode": "breaker", "partner": "slow"}
Bấm Chạy, rồi bật timeout và cầu dao, so số lượt xem lịch bị kẹt.
:::

## Bulkhead: chia khoang

**Bulkhead** (vách ngăn trong thân tàu) giới hạn tài nguyên cho từng dependency. Ví dụ thanh toán được tối đa 10 trên 20 worker. Cổng treo thì chỉ nửa đó ngập, xem lịch vẫn chạy.

Ví dụ ở câu lạc bộ: mỗi dãy sân có chìa khóa phòng thay đồ riêng. Một đội giữ lâu không làm cả trung tâm kẹt. Phép so sánh hỏng ở chỗ worker bị giữ không nhất thiết đang làm gì.

Cái giá: lúc bình thường, phần dành riêng có thể rảnh trong khi phần kia thiếu.

## Giảm tính năng một cách có chủ đích

**Graceful degradation** là làm ít hơn nhưng vẫn có ích. Quyết định trước cho từng dependency:

| Dependency hỏng | App làm gì (ví dụ) |
|---|---|
| Gợi ý trận đấu | ẩn khối gợi ý |
| Gửi SMS nhắc lịch | xếp vào hàng, gửi sau |
| Cổng thanh toán | cho giữ chỗ 10 phút, mời trả sau |
| Database chính | báo lỗi rõ ràng, không giả vờ đã đặt |

Không bịa kết quả cho việc liên quan tới tiền hay chỗ.

:::key
**Deadline** giới hạn mỗi lần chờ. **Circuit breaker** ngừng chờ khi đã biết bên kia hỏng. **Bulkhead** không cho một bên chiếm hết chỗ.
:::

# lam-theo

## Chia deadline trong Go

:::walk go checkout.go
func (s *Service) Checkout(ctx context.Context, o Order) error {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	// Chừa 2s cho giữ chỗ và thanh toán.
	deadline, _ := ctx.Deadline()
	priceCtx, c1 := context.WithDeadline(ctx, deadline.Add(-2*time.Second))
	defer c1()
	price, err := s.price(priceCtx, o)
	if err != nil {
		return fmt.Errorf("tính giá: %w", err)
	}

	if err := s.hold(ctx, o); err != nil {
		return fmt.Errorf("giữ chỗ: %w", err)
	}
	return s.pay(ctx, o, price)
}
---
2-3 | Đồng hồ tổng đặt **một lần** ở ngoài cùng. `cancel` giải phóng timer.
6-8 | Bước tính giá phải xong sớm hơn mốc chung 2 giây. Context con không bao giờ sống lâu hơn context cha.
9-12 | Hết phần của nó thì dừng ngay, hai bước sau vẫn đủ thời gian.
14-17 | Các bước sau dùng phần còn lại của đồng hồ chung.
:::

:::parsons go
prompt: Xếp các bước của một lời gọi đi qua circuit breaker.
if !breaker.Allow() {
	return ErrOpen
}
ctx, cancel := context.WithTimeout(ctx, 800*time.Millisecond)
defer cancel()
err := gateway.Charge(ctx, order)
breaker.Record(isDependencyFailure(err))
return err
:::

:::monsport apps/api/src/modules/push/push.service.ts
Gửi Web Push là gọi ra dịch vụ của trình duyệt. MONSPORT không để một lần gửi treo mãi:

```ts
private async withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SendTimeout()), timeoutMs());
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
    work.catch(() => undefined);
  }
}
```

`Promise.race` chỉ thôi **chờ**, không dừng `work`. Vì vậy lời gọi bên trong còn được đặt `timeout` riêng cho thư viện gửi. Push chạy sau khi API đã trả lời, nên nó hỏng không làm hỏng đặt sân. Dự án chưa có circuit breaker, và với tải hiện tại chưa cần.
:::

:::pitfall Retry vào breaker đang mở
`ErrOpen` nghĩa là "đừng gọi". Thử lại ngay chỉ tốn CPU. Đi thẳng tới phương án dự phòng.
:::

:::pitfall Một breaker cho mọi thứ
Dùng chung một breaker cho cổng thanh toán và SMS thì SMS hỏng sẽ chặn luôn thanh toán. Mỗi dependency một breaker.
:::

## Khi nào không cần breaker

Tính `tốc độ gọi × timeout`. 2 lời gọi mỗi giây × 1 giây thì khi bên kia treo chỉ giữ khoảng 2 worker: timeout là đủ. Breaker có giá: mở nhầm sẽ từ chối cả những lời gọi đáng lẽ thành công. Lúc vắng, nó có thể không đủ số mẫu để mở.
