# doan

## Một màn hình, mười lần gọi

Màn "Chi tiết đơn" của app đặt sân hiện giờ chơi, tên sân, địa chỉ, tiền và bốn người chơi cùng trận. API lại được dựng theo bảng: mỗi bảng một endpoint. Đội app gọi như sau (số liệu là ví dụ):

```http title="Mười request cho một màn hình"
GET /bookings/42
GET /payments?bookingId=42
GET /matches?bookingId=42
GET /courts/3            (cần courtId từ đơn)
GET /matches/5/players   (cần id trận)
GET /venues/7            (cần venueId từ sân)
GET /users/11            (và 3 người nữa, cần id từ danh sách)
```

Trên mạng di động, giả sử một vòng đi về (**RTT**) mất 150 ms và server xử lý mỗi request mất 20 ms. Gọi lần lượt thì người dùng chờ 10 × 170 = 1700 ms.

:::predict
q: Đội app đổi sang gọi song song mọi thứ có thể. Màn hình còn chờ bao lâu?
- Khoảng 170 ms, vì mười request chạy cùng một lúc
* Khoảng 510 ms, vì có ba đợt, đợt sau cần id của đợt trước
- Khoảng 850 ms, vì song song chỉ cắt được một nửa
- Vẫn 1700 ms, vì server phải làm đủ mười việc
why: Đợt 1 gồm đơn, thanh toán, trận. Đợt 2 cần `courtId` và id trận. Đợt 3 cần `venueId` và id người chơi. Ba đợt × 170 = **510 ms**. Song song không xóa được phụ thuộc.
:::

:::sim tcp-http-timeline {}
Kéo "RTT (đi và về)" tới 150 ms, "Server xử lý một request" tới 20 ms. So tổng khi bật và tắt "Gửi 6 request (tắt: 1 request)", rồi bật "HTTP/2 multiplexing". Sơ đồ coi các request độc lập, nó không vẽ việc request sau phải chờ id.
:::

Với giả định của sơ đồ, sáu request lần lượt trên một kết nối mất 1470 ms, một request mất 620 ms. Chênh lệch 850 ms đúng bằng năm lần chờ thêm.

# hieu

## API là lời hứa với code bạn không sửa được

Trong một service, bạn đổi tên hàm rồi sửa mọi nơi gọi trong một commit. API thì khác. App đã cài trên điện thoại khách chạy bản cũ nhiều tuần. Đối tác sửa code theo lịch của họ.

Vì vậy những thứ sau đều là **hợp đồng**: URL, method, status code, tên và kiểu field, giá trị của trạng thái, hình dạng lỗi. Đổi tên cột trong database không được làm đổi JSON. Bài thiết kế REST API đã nói về status và lỗi. Bài này bàn về **hình dạng** dữ liệu và **method**.

## Đếm vòng, đừng đếm request

**Vòng phụ thuộc** là một đợt request chỉ gửi được sau khi đợt trước trả về. Thời gian chờ mạng xấp xỉ số vòng × RTT. Giữa hai máy trong cùng trung tâm dữ liệu, RTT thường rất nhỏ. Từ điện thoại tới server, nó lớn hơn nhiều. Vậy việc ghép dữ liệu nên làm ở server.

Nhiều request còn làm tăng khả năng gặp một request chậm. Giả sử mỗi request có 1% bị chậm, độc lập với nhau. Với mười request, khả năng ít nhất một cái chậm là 1 − 0,99¹⁰, khoảng 9,6%. Màn hình phải đợi cái chậm nhất.

## Ba cách gom dữ liệu

Hãy bắt đầu từ câu hỏi: người dùng đang làm việc gì? Ở đây là "xem đơn của tôi để biết đi đâu, mấy giờ, còn nợ gì".

**Cách 1, nhúng (embed).** `GET /bookings/42` trả luôn sân, địa chỉ, thanh toán bên trong một object.

```json title="Đơn kèm thứ luôn đi cùng nó"
{
  "id": "bk_42",
  "status": "confirmed",
  "court": { "name": "Sân 3", "venueName": "Sân Cầu Vồng", "address": "12 Lê Lợi" },
  "payment": { "status": "unpaid", "amount": 200000 },
  "match": { "href": "/matches/5", "joinedCount": 4 }
}
```

**Cách 2, gắn link.** Field `match.href` chỉ cho client chỗ lấy tiếp. Ai cần danh sách người chơi mới gọi.

**Cách 3, endpoint cho màn hình.** Ví dụ `GET /screens/booking-detail/42` trả đúng những gì màn đó vẽ. Cách này còn gọi là backend for frontend khi mỗi loại client có lớp API riêng.

| Cách | Được | Phải trả |
|---|---|---|
| Nhúng | Một vòng, dùng được cho nhiều client | Response phình ra, client không cần vẫn phải tải |
| Link | Response nhỏ, mỗi phần cache riêng được | Thêm một vòng khi cần |
| Endpoint màn hình | Vừa khít, nhanh nhất | Màn hình đổi thì API đổi, dễ sinh hàng chục endpoint |

Quy tắc thực dụng: nhúng thứ **nhỏ** và **gần như luôn cần**. Gắn link cho thứ to, hiếm xem hoặc đổi nhanh. Chỉ làm endpoint màn hình khi một màn quan trọng vẫn cần nhiều vòng.

Gom ở server cũng phải gom cho đúng. Lấy bốn người chơi thì dùng **một** câu `WHERE id IN (...)`, không phải bốn câu. Bốn câu trong vòng lặp là lỗi N+1: một câu lấy danh sách, rồi N câu cho N phần tử.

Và đừng đổ nguyên dòng database ra JSON. Số điện thoại người chơi khác, tiền hoa hồng, ghi chú nội bộ không thuộc về màn hình này. Chọn từng field một, và kiểm tra người gọi có quyền xem đơn.

:::scene api-contract {"mode": "screen", "case": "many"}
So Gọi nhiều lần với Một endpoint, rồi xem GET làm đổi dữ liệu gây hại ra sao.
:::

## Safe và idempotent: ai được tự gửi

RFC 9110 định nghĩa hai tính chất. **Safe** nghĩa là client không yêu cầu đổi gì, chỉ đọc. `GET` và `HEAD` là safe. **Idempotent** nghĩa là gửi nhiều lần có tác dụng như một lần. `PUT`, `DELETE` và mọi method safe là idempotent. `POST` thì không bảo đảm.

Đây không phải chuyện phong cách. Phần mềm khác tin vào lời hứa đó và **tự ý** gửi request:

- Bộ lọc mail của công ty mở mọi link để tìm trang lừa đảo.
- Ứng dụng chat tải link để hiện khung xem trước.
- Trình duyệt tải trước trang nó đoán bạn sắp bấm.

Bạn gửi chủ sân mail có link `GET /bookings/42/confirm`. Bộ lọc mail mở link sau vài giây. Đơn thành "đã xác nhận" khi chủ sân còn chưa đọc mail. Log chỉ thấy toàn 200.

:::predict
q: Câu `UPDATE ... WHERE status = 'PENDING'` làm link xác nhận idempotent. Vậy máy quét còn gây hại không?
- Không, vì bấm bao nhiêu lần kết quả cũng như nhau
* Còn, vì ngay lần mở đầu tiên đơn đã được xác nhận
- Không, vì máy quét không có token trong link
- Còn, nhưng chỉ khi máy quét mở hai lần cùng lúc
why: Idempotent chỉ bảo vệ khỏi **lặp lại**. Thiệt hại ở đây do **lần đầu tiên**. Máy quét mở đúng URL trong mail nên nó có đủ token.
:::

Chặn theo IP hay User-Agent cũng không bền: máy quét đổi danh tính được. Cách sửa gốc là tách **xem** và **làm**:

1. `GET /confirm/{token}` trả trang HTML có nút "Xác nhận". Không ghi gì.
2. Nút đó gửi `POST /confirm/{token}`.
3. Server đổi trạng thái có điều kiện, chỉ từ `PENDING` sang `CONFIRMED`.

**Token một lần** là chuỗi ngẫu nhiên đủ dài, gắn với đúng một đơn và một việc, có hạn. Dùng rồi thì không làm được việc đó lần nữa. Người bấm hai lần vẫn nên thấy "đã xác nhận", không phải lỗi. Database chỉ nên giữ bản băm của token. Token nằm trong URL dễ lọt ra ngoài, nên trang đặt header `Referrer-Policy: no-referrer`.

:::key
Gom dữ liệu theo **việc người dùng làm**, và đếm vòng phụ thuộc. `GET` chỉ được đọc. Việc gì đổi trạng thái thì cần một lần bấm thật, gửi bằng `POST`.
:::

# lam-theo

## Trang hỏi lại và lần bấm thật

:::walk go confirm.go
func (h *Handler) Page(w http.ResponseWriter, r *http.Request) {
	link, err := h.store.Lookup(r.Context(), r.PathValue("token"))
	if err != nil {
		http.Error(w, "Link không đúng", http.StatusNotFound)
		return
	}
	w.Header().Set("Referrer-Policy", "no-referrer")
	confirmPage.Execute(w, link)
}

func (h *Handler) Confirm(w http.ResponseWriter, r *http.Request) {
	link, err := h.store.Lookup(r.Context(), r.PathValue("token"))
	if err != nil {
		http.Error(w, "Link không đúng", http.StatusNotFound)
		return
	}
	if h.now().After(link.ExpiresAt) {
		http.Error(w, "Link đã hết hạn", http.StatusGone)
		return
	}
	changed, err := h.store.ConfirmIfPending(r.Context(), link.BookingID)
	if err != nil {
		http.Error(w, "Lỗi hệ thống", http.StatusInternalServerError)
		return
	}
	if changed {
		h.notify(link.BookingID)
	}
	h.writeResult(w, r, link.BookingID)
}

func (h *Handler) Routes(mux *http.ServeMux) {
	mux.HandleFunc("GET /confirm/{token}", h.Page)
	mux.HandleFunc("POST /confirm/{token}", h.Confirm)
}
---
1-9 | `Page` chỉ đọc rồi vẽ form. Máy quét gọi nó cả trăm lần cũng không đổi gì.
11-20 | `POST` kiểm tra lại token và hạn. Đừng tin rằng người gửi đã đi qua trang trước.
21-25 | Một câu `UPDATE` có điều kiện. Hai lần bấm cùng lúc thì chỉ một lần nhận `changed`.
26-29 | Chỉ báo cho khách khi trạng thái thật sự đổi. Lần sau vẫn trả kết quả hiện tại.
32-35 | Mẫu đường dẫn có method. Mẫu `GET` của Go khớp luôn cả `HEAD`.
:::

:::parsons go
prompt: Xếp các bước của một lần POST xác nhận từ link trong mail.
tìm token theo bản băm
không thấy thì trả 404
quá hạn thì trả 410
đổi PENDING sang CONFIRMED bằng một câu có điều kiện
nếu có đổi thì gửi thông báo cho khách
trả trạng thái hiện tại của đơn
:::

:::monsport apps/api/src/modules/bookings/booking-views.ts
Màn "Đơn của tôi" của MONSPORT gọi một endpoint, `GET /api/bookings/mine`. Hàm `toMyView` ghép sẵn thứ màn hình cần:

```ts
return { ...toView(b), courtName: b.court.name, venueName: b.court.venue.name, venuePhone: b.court.venue.phone, sport: b.court.sport, match };
```

`bookings.service.ts` lấy đơn cùng sân, địa điểm và trận bằng một lời gọi Prisma có `include`. Đây là cách **nhúng**, chọn từng field.

`GET` này cũng cập nhật những đơn đã quá hạn trước khi đọc. Kết quả do đồng hồ quyết định, không do người gọi yêu cầu. RFC 9110 cho phép server làm việc phụ như vậy, giống ghi log.

Về method, chủ sân xác nhận bằng `POST :id/confirm`. Luồng cấp quyền cho ứng dụng ngoài cũng tách hai bước: `GET authorize` dẫn tới màn hỏi ý, còn quyền chỉ được cấp qua `POST requests/:id/approve` trong `oauth.controller.ts`.
:::

:::pitfall Trang tự gửi POST bằng JavaScript
Nếu trang `GET` tự submit form khi vừa tải, máy quét có chạy JavaScript sẽ xác nhận giúp bạn. Phải là một lần bấm.
:::

:::pitfall Một endpoint khổng lồ cho mọi màn hình
Nhúng mọi quan hệ vào `GET /bookings/42` làm job chỉ cần `status` cũng tải cả đống dữ liệu. Nó còn biến mỗi field thừa thành lời hứa bạn phải giữ.
:::

## Khi nào không cần

Trang quản trị nội bộ, web và API cùng một đội, cùng một lần deploy, RTT thấp: endpoint theo bảng vẫn ổn. Hãy đo số vòng trước khi gom.

Link chỉ để **xem** thì `GET` là đúng, không cần trang hỏi lại. Trang hỏi lại tốn thêm một lần bấm, nên chỉ dùng cho việc đổi trạng thái. Token một lần cũng không thay được đăng nhập cho việc nguy hiểm như hoàn tiền: ai cầm mail đều bấm được.
