# doan

## Đèn xanh hết, khách vẫn gọi điện

20:00 tối thứ bảy. Dashboard của bạn ghi: thời gian phản hồi trung bình 180 ms, tỉ lệ lỗi 0,4%, CPU 35%. Tất cả xanh. Chủ sân gọi: "Khách bảo bấm đặt sân xong quay mãi rồi báo lỗi."

Trong một giờ đó (số ví dụ) có 50.000 request. Chỉ 1.000 là đặt sân, phần lớn còn lại là xem danh sách sân. 200 request lỗi, gần như toàn bộ là đặt sân.

:::predict
q: Tỉ lệ lỗi của riêng việc **đặt sân** là bao nhiêu?
- 0,4%, giống số trên dashboard
- 2%
* 20%
- Không tính được nếu không có log
why: 200 lỗi trên 1.000 lượt đặt là 20%. Chia cho 50.000 request, phần lớn là xem sân, con số bị pha loãng thành 0,4%.
:::

:::sim queue-latency
Để mặc định và bấm "Chạy", ghi lại p50 và p99. Tăng "Tốc độ đến" dần tới gần sức làm. Xem p99 và số đang chờ tăng trước khi mọi thứ đầy 100%.
:::

# hieu

## Ba loại tín hiệu

- **Log**: một dòng cho một sự kiện, có chi tiết. Trả lời "request này đã gặp chuyện gì".
- **Metric**: con số cộng dồn theo thời gian. Trả lời "bao nhiêu, nhanh chậm ra sao", rẻ để giữ lâu.
- **Trace**: hành trình của **một** request qua nhiều bước. Trả lời "thời gian mất ở đâu".

Log nên có **cấu trúc** (JSON), để lọc theo trường. Gắn cho mỗi request một `request_id`. Đừng ghi mật khẩu, token hay số điện thoại đầy đủ.

Trace gồm nhiều **span**, mỗi span là một đoạn việc có giờ bắt đầu và kết thúc. Mọi span chung một **trace id**, được chuyền theo request từ dịch vụ này sang dịch vụ khác.

:::scene observability {"mode": "trace", "slow": "pool"}
Ở "Thử thay đổi", đổi "Chỗ chậm" và "Tỉ lệ lỗi đặt sân", rồi xem thanh span nào dài ra và khi nào chuông kêu.
:::

## Trung bình và phân vị

Trung bình giấu người chậm. 98 request mất 100 ms và 2 request mất 5.000 ms cho trung bình 198 ms. Nghe ổn, nhưng hai người kia chờ 5 giây.

**p99** là mức mà 99% request nhanh hơn hoặc bằng. Cách tính đơn giản: xếp tăng dần, lấy phần tử thứ `làm tròn lên (99% × số lượng)`. Với ví dụ trên, p99 là 5.000 ms.

Hai lưu ý:

- Ít mẫu thì p99 gần như là giá trị lớn nhất, dễ nhiễu.
- Không lấy trung bình các p99 của nhiều máy. Hãy cộng **histogram** (số request theo từng khoảng thời gian) rồi mới tính.

## Đo gì: RED và USE

Cho **dịch vụ**, dùng RED: **Rate** (request mỗi giây), **Errors** (tỉ lệ lỗi), **Duration** (phân bố thời gian).

Cho **tài nguyên**, dùng USE: **Utilization** (bận bao nhiêu), **Saturation** (việc phải xếp hàng), **Errors**.

Phân biệt hai cái đầu của USE rất quan trọng. Pool 6 kết nối dùng cả 6 mà không ai chờ thì vẫn ổn. Có người đang chờ kết nối là đã bão hòa, dù CPU chỉ 35%.

Ba điều nữa khi đọc số:

- Tách việc quan trọng (đặt sân) khỏi việc còn lại.
- Đo riêng thời gian của request lỗi. Lỗi nhanh kéo con số đẹp lên, lỗi do hết giờ kéo nó xấu đi.
- `409` "sân vừa có người đặt" là kết quả đúng, không phải lỗi hệ thống.

## SLI, SLO và error budget

**SLI** là số đo chất lượng, thường là `số lượt tốt / tổng số lượt`. **SLO** là mục tiêu cho SLI trong một khoảng thời gian. **SLA** là cam kết với khách, có hậu quả nếu vỡ.

Ví dụ: "99,9% request đặt sân không lỗi `5xx`, tính trên 30 ngày, đo ở load balancer." Đo ở cửa vào, vì app đã chết thì không ghi được log nào.

Phần được phép hỏng, `100% − SLO`, là **error budget**. Với 2 triệu lượt đặt mỗi tháng (ví dụ), 0,1% là 2.000 lượt. Còn nhiều thì cứ phát hành. Cạn thì dừng thêm tính năng, lo ổn định.

Đừng đặt 100%. Mỗi số 9 thêm vào đắt hơn nhiều, và mạng di động của khách vốn đã không đạt tới đó.

## Cảnh báo theo burn rate

**Burn rate** là tốc độ tiêu budget: `tỉ lệ lỗi / (1 − SLO)`. Bằng 1 là vừa hết budget cuối kỳ. Với SLO 99,9%, lỗi 1,44% là burn rate 14,4.

Một cách được khuyên dùng: gọi người trực khi burn rate từ 14,4 trở lên trong **cả** 1 giờ lẫn 5 phút gần nhất. Cửa sổ dài chặn báo động vì một đợt chớp nhoáng. Cửa sổ ngắn giúp báo động tắt khi đã hồi phục.

Chỉ đánh thức người vì **triệu chứng** khách cảm thấy. CPU cao là manh mối để dò, không tự nó là sự cố.

:::key
Đo theo từng việc khách làm, nhìn phân vị chứ không nhìn trung bình, và báo động khi error budget đang cháy nhanh.
:::

## Từ báo động tới nguyên nhân

Khi bị gọi dậy, đi theo một thứ tự cố định để khỏi đoán:

1. **Phạm vi**: route nào, bao nhiêu phần trăm khách, từ phút nào?
2. **Thay đổi**: quanh phút đó có deploy, đổi cấu hình hay tải tăng không?
3. **Tài nguyên**: chỗ nào đang có việc xếp hàng, pool, CPU, database?
4. **Một trace chậm**: thời gian nằm ở span nào?

Có deploy đúng lúc lỗi bắt đầu thì rollback trước, tìm hiểu sau. Khách không cần bạn hiểu bug để đặt được sân.

Xong việc, ghi lại dòng thời gian và thứ cần sửa trong hệ thống. Đừng kết luận là "do ai đó bất cẩn".

## Request đặt sân đang ở đâu

Trace cho thấy một lượt đặt mất 3.200 ms (ví dụ): 5 ms ở handler, **3.000 ms chờ kết nối** trong pool, 190 ms chạy query. Không có trace, bạn sẽ đi tối ưu query. Nghẽn thật nằm ở hàng chờ.

# lam-theo

## Middleware ghi một dòng log có cấu trúc

:::walk go logging.go
type recorder struct {
	http.ResponseWriter
	status int
}

func (r *recorder) WriteHeader(code int) {
	r.status = code
	r.ResponseWriter.WriteHeader(code)
}

func logRequests(log *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		start := time.Now()
		rec := &recorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, req)
		log.Info("request",
			"route", req.Pattern,
			"status", rec.status,
			"ms", time.Since(start).Milliseconds())
	})
}
---
1-9 | `ResponseWriter` không cho đọc lại mã trạng thái, nên ta bọc nó để ghi nhớ.
13-14 | Mặc định là 200, vì handler chỉ viết body thì không gọi `WriteHeader`.
15 | Chạy handler thật.
16-19 | Một dòng cho mỗi request. `req.Pattern` là mẫu route như `POST /bookings/{id}`, nên gom số liệu theo route được.
:::

:::parsons go
prompt: Xếp các dòng của một middleware đo thời gian request.
return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
	start, rec := time.Now(), &recorder{ResponseWriter: w, status: http.StatusOK}
	next.ServeHTTP(rec, req)
	elapsed := time.Since(start)
	duration.WithLabelValues(req.Pattern, strconv.Itoa(rec.status)).Observe(elapsed.Seconds())
})
:::

:::monsport apps/api/src/modules/health/health.controller.ts
MONSPORT có một điểm kiểm tra sức khỏe:

```ts
@Get()
async get(): Promise<HealthResponse> {
  if (!(await this.db.isUp())) throw new ServiceUnavailableException({ status: 'error', db: 'down' } satisfies HealthResponse);
  return { status: 'ok', db: 'up' };
}
```

Nó trả `503` khi mất database, và workflow deploy gọi nó để quyết định rollback. Một health check chỉ nói "lúc này còn thở". Nó không cho biết bao nhiêu lượt đặt sân đang lỗi. Muốn biết phải đo theo route.
:::

:::pitfall Gắn label có quá nhiều giá trị
Label metric là `user_id` hay đường dẫn đầy đủ `/bookings/8f3a...` tạo hàng triệu chuỗi số liệu. Kho metric phình to và chậm. Dùng mẫu route và mã trạng thái.
:::

:::pitfall Cảnh báo mọi thứ
Mười cảnh báo CPU mỗi đêm mà khách không sao thì người trực sẽ tắt tiếng. Cảnh báo thật cũng chìm theo.
:::

## Khi nào làm ít hơn

- App vài chục người dùng: log có cấu trúc, lỗi và thời gian theo route là đủ.
- Một process, một database: chưa cần trace phân tán, log thời gian từng bước cũng được.
- Cả ngày vài trăm request: SLO phần trăm nhảy loạn, hãy đếm số lỗi tuyệt đối.
