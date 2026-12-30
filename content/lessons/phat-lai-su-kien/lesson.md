# doan

## Chạy lại để sửa lỗi, doanh thu nhảy lên 400 tỷ

Sự kiện `BookingPaid` có trường `amount`. Lúc đầu nó tính bằng **đồng**: sân 200.000 ghi `200000`. Sau đó đội thanh toán đổi sang **nghìn đồng**: cũng sân đó ghi `200`. Tên và kiểu số nguyên giữ nguyên.

Code thống kê được sửa để nhân 1.000 và deploy cùng ngày. Số liệu mới vẫn đúng.

Một tháng sau, có một lỗi khác. Đội xóa bảng doanh thu và đọc lại log từ đầu. Trong log có 2.000 sự kiện kiểu cũ và 500 kiểu mới (số ví dụ).

Doanh thu đúng là 500 triệu. Bảng mới báo hơn 400 tỷ.

:::predict
q: CI có kiểm tra cấu trúc sự kiện trước khi merge. Vì sao nó không chặn thay đổi này?
- Vì CI chỉ kiểm tra khi topic được tạo, không kiểm tra về sau
* Vì tên trường và kiểu dữ liệu không đổi, chỉ ý nghĩa đổi
- Vì công cụ kiểm tra bỏ qua mọi trường có kiểu số nguyên
- Vì consumer và producer deploy cùng ngày nên CI được miễn
why: Công cụ so **cấu trúc**: tên, kiểu, bắt buộc hay không. Nó không đọc được đơn vị. Code mới nhân 1.000 cả 2.000 sự kiện cũ, mỗi cái thành 200 triệu.
:::

:::sim partition-log
Coi message độc là một sự kiện có cấu trúc mới mà code cũ không đọc được. Để "Thử lại tại chỗ", bấm "Gửi một message độc" rồi "Chạy": xem lag của partition đó, và của partition khác cùng consumer nếu có. Bấm "Làm lại", đổi sang "Chuyển DLQ" và thử lại.
:::

# hieu

## Tương thích hay phá vỡ

Bên gửi thường không biết hết ai đang đọc. Vì vậy, thay đổi phải được máy kiểm tra trước khi merge, không chỉ báo trong nhóm chat. **Schema** là mô tả các trường và kiểu của sự kiện. Có hai câu hỏi:

- **Tương thích lùi** (backward): code mới đọc được tin cũ không?
- **Tương thích tiến** (forward): code cũ đọc được tin mới không?

| Thay đổi | Code mới đọc tin cũ | Code cũ đọc tin mới |
|---|---|---|
| Thêm trường có giá trị mặc định | được | được |
| Thêm trường bắt buộc | hỏng | được |
| Xóa trường không có mặc định | được | hỏng |
| Đổi chuỗi thành object | hỏng | hỏng |

Bảng này theo cách các định dạng kiểu Avro xử lý. JSON viết tay không tự đảm bảo gì: code của bạn quyết định.

Schema Registry của Confluent mặc định kiểm tra `BACKWARD` và chỉ so với bản **gần nhất**. Khi log còn giữ nhiều phiên bản và bạn sẽ đọc lại, hãy chọn bản `TRANSITIVE`: so với **mọi** bản trước. Với tương thích lùi, nâng consumer trước rồi mới nâng producer.

Với Protocol Buffers, không bao giờ dùng lại số của trường đã xóa. Hãy ghi nó vào `reserved`.

## Cùng tên, nghĩa mới là thay đổi phá vỡ

Không công cụ nào thấy nghĩa. Vì vậy có luật cho người: **đừng đổi nghĩa của một trường**. Hãy thêm tên mới, ví dụ `amountThousand`, hoặc tăng `schemaVersion`.

Sự kiện cũ vẫn nằm trong log. Consumer cần một **upcaster**: hàm đổi mọi phiên bản cũ sang dạng mới nhất, trước khi nghiệp vụ nhìn thấy.

- Rẽ theo `schemaVersion`, không theo ngày. Lúc deploy dần, hai phiên bản cùng được gửi trong một ngày.
- Chỉ dùng dữ liệu trong sự kiện, để phát lại lần nào cũng ra cùng kết quả.
- Gặp phiên bản lạ thì trả lỗi và cất vào DLQ. Đoán bừa cho ra số sai mà không ai biết.

Upcaster cho bản cũ chỉ xóa được khi log, DLQ và bản lưu trữ không còn bản đó.

## Phát lại mà không gửi lại thư

**Replay** là đọc lại log để tính lại dữ liệu. Nó lặp **mọi** việc handler làm. Nếu cùng một handler vừa cộng doanh thu vừa gửi email, khách nhận lại email cũ.

Hãy tách hai việc thành hai consumer group: một group chỉ dựng bảng, một group gửi thư. Khi sửa dữ liệu, chỉ chạy lại group dựng bảng. Nếu không tách được, đặt mọi lời gọi ra ngoài sau một cổng biết "đang phát lại" và không gửi.

Handler phát lại cũng không nên hỏi trạng thái hiện tại của hệ khác. Giá sân hôm nay không phải giá lúc đặt.

:::scene message-queue {"mode": "replay"}
Bấm Chạy, đếm số thư gửi lại, rồi tách gửi thư ra group khác và chạy lại.
:::

## Dựng bên cạnh rồi mới chuyển

Đừng xóa bảng đang dùng. Trong lúc dựng lại, người dùng sẽ thấy số dở dang.

1. Tạo bảng `revenue_v2` rỗng.
2. Chạy group **mới**, đọc từ đầu. Mặc định Kafka cho group chưa có offset đọc từ `latest`, nên phải đặt `earliest`.
3. Chống trùng theo cặp `(group, event_id)`. Dùng chung danh sách đã xử lý thì group mới bỏ qua tất cả.
4. Chờ đuổi kịp. Ví dụ 3,6 triệu sự kiện ở 1.000 mỗi giây mất 1 giờ.
5. Đối chiếu từng ngày với database đơn.
6. Chuyển nơi đọc sang bảng mới, giữ bảng cũ một thời gian.

Replay bị giới hạn bởi retention. Nếu database nguồn dựng lại được bảng trong vài phút, hãy làm cách đó.

## Xóa một người khỏi log không sửa được

Một người yêu cầu xóa dữ liệu. Kafka không cho bạn sửa một bản ghi ở giữa log. Bạn xóa dòng trong bảng, nhưng lần replay sau dựng nó lại. Bài này chỉ nói cơ chế kỹ thuật, không tư vấn pháp lý.

Có hai cách thiết kế sẵn, từ trước khi có yêu cầu:

- **Để dữ liệu cá nhân ngoài log.** Sự kiện chỉ mang `playerId`. Tên và số điện thoại nằm trong một bảng xóa được.
- **Mã hóa bằng khóa riêng từng người.** Muốn xóa thì hủy khóa. Bản mã còn đó nhưng không ai đọc được, kể cả trong bản sao lưu của log. Cách này gọi là **crypto-shredding**.

Kafka còn có **log compaction**: gửi tin cùng key với giá trị rỗng, gọi là **tombstone**, để dọn bản cũ. Nó chỉ chạy trên topic bật `compact`, không dọn ngay, và không đụng khúc đang ghi.

Với khóa riêng, phân biệt hai tình huống. "Khóa đã bị hủy" thì bỏ qua người đó. "Kho khóa đang lỗi" thì dừng và thử lại, đừng coi là đã xóa. Và đừng tạo khóa mới cho người đã bị hủy khóa.

Sau đó liệt kê **mọi bản sao**, mỗi nơi một cách xóa:

| Bản sao | Câu hỏi |
|---|---|
| Log sự kiện, DLQ | Mã hóa chưa, bao giờ hết hạn? |
| Bảng đọc, chỉ mục tìm kiếm | Xóa bằng gì, replay có dựng lại không? |
| Bản sao lưu database và kho khóa | Sau bao lâu thì hết? |
| File log ứng dụng | Có in số điện thoại không? |
| Dịch vụ bên ngoài | Có API xóa không, có biên nhận không? |

Hủy khóa giống đốt chìa của một tủ đồ: tủ còn đó, không ai mở được. Phép so sánh hỏng ở chỗ: bản rõ đã chép ra ngoài thì đốt chìa không làm gì được.

:::key
Đổi **nghĩa** cũng là phá vỡ. Phát lại vào chỗ **mới**, không kèm tác dụng phụ. Dữ liệu cá nhân trong log phải **hủy được bằng khóa**, hoặc đừng cho nó vào.
:::

# lam-theo

## Kiểm tra tương thích lùi trong CI

:::walk go compat.go
type Field struct {
	Type       string
	HasDefault bool
}

type Schema map[string]Field

// Backward: code theo next có đọc được tin của mọi bản cũ không.
func Backward(history []Schema, next Schema) []string {
	var problems []string
	for v, old := range history {
		for name, f := range next {
			was, ok := old[name]
			switch {
			case !ok && !f.HasDefault:
				problems = append(problems, fmt.Sprintf("v%d thiếu %s, cần mặc định", v+1, name))
			case ok && was.Type != f.Type:
				problems = append(problems, fmt.Sprintf("v%d: %s đổi kiểu", v+1, name))
			}
		}
	}
	return problems
}
---
10 | Duyệt **mọi** bản đã từng gửi, không chỉ bản gần nhất.
14-15 | Tin cũ không có trường này. Code mới cần giá trị mặc định.
16-17 | Cùng tên nhưng khác kiểu thì không đọc được. Bản đơn giản này không cho phép đổi kiểu nào.
19 | CI cho build đỏ khi danh sách không rỗng. Đổi đơn vị vẫn lọt qua đây.
:::

:::parsons go
prompt: Xếp các bước sửa bảng doanh thu bằng replay mà người dùng không thấy số dở.
tạo bảng revenue_v2 rỗng
chạy group mới đọc từ đầu, chỉ ghi vào revenue_v2
chờ lag của group mới về gần 0
đối chiếu tổng từng ngày với database đơn
chuyển báo cáo sang đọc revenue_v2
giữ bảng cũ vài ngày để quay lại được
:::

:::monsport apps/api/prisma/migrations/20261020000000_f014_web_push/migration.sql
MONSPORT không có event log, nên không có replay. Hai tín hiệu giống sự kiện, kênh `push` và `lobby`, chỉ mang một ID:

```sql
PERFORM pg_notify('push', NEW."id"::text);
```

Dòng `Notification` giữ `userId`, `type`, `bookingId`, `matchId`, không có tên hay số điện thoại. Nội dung được dựng lúc gửi: `push.service.ts` đọc lại booking rồi gọi `formatNotificationContent`. Nhờ vậy tín hiệu không mang thêm bản sao dữ liệu cá nhân nào. Cái giá là nội dung đi theo dữ liệu **hiện tại**, không phải lúc sự việc xảy ra.
:::

:::pitfall Chỉ so với phiên bản gần nhất
Bản 3 có thể hợp với bản 2 mà vẫn không đọc được bản 1. Log còn giữ bản 1 thì replay sẽ dừng ở đó.
:::

:::pitfall Báo "đã xóa" khi mới xóa một bảng
Lần replay sau dựng lại hồ sơ. Ghi trạng thái xóa cho từng bản sao, và kiểm tra trạng thái đó khi dựng lại.
:::

## Khi nào không cần

Một đội sở hữu cả bên gửi lẫn bên đọc, không lưu log, deploy cùng lúc: chưa cần registry. Bảng dựng lại được từ database nguồn: không cần replay. Sự kiện chỉ mang ID và không nơi nào chép dữ liệu cá nhân: không cần khóa riêng từng người. Kho khóa là thêm một hệ phải luôn sống, đừng thêm khi chưa cần.
