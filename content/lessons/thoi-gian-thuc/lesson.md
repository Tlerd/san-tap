# doan

## "Còn một chỗ" mà thật ra đã đầy

Trận cầu lông còn một chỗ. Khách mở danh sách trận lúc 18:00 và để điện thoại đó. 18:02 người khác vào. Màn hình vẫn ghi "còn 1 chỗ" tới khi khách tự kéo tải lại.

Bạn sửa bằng cách hỏi server mỗi 2 giây. Tối đó có 3000 người mở trang (số ví dụ). Server nhận 1500 request mỗi giây, gần như lần nào cũng trả "không có gì mới".

Bạn đổi sang giữ một kết nối mở để server đẩy tin xuống.

:::predict
q: Điện thoại khách đi vào thang máy 30 giây rồi ra. Server phát ba tin trong lúc đó. Kết nối đẩy tự nối lại. Khách nhận được gì?
- Cả ba tin, vì giao thức lưu tin hộ cho client
- Cả ba tin, vì TCP tự gửi lại sau khi có mạng
* Không chắc: chỉ có nếu server còn giữ tin và client nói đã nhận tới đâu
- Không tin nào, và trình duyệt báo lỗi cho khách
why: Không giao thức nào ở đây tự lưu lịch sử. SSE gửi lại **id cuối**, nhưng server phải tự giữ tin để phát bù. WebSocket thì cả hai phần bạn tự viết.
:::

:::sim realtime-compare
Bấm "Chạy" với mặc định và so số request. Bật "Rớt mạng từ giây 12 tới 18", rồi tắt "Nối lại có gửi id cuối (Last-Event-ID) và server phát bù" và chạy lại.
:::

# hieu

## Bốn cách

| Cách | Hoạt động | Hợp khi |
|---|---|---|
| short polling | hỏi theo chu kỳ | chậm vài chục giây cũng được |
| long polling | server giữ request tới khi có tin | cần nhanh, hạ tầng chỉ cho HTTP thường |
| SSE | một response không kết thúc, server ghi dần | chủ yếu server đẩy xuống |
| WebSocket | kênh hai chiều sau một lần bắt tay | hai bên đều gửi liên tục |

Đừng chọn theo độ "hiện đại". Nếu client chỉ thỉnh thoảng gửi, SSE kèm `POST` thường là đủ.

## SSE trông ra sao

**SSE** (Server-Sent Events) là response có `Content-Type: text/event-stream`. Mỗi tin là vài dòng chữ, kết thúc bằng một dòng trống:

```text title="Dòng sự kiện"
retry: 3000

id: 41
event: match
data: {"id":"m7"}

: giữ kết nối
```

`data:` là nội dung, `id:` là vị trí, `retry:` là số mili giây chờ trước khi nối lại. Dòng bắt đầu bằng `:` là chú thích, client bỏ qua. Trình duyệt có sẵn `EventSource`: nó tự nối lại và gửi header `Last-Event-ID`. Server trả `204` thì nó ngừng. Trả status khác 200 hoặc sai kiểu nội dung thì nó cũng không thử lại.

:::scene event-loop {"scenario": "push"}
Bấm “Chạy” rồi bật xử lý nặng: mỗi tin là một task, và nhìn tin dồn lại trong hàng.
:::

## WebSocket bắt tay thế nào

**WebSocket** (RFC 6455) bắt đầu bằng một `GET` có `Upgrade: websocket`. Server đồng ý bằng `101 Switching Protocols`. Từ đó hai bên gửi **frame** qua cùng kết nối TCP. Giao thức có ping và pong. Nó không có nối lại, id hay phát bù.

## Kết nối chết im lặng

Mất sóng không gửi lời chào. Hai đầu có thể tưởng kết nối còn sống rất lâu, và proxy ở giữa cắt kết nối im quá lâu. **Heartbeat** là tin rỗng gửi đều đặn. Client đặt đồng hồ canh: quá lâu không nhận gì thì tự đóng và mở lại. Đồng hồ canh phải dài hơn vài nhịp heartbeat.

## Nối lại mà không tự làm sập mình

Server khởi động lại, 3000 client mất kết nối cùng lúc. Nếu tất cả nối lại sau đúng 1 giây, server vừa lên đã ngập. RFC 6455 khuyên chờ một khoảng ngẫu nhiên trước lần nối đầu, rồi giãn dần. Đó là backoff và jitter mà bài timeout đã giải thích.

## Phát bù và khoảng hở

Server giữ N tin gần nhất, mỗi tin một id tăng dần. Client nối lại với id cuối:

- id còn trong bộ đệm: phát các tin sau nó, rồi tiếp tục tin mới.
- id đã bị đẩy khỏi bộ đệm: nói thẳng là có **khoảng hở**, để client tải lại toàn bộ.

Im lặng phát từ tin cũ nhất còn giữ là sai: client tưởng mình đủ. Phát bù cũng có thể lặp tin, nên client bỏ tin có id đã thấy. Cách đơn giản hơn nữa: tin chỉ báo "trận m7 đã đổi", client tải lại. Khi đó mất vài tin cũng không sao, miễn là tải lại sau khi nối.

## Nhiều server

Mỗi server chỉ giữ kết nối của riêng nó. Lệnh đặt tới server A, khách lại nối ở server B. Cần một kênh chung: pub/sub của Redis, `NOTIFY` của Postgres, hay một message broker. Mọi server nghe kênh đó rồi đẩy cho client của mình. Id dùng để phát bù cũng phải do nguồn chung cấp, nếu khách có thể nối sang server khác.

## Quyền và Origin

Kết nối sống lâu được kiểm lúc mở. Sau đó quyền có thể đổi: đăng xuất, bị khóa. Hãy đóng kết nối khi phiên hết hạn hoặc bị thu hồi, và chỉ đẩy dữ liệu người đó được xem.

Bắt tay WebSocket **không** bị CORS chặn. Trang lạ mở được kết nối tới server của bạn, và trình duyệt gửi kèm cookie theo luật cookie. Server phải kiểm header `Origin`. Không đặt token lâu dài trên URL, vì URL hay nằm trong log.

:::key
Đẩy tin chỉ là nửa việc. Nửa còn lại là chuyện gì xảy ra với tin **trong lúc mất kết nối**.
:::

# lam-theo

## Một handler SSE

:::walk go stream.go
func (s *Server) Stream(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	rc := http.NewResponseController(w)
	events, cancel := s.hub.Subscribe()
	defer cancel()
	ping := time.NewTicker(20 * time.Second)
	defer ping.Stop()
	for {
		select {
		case e := <-events:
			fmt.Fprintf(w, "id: %d\ndata: %s\n\n", e.ID, e.Data)
		case <-ping.C:
			fmt.Fprint(w, ": ping\n\n")
		case <-r.Context().Done():
			return
		}
		if err := rc.Flush(); err != nil {
			return
		}
	}
}
---
2-3 | Kiểu nội dung bắt buộc cho SSE.
5-6 | Đăng ký, và luôn hủy khi handler thoát.
11-12 | `Data` không được chứa xuống dòng. Nhiều dòng thì viết nhiều dòng `data:`.
15-16 | Client đi mất thì context bị hủy.
18-20 | Không `Flush` thì tin nằm lại trong bộ đệm của server.
:::

:::parsons go
prompt: Xếp các bước Subscribe có phát bù mà không sót và không đảo tin.
h.mu.Lock()
defer h.mu.Unlock()
missed := h.after(lastID)
ch := make(chan Event, len(missed)+8)
for _, e := range missed {
	ch <- e
}
h.subs[ch] = true
:::

## MONSPORT làm gì

Bài Observer đã đi theo đường tin từ Postgres tới trình duyệt. Ở đây xem phần giữ kết nối sống.

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
Server gửi sự kiện `ping` định kỳ bên cạnh tin thật. Tin đầu kèm `retry` cho `EventSource`.. Kênh `LISTEN` với Postgres tự kết nối lại khi rớt:

```ts
client.on('error', scheduleReconnect);
client.on('end', scheduleReconnect);
```
:::

:::monsport apps/mobile/src/features/lobby/useLobbyStream.ts
Client đóng luồng khi tab bị ẩn. Khi tab hiện lại, nó mở luồng mới và tải lại danh sách ngay:

```ts
open();
onChangeRef.current();
```

Tin chỉ báo có thay đổi, và hook gộp các tin dồn dập trước khi tải lại. Nhờ vậy app không cần phát bù: tải lại đã lấy trạng thái mới nhất.
:::

:::pitfall Một client chậm làm kẹt người phát
Nếu `Publish` gửi vào channel đầy và chờ, một điện thoại mạng yếu chặn tất cả. Hãy gửi không chờ, và ngắt client bị tụt lại để nó nối lại.
:::

## Khi nào không cần thời gian thực

Bảng doanh thu của chủ sân xem vài lần một ngày: tải lại khi mở là đủ. Kết nối sống lâu tốn bộ nhớ, cần cấu hình proxy, và làm việc triển khai phức tạp hơn. Chỉ dùng khi người dùng đang nhìn màn hình và độ trễ làm họ quyết định sai.
