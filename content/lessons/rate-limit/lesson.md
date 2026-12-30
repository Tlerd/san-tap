# doan

## Một script lấy lịch sân, cả app chậm theo

API xem lịch sân chịu được 500 request mỗi giây (số ví dụ). Người dùng thật tạo khoảng 150. Một tối, p99 nhảy từ 150ms lên 2 giây.

Access log cho thấy một tài khoản gửi 600 request mỗi giây. Ai đó viết script quét khung giờ trống để giữ chỗ trước mọi người.

Bạn đã có giới hạn đồng thời từ bài trước: vượt thì trả 503.

:::predict
q: Chỉ với giới hạn đồng thời chung cho cả server, chuyện gì xảy ra với người dùng thật?
- Họ không bị ảnh hưởng, vì giới hạn đồng thời chỉ chặn client gửi quá nhiều
* Họ bị từ chối gần cùng tỉ lệ với script, và script vẫn chiếm phần lớn chỗ
- Họ được ưu tiên, vì request của họ tới thưa hơn nên dễ lấy được chỗ trống
- Server tự nhận ra script và hạ ưu tiên nó sau vài giây chạy liên tục
why: Giới hạn đồng thời chỉ đếm **tổng**. Nó không biết request nào của ai. Script gửi 600 trên tổng 750 nên chiếm khoảng 80% số chỗ. Muốn công bằng phải **đếm theo từng client**. Đó là rate limiting.
:::

:::sim token-bucket
Đặt tốc độ nạp 2, burst 10. Bấm "Gửi 10" rồi "Gửi 1" để thấy bị từ chối. Cuối cùng bấm "Bắn ở mép cửa sổ" và so hai bộ giới hạn.
:::

# hieu

## Đếm theo ai

**Rate limiting** giới hạn số request một client được gửi trong một khoảng thời gian. Việc đầu tiên là định nghĩa "một client".

| Khóa đếm | Hợp với | Sai ở đâu |
|---|---|---|
| user id | người đã đăng nhập | không có ở trang đăng nhập |
| API key | đối tác, tích hợp | key nhúng trong app thì mọi người chung một rổ |
| địa chỉ IP | khách ẩn danh | cả quán cà phê chung một IP, kẻ xấu đổi IP |
| số điện thoại | gửi OTP, đăng nhập | người khác có thể cố tình khóa số của bạn |

Thường bạn dùng vài lớp cùng lúc. Đăng nhập đếm cả theo IP lẫn theo số điện thoại.

Đặt ngưỡng từ **log của người dùng thật**, không phải từ sức server chia cho số client. Xem người dùng bận nhất gửi bao nhiêu, rồi chừa dư. Ngưỡng quá chặt chặn nhầm người ngay thẳng.

## Fixed window và lỗ hổng ở mép

**Fixed window** đơn giản nhất: mỗi khoảng, ví dụ một phút, cho tối đa N request. Sang khoảng mới thì bộ đếm về 0.

Lỗ hổng: với N = 100 mỗi phút, client gửi 100 request ở giây 59 và 100 request ở giây 61. Cả hai đều hợp lệ. Server nhận **200 request trong 2 giây**.

Hai cách sửa:

- **Sliding window log**: lưu thời điểm từng request. Chính xác, tốn bộ nhớ.
- **Sliding window counter**: ước lượng từ cửa sổ hiện tại và cửa sổ trước. Rẻ, hơi lệch.

## Token bucket

**Token bucket** tách hai ý mà fixed window trộn lẫn:

- **Rate**: tốc độ trung bình lâu dài, là số token được nạp mỗi giây.
- **Burst**: đợt dồn lớn nhất, là sức chứa của thùng.

Mỗi request lấy một token. Hết token thì bị từ chối. Thùng đầy thì token nạp thêm bị đổ đi.

Ví dụ hộp cầu lông: nhân viên bỏ vào đều đặn 2 quả mỗi giây, hộp chứa tối đa 10. Người tới lấy được cả 10 một lúc, sau đó phải chờ. Phép so sánh hỏng ở chỗ: không ai thật sự đứng bỏ cầu vào.

Không cần timer nạp token. Khi request đến, tính bù theo thời gian đã trôi (**lazy refill**):

```text title="Lazy refill"
token = min(burst, token + giây_đã_trôi × rate)
nếu token >= 1:  token = token − 1, cho qua
nếu không:       chờ (1 − token) / rate giây
```

Giữ `token` là số thực. Làm tròn xuống số nguyên rồi đặt lại mốc thời gian sẽ đánh mất phần lẻ. Request đến dày thì thùng không bao giờ đầy lại.

:::scene traffic-guard {"mode": "bucket", "rate": 8}
Bấm Một nhịp: đợt đầu dùng token dự trữ, sau đó chỉ qua đúng tốc độ nạp.
:::

## Bộ đếm phải dùng chung và nguyên tử

App có 4 instance, mỗi cái tự đếm trong bộ nhớ, thì giới hạn thật gấp tới 4 lần. Đặt bộ đếm ở nơi chung: Redis hoặc database.

Đọc số, so sánh, rồi ghi lại là check-then-act. Hai request cùng đọc 99 và cùng được qua. Phải làm trong **một thao tác nguyên tử**: một script Lua trong Redis, hoặc một câu `UPSERT` trong SQL.

Nơi giữ bộ đếm cũng có thể hỏng. Quyết định trước:

- **Fail open**: cho qua. Hợp với đọc lịch sân.
- **Fail closed**: từ chối. Hợp với gửi OTP, vì mỗi tin tốn tiền.

## Trả lời cho client bị chặn

Trả `429 Too Many Requests`, kèm `Retry-After` là số giây nên chờ. Làm tròn **lên**: chờ 0,3 giây thì ghi 1. Client tử tế đọc header đó và chờ, thay vì thử lại ngay.

Rate limit không thay giới hạn đồng thời. Mười nghìn người, mỗi người trong ngưỡng, vẫn có thể làm sập server. Kẻ tấn công dùng rất nhiều IP cũng lọt qua.

:::key
Đếm **theo từng client**, ở nơi **mọi instance dùng chung**, bằng **một thao tác nguyên tử**. Token bucket cho phép đợt dồn ngắn mà vẫn giữ trung bình.
:::

# lam-theo

## Middleware trả 429

:::walk go middleware.go
type Limiter interface {
	Allow(ctx context.Context, key string) (ok bool, wait time.Duration, err error)
}

func RateLimit(l Limiter, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := clientKey(r)
		ok, wait, err := l.Allow(r.Context(), key)
		if err != nil {
			slog.Warn("rate limiter lỗi, cho qua", "err", err)
			next.ServeHTTP(w, r)
			return
		}
		if !ok {
			secs := int(math.Ceil(wait.Seconds()))
			w.Header().Set("Retry-After", strconv.Itoa(secs))
			http.Error(w, "Bạn gửi quá nhanh", http.StatusTooManyRequests)
			return
		}
		next.ServeHTTP(w, r)
	})
}
---
1-3 | Interface cho phép đổi kho đếm: bộ nhớ khi test, Redis khi chạy thật.
7 | `clientKey` trả user id nếu đã đăng nhập, nếu không thì IP. Chỉ tin header `X-Forwarded-For` do proxy của bạn đặt.
9-13 | Kho đếm hỏng thì fail open, và phải ghi log. Endpoint tốn tiền thì làm ngược lại.
15-18 | Làm tròn **lên** để client không quay lại sớm.
:::

Trong Go, gói `golang.org/x/time/rate` có sẵn token bucket. Nó đếm trong bộ nhớ của một process.

:::parsons go
prompt: Xếp các bước của một lần xin token.
elapsed := now.Sub(b.last).Seconds()
b.tokens = math.Min(burst, b.tokens+elapsed*rate)
b.last = now
if b.tokens < 1 {
	return false, time.Duration((1 - b.tokens) / rate * float64(time.Second))
}
b.tokens--
return true, 0
:::

:::monsport apps/api/src/modules/auth/throttle.service.ts
MONSPORT dùng fixed window lưu trong Postgres, nên mọi instance đếm chung. Một câu UPSERT vừa tăng vừa đọc:

```ts
INSERT INTO "AuthThrottle" (key, count, "windowStart") VALUES (${this.key(counter, value)}, 1, ${now})
ON CONFLICT (key) DO UPDATE SET
  count = CASE WHEN "AuthThrottle"."windowStart" <= ${cutoff} THEN 1 ELSE LEAST("AuthThrottle".count + 1, 1000000) END,
  "windowStart" = CASE WHEN "AuthThrottle"."windowStart" <= ${cutoff} THEN ${now} ELSE "AuthThrottle"."windowStart" END
RETURNING count, "windowStart"
```

Cửa sổ bắt đầu từ request đầu tiên của mỗi khóa. Sai số ở ranh giới cửa sổ vẫn còn, như phần trên đã tính. Đổi lại, chỉ cần một dòng cho mỗi khóa. Khi đăng nhập đúng, `loginSucceeded` xóa bộ đếm của số đó.
:::

:::pitfall Tách INCR và EXPIRE thành hai lệnh
Trong Redis, app chết giữa hai lệnh thì khóa đếm sống mãi. Client đó bị chặn vĩnh viễn. Gộp vào một script.
:::

:::pitfall Để khóa đếm chứa dữ liệu cá nhân
Khóa thường chứa số điện thoại hoặc IP. MONSPORT băm giá trị trước khi lưu, và xóa dòng cũ hơn một ngày.
:::

## Khi nào không cần

API nội bộ giữa các service bạn kiểm soát, không client nào lấn át, thì giới hạn đồng thời là đủ. Cần rate limit khi ai cũng đăng ký được, khi mỗi request tốn tiền (SMS, gọi AI), hoặc khi log cho thấy một client chiếm phần lớn. Cái giá là thêm một lượt gọi kho đếm cho mỗi request.
