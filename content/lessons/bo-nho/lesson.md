# doan

## Báo cáo cuối tháng làm sập cả trang đặt sân

Ví dụ: app đặt sân chạy trên một máy có 512 MB bộ nhớ. Chủ sân bấm "Xuất báo cáo cả năm". Code đọc 400.000 lượt đặt, mỗi lượt cỡ 2 KB khi thành object, vào một danh sách. Riêng danh sách đó đã cần khoảng 800 MB.

Server biến mất giữa chừng. Người đang bấm "Đặt sân" cũng nhận lỗi, dù họ không liên quan gì tới báo cáo.

:::predict
q: Vì sao người đang đặt sân cũng bị lỗi?
- Database khóa mọi bảng khi có người đọc nhiều dòng
- CPU bận đọc nên không nhận được request mới
* Cả process bị hệ thống tắt vì dùng quá bộ nhớ, mọi request đang dở đều mất theo
why: Bộ nhớ là của **cả process**. Khi process vượt giới hạn, nó bị tắt nguyên cái. Mọi request nó đang giữ biến mất cùng lúc.
:::

Các tầng bộ nhớ chênh nhau bao nhiêu? Hãy đoán rồi mở đáp án.

:::sim latency-ladder
Kéo thanh đoán rồi bấm "Mở đáp án". Sau đó ghép một request bằng nút cộng trừ. Tìm xem bậc nào chiếm nhiều thời gian nhất. Số trong mô hình là số ví dụ.
:::

# hieu

## Vì sao có nhiều tầng

Bộ nhớ nhanh thì đắt và nhỏ. Bộ nhớ lớn thì rẻ và chậm. Máy tính xếp chúng thành tầng. Hãy nghĩ tới quầy lễ tân ở sân: tờ giấy đang cầm, túi áo, tủ sau lưng, rồi kho ở tòa bên. Phép so sánh hỏng ở chỗ: người lễ tân tự chọn thứ bỏ vào túi, còn cache do phần cứng tự quản, code không ra lệnh trực tiếp.

| Tầng | Ví dụ ở quầy | Cỡ độ trễ | Mất điện thì |
|---|---|---|---|
| Thanh ghi | Đang cầm trên tay | dưới 1 ns | mất |
| Cache L1 | Túi áo | khoảng 0,5 ns | mất |
| Cache L2 | Ngăn bàn | khoảng 7 ns | mất |
| RAM | Tủ sau lưng | khoảng 100 ns | mất |
| SSD (đọc ngẫu nhiên 4 KB) | Kho tòa bên | khoảng 150.000 ns | còn |

Các con số lấy từ bảng cỡ độ lớn khoảng năm 2012. Máy của bạn sẽ khác. Điều cần nhớ là **tỷ lệ**: RAM chậm hơn L1 cỡ hàng trăm lần, SSD chậm hơn RAM cỡ hàng nghìn lần.

**Địa chỉ** là số thứ tự của một byte trong bộ nhớ. **Byte** là 8 bit, đủ chứa một ký tự không dấu. **RAM** giữ code và dữ liệu của mọi chương trình đang chạy. **SSD** giữ file, kể cả khi tắt máy.

## Cache line: không ai mang về một số lẻ

Khi nhân cần một số trong RAM, phần cứng không chỉ lấy số đó. Nó lấy cả một khối liền nhau, gọi là **cache line**, thường dài 64 byte trên chip x86. Một số `int64` dài 8 byte, nên một line chứa 8 số.

- Dữ liệu đã có trong cache gọi là **cache hit** (trúng).
- Chưa có, phải xuống tầng dưới, gọi là **cache miss** (trượt).

Vì thế cách bạn **đi qua** dữ liệu quan trọng. Đọc lần lượt `a[0]`, `a[1]`, `a[2]`: trượt một lần, rồi trúng bảy lần. Nhảy xa mỗi lần: gần như lần nào cũng trượt. Thói quen dùng lại dữ liệu gần nhau gọi là **locality** (tính cục bộ):

- **Gần về không gian**: đọc phần tử cạnh phần tử vừa đọc.
- **Gần về thời gian**: đọc lại thứ vừa đọc.

Cache nhỏ, nên khi đầy nó phải bỏ bớt line cũ. Một chính sách dễ hiểu là **LRU**: bỏ line lâu nhất chưa được dùng. Chip thật dùng biến thể gần giống.

:::scene memory-tower
Mở tab "Thử thay đổi". Chọn "Tuần tự hay ngẫu nhiên" rồi cho chạy cả hai thứ tự. So số "Trúng cache" và "Trượt ra RAM". Sau đó chọn "Đọc ở từng tầng" và thử tầng SSD.
:::

## Stack và heap: hai chỗ đặt biến trong RAM

Cả hai đều nằm trong RAM. Chúng khác nhau ở cách cấp và cách dọn.

**Stack** (ngăn xếp) là của riêng từng goroutine. Mỗi lần gọi hàm, một **frame** (khung) được đặt lên đỉnh, chứa tham số và biến cục bộ. Hàm trả về thì frame bị gỡ ngay. Cấp và dọn chỉ là dời một con trỏ, nên rất rẻ. Goroutine mới bắt đầu với stack 2 KB và stack tự lớn lên khi cần.

**Heap** là vùng chung cho những giá trị phải sống lâu hơn hàm tạo ra chúng.

**Con trỏ** (pointer) là một biến giữ **địa chỉ** của biến khác. `&b` lấy địa chỉ của `b`. `*p` đi tới địa chỉ đó.

Compiler Go tự quyết định đặt biến ở đâu, gọi là **escape analysis** (phân tích thoát). Nếu địa chỉ của `b` còn được dùng sau khi hàm trả về, `b` "thoát" lên heap. Xem quyết định đó bằng `go build -gcflags=-m`.

:::sim stack-heap
Chọn "Trả về giá trị" và bấm Bước tới hết. Đổi sang "Trả về con trỏ" rồi làm lại. Đếm số ô trên heap ở mỗi cách.
:::

## GC: người dọn heap

Stack tự dọn. Heap thì không, vì không ai biết trước một giá trị còn được dùng tới bao giờ. Go có **GC** (garbage collector, bộ dọn rác). Nó đi từ các biến đang sống, đánh dấu mọi thứ còn với tới được, rồi thu hồi phần còn lại.

Hệ quả quan trọng:

- GC **không** thu hồi thứ bạn vẫn còn giữ. Một map toàn cục cứ thêm khóa mà không xóa sẽ lớn mãi.
- Cấp phát nhiều thì GC làm nhiều việc, tốn CPU.
- `GOMEMLIMIT` đặt một giới hạn mềm để GC dọn gắt hơn khi gần chạm trần.

## Hết bộ nhớ: OOM

**OOM** (out of memory) là hết bộ nhớ. Trên Linux, kernel có thể chọn một process và tắt nó, gọi là **OOM killer**. **Kernel** là phần lõi của hệ điều hành, quản CPU, bộ nhớ và thiết bị. Trên Cloud Run (dịch vụ chạy container của Google), instance vượt giới hạn bộ nhớ sẽ bị tắt.

Process bị tắt kiểu này không kịp chạy code dọn dẹp. Request đang dở trả lỗi. Bạn không bắt được bằng `if err != nil`.

## Một lượt đặt sân dùng bộ nhớ ra sao

| Dữ liệu | Thường nằm ở đâu | Khi nào được dọn |
|---|---|---|
| Giờ bắt đầu, giờ kết thúc đã đọc | Thanh ghi hoặc stack | Hàm trả về |
| Body JSON, object `Booking` còn chuyển tiếp | Heap | GC, sau khi không còn ai giữ |
| Bộ đệm của kết nối mạng | RAM của kernel và process | Đọc xong hoặc đóng kết nối |
| Trang database của sân đó | Cache của database trong RAM | Database tự thay khi cần chỗ |
| Booking đã commit | SSD | Chỉ khi bị xóa |

Cột giữa là "thường", không phải luật. Compiler quyết định stack hay heap theo từng chương trình.

:::key
RAM nhanh hơn SSD cỡ nghìn lần, nhưng có trần. Đừng kéo cả bảng vào bộ nhớ. Đọc theo từng phần, và để database làm phép cộng.
:::

# lam-theo

## Tính doanh thu mà không nạp hết

:::walk go revenue.go
type Page func(afterID int) ([]Booking, error)

func Revenue(next Page) (int, error) {
	total, last := 0, 0
	for {
		rows, err := next(last)
		if err != nil {
			return 0, err
		}
		if len(rows) == 0 {
			return total, nil
		}
		for _, b := range rows {
			total += b.Price
			last = b.ID
		}
	}
}
---
1 | `next` trả một trang nhỏ, gồm các dòng có ID lớn hơn `afterID`, xếp theo ID.
4 | Chỉ giữ hai số sống suốt: tổng và ID cuối.
6-9 | Lấy trang kế. Trang cũ không còn ai trỏ tới, nên GC thu hồi được.
10-12 | Trang rỗng nghĩa là hết dữ liệu.
13-16 | Cộng tiền rồi nhớ ID cuối để hỏi tiếp.
:::

Bộ nhớ lúc này phụ thuộc **cỡ trang**, không phụ thuộc số dòng. Nếu chỉ cần tổng, còn tốt hơn: `SELECT SUM(price) FROM booking` để database cộng và trả một số.

:::parsons go
prompt: Xếp các dòng của vòng đọc theo trang.
for {
rows, err := next(last)
if err != nil { return 0, err }
if len(rows) == 0 { return total, nil }
for _, b := range rows { total += b.Price; last = b.ID }
}
:::

:::monsport docs/en/van-hanh/2026/10/2026-10-17-deploy-gcp.md
MONSPORT được deploy lên Cloud Run với giới hạn bộ nhớ rõ ràng:

```powershell
gcloud run deploy monsport --source . --region=$Region --memory=512Mi --max-instances=2 --concurrency=60
```

Lệnh trên đã lược bớt vài cờ. Mỗi instance có 512 MiB cho tất cả: code, thư viện, và mọi request đang chạy. Tối đa 60 request cùng lúc chia nhau chỗ đó. Riêng một lần băm argon2 với mặc định đã dùng 19 MiB, nên nhiều lần đăng nhập cùng lúc là thứ cần để ý.
:::

:::pitfall Cắt một slice nhỏ từ mảng lớn rồi giữ mãi
`small := big[:10]` vẫn trỏ vào mảng của `big`. Cả mảng lớn không được thu hồi. Nếu cần giữ lâu, chép ra: `small := slices.Clone(big[:10])`.
:::

:::pitfall Tăng bộ nhớ thay vì sửa cách đọc
Gấp đôi RAM chỉ hoãn lỗi tới khi dữ liệu gấp đôi. Đọc theo trang thì không phụ thuộc số dòng.
:::

## Khi nào không cần tối ưu bộ nhớ

Danh sách vài trăm sân thì cứ nạp hết, code đơn giản hơn. Cũng đừng đổi mọi chỗ sang con trỏ để "khỏi chép". Con trỏ có thể đẩy giá trị lên heap và tạo thêm việc cho GC. Đo bằng `go test -bench . -benchmem` rồi mới sửa.
