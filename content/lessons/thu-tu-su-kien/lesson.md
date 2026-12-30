# doan

## Sân đã đóng tự mở lại

Chuyện giả định, số là ví dụ. Một service giữ bản sao trạng thái sân để màn đặt sân đọc cho nhanh.

Lúc 14:00, chủ sân đóng sân 2 để thay lưới. Sự kiện `CourtClosed` tới bản sao ngay. Nhưng trước đó có một `CourtOpened` cũ ghi lỗi vì database bận. Consumer đã đẩy nó sang **retry topic**, tức một topic riêng để thử lại sau 5 phút.

14:05, tin cũ được thử lại và ghi thành công. Sân mở lại trên app, và 6 khách đặt vào một sân đang tháo lưới.

:::predict
q: Cả hai sự kiện đều có key là `court_id`. Vì sao thứ tự vẫn đảo?
- Vì key theo sân khiến hai tin của sân 2 rơi vào hai partition
* Vì tin thử lại đi đường vòng qua topic khác, ngoài phạm vi thứ tự của partition
- Vì broker xếp tin theo giờ của máy gửi, mà đồng hồ máy đó chạy chậm
- Vì consumer group có nhiều instance nên các tin được xử lý song song
why: Broker chỉ hứa thứ tự **trong một partition của một topic**. Tin đã rời sang retry topic thì quay lại lúc nào cũng được. Key đúng không cứu được.
:::

:::sim partition-log
Giữ "Key = booking id". Chọn "Chuyển DLQ", bấm "Gửi một message độc", rồi bấm "Chạy" chừng 15 giây. "Sai thứ tự" vẫn 0, nhưng booking đó đã nhảy qua một sự kiện. Sau đó chọn "Key ngẫu nhiên", bấm "Chạy" và đọc lại bộ đếm.
:::

Hai kết quả là hai lỗi khác nhau: **đảo** thứ tự và **thủng** một tin. Bên nhận phải tự phát hiện cả hai.

# hieu

## Thứ tự của partition hẹp hơn bạn nghĩ

Bài queue đã nói: cùng key thì cùng partition, và thứ tự chỉ giữ trong đó. Lời hứa ấy không bao gồm:

- tin đi vòng qua retry topic, hoặc được xử lý bù từ DLQ;
- tin ở **hai topic** khác nhau, dù cùng key;
- tin được giao lại: xử lý xong v7, v8, chết trước khi commit offset, rồi nhận lại v7;
- hai nơi cùng phát tin cho một sân mà không xếp hàng với nhau.

Vì vậy bên nhận phải tự trả lời: "tin này mới hơn cái tôi đang giữ không?".

:::scene message-queue {"mode": "order", "keyed": false}
Bấm Chạy để thấy sân bị lùi phiên bản, rồi bật key hoặc chốt version và so.
:::

## Chốt version ở bên nhận

Nơi làm chủ dữ liệu tăng `version` của sân trong cùng transaction với thay đổi, lúc đang khóa dòng. Sự kiện mang số đó. Bên nhận ghi **có điều kiện**:

```sql title="Chỉ ghi khi tin mới hơn"
INSERT INTO court_copy (court_id, status, version)
VALUES ($1, $2, $3)
ON CONFLICT (court_id) DO UPDATE
SET status = excluded.status, version = excluded.version
WHERE court_copy.version < excluded.version;
```

Ở sự cố trên, `CourtOpened` mang version 7, bản sao đang ở 8. `8 < 7` sai, nên không dòng nào đổi. Đếm lần bỏ qua đó, rồi vẫn commit offset.

Ba chỗ hay sai:

- **Đọc rồi mới ghi**: hai bản consumer cùng đọc version 6, rồi bản mang v7 ghi đè sau bản mang v8. Điều kiện phải nằm trong chính câu ghi.
- **Dùng giờ làm version**: bài đồng hồ đã nói giờ máy không xếp được thứ tự. Số lấy từ sequence **trước khi** khóa dòng cũng hỏng: giao dịch commit sau có thể mang số nhỏ hơn.
- **Xóa dòng bản sao** khi sân bị xóa: tin cũ đến muộn sẽ tạo lại nó. Hãy giữ dòng, đánh dấu đã xóa, kèm version.

## Khi version nhảy cóc

Bản sao ở 5, tin tới mang 7. Cách xử lý tùy tin chứa gì:

| Tin chứa | Nhảy cóc nghĩa là | Cách xử lý |
|---|---|---|
| Ảnh chụp trạng thái | bỏ lỡ một đời cũ | ghi luôn bản 7 |
| Phần thay đổi (`+1 người`) | cộng vào sẽ sai | chờ tin 6, hoặc tải lại từ nguồn |

Bài đồng hồ đã viết cách **chờ**, nhưng chờ có thể vô tận nếu tin 6 nằm trong DLQ. **Tải lại** đơn giản hơn: hỏi nguồn trạng thái hiện tại kèm version, rồi ghi có điều kiện như trên.

Version chỉ so được trong **một thực thể**. Version của đơn và version của giao dịch trả tiền không so với nhau được.

## Trả tiền xong thì giữ chỗ đã hết hạn

Khách được giữ sân 10 phút để trả tiền. Cổng thanh toán xác nhận sau 9 phút 59 giây, nhưng tin tới service đặt sân ở phút thứ 12. Job hết hạn đã nhả sân từ phút 10.

Đây là hai luồng tin khác nhau, không thứ tự nào giúp. Service đặt sân phải là trọng tài, và mỗi bước chuyển trạng thái là một lần ghi có điều kiện: `WHERE status = 'HELD'`. Hết hạn đến trước thì câu xác nhận đổi 0 dòng. **Đừng vứt** tin trả tiền đó: ghi `refund_required`, hoặc giữ lại chỗ nếu sân còn trống. Bài saga gọi việc làm bù này là compensation.

## Đọc bảng sự kiện theo id

Nhiều hệ nhỏ không có broker. Một job đọc bảng sự kiện: `WHERE id > con_trỏ`. Câu này bỏ sót.

PostgreSQL cấp số cho `id` lúc **chèn**, không phải lúc commit.

| Lúc | Giao dịch A | Giao dịch B | Job đọc |
|---|---|---|---|
| 1 | chèn, nhận id 41 | | |
| 2 | | chèn id 42, commit | |
| 3 | | | thấy 42, con trỏ = 42 |
| 4 | commit | | `id > 42`: 41 mất vĩnh viễn |

Một cách chữa: mỗi dòng lưu thêm `xact_id`, là ID của giao dịch chèn nó (`pg_current_xact_id()`). Khi đọc, lấy `xmin` của snapshot: mọi giao dịch có ID nhỏ hơn mốc này **đã kết thúc**. Chỉ đọc các dòng dưới mốc, và đặt con trỏ là cặp `(xact_id, id)`.

Giá phải trả: một giao dịch dài ở bất kỳ đâu trong database làm job đứng chờ. Cách khác là một tiến trình duy nhất đánh số dòng đã commit.

## Hai chỗ lệch hay gặp khác

**Đổi key.** Khách lướt sân khi chưa đăng nhập, key là `device_id`. Đăng nhập xong, key là `user_id`. Một người thành hai hồ sơ, ở hai partition. Hãy ghi bảng **alias** `device_id → user_id` khi đăng nhập, và tra bảng đó **lúc chọn key**. Đừng chép rồi xóa hồ sơ ẩn danh: điện thoại mất mạng có thể gửi tin cũ muộn hai giờ và tạo lại nó. Máy dùng chung vẫn là bài khó riêng.

**Trang tìm sân khác trang chi tiết.** So version ở nguồn với version trong chỉ mục tìm kiếm, rồi phân loại. Giả sử lấy mẫu 1.000 sân, 30 sân lệch: 18 do tin chưa đọc, 8 do tin cũ ghi đè, 4 do tin nằm trong DLQ. Thêm consumer chỉ sửa nhiều nhất 18. Còn 12 sân, tức 1,2% mẫu, vẫn lệch. Sửa theo thứ tự: chốt version trước, rồi mới redrive và tăng tốc. Redrive khi chưa chốt là đưa tin cũ vào lại.

:::key
Thứ tự của broker là gợi ý, không phải bảo đảm của dữ liệu. Nơi làm chủ đánh version, bên nhận ghi có điều kiện, và chỗ thủng phải được xử lý rõ ràng.
:::

# lam-theo

## Consumer có chốt

:::walk go copy.go
func (c *Copy) Handle(ctx context.Context, e CourtChanged) error {
	res, err := c.db.ExecContext(ctx, upsertIfNewer,
		e.CourtID, e.Status, e.Version)
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		c.skipped.Add(1)
		c.log.Info("bỏ tin cũ", "court", e.CourtID, "version", e.Version)
	}
	return nil
}
---
2-3 | `upsertIfNewer` là câu SQL ở trên. So và ghi trong một câu.
4-6 | Lỗi database: chưa commit offset, tin được giao lại.
11-14 | 0 dòng là tin cũ **hoặc** tin lặp. Đếm và ghi log, không báo lỗi.
:::

## Gộp hồ sơ lúc đăng nhập

:::parsons go
prompt: Xếp các dòng ghi alias và phát sự kiện gộp đúng một lần.
tx := db.Begin()
inserted := insertAlias(tx, deviceID, userID) // ON CONFLICT DO NOTHING
if inserted {
	outbox.Add(tx, ProfileMerged{Key: userID})
}
tx.Commit()
:::

:::monsport apps/web/src/features/matches/useLobbyMatches.ts
Sảnh ghép trận của MONSPORT né bài toán thứ tự theo cách rẻ. Tín hiệu chỉ báo "có thay đổi". Web tải lại cả danh sách:

```ts
let current = true;
// ... tạo url theo bộ lọc
api<MatchView[]>(url).then(
  (rows) => {
    if (current) setMatches(rows);
  },
  // ... nhánh lỗi cũng kiểm tra current
);
```

Khi có tín hiệu mới, hàm dọn dẹp của React đặt `current = false`. Câu trả lời của lượt tải cũ về muộn sẽ bị bỏ. Đó cũng là một chốt "chỉ nhận cái mới nhất", ngay trên trình duyệt.

Ở server, hết hạn đơn là một lần ghi có điều kiện (`expireBookings` trong `booking-sync.ts`, chỉ đổi đơn còn `PENDING`). Bảng `Booking` và `Match` không có cột `version`. Nếu sau này MONSPORT giữ một bản sao ở service khác, đó là lúc cần thêm.
:::

:::pitfall Coi số tin bỏ qua là bình thường
Bộ đếm này gộp tin lặp và tin cũ. Nó tăng đột ngột thường là retry topic đang trả tin về. Ghi cả hai version vào log để phân biệt.
:::

:::pitfall Chốt version nhưng vẫn gửi SMS
Chốt chỉ bảo vệ dòng dữ liệu. Tác dụng bên ngoài như SMS vẫn cần chống lặp theo `event_id`, như bài outbox.
:::

## Khi nào không cần

Một nơi phát, không retry topic, tin giao lại đúng thứ tự, và bản sao cũ vài giây không hại ai: dựng lại định kỳ là đủ. Nếu bên nhận có thể tải lại toàn bộ rẻ như sảnh ghép trận, một tín hiệu "có thay đổi" còn đơn giản hơn. Version đáng giá khi bản sao quyết định việc thật, như cho đặt sân hay không.
