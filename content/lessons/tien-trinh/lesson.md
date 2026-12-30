# doan

## 300 người cùng chờ một database chậm

Ví dụ: tối thứ sáu, database trả lời chậm, mỗi câu hỏi mất 2 giây. Trong lúc đó có 300 request "xem sân trống" đang dở. Một đồng nghiệp bảo: "Máy mình chỉ có 4 nhân, nên chỉ làm được 4 request một lúc. 296 cái kia chờ."

:::predict
q: Server viết bằng Go, mỗi request một goroutine. 300 request đang chờ database. Một request không cần database (ví dụ kiểm tra server còn sống) tới. Nó ra sao?
- Phải xếp sau 300 request kia
- Bị từ chối vì hết goroutine
* Được xử lý ngay, vì goroutine đang chờ không chiếm nhân
why: Goroutine chờ mạng được cất sang một bên. Thread và nhân quay sang chạy việc khác. Bài này giải thích ai "cất" và cất vào đâu.
:::

:::sim goroutine-scheduler
Đặt 8 goroutine, 4 P, rồi kéo "Phần thời gian chờ IO" từ 0% lên 80%. Chạy từng nhịp và xem hàng đợi. Sau đó đặt P bằng 1 và quan sát.
:::

# hieu

## Process: một phòng khóa riêng

Hãy nghĩ tới một cụm sân. Mỗi câu lạc bộ thuê một văn phòng riêng có khóa. Trong văn phòng có vài nhân viên dùng chung bàn và sổ. Phép so sánh hỏng ở chỗ: nhân viên thật biết nhìn nhau để khỏi ghi đè. Thread thì không, bạn phải tự khóa.

**Process** (tiến trình) là một chương trình đang chạy. Nó có vùng nhớ riêng. Process này không đọc được biến của process kia. Địa chỉ trong mỗi process là **địa chỉ ảo**: hệ điều hành và phần cứng đổi nó sang chỗ thật trong RAM. Nhờ vậy, app đặt sân bị lỗi không sửa được dữ liệu trong bộ nhớ của PostgreSQL.

Hai process muốn nói chuyện thì phải đi qua hệ điều hành, thường là qua mạng hoặc file. Đổi lại sự an toàn đó là chi phí.

## Thread: nhân viên trong cùng văn phòng

**Thread** (luồng) là một dòng lệnh đang chạy bên trong process. Một process có ít nhất một thread. Các thread **chung bộ nhớ** và chung file đang mở. Mỗi thread có stack riêng và con trỏ lệnh riêng.

Hệ điều hành quyết định thread nào được chạy trên nhân nào. Số thread thường nhiều hơn số nhân, nên phải thay phiên. Đổi nhân từ thread này sang thread khác gọi là **context switch** (chuyển ngữ cảnh). Hệ điều hành cất thanh ghi và PC của thread cũ, rồi nạp của thread mới. Việc đó tốn thời gian, và cache cũng nguội đi.

## Goroutine: phiếu việc nhỏ do Go tự chia

**Goroutine** là một dòng việc do **Go runtime** quản, không phải hệ điều hành. Viết `go handle(req)` là tạo một cái. Stack ban đầu chỉ khoảng 2 KB và tự lớn khi cần. Vì vậy có thể có hàng chục nghìn goroutine.

Go chạy **M:N**: rất nhiều goroutine trên ít thread. Runtime dùng ba khái niệm:

| Chữ | Là gì | Ví dụ ở cụm sân |
|---|---|---|
| **G** | Một goroutine | Một phiếu việc |
| **M** | Một thread của hệ điều hành | Một nhân viên |
| **P** | Quyền chạy code Go, số lượng bằng `GOMAXPROCS` | Một cái bàn làm việc |

Một nhân viên phải ngồi vào bàn mới làm được phiếu. Mỗi bàn có hàng phiếu chờ riêng. Bàn nào hết phiếu thì "trộm" bớt phiếu của bàn khác.

## Chờ IO: chỗ goroutine tỏa sáng

**IO** (input/output, vào ra) là đọc ghi đĩa, mạng. CPU rất nhanh so với chúng. **Blocking IO** nghĩa là lời gọi chưa trả về cho tới khi có dữ liệu.

Khi một goroutine đọc từ kết nối mạng mà chưa có dữ liệu:

1. Runtime đánh dấu goroutine đó là đang chờ và gỡ nó khỏi thread.
2. Thread lấy goroutine khác trong hàng ra chạy.
3. Runtime hỏi hệ điều hành "kết nối nào đã có dữ liệu" qua bộ phận gọi là **netpoller**.
4. Dữ liệu tới, goroutine được đưa lại vào hàng.

Bạn viết code như thể đang đứng chờ, còn runtime không để thread đứng chờ. Với vài loại lời gọi khác, như đọc file trên đĩa, thread bị kẹt thật. Khi đó runtime giao P cho thread khác để việc không dừng.

Node.js đi đường khác: code JavaScript của bạn chạy trên **một** luồng chính, với một **event loop** (vòng lặp sự kiện). Chờ IO thì đăng ký hàm chạy sau, và viết `await`. Một phép tính dài trên luồng chính chặn mọi request.

:::scene process-threads {"cores":2,"mode":"block"}
Chạy khi thread đứng chờ, rồi đổi sang Nhả thread và so số nhịp.
:::

## File descriptor và cổng

Mở file hay mở kết nối, process nhận một số nhỏ gọi là **file descriptor** (Windows gọi là handle). Mọi lần đọc ghi sau đó dùng số này. **Socket** là đầu nối mạng, và cũng dùng số như vậy. Quên đóng thì số cứ tăng tới giới hạn, rồi lỗi `too many open files`.

Một máy chạy nhiều process cùng dùng mạng. **Cổng** (port) là số từ 0 tới 65535 để biết gói tin thuộc ai. Server xin cổng bằng thao tác **bind**, rồi **listen** (lắng nghe). Hai process cùng nghe một địa chỉ và cổng thường không được. Lỗi là `address already in use`.

Theo một request đặt sân: gói tới cổng 8080, kernel thấy process nào đang nghe cổng đó, rồi Go tạo một goroutine cho kết nối. Goroutine đọc request, gọi database qua một socket khác, chờ, rồi ghi trả lời.

## Đời của một goroutine đặt sân

1. **Sinh ra**: server nhận kết nối mới và chạy `go` để phục vụ nó.
2. **Đang chạy**: một thread giữ P, đọc request và kiểm tra giờ.
3. **Đang chờ**: nó gửi SQL qua socket. Chưa có trả lời nên nó rời thread.
4. **Sẵn sàng**: netpoller báo có dữ liệu, nó vào hàng đợi của một P.
5. **Chạy tiếp**: có thể trên thread khác lúc trước. Stack đi theo nó.
6. **Kết thúc**: hàm trả về, stack được thu lại.

Bạn chỉ viết các dòng code tuần tự. Sáu trạng thái này do runtime lo. Vì một goroutine có thể đổi thread, đừng giả định nó ở yên một chỗ.

Một goroutine chạy vòng tính rất lâu cũng không giữ bàn mãi. Runtime có thể tạm ngắt nó để goroutine khác được chạy.

:::key
Process cách ly bộ nhớ. Thread chung bộ nhớ. Goroutine là thread nhẹ do Go tự xếp, nên chờ IO rất rẻ. Chung bộ nhớ thì phải khóa.
:::

# lam-theo

## Hỏi nhiều sân cùng lúc

:::walk go fanout.go
func Check(courts []int, ask func(int) bool) []bool {
	results := make([]bool, len(courts))
	var wg sync.WaitGroup
	for i, c := range courts {
		wg.Add(1)
		go func() {
			defer wg.Done()
			results[i] = ask(c)
		}()
	}
	wg.Wait()
	return results
}
---
2 | Tạo sẵn một ô cho mỗi sân, để mỗi goroutine ghi vào ô riêng.
3 | `WaitGroup` là bộ đếm việc chưa xong.
5-9 | Tăng bộ đếm **trước** khi `go`. `Done` giảm nó khi goroutine kết thúc.
8 | Mỗi goroutine chỉ ghi ô `i` của mình, nên không tranh nhau và giữ đúng thứ tự.
11 | Chờ đủ mới trả về. Thiếu dòng này, hàm trả về khi việc còn dở.
:::

Ba sân, mỗi lần hỏi 100 ms (ví dụ): hỏi lần lượt mất 300 ms, hỏi song song mất khoảng 100 ms. Đoạn này chưa giới hạn số goroutine. Đó là việc của bài tập.

:::parsons go
prompt: Xếp các dòng để hỏi một sân trong goroutine, chờ xong rồi in.
var wg sync.WaitGroup
wg.Add(1)
go func() {
	defer wg.Done()
	free = ask(3)
}()
wg.Wait()
fmt.Println(free)
:::

:::monsport apps/api/src/rust-proxy.ts
Một phần API của MONSPORT được viết lại bằng Rust. Server NestJS khởi động nó thành **process con**:

```ts
const child = spawn(bin, options.args ?? [], { stdio: 'inherit', env: process.env });
```

Hai process, hai vùng nhớ riêng. Chúng nói chuyện bằng HTTP qua `127.0.0.1:3001`, địa chỉ chỉ dùng trong chính máy đó. NestJS chuyển tiếp các đường dẫn được cấu hình sang cổng này. Nếu process con thoát ngoài ý muốn, process cha cũng thoát, để nền tảng khởi động lại cả hai.
:::

:::pitfall Nhiều goroutine cùng ghi một map
Map của Go không an toàn khi ghi song song. Runtime có thể dừng cả process với `fatal error: concurrent map writes`. Dùng `sync.Mutex`, hoặc cho mỗi goroutine một ô riêng.
:::

:::pitfall Mở goroutine không giới hạn
Goroutine rẻ nhưng thứ nó dùng thì không. 10.000 goroutine cùng hỏi database sẽ xếp hàng ở số kết nối, tốn bộ nhớ và dễ quá hạn. Hãy giới hạn.
:::

## Khi nào không cần chạy song song

Việc nhỏ, hoặc việc sau cần kết quả việc trước, thì chạy lần lượt. Code đơn giản hơn và ít lỗi hơn. Với việc nặng CPU, số goroutine chạy vượt số nhân không làm nhanh thêm.
