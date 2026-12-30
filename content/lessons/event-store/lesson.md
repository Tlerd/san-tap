# doan

## Một khung 19:00, hai sự kiện đặt sân

Bạn thử event sourcing cho lịch sân. Mỗi sân mỗi ngày là một **stream**, tức một chuỗi sự kiện theo thứ tự. Lịch sân không được lưu thẳng. Nó được tính lại bằng cách đi qua từng sự kiện.

Tối thứ sáu, stream của sân 3 đang có 7 sự kiện, và 19:00 còn trống. An và Bình bấm đặt cách nhau 5 mili giây (số ví dụ). Cả hai lệnh đọc 7 sự kiện, đều thấy trống, và cùng ghi thêm `SlotBooked`. Stream giờ có 9 sự kiện, trong đó hai lượt đặt cùng một khung.

Sự kiện không được xóa. Bạn không thể "chỉ sửa lại dòng đó".

:::predict
q: Cần thêm gì vào lần ghi để Bình bị từ chối đúng lúc?
- Đếm lại số sự kiện ngay trước lệnh INSERT, trong code
- Gắn cho mỗi sự kiện một id tăng dần chung của cả bảng
* Ghi kèm version đã đọc, và cấm hai sự kiện cùng vị trí trong stream
- Đọc stream từ bản sao chỉ đọc để hai lệnh khỏi chạm nhau
why: Đếm lại trong code vẫn còn khe giữa đếm và ghi. Id chung thì hai dòng nhận hai số khác nhau, không đụng nhau. Khóa duy nhất trên **(stream, version)** bắt database tự từ chối người thứ hai.
:::

Đây là khoảng hở "kiểm tra rồi mới ghi" của bài transaction. Hãy tạo lại nó, rồi để database chặn.

:::sim double-booking {"lock": false}
Chọn "Không khóa" và bấm "Bước" xen kẽ tới khi đặt trùng. Đổi sang "Ràng buộc loại trừ" và làm lại: INSERT thứ hai phải chờ, rồi bị từ chối. Sim dùng ràng buộc trùng giờ, không có version. Khóa duy nhất của bài này chặn theo cùng kiểu.
:::

# hieu

## Stream, version, và một khóa duy nhất

Bài saga đã giới thiệu event sourcing và **expected version**. Ở đây ta dựng nó cho thật.

**Aggregate** là phần dữ liệu mà một luật nghiệp vụ cần thấy trọn vẹn để quyết định. Luật "một khung một người" cần lịch của một sân trong một ngày. Vậy đó là một stream. **Version** của stream là số sự kiện trong nó.

```sql title="Bảng sự kiện"
CREATE TABLE events (
  stream_id text NOT NULL,
  version   int  NOT NULL,
  type      text NOT NULL,
  data      jsonb NOT NULL,
  PRIMARY KEY (stream_id, version)
);
```

Lệnh đọc thấy version 7 thì ghi sự kiện ở vị trí 8. Hai lệnh cùng đọc 7 sẽ cùng ghi vị trí 8. Khóa chính cho đúng một lệnh vào. Lệnh kia nhận lỗi `23505` (unique violation). **Event store** là nơi lưu các stream và giữ lời hứa này.

Chọn cỡ stream theo luật. Stream cho cả cơ sở thì người đặt sân 5 xung đột với người đặt sân 3 vô cớ. Stream cho từng khung 30 phút thì một lượt đặt 90 phút trải qua ba stream, không còn một chỗ để giữ luật.

## Thua thì quyết định lại, đừng ghi lại

Nhận xung đột không có nghĩa là "tăng số rồi thử lại". Sự kiện bạn định ghi được quyết định trên dữ liệu cũ.

1. Đọc lại stream.
2. Tính lại trạng thái.
3. Kiểm luật lại.
4. Còn hợp lệ thì ghi ở version mới.

Bình có thể thua vì An lấy đúng 19:00: trả "vừa có người đặt". Bình cũng có thể thua vì ai đó đặt 07:00: đọc lại rồi đặt được. Giới hạn số lần thử, ví dụ 3. Hết lượt thì báo bận. Xung đột tăng vọt là dấu hiệu stream quá rộng.

Expected version không chống được request gửi hai lần cách nhau lâu. Việc đó cần idempotency key.

## Snapshot: chỉ khi đo thấy chậm

Lịch một sân một ngày có vài chục sự kiện. Đọc lại hết là rẻ. Sổ ví của một cơ sở thì không bao giờ đóng.

Giả sử đo được 0,05 ms cho mỗi sự kiện, và sổ có 30.000 sự kiện (số ví dụ). Mỗi lệnh mất 1.500 ms chỉ để tính số dư. Ngân sách cho bước đọc là 20 ms, vậy phần đuôi nên dưới 20 / 0,05 = 400 sự kiện.

**Snapshot** là bản chụp trạng thái tại một version. Đọc snapshot, rồi áp các sự kiện đến sau. Ba quy tắc:

- Nó **vứt được**. Xóa sạch bảng snapshot, mọi số dư dựng lại y như cũ.
- Nó ghi kèm **version của code tính**. Sửa cách cộng tiền thì tăng số đó, và snapshot cũ bị bỏ qua.
- Expected version là version của sự kiện **cuối**, không phải của snapshot.

Ghi snapshot sau khi lệnh đã xong. Ghi lỗi thì chỉ cần log, vì không mất sự thật nào.

## Sự kiện đã lưu không đổi

Sự kiện là điều **đã xảy ra**. Chạy `UPDATE` lên chúng làm hai lần dựng cho hai kết quả, và không còn ai biết bản nào đúng. Tùy tình huống, có ba cách khác:

| Tình huống | Cách làm |
|---|---|
| Cùng ý nghĩa, đổi hình dạng hoặc đơn vị lưu | **upcast**: đổi sang dạng mới khi đọc |
| Ý nghĩa mới | loại sự kiện mới, code hiểu cả hai |
| Đã ghi nhầm số | ghi thêm sự kiện **đính chính** |

Ví dụ: nạp nhầm 500.000 đồng thay vì 50.000. Ghi `Corrected` với −450.000 và lý do. Lịch sử giữ cả lỗi lẫn lần sửa, và bên đọc phía sau thấy được thay đổi.

Upcast chỉ được biết điều suy ra được. Sự kiện cũ không ghi lý do hủy thì điền `unknown`, đừng đoán. Bài phát lại sự kiện đã nói kỹ về tương thích. Đổi upcast cũng là đổi cách tính, nên tăng version snapshot.

:::scene message-queue {"mode": "replay", "split": true}
Bấm Chạy, xem bảng doanh thu được tính lại hoàn toàn từ các sự kiện trong log.
:::

:::key
Ghi kèm version đã đọc, để khóa duy nhất từ chối người đến sau, rồi **quyết định lại**. Snapshot chỉ là cache vứt được. Sự kiện cũ không sửa: đổi khi đọc, hoặc ghi thêm.
:::

# lam-theo

## Append trên PostgreSQL

:::walk go append.go
func (s *PGStore) Append(ctx context.Context, stream string, expected int, evs []Event) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	const q = `INSERT INTO events (stream_id, version, type, data)
		VALUES ($1, $2, $3, $4)`
	for i, e := range evs {
		if _, err := tx.ExecContext(ctx, q, stream, expected+1+i, e.Type, e.Data); err != nil {
			if isUniqueViolation(err) {
				return ErrConflict
			}
			return err
		}
	}
	return tx.Commit()
}
---
2-6 | Nhiều sự kiện của một lệnh vào cùng một transaction: hoặc đủ, hoặc không có gì.
10-11 | Vị trí tính từ `expected` của lần đọc. Đừng tra lại version mới nhất ở đây, nếu không việc kiểm tra mất tác dụng.
12-14 | `isUniqueViolation` là hàm của bạn, nhận ra mã `23505` của driver. Nó thành `ErrConflict` để tầng trên đọc lại.
18 | Chỉ sau commit, sự kiện mới tồn tại với người khác.
:::

:::parsons go
prompt: Xếp các bước của một lệnh tiêu tiền từ ví có snapshot.
snap := snapshots.Latest(walletID, codeVersion)
tail := store.LoadAfter(walletID, snap.Version)
state := apply(snap.State, upcast(tail))
if state.Balance < amount {
	return ErrInsufficient
}
return store.Append(walletID, state.Version, Spent{amount})
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT **không** dùng event sourcing. Bảng `Booking` lưu trạng thái hiện tại, kèm các mốc như `confirmedAt` và `cancelledAt`. Ý "chỉ ghi nếu điều tôi đã thấy vẫn đúng" vẫn có mặt khi hủy đơn:

```ts
const result = await tx.booking.updateMany({
  where: { id: bookingId, ...condition },
  data: { status: 'CANCELLED', cancelledAt: now },
});
if (result.count > 0) await cancelMatchOfBooking(tx, notifications, bookingId);
```

Điều kiện nằm ngay trong câu ghi. Đơn không còn ở trạng thái cho phép hủy thì `count` là 0, và không có gì đổi. Đó là họ hàng của expected version, áp lên một dòng trạng thái thay vì một stream. Hàm này còn khóa dòng sân trước đó.
:::

:::pitfall Đọc version một nơi, trạng thái một nơi
Trạng thái lấy từ lần đọc trước, version lấy bằng một truy vấn sau. Sự kiện chen giữa lọt qua kiểm tra. Hai thứ phải đến từ cùng một lần đọc.
:::

:::pitfall Dùng snapshot làm bảng báo cáo
Snapshot có thể thiếu, chậm, hoặc do code cũ tạo ra. Báo cáo đọc từ **projection**, bảng đọc được dựng riêng từ sự kiện.
:::

## Khi nào không dùng

- Chỉ cần biết ai sửa gì: bảng audit log là đủ.
- Luật một khung một người, dữ liệu là trạng thái hiện tại: ràng buộc loại trừ gọn hơn nhiều.
- Phải xóa dữ liệu cá nhân thường xuyên: log không sửa được làm việc đó khó.

Event store đáng khi chính **chuỗi sự việc** là thứ nghiệp vụ hỏi, như sổ cái. Giá phải trả là projection, upcaster sống lâu, và cách nghĩ mới cho cả đội. Snapshot chưa đo đã làm thì chỉ thêm một chỗ có thể sai.
