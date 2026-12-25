# doan

## Link mời dài ngoằng, và link đoán được

Chủ kèo muốn mời bạn vào trận cầu lông tối thứ sáu. Link hiện tại dài hơn 90 ký tự, gửi qua tin nhắn thì gãy đôi. Bạn quyết định làm link ngắn: `san.example/aB3`.

Bản đầu dùng số đếm: trận thứ 1.001 có mã `1001`. Một người nhận được link, thử `1002`, `1003`, và vào được danh sách người chơi của kèo lạ (số ví dụ).

:::predict
q: Đổi số đếm sang **base62** (`1001` thành `g9`) có chặn được việc dò link không?
- Có, vì chữ và số trộn lẫn nên không ai đoán được mã tiếp theo
* Không, vì base62 chỉ viết lại cùng một số, mã kế tiếp vẫn suy ra được
- Có, miễn là mã đủ 7 ký tự sau khi đổi
- Không, vì base62 tạo ra nhiều mã trùng nhau
why: Base62 là cách **viết**, không phải mã hóa. `g9` rồi tới `ga`. Muốn khó đoán, mã phải là **ngẫu nhiên**, và trang đích vẫn phải kiểm quyền.
:::

:::scene hash-ring
Bảng link lớn dần và chia ra nhiều node theo mã. Mở tab "Thử thay đổi", chọn "Vòng băm" rồi bấm thêm node, so "Khoá phải chuyển" với "Modulo". Cảnh chỉ mô phỏng việc chia khoá, không có sao chép dữ liệu.
:::

# hieu

Đây là bài thiết kế đầu tới cuối. Làm theo thứ tự của bài Khung thiết kế: hỏi, ước lượng, API, dữ liệu, rồi đào sâu chỗ khó.

## Yêu cầu

Chức năng:

- Tạo link ngắn từ URL dài, có thể đặt hạn.
- Mở link ngắn thì tới URL dài.
- Chủ link tắt được link và xem số lượt bấm.

Chất lượng:

- Chuyển hướng nhanh: p99 dưới 100ms (mục tiêu ví dụ).
- Mã đã cấp không bao giờ trỏ sang chỗ khác.
- Đếm lượt bấm được phép trễ và lệch chút ít.

## Ước lượng

Giả sử 100.000 link mới mỗi ngày, mỗi link được đọc 100 lần (số ví dụ).

| Đại lượng | Tính | Kết quả |
|---|---|---|
| Ghi trung bình | 100.000 / 86.400 | khoảng 1,2 mỗi giây |
| Đọc trung bình | 10 triệu / 86.400 | khoảng 116 mỗi giây |
| Đọc lúc đỉnh | 116 × 10 | khoảng 1.200 mỗi giây |
| Số link sau 5 năm | 100.000 × 365 × 5 | 182,5 triệu |
| Dung lượng | 182,5 triệu × 500 byte | khoảng 91 GB |

Kết luận quan trọng: đọc nhiều gấp trăm lần ghi, và một database đủ chứa. Đừng thiết kế cho quy mô gấp nghìn lần mà bạn không có.

## API và dữ liệu

- `POST /links` với `{url, expiresAt?}`, trả mã. Cần đăng nhập.
- `GET /{code}` trả chuyển hướng.
- `DELETE /links/{code}` tắt link, chỉ chủ link.

Bảng `link(code PRIMARY KEY, url, owner_id, expires_at, disabled_at, created_at)`. Mọi lượt đọc tra theo `code`, nên khóa chính là đủ chỉ mục.

## Sinh mã

**Base62** dùng 62 ký tự: `0-9`, `A-Z`, `a-z`. Bảy ký tự cho 62^7, khoảng 3,5 nghìn tỉ mã. Không có ký tự nào cần mã hóa trong URL.

| Cách | Trùng | Đoán được | Ghi chú |
|---|---|---|---|
| Số đếm rồi đổi base62 | không | có | cần một nơi cấp số |
| Băm URL rồi cắt ngắn | có | ai biết URL thì tính được | cùng URL ra cùng mã |
| Ngẫu nhiên | hiếm | khó | phải kiểm trùng |

Với link mời, chọn **ngẫu nhiên**, từ `crypto/rand`, không dùng `math/rand` cho thứ cần bí mật.

### Trùng mã

Trùng hiếm không có nghĩa là không có. Khi đã có 10 triệu mã, một lần sinh mới trúng mã cũ với xác suất 10^7 / 62^7, khoảng 3 phần triệu. Nhưng cộng qua 10 triệu lần sinh, số lần trùng kỳ vọng khoảng 14. Đó là **nghịch lý sinh nhật** ở quy mô lớn.

Cách xử lý: để `PRIMARY KEY` từ chối, rồi sinh mã khác, thử tối đa vài lần. Đừng "kiểm trước rồi ghi": hai request có thể cùng thấy mã còn trống.

### Lệch khi chọn ký tự

Một byte có 256 giá trị, không chia hết cho 62. Lấy `b % 62` thì tám ký tự đầu xuất hiện nhiều hơn. Cách sửa: bỏ byte từ 248 trở lên rồi lấy byte khác. Đó là **lấy mẫu loại bỏ**.

## Chuyển hướng: 301 hay 302

| Mã | Nghĩa | Trình duyệt nhớ lại |
|---|---|---|
| `301` | chuyển vĩnh viễn | được phép cache mặc định |
| `302` | tạm thời | không, trừ khi bạn cho bằng header |

`301` giảm tải vì trình duyệt khỏi hỏi lại. Đổi lại, bạn **không thu hồi được** link đã cache, và mất số liệu các lượt đó. Link mời có hạn và tắt được, nên dùng `302`. Với `301` và `302`, một số client đổi `POST` thành `GET`. Muốn giữ phương thức thì dùng `308` hoặc `307`.

## Cache và hạn

Vài link nóng nhận phần lớn lượt đọc, hợp với cache-aside của bài Cache. Hai điểm riêng ở đây:

- TTL của bản cache không được dài hơn thời gian còn lại của link.
- Khi tắt link, xóa key ngay.

Cache cả kết quả "không có mã này" trong thời gian ngắn. Nếu không, người dò mã ngẫu nhiên đập thẳng vào database.

:::sim cache-stampede
Chọn "1 key nóng, 500 req/s" rồi so "Cache-aside thường" với "Single-flight". Một link được chia sẻ vào nhóm đông chính là key nóng.
:::

Link hết hạn hoặc bị tắt trả `410 Gone`, mã không tồn tại trả `404`. Đừng tái sử dụng mã cũ: tin nhắn cũ sẽ trỏ sang nơi mới.

## Đếm lượt bấm không chặn đường

Ghi database trong lúc chuyển hướng biến mỗi lượt đọc thành một lượt ghi. Thay vào đó, đẩy một sự kiện vào hàng đợi trong bộ nhớ, một goroutine gom lại rồi ghi theo lô.

Hàng đợi **có giới hạn**. Đầy thì bỏ sự kiện và tăng một bộ đếm "đã bỏ". Số liệu lượt bấm chịu được mất một ít, người dùng không chịu được chờ. Nếu số đó dùng để tính tiền, hãy dùng hàng đợi bền.

## Chống lạm dụng

Link ngắn che địa chỉ thật, nên hay bị dùng để lừa.

- Chỉ nhận `http` và `https`. Từ chối `javascript:` và `data:`.
- Nếu chỉ phục vụ link trong app, chỉ cho phép **tên miền của mình**.
- Giới hạn số link mỗi tài khoản mỗi giờ, giới hạn số lần thử mã sai theo nguồn.
- Có cách báo cáo và tắt link.
- Trang đích vẫn kiểm đăng nhập và quyền. Mã khó đoán không thay được phân quyền.

:::key
Mã ngẫu nhiên đủ dài, database giữ tính duy nhất, `302` để còn thu hồi, và mọi thứ phụ như đếm lượt không được chặn chuyển hướng.
:::

## Khi nó lớn hơn

Một database không còn đủ thì chia theo `code`, vì mọi lượt đọc đều có `code`. Truy vấn "link của tôi" theo `owner_id` sẽ phải hỏi nhiều shard. Đó là giá phải trả, và chỉ trả khi số đo bắt bạn.

## Request đặt sân đang ở đâu

Người được mời bấm link. Cache trả URL của kèo, server đáp `302`, điện thoại mở trang kèo. Từ đây là luồng đặt chỗ bình thường, với đăng nhập và kiểm quyền.

# lam-theo

## Đường chuyển hướng

:::walk go redirect.go
func (s *Server) redirect(w http.ResponseWriter, r *http.Request) {
	link, err := s.links.Get(r.Context(), r.PathValue("code"))
	if errors.Is(err, ErrNotFound) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		http.Error(w, "Thử lại sau", http.StatusInternalServerError)
		return
	}
	if !link.Active(s.now()) {
		http.Error(w, "Link đã hết hạn", http.StatusGone)
		return
	}
	select {
	case s.clicks <- Click{Code: link.Code}:
	default:
		s.dropped.Add(1)
	}
	http.Redirect(w, r, link.URL, http.StatusFound)
}
---
2 | `Get` lo cache-aside bên trong.
3-10 | Mã không có là `404`. Lỗi hạ tầng là `500`, không được giả thành `404`.
11-14 | Hết hạn hoặc đã tắt là `410`.
15-19 | `select` với `default` không bao giờ chờ. Đầy thì đếm số bị bỏ.
20 | `302`.
:::

:::parsons go
prompt: Xếp các bước tạo link với mã ngẫu nhiên.
for range 5 {
	code := newCode()
	err := store.Insert(ctx, code, url)
	if errors.Is(err, ErrTaken) { continue }
	return code, err
}
return "", ErrNoFreeCode
:::

:::monsport apps/api/src/modules/access-tokens/access-tokens.service.ts
MONSPORT chưa có rút gọn link hay mã mời. Phần gần nhất là cách sinh mã truy cập cho công cụ bên ngoài:

```ts
const secret = ACCESS_TOKEN_PREFIX + randomBytes(32).toString('base64url');
```

```ts
tokenHash: hashToken(secret),
createdAt: now,
expiresAt: new Date(now.getTime() + input.expiresInDays * DAY_MS),
```

Mã sinh từ nguồn ngẫu nhiên mật mã, có hạn, thu hồi được, và database chỉ lưu bản băm. Link mời cần ngắn hơn nhiều vì người ta nhìn thấy nó, nên bù lại bằng hạn ngắn và giới hạn số lần thử.
:::

:::pitfall Mở link tùy ý
Một tham số `?next=` nhận mọi URL biến tên miền của bạn thành bàn đạp lừa đảo. Đối chiếu với danh sách tên miền cho phép, so cả phần host, đừng so chuỗi mở đầu.
:::

## Khi nào đừng tự làm

- Chỉ cần link đẹp cho vài chiến dịch: dùng dịch vụ có sẵn.
- Link trong app: deep link với mã kèo sẵn có có thể đã đủ.
- Không ai sẽ xử lý báo cáo lạm dụng: đừng cho người ngoài tạo link.
