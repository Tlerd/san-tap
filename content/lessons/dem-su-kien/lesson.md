# doan

## Dashboard nói 1.214 lượt, hóa đơn nói 1.200

Giả sử nền tảng đặt sân thu phí chủ sân theo từng lượt đặt. Mỗi lượt đặt sinh một **sự kiện** `BookingConfirmed` đi qua hàng đợi. Một consumer cộng số cho dashboard. Cuối tháng, một job khác tính hóa đơn.

Tháng 9, chủ sân gửi ảnh chụp: dashboard ghi 1.214 lượt, hóa đơn ghi 1.200. Phí ví dụ 5.000 đồng một lượt, lệch 70.000 đồng. Số tiền nhỏ, nhưng anh ấy hỏi: "Vậy còn số nào của các bạn đúng?"

:::predict
q: Bạn đếm lại và thấy tổng cả nền tảng khớp gần như hoàn toàn. Kết luận nào đúng?
- Không có lỗi, chủ sân này chụp nhầm màn hình
- Sai số chỉ do làm tròn, bỏ qua được
- Hóa đơn đúng, vì job chạy sau cùng
* Chưa kết luận được, sân thừa có thể bù sân thiếu
why: Tổng che mất lỗi. Sân này bị đếm thừa 14, sân khác thiếu 14 thì tổng vẫn đẹp. Phải so **từng khách hàng**, rồi tìm nguyên nhân của từng phần lệch.
:::

Trước hết, xem sự kiện đi qua hàng đợi ra sao. Consumer có thể chạy chậm hơn bên ghi.

:::sim partition-log
Kéo "Số consumer trong group" về 1 rồi bấm "Chạy": lag tăng dần. Đồng hồ treo tường đã sang giờ mới mà sự kiện giờ cũ còn nằm trong partition. Sơ đồ này không vẽ giờ xảy ra, chỉ vẽ việc bị tụt lại.
:::

# hieu

## Ba cái đồng hồ

| Tên | Là lúc nào | Phát lại log thì |
|---|---|---|
| **Event time** | Việc xảy ra | Giữ nguyên |
| Ingestion time | API nhận được | Giữ nguyên, nếu đã lưu |
| Processing time | Consumer xử lý | Đổi |

Đặt sân lúc 19:58 trên điện thoại mất sóng, gửi được lúc 20:03. Đếm theo processing time thì lượt đó nhảy sang giờ 20. Chạy lại log tuần sau thì mọi thứ dồn vào đúng ngày chạy. Muốn số ổn định, hãy chia theo **event time**, ở đây là `occurred_at`.

Đồng hồ điện thoại có thể sai. Đặt một luật: giờ thiết bị đi trước giờ nhận quá 5 phút (ví dụ) thì dùng giờ nhận, và đếm số lần phải làm vậy.

## Cửa sổ và watermark

**Cửa sổ** (window) là một khoảng thời gian để gom số, ví dụ từng giờ: `[19:00, 20:00)`. Câu khó là: khi nào được chốt giờ 19? Sự kiện muộn luôn có thể tới.

**Watermark** là lời khẳng định: "tôi tin đã nhận hết sự kiện xảy ra tới mốc T". Cách đơn giản: T bằng event time lớn nhất đã thấy trừ một **độ chờ**. Với độ chờ 10 phút, khi thấy sự kiện lúc 20:10 thì T là 20:00, và giờ 19 được chốt.

Watermark tiến theo dữ liệu, không theo đồng hồ treo tường. Consumer tụt 8 phút thì watermark cũng tụt, nên không chốt sớm. Nhiều partition thì lấy watermark **nhỏ nhất** trong các partition. Một partition chưa đọc tới có thể còn giữ sự kiện cũ.

Độ chờ là một đánh đổi. Chờ lâu thì ít sự kiện muộn, nhưng số chốt ra chậm. Hãy chọn theo phân bố độ trễ đo được, ví dụ p99.

Sự kiện tới sau khi cửa sổ đã chốt không được lặng lẽ sửa số cũ, cũng không được vứt. Ghi nó thành **bản điều chỉnh** (correction). Người xem thấy: "giờ 19: 40 lượt, điều chỉnh +2".

## Đếm người, không phải đếm lượt

Chủ sân hỏi: tuần này bao nhiêu **người** xem trang sân? Cộng bảy số theo ngày là sai, vì người quay lại được đếm mỗi ngày một lần. Ví dụ: bảy ngày cộng lại 4.100, thực tế chỉ 2.600 người.

Cách chính xác là giữ **tập** ID rồi đếm phần tử. Với vài nghìn người, đây là cách đúng và rẻ.

**HyperLogLog** (HLL) dùng cho tập rất lớn. Nó băm mỗi ID và chỉ nhớ vài con số tóm tắt, không nhớ ID. Trong Redis, một HLL chiếm tối đa 12 KB, sai số chuẩn 0,81%. Lệnh là `PFADD`, `PFCOUNT`, `PFMERGE`.

- **Gộp được.** Gộp bảy HLL theo ngày ra HLL của tuần, người quay lại chỉ tính một lần.
- **Thêm lại không đổi gì**, nên sự kiện gửi lặp vô hại.
- **Không hỏi được** "An có trong tập không".

Sai số chuẩn không phải sai số tối đa. Với 100.000 người, một độ lệch chuẩn là khoảng 810. Khoảng hai phần ba số lần lệch trong mức đó, phần còn lại lệch hơn.

Ước lượng đủ tốt cho biểu đồ xu hướng. Nó **không** dùng được cho hóa đơn: khách không thể kiểm lại từng dòng, và bạn cũng không.

## Vì sao dashboard và hóa đơn lệch

Lệch 14 lượt của sân kia tách ra được:

| Nguyên nhân | Dashboard so với hóa đơn |
|---|---|
| Sự kiện gửi lặp, dashboard không lọc | +9 |
| Dashboard cắt tháng theo UTC, hóa đơn theo giờ Việt Nam | +11 |
| Sự kiện đến muộn, dashboard đã đóng cửa sổ | −6 |
| Tổng | +14 |

Ba nguyên nhân, hai chiều. Bốn việc sửa tận gốc:

1. **Một luật đếm.** Một hàm thuần quyết định sự kiện có được tính không. Dashboard và hóa đơn cùng gọi nó.
2. **Một múi giờ.** Tháng 9 theo giờ Việt Nam bắt đầu lúc 17:00 ngày 31/8 theo UTC.
3. **Lọc trùng theo ID sự kiện**, không theo "hai dòng trông giống nhau".
4. **Chốt kỳ.** Sau ngày chốt, số của tháng 9 đóng băng. Sự kiện muộn thành dòng điều chỉnh ở kỳ sau.

Rồi **đối soát** (reconciliation): mỗi ngày so hai số theo từng chủ sân, và báo khi lệch.

:::scene message-queue {"mode": "dedupe"}
Bấm Chạy và so số đếm với số thật, trước và sau khi lọc trùng theo ID.
:::

:::key
Chia theo giờ xảy ra, chốt theo watermark, muộn thì ghi điều chỉnh. Số thành tiền phải đếm chính xác, cùng một luật, và đối soát theo từng khách.
:::

# lam-theo

## Một cửa sổ có chốt

:::walk go window.go
func (c *Counter) Add(e Event) {
	if c.seen[e.ID] {
		return
	}
	c.seen[e.ID] = true

	start := e.At.Truncate(time.Hour)
	if !start.Add(time.Hour).After(c.watermark) {
		c.corrections[start]++
	} else {
		c.counts[start]++
	}
	if w := e.At.Add(-c.wait); w.After(c.watermark) {
		c.watermark = w
	}
}
---
2-5 | Lọc trùng trước mọi thứ. Ở production, bảng ID đã thấy nằm trong database, ghi cùng transaction với số đếm.
7 | `Truncate` đưa 19:58 về 19:00. Giờ này tính theo event time.
8-12 | Cuối cửa sổ không vượt watermark nghĩa là đã chốt. Sự kiện đi vào điều chỉnh, số đã công bố giữ nguyên.
13-15 | Watermark chỉ tiến. Một sự kiện cũ không được kéo nó lùi.
:::

:::parsons go
prompt: Xếp các bước chốt hóa đơn tháng cho chủ sân.
chờ watermark của mọi partition vượt cuối tháng
lọc sự kiện trùng theo ID
giữ sự kiện có event time trong tháng theo giờ Việt Nam
đếm chính xác theo từng chủ sân
đối soát với số dashboard của từng chủ sân
đóng băng kỳ và phát hành hóa đơn
:::

:::monsport apps/api/src/modules/finance/finance.service.ts
MONSPORT chưa có hàng đợi sự kiện hay phí theo lượt. Màn tài chính của chủ sân tính lại từ bảng `Booking` mỗi lần mở:

```ts
const revenue = confirmedBookings
  .filter((b) => b.paidAtVenue)
  .reduce((sum, b) => sum + b.priceTotal, 0);
```

Ranh giới ngày và tháng được dựng theo giờ Việt Nam (`createVNMidnight`, cộng 7 giờ). Đơn được xếp vào kỳ theo `startAt`, tức giờ đá. Số khách là số điện thoại khác nhau, đếm chính xác bằng một `Map`. Ở quy mô này, đó là lựa chọn đúng: một nguồn, không có bộ đếm thứ hai để lệch. File này không có bước đóng băng kỳ, nên nếu sau này thu phí theo số liệu, bạn sẽ cần thêm nó.
:::

:::pitfall Cộng số người theo ngày thành số người theo tuần
Số người không cộng được. Giữ tập ID hoặc HLL theo ngày, rồi gộp.
:::

:::pitfall Chốt giờ bằng đồng hồ của consumer
"Qua 5 phút thì chốt" đúng khi hệ thống khỏe. Lúc consumer tụt lại, nó chốt thiếu và không báo gì.
:::

## Khi nào không cần

- Biểu đồ xem xu hướng, sự kiện tới ngay: đếm theo giờ nhận là đủ.
- Số liệu nằm trọn trong một database: một câu `GROUP BY` đơn giản hơn watermark.
- Vài nghìn khách: đếm chính xác, đừng dùng HLL.
