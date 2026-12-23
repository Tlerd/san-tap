# doan

## Một cú bấm, ba giây, không ai biết kẹt ở đâu

Ví dụ: 19:00 thứ sáu, khách bấm "Đặt sân" và vòng xoay quay 3 giây. Một người bảo "mạng yếu". Người khác bảo "server yếu". Người thứ ba bảo "database". Cả ba đều đoán.

Muốn biết, bạn phải đi theo yêu cầu đó qua từng chặng.

:::predict
q: Server nhận 60 yêu cầu đặt sân cùng lúc. App chỉ mở tối đa 6 kết nối database, mỗi yêu cầu dùng kết nối 100 ms. CPU rảnh 90%. Yêu cầu cuối cùng chậm chủ yếu vì đâu?
- CPU không đủ nhân
- Card mạng không nhận kịp 60 yêu cầu
* Đứng chờ tới lượt dùng một kết nối database
why: 60 yêu cầu chia 6 kết nối là 10 lượt, mỗi lượt 100 ms. Yêu cầu cuối chờ khoảng 900 ms **trước khi** database làm gì cho nó.
:::

:::scene request-journey
Ở tab "Từng bước", đi qua từng chặng: điện thoại, router, nhà mạng, datacenter, server, database. Sang tab "Thử thay đổi", bấm "Gửi request", đổi "Nơi đặt server" rồi gửi lại. Để ý chặng nào dài ra.
:::

# hieu

## Cả hành trình như một đường tiếp sức

Hãy nghĩ tới một đường chạy tiếp sức từ khách tới sổ đặt sân rồi quay lại. Mỗi người chỉ cầm gậy một đoạn. Cả đội chậm bằng tổng các đoạn, cộng thời gian đứng chờ trao gậy. Phép so sánh hỏng ở chỗ: ở đây nhiều chiếc gậy chạy cùng lúc và tranh nhau làn.

| # | Chặng | Phần cứng chính | Phần mềm làm gì |
|---|---|---|---|
| 1 | Chạm màn hình | Lớp cảm ứng, CPU điện thoại | Hệ điều hành tạo sự kiện chạm |
| 2 | Xử lý trong app | CPU, RAM điện thoại | Code JavaScript tạo request |
| 3 | Lên mạng | Chip sóng, ăng ten | Hệ điều hành cắt thành gói |
| 4 | Đường đi | Router, cáp, trạm phát | Chuyển gói theo địa chỉ IP |
| 5 | Vào server | Card mạng, RAM | Kernel ghép gói thành dòng byte |
| 6 | App xử lý | CPU, RAM server | Kiểm tra, gọi database |
| 7 | Database | RAM, SSD | Khóa, ghi, `fsync` nhật ký |
| 8 | Về và vẽ | Sóng, CPU, GPU | Giải mã trả lời, vẽ lại màn hình |

## Trên điện thoại

Điện thoại cũng là một máy tính đầy đủ: CPU nhiều nhân, RAM, bộ nhớ flash, chip sóng, và **GPU** (bộ xử lý đồ họa, chuyên vẽ hình). Nhiều phần nằm chung một con chip.

Ngón tay làm lớp cảm ứng đổi tín hiệu. Hệ điều hành nhận ra "chạm ở điểm này" và đưa sự kiện cho app.

Trong một app **React Native**, có hai luồng chính cần biết:

- **UI thread**: luồng duy nhất được đụng vào các view của hệ điều hành.
- **JavaScript thread**: nơi code React của bạn thường chạy, trên bộ máy **Hermes**.

`onPress` chạy trên luồng JavaScript. Nó đổi state thành "đang gửi" rồi gọi `fetch`. React tính lại cây giao diện, tính bố cục, rồi **mount**: tạo hay sửa các **native view**, tức nút và chữ thật của Android hoặc iOS. GPU giúp tô chúng thành điểm ảnh. Màn hình 60 Hz làm mới mỗi 16,7 ms. Luồng nào bận quá mức đó thì bạn thấy giật.

Lưu ý: thư mục `apps/mobile` của MONSPORT hiện là app **web** dùng React và Vite, chạy trong trình duyệt. Ở đó trình duyệt chạy JavaScript và vẽ màn hình.

## Đường đi

Trình duyệt hoặc hệ điều hành lo DNS, TCP và TLS như bài Mạng. Dữ liệu được cắt thành gói, rồi chip sóng phát đi.

- Qua **Wi-Fi**, gói tới router trong nhà. Router thường làm **NAT**: đổi địa chỉ nội bộ thành một địa chỉ công khai chung.
- Qua **4G/5G**, gói tới trạm phát. Sóng rảnh lâu thì ngủ để tiết kiệm pin, và đánh thức nó tốn thêm thời gian.

Sau đó gói đi qua nhiều router và cáp tới datacenter. **Datacenter** là tòa nhà chứa rất nhiều server.

## Trên server

1. Card mạng nhận gói và chép thẳng vào RAM, không bắt CPU chép từng byte (gọi là **DMA**).
2. Card phát **interrupt** (ngắt): tín hiệu làm CPU tạm dừng việc đang làm để xử lý. Khi gói tới dồn dập, Linux tắt bớt ngắt và tự đi gom gói theo đợt.
3. Kernel kiểm tra gói, xếp đúng thứ tự, đặt byte vào bộ đệm của **socket**.
4. Kernel đánh thức process đang chờ. Server Go đánh thức một goroutine. MONSPORT dùng Node.js, nên event loop gọi hàm xử lý.
5. App đọc HTTP, kiểm tra phiên đăng nhập và dữ liệu, rồi hỏi database.

Database thường chạy trên **máy khác**, nên câu SQL lại đi qua mạng. App giữ sẵn một nhóm kết nối gọi là **connection pool**. Hết kết nối rảnh thì request đứng chờ.

Database tìm dữ liệu trong RAM trước, không có mới đọc SSD. Đặt sân là lệnh ghi: khóa dòng của sân, chèn booking, ghi WAL, `fsync`, rồi mới báo commit.

Câu trả lời đi ngược lại: app, kernel, card mạng, đường mạng, điện thoại, và một lần vẽ lại.

## Cùng code, laptop và cloud

| | Chạy trên laptop | Chạy trên cloud |
|---|---|---|
| Client tới app | `localhost`, không ra card mạng | Qua Internet, có TLS |
| App tới database | Cùng máy | Máy khác |
| Số bản app | 1 | Có thể nhiều, bật tắt theo tải |
| Đĩa của app | File còn sau khi tắt app | Thường mất khi instance bị thay |

Vì thế code nhanh trên laptop vẫn có thể chậm trên cloud. Mỗi câu SQL thêm một lượt mạng. 30 câu nối tiếp nhau là 30 lượt.

:::scene computer-anatomy
Đi qua các bước tới "Ra card mạng". Ở mỗi bước, gắn nó với một hàng trong bảng tám chặng ở trên.
:::

## Một ví dụ cộng từng chặng

Các số dưới đây là ví dụ, để tập đọc, không phải số đo. Kết nối đã mở sẵn.

| Chặng | ms |
|---|---|
| Chạm, chạy `onPress`, tạo request | 10 |
| Đánh thức sóng và đi tới server | 80 |
| Kernel và app đọc, kiểm tra | 5 |
| Chờ kết nối database | 900 |
| Database khóa, ghi, `fsync` | 100 |
| Trả lời đi về | 40 |
| Vẽ lại màn hình | 20 |
| Tổng | 1155 |

Một hàng chiếm gần 80% tổng. Sửa sáu hàng còn lại giỏi đến đâu cũng chỉ bớt được phần nhỏ.

:::key
Thời gian của một request là **tổng các chặng cộng thời gian chờ**. Đo từng chặng trước, rồi mới sửa chặng lớn nhất.
:::

# lam-theo

## Đo phần việc bên trong server

:::walk go timing.go
func Timed(name string, step func() error) error {
	start := time.Now()
	err := step()
	log.Printf("chặng=%s mất=%s lỗi=%v", name, time.Since(start), err)
	return err
}

func handle(ctx context.Context, db *sql.DB) error {
	var conn *sql.Conn
	if err := Timed("chờ pool", func() (err error) {
		conn, err = db.Conn(ctx)
		return err
	}); err != nil {
		return err
	}
	defer conn.Close()
	return Timed("database", func() error { return book(ctx, conn) })
}
---
1-6 | Bọc một chặng: ghi giờ trước, chạy, rồi ghi thời lượng.
10-15 | `db.Conn` lấy một kết nối từ pool. Đo **riêng** nó để thấy thời gian xếp hàng.
16 | `Close` ở đây trả kết nối về pool, không đóng hẳn.
17 | Đo riêng thời gian database làm việc.
:::

Nếu "chờ pool" là 900 ms còn "database" là 100 ms, thì vấn đề trước mắt là hàng đợi. Thêm index chỉ giúp khi nó rút ngắn thời gian mỗi lần giữ kết nối.

:::parsons go
prompt: Xếp các chặng phía server, từ lúc gói tới đến lúc trả lời rời đi.
card mạng chép gói vào RAM và phát ngắt
kernel ghép gói thành dòng byte trong socket
app đọc request và kiểm tra dữ liệu
lấy một kết nối database từ pool
database ghi WAL, fsync rồi commit
app ghi câu trả lời vào socket
:::

:::monsport apps/api/src/modules/bookings/bookings.controller.ts
Đây là chỗ yêu cầu đặt sân bước vào code của MONSPORT:

```ts
@Post()
@Roles('USER')
create(@Req() req: AuthedRequest, @Body() body: unknown): Promise<BookingView> {
  const input = CreateBookingRequest.safeParse(body);
  if (!input.success) throw new BadRequestException('Dữ liệu đặt sân không hợp lệ');
  return this.bookings.request(req.user.id, input.data);
}
```

Trước hàm này, `SessionGuard` đã kiểm tra đăng nhập. Sau đó service kiểm tra giờ, rồi ghi trong một transaction có khóa sân. Trong `prisma.service.ts`, pool có tối đa **6** kết nối, và transaction chờ tối đa 10 giây để bắt đầu. Tài liệu deploy đặt tối đa 2 instance, nên phần NestJS mở tối đa khoảng 12 kết nối.
:::

:::pitfall Tăng pool thật lớn để hết chờ
Database cũng có trần CPU, RAM và số kết nối. Đẩy hàng đợi từ app vào database không làm việc ít đi. Hãy rút ngắn mỗi lần giữ kết nối trước.
:::

:::pitfall Đo ở server rồi kết luận người dùng thấy nhanh
Log server không thấy DNS, sóng di động, đường truyền hay thời gian vẽ. Đo cả ở phía client.
:::

## Khi nào không cần đi từng chặng

Nếu người dùng thấy nhanh và không có lỗi, đừng tối ưu theo cảm giác. Phân tích từng chặng đáng làm khi có triệu chứng: chậm, quá hạn, hoặc chi phí tăng.
