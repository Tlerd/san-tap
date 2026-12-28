# doan

## 20:00, một nghìn người cùng nhìn phòng chờ

App đặt sân có màn "phòng chờ": ai mở màn đó thì thấy trận nào còn chỗ, cập nhật ngay. Tối nay có 1.000 người đang mở. Phần lớn thời gian chẳng có gì mới (số ví dụ).

Một đồng nghiệp lo: "1.000 kết nối giữ mở thì phải cả một cụm server."

Năm 2012, blog của WhatsApp viết rằng họ đã đưa một server lên hơn **2 triệu** kết nối TCP. Đầu ra lệnh trong bài cho thấy 2.277.845 socket đang mở. Máy đó có 24 CPU logic, khoảng 103 GB RAM, chạy FreeBSD và Erlang.

:::predict
q: Với một máy chủ giữ rất nhiều kết nối mà phần lớn đang im, cái gì quyết định nó chịu được bao nhiêu?
- Mỗi kết nối cần một lõi CPU riêng, nên số lõi là trần
* Bộ nhớ cho mỗi kết nối và lượng việc mỗi giây, không phải riêng số kết nối
- Số cổng TCP của server là 65.535, nên không thể vượt con số đó
- Tốc độ ổ đĩa, vì mỗi kết nối được ghi xuống đĩa liên tục
why: Kết nối im chỉ tốn bộ nhớ và một chỗ trong hệ điều hành. CPU bị tiêu khi có tin. Giới hạn 65.535 không áp cho server: nhiều kết nối cùng vào một cổng, khác nhau ở địa chỉ và cổng phía client.
:::

Đẩy tin qua kết nối mở sẵn cũng rẻ hơn việc hỏi liên tục. Hãy so.

:::sim realtime-compare
Bấm "Chạy" và đếm request của bốn cách. Rồi bật "Rớt mạng từ giây 12 tới 18" và tắt "Nối lại có gửi id cuối (Last-Event-ID) và server phát bù". Cách nào mất sự kiện mà không báo lỗi?
:::

# hieu

## Con số, kèm năm

| Con số | Giá trị | Nguồn |
|---|---|---|
| Người dùng hằng tháng | hơn 450 triệu | blog WhatsApp, 02/2014 |
| Kỹ sư | 32 | Sequoia (nhà đầu tư), 02/2014 |
| Đội làm server Erlang | khoảng 10, lo cả phát triển lẫn vận hành | slide Rick Reed, 03/2014 |
| Kết nối đồng thời | 147 triệu | slide Rick Reed, 03/2014 |
| Tin vào mỗi ngày | 19 tỷ | slide Rick Reed, 03/2014 |
| Server chat | khoảng 150, mỗi máy khoảng 1 triệu điện thoại | slide Rick Reed, 03/2014 |
| Toàn bộ server | khoảng 550, cộng máy dự phòng | slide Rick Reed, 03/2014 |

Lấy 450 triệu chia 32 được khoảng 14 triệu người dùng mỗi kỹ sư. Lấy 19 tỷ chia 86.400 giây được khoảng 220.000 tin vào mỗi giây, tính trung bình. Đỉnh trong slide là 342.000.

Để ý hai con số. Thử nghiệm đạt hơn 2 triệu kết nối mỗi máy. Năm 2014, mỗi server chat giữ khoảng 1 triệu. Trần đo được và mức vận hành là hai việc khác nhau.

## Process của Erlang: rẻ, riêng, có hộp thư

**Erlang** chạy trên máy ảo **BEAM**. Đơn vị chạy của nó là *process*, nhẹ hơn nhiều so với process của hệ điều hành. Theo tài liệu Erlang (đo trên OTP 27), một process mới tốn 327 *word*. Một word trên máy 64 bit là 8 byte, nên khoảng 2,6 KB.

- Mỗi process có bộ nhớ riêng. Dữ liệu gửi đi thường được **chép sang** bên nhận.
- Process nói chuyện bằng tin. Tin vào **mailbox** (hộp thư) và chờ được lấy.
- Một process chết thì gửi tín hiệu cho các process đã **link** với nó. Nhờ đó dựng được *supervisor*, bên trông và khởi động lại.

Vậy một người dùng có thể ứng với một process. Lỗi ở kết nối này không làm hỏng bộ nhớ của kết nối khác.

## Con đường không thẳng

Theo slide 2012, ban đầu mỗi server đang tải khoảng 200.000 kết nối, và triển vọng tăng rất xấu. Khi đẩy tải, nút thắt xuất hiện quanh 425.000. Họ gỡ từng cái để qua 1 triệu, rồi 2 triệu. Phần lớn là **tranh chấp khóa** (contention): nhiều lõi chờ nhau. Nhiều chỗ phải vá cả BEAM và FreeBSD.

Nói cách khác, "chọn Erlang là xong" không đúng. Đội phải đủ sâu để sửa nền tảng.

## Ít bộ phận, một sản phẩm

Đến 2014, WhatsApp tập trung vào nhắn tin: không quảng cáo, không game. Sequoia coi sự tập trung đó là một phần lý do đội nhỏ làm được. Đó là nhận xét của nhà đầu tư, không phải phép đo. Nhưng logic dễ thấy: mỗi tính năng và mỗi công cụ thêm vào đều cần người viết, người trực, người sửa.

## Goroutine giống và khác

Go cũng cho bạn đơn vị chạy rẻ. Theo Go FAQ, một **goroutine** mới được cấp vài kilobyte stack, tự lớn khi cần. Bài `dong-thoi` đã dạy cách dùng.

:::sim goroutine-scheduler
Đặt "Số goroutine (G)" 40, "Số P (lõi CPU Go dùng)" 4. Kéo "Phần thời gian chờ IO" về 0%, bấm "Tới cuối" và ghi số nhịp. Kéo lên 80% rồi làm lại.
:::

Trong mô hình này, 40 việc thuần CPU mất 100 nhịp. Khi 80% thời gian là chờ, chỉ còn 20 nhịp. Người đang chờ không giữ lõi. Phòng chờ của bạn thuộc loại đó. Mô hình chỉ vẽ bộ lập lịch của Go, không vẽ BEAM.

Đừng kéo phép so quá xa:

| | Process Erlang | Goroutine |
|---|---|---|
| Bộ nhớ | Riêng từng process | Chung, phải tự khóa |
| Hộp thư | Có sẵn mỗi process, không thấy tài liệu đặt trần | Channel do bạn tạo, sức chứa cố định |
| Khi một đơn vị lỗi | Tín hiệu tới bên link, có thể khởi động lại | `panic` không được `recover` làm sập cả chương trình |

Hộp thư không trần là con dao hai lưỡi. Người gửi không bị chặn, nhưng bên nhận chậm thì hàng cứ dài và ăn bộ nhớ. Trong Go, bạn nên chọn sức chứa và quyết định làm gì khi đầy.

:::key
Kết nối đang chờ thì rẻ. Cái đắt là việc mỗi tin, hàng đợi phình, và số bộ phận mà một đội nhỏ phải trông.
:::

# lam-theo

## Mỗi kết nối một hộp thư có trần

Mỗi kết nối phòng chờ có một channel và một goroutine ghi ra mạng. Người phát chỉ bỏ tin vào hộp, không bao giờ đứng chờ.

:::walk go hub.go
package hub

import "sync"

type Client struct {
	box chan string
}

type Hub struct {
	mu      sync.Mutex
	clients map[*Client]bool
}

func (h *Hub) Publish(msg string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		select {
		case c.box <- msg:
		default: // hộp đầy
			delete(h.clients, c)
			close(c.box)
		}
	}
}
---
5-7 | Hộp thư là channel có đệm. Sức chứa được chọn lúc tạo client.
16 | Khóa để không ai thêm, bớt client giữa lúc phát. Việc trong khóa không chạm mạng nên rất ngắn.
19-23 | `select` có `default` nghĩa là gửi không chờ. Hộp đầy thì ngắt client đó. Goroutine ghi thấy channel đóng và đóng kết nối. Điện thoại sẽ nối lại và tải lại danh sách.
:::

Ngắt client chậm hợp với phòng chờ, vì tải lại là đủ. Với tin nhắn chat thì không được vứt. Tin phải nằm ở nơi bền, rồi gửi lại sau.

## Mấy máy là đủ?

Công thức ước lượng: lấy đỉnh chia cho **sức dùng được** của một máy, làm tròn lên, rồi cộng máy dự phòng. Sức dùng được là sức đo được nhân với tỉ lệ bạn chấp nhận chạy. Tính riêng theo kết nối và theo tin mỗi giây, lấy số lớn hơn.

Ví dụ: đỉnh 90.000 kết nối, mỗi máy đo được 40.000, chỉ dùng 60%. Mỗi máy dùng được 24.000, cần 4 máy, thêm 1 dự phòng là 5.

:::parsons go
prompt: Xếp thân hàm tính số máy cần cho một loại tải. `peak` là đỉnh, `per` là sức một máy, `pct` là phần trăm được dùng.
usable := per * pct / 100
n := peak / usable
if peak%usable != 0 {
	n++
}
n += spare
return n
:::

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
MONSPORT ít bộ phận theo cách của nó. Mỗi instance API mở **một** kết nối `LISTEN` tới PostgreSQL, rồi phát lại cho mọi client SSE đang nối vào nó:

```ts
client.on('notification', (msg) => {
  if (msg.channel === 'lobby' && msg.payload) {
    this.events.next({ type: 'match', data: { id: msg.payload } });
  }
});
```

Tin chỉ mang id của trận. Không có broker riêng phải vận hành. Service có trần số luồng mở, và trả chỗ lại khi một luồng đóng. Đây là quy mô rất khác WhatsApp, nên đừng suy ra con số nào từ đó.
:::

:::pitfall Đếm kết nối mà quên đếm việc
1 triệu kết nối im khác xa 1 triệu kết nối mỗi giây gửi một tin. Hãy đo cả bộ nhớ mỗi kết nối, tin mỗi giây, và cả đợt mọi người nối lại cùng lúc.
:::

:::pitfall Chạy sát trần
Nếu 4 máy đang ở 95% và một máy chết, ba máy còn lại phải gánh khoảng 127%. Chúng sẽ đổ theo. Chừa dư trước, không phải sau sự cố.
:::

## Khi nào không làm theo

- Đội bạn chưa biết Erlang: học một nền tảng mới để giữ 1.000 kết nối là lỗ. Go hay Node hiện có là đủ.
- Tải nhỏ: polling mỗi vài giây có thể chấp nhận được và dễ vận hành hơn.
- Đừng vá kernel hay runtime khi chưa đo được nút thắt ở đó.
- Đừng lấy "32 kỹ sư" làm chỉ tiêu tuyển người. Sản phẩm của bạn có thể cần đặt cọc, hoàn tiền, hỗ trợ chủ sân, là những việc nhắn tin không có.
