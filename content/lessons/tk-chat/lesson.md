# doan

## "Mình tới trễ 15 phút"

App muốn thêm chat cho mỗi trận. Bản đầu rất gọn: một server giữ WebSocket, nhận tin thì ghi database rồi đẩy cho người trong trận. Giờ gửi lấy từ điện thoại người gửi và dùng để sắp xếp.

Tuần đầu có ba báo lỗi. Câu trả lời hiện **trên** câu hỏi. Một tin hiện hai lần sau khi mạng chập. Khi thêm server thứ hai, hai người cùng trận không thấy tin của nhau.

:::predict
q: Điện thoại của Lan chạy chậm 3 phút. Minh hỏi "Ai mang cầu?", Lan trả lời ngay. Sắp theo giờ điện thoại thì sao?
- Vẫn đúng, vì server nhận hai tin theo đúng thứ tự
* Câu trả lời của Lan đứng trên câu hỏi của Minh
- Hai tin bị gộp làm một vì có giờ gần nhau
- Tin của Lan bị từ chối vì giờ nằm trong quá khứ
why: Giờ của Lan ghi sớm hơn 3 phút, nên tin trả lời "cũ" hơn câu hỏi. Đồng hồ mỗi máy một khác. Thứ tự phải do một chỗ duy nhất trong hệ thống cấp.
:::

# hieu

## Yêu cầu và con số

Chat theo trận và nhắn riêng. Tin không được mất, không được lặp, đúng thứ tự trong một hội thoại. Có "đã nhận", "đã xem", trạng thái online. Người offline thấy tin khi quay lại.

Số ví dụ: 200.000 người online cùng lúc, mỗi người gửi 20 tin một ngày trên 1.000.000 người dùng mỗi ngày. Vậy có 20 triệu tin mỗi ngày, trung bình khoảng 230 tin mỗi giây. Đỉnh gấp 5 là khoảng 1150. Tin không nhiều. Thứ đắt là **200.000 kết nối đang mở**.

## Server giữ kết nối và định tuyến

Tách hai loại server. **Gateway** chỉ giữ kết nối và chuyển tin. **Chat service** kiểm quyền, cấp thứ tự và lưu. Nếu một gateway giữ 50.000 kết nối (số ví dụ), bạn cần 4, thêm ít nhất 1 để chết một máy vẫn đủ.

Một **bảng định tuyến** ghi người dùng nào đang nối ở gateway nào. Một người có thể có điện thoại và laptop ở hai gateway. Khi có tin, chat service tra bảng rồi gửi tới đúng các gateway, thường qua pub/sub.

:::scene load-balancer-3d
Mở tab "Thử thay đổi". Bật "Server 1 chạy chậm gấp 4" rồi so "Round robin" với "Ít kết nối nhất". Mô hình vẽ request ngắn. Chat có kết nối sống hàng giờ, nên chia theo số kết nối càng quan trọng.
:::

Kết nối sống lâu nên tải không tự san lại. Thêm gateway mới thì nó rảnh cho tới khi có người nối lại. Khi tắt một gateway để deploy, đóng dần và để client nối lại có jitter.

## Thứ tự và gửi lại

Mỗi hội thoại có một **số thứ tự** `seq` tăng dần, do server cấp lúc lưu. Không cần thứ tự chung cho cả hệ thống. Giờ điện thoại chỉ để hiển thị.

Client gửi kèm `clientMsgID` tạo một lần. Không nghe thấy trả lời thì gửi lại đúng id đó. Server thấy id cũ thì trả `seq` cũ. Đây là idempotency key ở một chỗ mới.

:::sim realtime-compare
Bật "Rớt mạng từ giây 12 tới 18", tắt "Nối lại có gửi id cuối (Last-Event-ID) và server phát bù", rồi bấm "Chạy". Tin sinh ra lúc đó không tới. Id ở đây đóng vai `seq`: bật lại công tắc và so.
:::

Đồng bộ sau offline: client nhớ `seq` lớn nhất đã có của từng hội thoại và xin "các tin sau 41". Kênh đẩy có thể lỡ tin. Database là nguồn đúng, và `seq` cho client biết đang thiếu: nhận 44 khi mới có 41 thì xin bù.

**Khóa lưu** là `(conversation_id, seq)`. Đọc lịch sử một hội thoại là một dải liền nhau. Khi phải chia shard, chia theo `conversation_id` để một hội thoại nằm một chỗ.

## Đã nhận, đã xem

Đừng lưu một dòng cho mỗi người cho mỗi tin. Mỗi thành viên chỉ cần hai mốc: `delivered_up_to` và `read_up_to`. Số chưa đọc là số tin sau `read_up_to`. Mốc chỉ được **tăng**, vì xác nhận cũ có thể đến muộn từ thiết bị khác.

## Online và nhóm đông

**Presence** là câu trả lời "người này đang online không". Không chờ được lời chào tạm biệt. Mỗi kết nối gửi heartbeat, server ghi hạn, quá hạn coi là offline. Redis có sẵn khóa tự hết hạn bằng `EXPIRE`. 200.000 kết nối, mỗi 30 giây một nhịp, là khoảng 6700 lượt ghi mỗi giây: nhiều hơn số tin. Chỉ báo đổi trạng thái cho người đang mở hội thoại đó.

**Fan-out nhóm**: trận vài chục người thì đẩy tới từng người. Kênh thông báo hàng trăm nghìn người thì khác: lưu một bản và để client tự kéo. Người offline nhận một thông báo đẩy. Bài thông báo đã nói phần đó.

## Mã hóa đầu cuối

TLS che tin trên đường, nhưng server đọc được. **Mã hóa đầu cuối** (E2EE) thì chỉ thiết bị của người trong hội thoại giải mã được. Signal dùng Double Ratchet: mỗi tin một khóa mới. Đổi lại, server khó tìm kiếm, lọc lạm dụng hay đồng bộ lịch sử sang máy mới. Đừng tự chế giao thức này.

:::key
Kênh đẩy để **nhanh**, database để **đúng**. `seq` theo hội thoại nối hai thứ đó.
:::

# lam-theo

## Đường đi của một tin

:::walk go send.go
func (s *Chat) Send(ctx context.Context, m Message) (int, error) {
	if !s.isMember(ctx, m.Conversation, m.Sender) {
		return 0, ErrForbidden
	}
	seq, created, err := s.store.Append(ctx, m)
	if err != nil {
		return 0, err
	}
	if !created {
		return seq, nil
	}
	m.Seq = seq
	if err := s.bus.Publish(ctx, m); err != nil {
		slog.Warn("publish", "seq", seq, "err", err)
	}
	return seq, nil
}
---
2-4 | Kiểm quyền ở server cho từng tin, không tin client.
5-8 | Lưu và cấp `seq` trong một bước. Lỗi thì client gửi lại cùng `clientMsgID`.
9-11 | Tin đã có: trả `seq` cũ, không đẩy lần nữa.
13-15 | Đẩy lỗi không làm hỏng lệnh gửi. Người nhận bù được nhờ `seq`.
:::

Nếu process chết giữa lưu và đẩy, người nhận đang online chỉ thấy tin ở lần đồng bộ sau. Muốn chắc hơn, dùng outbox.

:::parsons go
prompt: Xếp các bước Append sao cho gửi lại không tạo tin mới.
c.mu.Lock()
defer c.mu.Unlock()
if seq, ok := c.sent[m.ClientID]; ok {
	return seq, false
}
m.Seq = len(c.log) + 1
c.log = append(c.log, m)
c.sent[m.ClientID] = m.Seq
return m.Seq, true
:::

## MONSPORT làm gì

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
MONSPORT chưa có chat. Thứ gần nhất là luồng báo trận đổi. Mỗi instance API nghe cùng một kênh Postgres và đẩy cho kết nối của chính nó:

```ts
await client.query('LISTEN lobby');
```

Đó là fan-out qua kênh chung, không cần bảng định tuyến vì tin nào cũng dành cho mọi người đang xem. Chat thì tin chỉ dành cho vài người, nên phải định tuyến.
:::

:::pitfall Đánh số bằng MAX(seq) + 1 không khóa
Hai tin đến cùng lúc đọc cùng một số lớn nhất. Cần ràng buộc duy nhất trên `(conversation_id, seq)` và cách cấp số nguyên tử.
:::

## Khi nào không tự làm

Người chơi đã có Zalo hay Messenger. Một nút mở nhóm ngoài có thể đủ. Chat kéo theo kiểm duyệt, chặn người, lưu giữ và xóa dữ liệu cá nhân. Chỉ tự làm khi chat gắn chặt với việc trong app, và có người vận hành nó.
