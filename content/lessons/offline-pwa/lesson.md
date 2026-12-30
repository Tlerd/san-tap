# doan

## Điểm danh trong hầm

Sân cầu lông nằm dưới tầng hầm, sóng chập chờn. Nhân viên mở trang lịch hôm nay: trang lỗi của trình duyệt. Khi có sóng, họ bấm "Khách đã tới", sóng mất, và không biết lệnh đã đi chưa.

Bạn thêm một **service worker**: một script chạy riêng, đứng giữa trang và mạng, trả lời được request thay server. Bản đầu tiên rất hăng:

```js title="sw_v1.js"
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((hit) => hit ?? fetch(event.request).then((res) => save(event.request, res))),
  );
});
```

Mọi thứ có trong cache thì lấy từ cache, kể cả HTML.

:::predict
q: Bạn triển khai bản sửa lỗi của trang. Người đã mở trang hôm qua sẽ thấy gì?
- Bản mới ngay lần mở sau, vì trình duyệt thấy file trên server đổi
* Vẫn bản cũ, vì HTML được lấy từ cache và không ai hỏi server nữa
- Trang trắng, vì service worker cũ bị xóa khi có bản triển khai
- Bản mới sau đúng 24 giờ, khi cache của trình duyệt hết hạn
why: Cache của service worker do **bạn** quản. Nó không hết hạn theo header. Cache-first cho HTML giữ người dùng ở bản cũ cho tới khi code của bạn xóa nó.
:::

:::sim realtime-compare
Bật "Rớt mạng từ giây 12 tới 18" và bấm "Chạy". Nhìn khoảng đỏ: sự kiện vẫn sinh ra ở server. Mô phỏng chỉ nói về nhận tin, không có service worker hay hàng đợi gửi.
:::

# hieu

## Vòng đời

1. **Register**: trang đăng ký file script.
2. **Install**: chạy một lần cho mỗi bản. Nơi tải sẵn các file cần thiết.
3. **Waiting**: bản mới đã cài nhưng bản cũ còn điều khiển ít nhất một tab.
4. **Activate**: bản cũ đã rời. Nơi xóa cache của phiên bản trước.

Trình duyệt coi là bản mới khi file script khác dù một byte. Tải lại trang thường **chưa** đủ để bản mới lên, phải đóng hết tab cũ. `skipWaiting()` bỏ qua chờ, nhưng một trang đang mở có thể nhận file của hai phiên bản. An toàn hơn là hiện "Có bản mới, bấm để tải lại". Lần ghé đầu tiên, trang chưa bị service worker điều khiển.

Service worker chỉ chạy trên HTTPS, hoặc `localhost`. Trình duyệt có thể tắt nó khi rảnh, nên đừng giữ trạng thái trong biến.

## Chiến lược theo loại request

| Loại | Chiến lược | Vì sao |
|---|---|---|
| file có mã băm trong tên | **cache-first** | tên đổi khi nội dung đổi |
| HTML khi điều hướng | **network-first**, lỗi thì trang offline | phải thấy bản triển khai mới |
| dữ liệu công khai, cũ chút được | stale-while-revalidate | hiện nhanh rồi làm mới |
| dữ liệu riêng của người dùng | chỉ mạng, trừ khi thiết kế kỹ | cache còn lại sau khi đăng xuất |
| `POST`, `PUT`, `DELETE` | không cache | ghi không phải thứ để phát lại từ cache |

Response chỉ đọc được body một lần. Muốn vừa lưu vừa trả về, lưu `response.clone()`. Chỉ lưu response thành công, nếu không một trang `500` sẽ sống mãi.

:::scene render-pipeline {"mode": "offline"}
So cache-first với network-first cho HTML, rồi bật mất mạng và xem lệnh ghi chờ ở đâu.
:::

## Dữ liệu người dùng: IndexedDB

Cache API giữ cặp request và response. **IndexedDB** là database nhỏ trong trình duyệt cho dữ liệu có cấu trúc, như lịch hôm nay hay lệnh đang chờ. Mặc định trình duyệt được phép dọn dữ liệu khi máy thiếu chỗ. Safari còn xóa dữ liệu do script tạo nếu bảy ngày dùng trình duyệt không có tương tác với trang. Server vẫn là bản gốc.

## Ghi khi mất mạng: hàng đợi gửi

**Outbox** ở client là danh sách lệnh chưa gửi được, lưu bền. Cùng ý với outbox ở server, nhưng chiều ngược lại.

- Mỗi lệnh có **idempotency key** tạo **một lần**, lúc người dùng bấm. Gửi lại dùng đúng khóa đó.
- Gửi theo thứ tự. "Check-in" rồi "hủy check-in" mà đảo thì sai.
- Lỗi mạng hay `5xx`: dừng, giữ nguyên, thử lại sau.
- `4xx`: gửi lại vô ích. Chuyển sang danh sách lỗi và **báo người dùng**. `429` là ngoại lệ: chờ rồi gửi lại.

**Background Sync** cho service worker gửi khi có mạng, cả khi tab đã đóng. MDN ghi hỗ trợ còn hạn chế. Luôn có đường lùi: gửi khi mở app và khi sự kiện `online` bắn. `online` chỉ nói có kết nối mạng, không nói server tới được.

## Xung đột

Trong lúc offline, thế giới vẫn chạy. Chủ sân đã hủy lượt mà nhân viên đang check-in. Gửi kèm **version** đã đọc, để server từ chối khi version đã đổi. Đừng để lệnh đến sau tự thắng. Người dùng cần thấy lệnh nào không thành và vì sao.

:::key
Offline cho **đọc** là cache. Offline cho **ghi** là một lời hứa: phải lưu bền, gửi một lần có hiệu lực, và báo khi không giữ được lời.
:::

Hãy cho người dùng thấy hàng đợi. Một dòng "2 thao tác chờ gửi" và danh sách lệnh lỗi đủ để họ biết việc nào đã tới server. Khi đăng xuất, hỏi trước nếu còn lệnh chưa gửi, rồi xóa dữ liệu của người đó khỏi máy.

# lam-theo

## Server nhận lại lệnh đã gửi

Hàng đợi chỉ an toàn khi server nhận ra lệnh cũ.

:::walk go checkin.go
func (s *Server) CheckIn(key string, id string, version int) (int, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if status, ok := s.done[key]; ok {
		return status, nil
	}
	b := s.bookings[id]
	if b.Version != version {
		s.done[key] = http.StatusConflict
		return http.StatusConflict, nil
	}
	b.CheckedIn, b.Version = true, b.Version+1
	s.bookings[id] = b
	s.done[key] = http.StatusOK
	return http.StatusOK, nil
}
---
4-6 | Khóa đã thấy: trả đúng kết quả lần trước, không làm lại.
8-11 | Version lệch: có người đã sửa. Kết quả này cũng được nhớ.
12-15 | Làm việc, tăng version, ghi nhớ khóa.
:::

Ví dụ giữ mọi thứ trong bộ nhớ cho gọn. Bài idempotency đã nói cách lưu bền và phạm vi của khóa.

:::parsons js
prompt: Xếp fetch handler network-first cho trang điều hướng.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match('/offline.html'),
    ),
  );
});
:::

## MONSPORT làm gì

:::monsport apps/web/public/sw.js
Service worker của MONSPORT chỉ để hiện Web Push. Chú thích đầu file ghi rõ lựa chọn:

```js
// MONSPORT service worker (brief F-014). It shows Web Push notifications and nothing else:
// no cache and no fetch handler, so an old copy never serves old files.
```

Nó gọi `skipWaiting()` khi cài. Với worker không đụng tới file, việc này không gây trộn phiên bản. Vậy app chưa đọc hay ghi được khi mất mạng, và đó là một quyết định có lý do.
:::

:::pitfall Cache cả API riêng tư
Người A đăng xuất, người B dùng cùng máy, mất mạng, thấy lịch của A. Nếu buộc phải cache dữ liệu riêng, tách theo người và xóa khi đăng xuất.
:::

:::pitfall Sinh idempotency key lúc gửi
Mỗi lần thử lại có khóa mới, nên server coi là lệnh mới. Tạo khóa khi người dùng bấm và lưu cùng lệnh.
:::

## Khi nào không làm offline

Đặt một giờ sân hay trả tiền cần server quyết định ngay. Đừng nhận "đã đặt" khi mất mạng: nói rõ chưa gửi được. App dùng ở nơi mạng tốt cũng không cần. Service worker sai khó gỡ, vì nó nằm trong máy người dùng. Hãy bắt đầu bằng trang offline đơn giản, rồi mới thêm khi có nhu cầu thật.
