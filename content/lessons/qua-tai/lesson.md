# doan

## Quá tải 10%, hỏng hơn một nửa

API xem lịch sân có 20 worker, mỗi request tốn 100ms. Sức làm tối đa là 200 request mỗi giây (số ví dụ). App mobile chờ tối đa 2 giây rồi báo lỗi và cho người dùng bấm lại.

Tối nay có 220 request mỗi giây, chỉ hơn sức làm 10%. Một đồng nghiệp đề xuất: "Cho hàng đợi dài 10.000, không từ chối ai cả."

:::predict
q: Với hàng đợi rất dài và tải cao hơn sức làm 10%, sau vài phút điều gì xảy ra?
- Khoảng 90% request vẫn kịp 2 giây, chỉ phần vượt là bị chậm
- Throughput giảm dần về 0, vì server không còn chạy được request nào
* Gần như mọi request về sau timeout, dù server vẫn bận 100%
- Hàng đợi tự ổn định ở một độ dài, vì người dùng chờ rồi bỏ đi
why: Mỗi giây dư 20 request. Sau 1 phút hàng dài 1.200, tức phải chờ 1.200 / 200 = **6 giây**. Ai tới lúc đó cũng nhận kết quả sau khi app đã bỏ cuộc. Server vẫn làm đủ 200 việc mỗi giây, nhưng là việc không còn ai đợi. Người dùng bấm lại còn thêm tải.
:::

:::sim queue-latency
Để 10 worker, 100ms, client timeout 1000ms. Chạy ở λ = 120 và nhìn khoảng cách giữa Throughput và Goodput. Sau đó bật "Giới hạn số request đồng thời", đặt 15, chạy lại.
:::

# hieu

## Đường cong làm bạn bất ngờ

**Utilization** (mức bận, thường viết ρ) là phần sức làm đang được dùng: tốc độ đến chia cho sức làm. Trực giác nói: bận 90% thì chậm hơn bận 45% gấp đôi. Sai.

Với mô hình đơn giản nhất (một quầy, khách đến ngẫu nhiên), thời gian ở lại trung bình xấp xỉ:

```text title="Mô hình M/M/1, chỉ để thấy hình dạng"
W = S / (1 − ρ)        S: thời gian làm một việc
ρ = 50%  ->  W = 2 × S
ρ = 90%  ->  W = 10 × S
ρ = 99%  ->  W = 100 × S
```

Nhiều worker thì đường cong phẳng lâu hơn rồi gãy gắt hơn. Hệ thật không giống hệt mô hình, nhưng hình dạng giữ nguyên: càng gần 100%, chờ càng tăng vọt. Thời gian **làm** không đổi, thời gian **xếp hàng** mới đổi.

Vì vậy nhiều đội lên kế hoạch cho đỉnh ở khoảng 60–70% sức đo được. Đó là kinh nghiệm, không phải định luật.

## p99 và đuôi chậm

**p99** là mốc mà 99% request nhanh hơn. Trung bình đẹp vẫn có thể giấu một đuôi rất chậm. Một màn hình gọi 10 API song song phải chờ cái chậm nhất. Nếu mỗi API chậm trong 1% trường hợp và độc lập nhau, khoảng 1 − 0,99^10 ≈ 10% lượt mở màn hình sẽ chậm.

## Throughput khác goodput

**Throughput** là số việc làm xong mỗi giây. **Goodput** là số việc làm xong **còn kịp dùng**. Khi quá tải, throughput đứng yên ở mức cao còn goodput rơi về gần 0. Dashboard chỉ vẽ throughput sẽ trông rất khỏe.

## Giới hạn đồng thời: từ chối sớm

Cách chữa là không nhận nhiều hơn mức làm kịp. **Concurrency limit** giới hạn số request đang dở (đang làm cộng đang chờ). Vượt thì trả lời ngay `503 Service Unavailable` kèm `Retry-After`. Việc này gọi là **load shedding**: bỏ bớt tải.

Từ chối tốn chưa tới một mili giây. Request được nhận thì xong nhanh.

Chọn giới hạn bằng Little's Law: số worker bận khi đầy tải, cộng một ít chỗ chờ. 20 worker và chấp nhận chờ thêm tối đa một lượt 100ms thì đặt khoảng 40.

Vì sao đếm **số đang dở** mà không đếm request mỗi giây? Deploy bản mới làm request chậm gấp đôi. Giới hạn "200 req/s" bỗng gấp đôi sức thật. Giới hạn đồng thời tự siết theo, vì mỗi request giữ chỗ lâu hơn.

Phân biệt hai mã lỗi. `429 Too Many Requests` nghĩa là **bạn** gửi quá nhiều. `503` nghĩa là **tôi** đang quá tải.

:::scene traffic-guard {"mode": "overload", "rate": 6, "limit": false}
Bấm Chạy để thấy việc làm ra vô ích, rồi bật chặn hàng chờ và chạy lại.
:::

## Hàng đợi phải có chặn

Hàng đợi giúp hấp thụ đợt dồn **ngắn**. Nó không tăng sức làm. Hàng đợi tốt có ba luật:

- **Có chặn** (bounded): đầy thì từ chối.
- **Bỏ việc hết hạn**: client đã bỏ đi thì đừng làm nữa.
- **Ưu tiên**: khi phải bỏ, bỏ việc ít quan trọng trước.

Với app đặt sân, thanh toán quan trọng hơn gợi ý trận đấu. Lúc quá tải, tắt gợi ý để đặt sân vẫn chạy.

Ví dụ quầy lễ tân: nhận 30 người vào sảnh chật chỉ làm ai cũng đợi. Phép so sánh hỏng ở một điểm: khách thật thấy hàng dài sẽ tự về, request thì không.

## Pool kết nối: chọn chỗ để chờ

**Connection pool** giữ sẵn một số kết nối database để dùng lại. Số kết nối bận trung bình cũng theo Little:

```text title="Cỡ pool (số ví dụ)"
bận = 600 query/s × 0,02 giây giữ kết nối = 12
```

Pool quá nhỏ thì request chờ trong app. Pool quá to thì các query giành CPU của database, mỗi cái chạy lâu hơn, giữ kết nối lâu hơn. Hàng đợi không mất, nó chuyển vào chỗ khó nhìn hơn.

Cách làm: đo thời gian giữ, tính số bận lúc đỉnh, cộng dự phòng. Kiểm tra **tổng** mọi instance với giới hạn của database, tính cả lúc deploy hai phiên bản chạy chồng. Và đặt hạn chờ lấy kết nối, đừng chờ vô tận.

:::key
Gần 100% công suất, thời gian chờ tăng vọt. Hãy **từ chối sớm** phần làm không kịp, để phần đã nhận xong đúng hạn.
:::

# lam-theo

## Chờ kết nối có hạn trong Go

:::walk go availability.go
func (h *Handler) Availability(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 100*time.Millisecond)
	defer cancel()

	conn, err := h.db.Conn(ctx)
	if errors.Is(err, context.DeadlineExceeded) {
		w.Header().Set("Retry-After", "1")
		http.Error(w, "Đang đông, thử lại sau", http.StatusServiceUnavailable)
		return
	}
	if err != nil {
		http.Error(w, "Lỗi database", http.StatusInternalServerError)
		return
	}
	defer conn.Close()

	h.writeSlots(r.Context(), w, conn)
}
---
2-3 | Hạn 100ms chỉ dành cho việc **xếp hàng lấy kết nối**. Con số lấy từ ngân sách thời gian của request.
5 | `db.Conn` chờ tới khi pool có kết nối rảnh. Cỡ pool đặt bằng `db.SetMaxOpenConns`.
6-10 | Hết hạn chờ nghĩa là quá tải. Trả 503 nhanh, đừng để client treo.
15 | `Close` trả kết nối về pool, không đóng thật.
17 | Câu query dùng context của request, không bị hạn 100ms kia cắt.
:::

:::parsons go
prompt: Xếp các dòng của một middleware chỉ cho tối đa N request chạy, phần dư bị từ chối ngay.
select {
case slots <- struct{}{}:
	defer func() { <-slots }()
	next.ServeHTTP(w, r)
default:
	w.WriteHeader(http.StatusServiceUnavailable)
}
:::

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
Màn hình sảnh ghép trận giữ một kết nối SSE mở lâu. **SSE** là response HTTP mà server cứ viết tiếp sự kiện vào. MONSPORT chặn số kết nối đó, cả tổng lẫn theo IP:

```ts
const bucketCount = this.openByIp.get(bucket) ?? 0;
if (this.open >= maxStreams() || bucketCount >= maxStreamsPerIp()) {
  subscriber.next({ type: 'ping', data: '', retry: RETRY_WHEN_FULL_MS });
  subscriber.complete();
  return undefined;
}
```

Mặc định 40 stream mỗi instance, trong giới hạn 60 request đồng thời của Cloud Run. Còn 20 chỗ cho đặt sân: đó là chia ưu tiên. Khi đầy, server không trả 503 vì `EventSource` sẽ ngừng kết nối lại. Nó trả 200 kèm `retry` 30 giây.
:::

:::pitfall Nâng giới hạn khi thấy nhiều 503
503 đều đặn cùng với worker bận nghĩa là thiếu sức. Nâng giới hạn chỉ dời lỗi thành timeout. Hãy thêm instance hoặc làm request rẻ hơn.
:::

:::pitfall Quên trả chỗ
Handler panic mà không có `defer` thì chỗ bị giữ mãi. Sau vài chục lần, server từ chối mọi request dù đang rảnh.
:::

## Khi nào không cần

Đỉnh chỉ dùng 30% công suất thì giới hạn đồng thời không đem lại nhiều. Một giới hạn quá chặt còn từ chối những đợt dồn vô hại. Cái giá: client phải biết xử lý 503, và bạn phải theo dõi số bị từ chối. Load shedding không thêm sức, nó chỉ giữ cho sức đang có làm việc có ích.
