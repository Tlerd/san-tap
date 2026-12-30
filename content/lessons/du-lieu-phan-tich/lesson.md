# doan

## 9 giờ sáng thứ hai, khách không đặt được sân

Chuyện giả định, số là ví dụ. Mỗi sáng thứ hai, chủ chuỗi sân mở báo cáo "doanh thu 2 năm theo sân, theo giờ". Câu truy vấn đọc 40 triệu dòng và chạy 90 giây, ngay trên database đang nhận đặt sân.

Đúng lúc đó, API đặt sân chậm hẳn và nhiều khách bỏ đi.

:::predict
q: Đã có index đúng cho mọi truy vấn đặt sân. Vì sao báo cáo vẫn làm chậm chúng?
- Vì báo cáo khóa toàn bộ bảng, không cho ai ghi
* Vì nó chiếm đĩa, CPU và đẩy dữ liệu nóng ra khỏi cache
- Vì PostgreSQL chỉ chạy được một truy vấn một lúc
- Vì index bị xóa tạm trong lúc quét bảng lớn
why: Một câu `SELECT` không chặn ghi, nhưng vẫn dùng chung tài nguyên. Đọc 40 triệu dòng tốn đĩa và CPU, và làm các trang hay dùng bị đẩy khỏi bộ nhớ đệm. Nó còn giữ một kết nối suốt 90 giây.
:::

:::sim btree-lookup
Kéo "Số dòng trong bảng booking" lên 10 triệu và so hai thanh. Tìm **một** đơn thì index thắng xa. Báo cáo cần gần **mọi** đơn, điều sim này không mô phỏng.
:::

# hieu

## Hai loại việc, hai cách lưu

**OLTP** (xử lý giao dịch) là việc của app: nhiều câu nhỏ, đọc ghi vài dòng, cần transaction. **OLAP** (phân tích) là việc của báo cáo: ít câu, mỗi câu quét rất nhiều dòng nhưng chỉ vài cột.

PostgreSQL lưu theo **dòng** (row store): các cột của một đơn nằm cạnh nhau. Lấy một đơn thì tiện. Cộng cột `price` của 40 triệu đơn thì phải đọc qua cả tên khách, ghi chú, số điện thoại.

**Column store** lưu mỗi cột riêng. Giả sử dòng rộng 200 byte và báo cáo cần 2 cột, tổng 12 byte. Row store đọc 8 GB. Column store đọc 480 MB trước khi nén. Cột chứa giá trị giống nhau nên còn nén tốt. ClickHouse là một ví dụ. Đổi lại, sửa từng dòng lẻ là việc nó làm kém.

:::scene btree-index {"query":"report"}
Chạy câu báo cáo, rồi bật "Lưu bảng theo cột" và so số trang phải đọc.
:::

## Star schema: fact và dimension

- **Fact**: mỗi dòng là một sự việc đo được, như một lượt đặt. Chứa khóa tới các dimension và **measure** (số để cộng).
- **Dimension**: thứ dùng để lọc và nhóm, như sân, ngày, khách.

Fact ở giữa, dimension xung quanh, nên gọi là **star schema**. Dimension được phép lặp dữ liệu, ví dụ tên đơn vị nằm ngay trong `dim_court`, để báo cáo ít join.

Câu phải trả lời trước tiên là **grain**: một dòng fact là gì? "Một đơn" hay "một ô nửa tiếng của một đơn"? Trộn hai grain trong một bảng là cộng ra số sai.

Khi sân đổi loại từ thường sang VIP, ghi đè dimension làm lịch sử đổi theo. Muốn giữ, thêm một dòng dimension mới có ngày hiệu lực (Type 2).

## Đưa dữ liệu sang: ETL, ELT, CDC

**ETL** là lấy ra, biến đổi, rồi nạp. **ELT** nạp dữ liệu thô trước, biến đổi trong kho bằng SQL, nên sửa công thức thì tính lại được.

Cách lấy ra đơn giản nhất: định kỳ đọc dòng có `updated_at` lớn hơn **watermark** (mốc lần trước). Nó bỏ sót dòng bị `DELETE`, và dòng của transaction commit muộn mang `updated_at` cũ hơn mốc. Đọc lùi một khoảng và ghi theo kiểu upsert sẽ giảm chuyện sót.

**CDC** (change data capture) đọc thẳng WAL. PostgreSQL gọi là **logical decoding**, công cụ như Debezium đẩy từng thay đổi đi. Nó thấy cả `DELETE`, nhưng có hai cái giá:

- **Replication slot** giữ WAL cho tới khi bên nhận đọc xong. Bên nhận chết thì đĩa primary đầy dần. Phải giám sát.
- Sự cố có thể làm thay đổi gửi **lại**. Bên nhận phải chịu được trùng.

Trong ClickHouse, `ReplacingMergeTree` bỏ bản trùng khi gộp ngầm, vào lúc không biết trước. Đừng giả định số liệu đã hết trùng ngay.

## Dữ liệu tới muộn

Chủ sân xác nhận tiền mặt của thứ bảy vào thứ hai. Một đơn bị hủy sau khi bạn đã tính ngày đó. Số của quá khứ **vẫn đổi**.

Ba lựa chọn: tính lại các ngày bị chạm, tính lại cả cửa sổ gần đây, hoặc chốt sổ và ghi bút toán điều chỉnh. Hãy nói rõ trên báo cáo số "tính đến lúc nào".

## Materialized view

**Materialized view** lưu sẵn kết quả truy vấn thành bảng. `REFRESH MATERIALIZED VIEW` tính lại **toàn bộ**. Bản thường chặn người đọc trong lúc làm. `CONCURRENTLY` không chặn đọc, nhưng cần một unique index và vẫn tốn công tính lại.

Đây là bước rẻ nhất trước khi dựng cả kho riêng. Chạy refresh trên replica thì không được, vì replica chỉ đọc.

## Định nghĩa chỉ số

"Doanh thu" là gì? Tính đơn đã xác nhận hay đã thu tiền? Theo ngày chơi hay ngày đặt? Theo múi giờ nào? Hai báo cáo lệch nhau thường vì trả lời khác nhau, không phải vì bug.

Viết định nghĩa một chỗ, đặt tên rõ như `revenue_collected_by_play_date`, và đối soát định kỳ với nguồn.

:::key
Tách **nơi** tính báo cáo khỏi nơi nhận đơn, nhưng giữ **một** định nghĩa cho mỗi con số và luôn dựng lại được từ nguồn.
:::

# lam-theo

## Kéo thay đổi theo watermark, chạy lại không sai

:::walk go extract.go
func Sync(ctx context.Context, src Source, dst Warehouse, overlap time.Duration) error {
	mark, err := dst.Watermark(ctx)
	if err != nil {
		return err
	}
	rows, err := src.ChangedSince(ctx, mark.Add(-overlap))
	if err != nil {
		return err
	}
	for _, r := range rows {
		if r.UpdatedAt.After(mark) {
			mark = r.UpdatedAt
		}
	}
	return dst.UpsertAndMark(ctx, rows, mark)
}
---
2 | Mốc nằm ở **kho đích**, cùng chỗ với dữ liệu.
6 | Đọc lùi `overlap` để vớt đơn commit muộn. Đơn đọc lại lần hai không sao vì bước ghi là upsert.
10-14 | Mốc mới lấy từ dữ liệu đã đọc, không lấy từ đồng hồ máy chạy job.
15 | Ghi dữ liệu và mốc trong **một** transaction. Chết giữa chừng thì lần sau làm lại từ mốc cũ.
:::

## Truy vấn trên star schema

:::parsons sql
prompt: Xếp câu tính doanh thu theo đơn vị cho tháng 12, chỉ lấy đơn vị trên 10 triệu.
SELECT c.venue_name, SUM(f.amount) AS revenue
FROM fact_booking f
JOIN dim_court c ON c.court_key = f.court_key
JOIN dim_date d ON d.date_key = f.date_key
WHERE d.month = '2026-12'
GROUP BY c.venue_name
HAVING SUM(f.amount) > 10000000
ORDER BY revenue DESC
:::

:::monsport apps/api/src/modules/finance/finance.service.ts
MONSPORT tính bảng tài chính **thẳng từ bảng đơn**, chưa có kho riêng. File này cũng là nơi ghi định nghĩa "doanh thu":

```ts
const revenue = confirmedBookings
  .filter((b) => b.paidAtVenue)
  .reduce((sum, b) => sum + b.priceTotal, 0);
```

Nghĩa là: đơn `CONFIRMED` **và** đã thu tiền tại sân, cộng giá chụp lúc đặt. Đơn được xếp vào ngày theo giờ bắt đầu chơi, tính theo giờ Việt Nam. Nếu sau này có kho phân tích, nó phải dùng đúng định nghĩa đó, nếu không chủ sân sẽ thấy hai con số.

Tính trực tiếp là lựa chọn hợp lý khi một đơn vị còn ít đơn: không có bản sao nào để lệch.
:::

:::pitfall Cộng dồn từng sự kiện
`total = total + amount` mỗi khi nhận sự kiện. Sự kiện gửi lại là cộng đôi, sự kiện hủy bị quên là thừa mãi. Giữ trạng thái theo từng đơn, hoặc tính lại phần bị chạm.
:::

:::pitfall Replication slot bị bỏ quên
Thử CDC xong, tắt công cụ nhưng không xóa slot. WAL tích lại tới khi primary hết đĩa. Xóa slot không còn dùng và đặt cảnh báo dung lượng.
:::

## Khi nào chưa cần kho riêng

- Vài triệu dòng, báo cáo chạy vài giây: index, materialized view hoặc replica đọc là đủ.
- Chỉ cần vài con số cố định: một bảng tổng hợp được job cập nhật.
- Không ai trực được đường ống dữ liệu. Kho lệch mà không ai biết tệ hơn báo cáo chậm.
