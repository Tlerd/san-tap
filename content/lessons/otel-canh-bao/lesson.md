# doan

## Đúng số liệu, sai người dậy

2 giờ sáng, điện thoại bạn kêu: "CPU trên 80%". Một job sao lưu đang chạy. Không khách nào bị sao. Bạn tắt chuông và ngủ tiếp.

19 giờ tối hôm sau, 1 trong 30 lượt đặt sân lỗi (số ví dụ). Không chuông nào kêu. Chủ sân gọi cho bạn. Bạn mở log của ba dịch vụ và không biết dòng nào thuộc lượt đặt nào.

:::predict
q: API đặt sân gọi dịch vụ thanh toán. Cả hai đều ghi log. Làm sao ghép hai dòng log của **cùng một** lượt đặt?
- So giờ ghi log, hai dòng gần nhau nhất là một cặp
- So địa chỉ IP của người dùng xuất hiện ở cả hai nơi
* Truyền một mã chung theo request và ghi mã đó vào mọi dòng log
- Đánh số thứ tự từng request ở mỗi dịch vụ rồi nối theo số
why: Lúc đông, hàng chục lượt đặt cùng một giây, nên giờ và IP đều mơ hồ. Số tự đánh ở mỗi nơi không khớp nhau. Mã phải sinh một lần ở cửa vào và **đi theo** request.
:::

:::sim incident-timeline
Ở "Sự cố 1", để "Ngưỡng cảnh báo" 10, bấm "Xem log (4′)" rồi "Rollback bản mới (3′)". Sau đó "Làm lại", hạ ngưỡng xuống 3 và xem "Báo động giả trong một ngày thường". Sim dùng ngưỡng tỉ lệ lỗi đơn giản, chưa phải burn rate.
:::

# hieu

## Gắn thiết bị đo

Bài Log, metric, trace đã nói ba loại tín hiệu. Bài này làm chúng chảy ra từ code. Việc đó gọi là **instrumentation** (gắn thiết bị đo).

**OpenTelemetry** (viết tắt OTel) là chuẩn và bộ thư viện không thuộc hãng nào. Code gọi API của OTel. Dữ liệu gửi tới **Collector**, một chương trình nhận, lọc, gộp rồi chuyển tới kho bạn chọn. Đổi kho thì không phải sửa code.

Có hai mức. Thư viện bọc sẵn, ví dụ `otelhttp`, tự tạo span cho mỗi request HTTP. Span tự viết thì cho bước mà chỉ bạn biết là quan trọng, ví dụ kiểm trùng giờ.

## Truyền context

Một **trace** gồm nhiều **span** chung một trace id. Để dịch vụ sau biết mình thuộc trace nào, dịch vụ trước gửi header. Đó là **context propagation**. Chuẩn W3C dùng header `traceparent`:

```text title="traceparent"
00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
│  │                                │                └ cờ: 01 là được lấy mẫu
│  │                                └ parent id: span đang gọi (16 ký tự hex)
│  └ trace id: cả hành trình (32 ký tự hex)
└ phiên bản
```

Luật quan trọng:

- Giữ nguyên trace id. Thay parent id bằng id span của **mình** trước khi gọi tiếp.
- Trace id hoặc parent id toàn số 0 là không hợp lệ.
- Header hỏng thì bỏ qua và mở trace mới. Đừng làm hỏng request vì nó.

**Sampling** (lấy mẫu) là chỉ giữ một phần trace để đỡ tốn. Cờ cuối cho biết phía gọi có ghi trace hay không.

Hàng đợi cũng cần context. Ghi `traceparent` vào tin nhắn, nếu không trace đứt ở đó.

:::scene observability {"mode": "trace", "propagate": false}
Ở "Thử thay đổi", bật "Chuyền traceparent sang thanh toán" và xem span thanh toán có quay về đúng trace không.
:::

### Nối log với trace

Cho mỗi dòng log một trường `trace_id`. Thấy lỗi trong log thì mở đúng trace. Thấy trace chậm thì lọc đúng các dòng log. Đừng ghi token, mật khẩu hay số điện thoại đầy đủ vào log hay thuộc tính span.

## Loại metric

| Loại | Nghĩa | Ví dụ |
|---|---|---|
| counter | chỉ tăng, về 0 khi khởi động lại | tổng request |
| gauge | lên xuống tự do | số kết nối đang bận |
| histogram | đếm số lần đo rơi vào từng khoảng | thời gian request |
| summary | tự tính phân vị ở phía app | ít dùng khi có nhiều bản |

Counter tự nó ít ý nghĩa. **PromQL**, ngôn ngữ truy vấn của Prometheus, dùng `rate()` để đổi nó thành "mỗi giây":

```text title="Tỉ lệ lỗi đặt sân trong 5 phút"
sum(rate(http_requests_total{route="POST /bookings", code=~"5.."}[5m]))
/
sum(rate(http_requests_total{route="POST /bookings"}[5m]))
```

### Histogram và p99

Histogram Prometheus là các bộ đếm **cộng dồn**. Nhãn `le="0.5"` đếm mọi request không quá 0,5 giây, kể cả số đã đếm ở `le="0.1"`.

`histogram_quantile` tìm khoảng chứa phân vị rồi **nội suy** thẳng trong khoảng đó, coi các giá trị rải đều. Vì vậy p99 là ước lượng. Ranh giới khoảng nên dày quanh ngưỡng bạn quan tâm.

```text title="p99 của cả cụm"
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
```

Cộng các khoảng của mọi bản **trước**, rồi mới tính. Không lấy trung bình p99 của từng Pod.

### Cardinality

**Cardinality** là số chuỗi số liệu khác nhau. Mỗi tổ hợp giá trị nhãn là một chuỗi. Ví dụ: 20 route × 5 mã × 12 khoảng × 4 Pod = 4.800 chuỗi. Thêm nhãn `user_id` với 10.000 người là 48 triệu. Giá trị không giới hạn thì để ở log và trace.

## Báo động theo burn rate, nhiều tầng

Bài trước đã tính burn rate, tức `tỉ lệ lỗi / (1 − SLO)`, và luật 14,4. Một tầng chưa đủ: lỗi nhẹ mà kéo dài không bao giờ chạm 14,4. SRE Workbook đề xuất cho SLO 99,9% tính trên 30 ngày:

| Mức | Cửa sổ dài | Cửa sổ ngắn | Burn rate | Budget đã mất |
|---|---|---|---|---|
| Gọi ngay | 1 giờ | 5 phút | 14,4 | 2% |
| Gọi ngay | 6 giờ | 30 phút | 6 | 5% |
| Mở ticket | 3 ngày | 6 giờ | 1 | 10% |

Số ở cột cuối tính được: 14,4 × 1 giờ / 720 giờ = 2%. Ít traffic thì cách này dễ kêu sai. Với 10 request mỗi giờ, một lỗi đã là 10%.

## Runbook và trực

**Runbook** là trang ngắn gắn với một cảnh báo: cảnh báo nghĩa là gì, xem đâu trước, bước giảm thiệt hại, gọi ai. Cảnh báo không có việc để làm thì không nên gọi người.

Khi trực:

1. Xác nhận đã nhận, để người khác không cùng lao vào.
2. **Giảm thiệt hại trước**: rollback, tắt tính năng, chặn nguồn gây hại.
3. Báo người dùng và nhóm, ghi giờ từng việc.
4. Sự cố lớn thì tách người chỉ huy khỏi người sửa.
5. Sau đó viết **postmortem** không đổ lỗi cá nhân.

:::key
Một mã đi theo request, số đo theo route với nhãn có giới hạn, và chuông chỉ kêu khi khách đang chịu thiệt đủ nhanh.
:::

## Request đặt sân đang ở đâu

Request vào API, mở span, gọi thanh toán kèm `traceparent`. Hai dịch vụ ghi log cùng `trace_id`. Bộ đếm và histogram tăng. Nếu lỗi đủ nhiều, chính các con số đó gọi bạn dậy, kèm đường dẫn runbook.

# lam-theo

## Span cho bước quan trọng

:::walk go booking.go
func (s *Service) Book(ctx context.Context, req Request) error {
	ctx, span := tracer.Start(ctx, "booking.create")
	defer span.End()
	span.SetAttributes(attribute.Int("court.id", req.CourtID))

	if err := s.repo.Insert(ctx, req); err != nil {
		span.RecordError(err)
		span.SetStatus(codes.Error, "insert booking")
		slog.ErrorContext(ctx, "insert booking",
			"trace_id", span.SpanContext().TraceID().String())
		return err
	}
	return nil
}
---
2 | Mở span con. `ctx` mới mang span này.
3 | Đóng span ở mọi đường thoát.
4 | Thuộc tính để lọc trace. Id sân thì được, số điện thoại thì không.
6 | Truyền `ctx` xuống, để lời gọi database thành span con.
7-8 | `RecordError` không tự đổi trạng thái, nên đặt cả hai.
9-10 | Log mang đúng trace id của span.
:::

Cảnh báo tầng nhanh, viết thành luật Prometheus. Luật dùng hai chuỗi tỉ lệ lỗi đã tính sẵn:

```yaml title="alerts.yml"
groups:
  - name: booking
    rules:
      - alert: BookingErrorBudgetFastBurn
        expr: |
          booking:error_ratio:1h > 14.4 * 0.001
          and booking:error_ratio:5m > 14.4 * 0.001
        labels:
          severity: page
        annotations:
          runbook: https://wiki.example/runbooks/booking-errors
```

:::parsons go
prompt: Xếp một handler nhận trace từ phía gọi rồi gọi tiếp dịch vụ thanh toán.
ctx := propagator.Extract(r.Context(), propagation.HeaderCarrier(r.Header))
ctx, span := tracer.Start(ctx, "pay")
defer span.End()
out, err := http.NewRequestWithContext(ctx, "POST", payURL, nil)
if err != nil { return err }
propagator.Inject(ctx, propagation.HeaderCarrier(out.Header))
res, err := client.Do(out)
:::

:::monsport apps/api/src/modules/push/push.service.ts
MONSPORT chưa dùng OpenTelemetry. Đoạn đáng học ở đây là cách ghi log khi gửi thông báo đẩy lỗi:

```ts
this.logger.warn(`Push service answered ${statusCode}`);
```

```ts
this.logger.warn(`Push send failed (${this.describe(error)})`);
```

Dòng log nêu việc gì hỏng và mã trả về. Nó không in địa chỉ thiết bị hay nội dung thông báo. Khi thêm trace, giữ đúng thói quen đó và thêm `trace_id`.
:::

:::pitfall Nhãn lấy từ đường dẫn thật
`route="/bookings/8f3a..."` tạo một chuỗi cho mỗi lượt đặt. Dùng mẫu route như `/bookings/{id}`.
:::

:::pitfall Lấy mẫu làm mất trace lỗi
Giữ ngẫu nhiên 1% thì phần lớn trace lỗi bị bỏ. Cân nhắc lấy mẫu ở Collector sau khi trace xong, để giữ mọi trace lỗi. Cách này tốn bộ nhớ hơn.
:::

## Khi nào làm ít hơn

- Một process, một database: log có cấu trúc và vài metric là đủ. Trace phân tán chưa trả lại công.
- Không ai trực đêm: đừng dựng cảnh báo gọi điện, gửi tin nhắn giờ làm việc.
- Chưa có SLO: đặt SLO trước, rồi mới viết luật burn rate.
