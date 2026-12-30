# doan

## Khách thường thấy giá của hội viên

App đặt sân vừa thêm giá hội viên: hội viên trả 80.000đ một giờ, khách thường trả 100.000đ (số ví dụ). Trang sân được đọc nhiều, nên bạn đặt một **CDN** phía trước. CDN là mạng máy chủ gần người dùng, giữ bản sao response. Bài "Cache" đã giới thiệu nó.

Máy chủ gốc đứng sau CDN gọi là **origin**. CDN nhận diện một bản cache bằng **khóa cache** (cache key). Cấu hình hiện tại: khóa chỉ gồm đường dẫn `/courts/7/prices`.

Sáng hôm sau, một khách thường gửi ảnh chụp: màn hình ghi 80.000đ, lúc trả tiền thành 100.000đ.

:::predict
q: Origin tính giá đúng theo hạng của người gọi. Vì sao khách thường vẫn thấy 80.000đ?
- CDN tự tính lại giá theo nơi người dùng đang đứng
* Hội viên vào trước, CDN giữ bản đó và phát cho người sau
- Trình duyệt của khách trộn dữ liệu của hai tài khoản khác nhau
- Origin nhớ hạng của request trước trong bộ nhớ của nó
why: CDN chỉ so **khóa**. Hai request có cùng đường dẫn là "cùng một thứ". Hạng hội viên nằm trong phiên đăng nhập, không nằm trong đường dẫn, nên CDN không biết hai người cần hai bản khác nhau.
:::

Đồng nghiệp sửa nhanh: thêm `user_id` vào khóa. Lỗi giá biến mất, nhưng gần như mọi request lại rơi về origin. Giờ hãy xem một cache trống làm gì với database.

:::sim cache-stampede
Chọn "100 key, 1000 req/s" và "Cache-aside thường", bấm "Chạy": mọi key hết hạn cùng giây 10, giống như vừa purge sạch. Đổi sang "TTL jitter" và so "Đỉnh query/s". Sau đó kéo "Tổng request đọc" lên 20000 và xem "Hit ratio" 95% còn để lại bao nhiêu query.
:::

# hieu

## Khóa cache trả lời câu "hai request có giống nhau không"

Mặc định, khóa gồm phương thức và URL, kể cả query string. Header `Vary` thêm một vài request header vào khóa. CDN còn cho bạn tự cấu hình khóa.

Quy tắc để chọn: đi qua **từng field trong response** và hỏi tham số nào làm nó đổi.

| Thứ làm response khác đi | Đưa vào khóa thế nào |
|---|---|
| sân, ngày | tham số trên URL |
| ngôn ngữ | chuẩn hóa còn `vi` hoặc `en` |
| hạng giá (guest, member, gold) | một giá trị ít lựa chọn, lấy từ phiên ở phía server |
| phiên bản format của API | một số trong đường dẫn hoặc khóa |
| riêng từng người (đơn của tôi) | **đừng** cache chung |

Thiếu một thứ thì người này thấy dữ liệu người kia. Đó là lộ dữ liệu, không phải lỗi hiệu năng. Thừa một thứ thì mỗi bản chỉ phục vụ vài người.

:::scene cache-layers {"mode": "key"}
Chọn từng khóa rồi bấm “Chạy”: xem khách thường thấy giá nào và có bao nhiêu khóa.
:::

## Khóa quá rộng giết hit ratio

**Hit ratio** là tỉ lệ request trúng cache. Hãy đếm số bản phải giữ (số ví dụ):

```text title="Số khóa khác nhau"
200 sân × 14 ngày × 3 hạng giá = 8.400 khóa
200 sân × 14 ngày × 50.000 người = 140.000.000 khóa
```

Trong một TTL, một khóa được đọc `n` lần thì có 1 miss và `n − 1` hit. Đọc 30 lần: hit khoảng 97%. Đọc đúng 1 lần: hit 0%. Khóa theo người đẩy gần hết bản cache về trường hợp thứ hai.

Ba cách giữ khóa gọn:

- **Chuẩn hóa** trước khi lập khóa: thứ tự tham số cố định, giá trị mặc định khi thiếu, bỏ tham số lạ như `utm_source`, `fbclid`.
- **Đúng bộ đã chuẩn hóa** đó cũng phải được dùng để truy vấn. Nếu origin đọc một tham số mà khóa bỏ qua, kẻ xấu có thể đầu độc cache.
- **Tách phần riêng ra**: giá và lịch trống cache chung. "Bạn đang giữ 1 chỗ" đọc riêng, ghép ở app sau khi lấy cache.

Khi ghép khóa, đừng nối chuỗi trần. Giá trị có chứa `&` sẽ làm hai request khác nhau ra cùng một khóa. Hãy mã hóa từng giá trị.

## Cache riêng và cache chung

**Cache riêng** (private cache) thuộc một người, thường là trình duyệt. **Cache chung** (shared cache) phục vụ nhiều người, ví dụ CDN. Header `Cache-Control` của response nói hai loại được làm gì.

| Chỉ thị | Ý nghĩa |
|---|---|
| `max-age=60` | còn tươi 60 giây, dùng lại không cần hỏi |
| `s-maxage=300` | thay `max-age`, chỉ với cache chung |
| `private` | chỉ cache riêng được giữ |
| `no-cache` | được giữ, nhưng phải hỏi origin trước khi dùng |
| `no-store` | không được giữ ở đâu cả |
| `public` | cache chung được giữ, kể cả response cho request có `Authorization` |

Hai điểm hay hiểu sai. Một: `no-cache` không cấm lưu, `no-store` mới cấm. Hai: cache chung không tự dùng lại response của request có header `Authorization`, trừ khi có chỉ thị cho phép. Nhưng phiên bằng **cookie** không được bảo vệ kiểu đó. Response riêng phải ghi rõ `private` hoặc `no-store`.

`Vary: Cookie` không cứu được hit ratio: mỗi người một cookie, mỗi người một bản.

## Đổi nội dung: đổi tên hay purge

**Purge** là lệnh bắt CDN xóa bản đang giữ. Có hai cách khác để nội dung mới tới người dùng.

**Tên file có hash.** Build sinh `app.3f9a1c.js`. Nội dung đổi thì tên đổi. Vì tên cũ không bao giờ đổi nội dung, bạn đặt được `public, max-age=31536000, immutable`. Không cần purge. Hãy đưa file mới lên **trước** HTML. Giữ file cũ thêm một thời gian cho người còn mở trang cũ.

**Để hết hạn tự nhiên.** HTML và API giá giữ cùng một URL. Đặt TTL ngắn, ví dụ `max-age=60, stale-while-revalidate=30`. `stale-while-revalidate` cho phép trả bản cũ ngay trong lúc hỏi origin ở nền. Đừng ghép nó với `s-maxage`: `s-maxage` bắt cache chung hỏi lại khi hết hạn, nên bản cũ không được dùng.

Purge chỉ dành cho việc gấp, và purge **đúng URL** hay đúng nhóm. Lưu ý: purge CDN không xóa được bản trong trình duyệt của khách.

## Purge tất cả dội về origin bao nhiêu

CDN có nhiều điểm đặt máy (**PoP**). Mỗi PoP cache riêng. Giả sử 50 PoP, 500 URL đang nóng (số ví dụ):

```text title="Số request về origin sau purge"
purge 1 URL:    tối đa 50 (mỗi PoP hỏi một lần)
purge tất cả:   tối đa 50 × 500 = 25.000
```

Con số này giả định mỗi PoP gộp được các miss trùng nhau, giống single-flight. **Origin shield** là một tầng cache chung đứng giữa các PoP và origin. 50 lần hỏi gộp lại, còn gần một. Nó không sửa được một khóa tồi.

## Hit ratio đẹp mà origin vẫn khổ

Một lượt mở trang gồm 1 HTML và 9 file tĩnh, 300 lượt mỗi giây (số ví dụ). File tĩnh trúng 99,9%. HTML chỉ trúng 60% vì `fbclid` lọt vào khóa.

```text title="Trộn hai loại vào một con số"
miss file tĩnh:  2.700 × 0,1% =   2,7 req/s
miss HTML:         300 × 40%  = 120   req/s
hit ratio chung: 1 − 122,7 / 3.000 ≈ 96%
```

96% nghe tốt. Nhưng gần như toàn bộ tải origin là HTML, thứ đắt nhất để dựng. Hãy theo dõi hit ratio **theo từng loại nội dung**, và số request mỗi giây **tại origin**.

:::key
Khóa cache phải chứa **đúng** những thứ làm response khác đi: thiếu là lộ dữ liệu, thừa là cache vô dụng. Phần riêng của một người thì đừng để cache chung giữ.
:::

# lam-theo

## Lập khóa và header cho giá sân

:::walk go prices.go
func (h *Handler) Prices(w http.ResponseWriter, r *http.Request) {
	q := url.Values{}
	q.Set("court", r.URL.Query().Get("court"))
	q.Set("date", r.URL.Query().Get("date"))
	q.Set("lang", normalizeLang(r.Header.Get("Accept-Language")))

	q.Set("tier", h.tierOf(r))
	key := "prices:v2?" + q.Encode()

	body, ok := h.cache.Get(key)
	if !ok {
		body = h.load(r.Context(), q)
		h.cache.Set(key, body, 30*time.Second)
	}

	w.Header().Set("Cache-Control", "private, max-age=30")
	w.Write(body)
}
---
2-5 | Chỉ lấy tham số mình biết. `fbclid` và mọi tham số lạ không vào khóa.
7 | Hạng giá lấy từ phiên ở server. Không tin một tham số do client tự khai.
8 | `Encode` sắp tham số theo tên và mã hóa giá trị. `v2` đổi khi format response đổi.
10-14 | Cache của app. `load` nhận đúng bộ `q` đã chuẩn hóa. Lỗi của `load` được lược đi cho gọn.
16 | Giá theo hạng nên CDN không được giữ. Trình duyệt giữ 30 giây là đủ.
:::

Muốn CDN giữ bảng giá, bạn phải đưa hạng vào **URL** hoặc vào khóa do CDN cấu hình, sau một bước xác thực ở rìa. Khi chưa có bước đó, `private` là lựa chọn an toàn.

:::parsons go
prompt: Xếp các bước đưa một bản giao diện mới lên mà không người dùng nào gặp file thiếu.
files := build() // tên file có hash
upload(files.Assets) // đặt immutable
waitUntilReadable(files.Assets)
upload(files.HTML) // trỏ tới tên mới
purge("/index.html")
checkPageLoads("/index.html")
:::

:::monsport apps/api/src/serve-web.ts
MONSPORT build giao diện bằng Vite, nên file JavaScript và CSS có hash trong tên. API phục vụ chúng bằng một dòng:

```ts
app.useStaticAssets(dir);
```

Dòng này không truyền tùy chọn cache, nên Express dùng mặc định: `public, max-age=0` kèm `ETag`. Trình duyệt hỏi lại mỗi lần và thường nhận `304`. Repo không cấu hình CDN nào phía trước. Hai endpoint metadata trong `well-known.controller.ts` thì đặt `public, max-age=3600`, vì nội dung giống nhau cho mọi người. Nếu sau này thêm CDN, việc đầu tiên là cho file có hash một `max-age` dài.
:::

:::pitfall Cache chung một response có Set-Cookie
`Set-Cookie` **không** tự cấm cache lưu response. Một response đăng nhập bị CDN giữ có thể phát cookie của người này cho người khác. Ghi `Cache-Control: no-store`.
:::

:::pitfall Purge tất cả sau mỗi lần sửa chữ
Sửa một banner mà xóa sạch cache thì mọi file không đổi cũng phải tải lại từ origin. Purge đúng URL, hoặc chờ TTL.
:::

## Khi nào không cần cầu kỳ

Nội dung giống nhau cho mọi người, ít đổi, và origin chịu được cả khi cache trống: một header đơn giản là đủ. Đừng thêm CDN cho API ghi, hay cho dữ liệu đổi theo từng người. Cái giá của CDN: người dùng có thể thấy bản cũ đến hết TTL, và bạn có thêm một nơi phải gỡ lỗi.
