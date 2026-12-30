# doan

## Hoàn tiền trước khi khách hủy?

Chuyện giả định, số là ví dụ. App đặt sân của bạn đã tách ba service: đặt sân, thanh toán, thông báo. Mỗi service chạy trên một máy và có database riêng.

Nhân viên hỗ trợ mở lịch sử đơn 77. Màn hình gộp các bước từ ba nơi và xếp theo giờ mỗi máy ghi lại:

```text title="Lịch sử đơn 77 trên màn hỗ trợ"
19:00:03.800  thanh toán  hoàn tiền
19:00:05.200  đặt sân     khách hủy đơn
19:00:05.900  thông báo   gửi tin hủy
```

Tiền được hoàn trước khi khách hủy. Nhân viên mở khiếu nại gian lận. Sự thật: khách hủy lúc 19:00:05.200, và 0,4 giây sau tiền mới được hoàn. Đồng hồ máy thanh toán chậm 1,8 giây, nên nó ghi 05.600 thành 03.800.

:::predict
q: Bạn chỉnh lại đồng hồ máy thanh toán cho đúng. Lịch sử còn có thể sai thứ tự không?
- Không, vì các máy đã đồng bộ giờ qua NTP thì đồng hồ của chúng trùng khít nhau
* Vẫn có, vì hai bước cách nhau ít hơn độ lệch còn lại giữa hai máy vẫn bị đảo
- Không, vì một lần hoàn tiền luôn xảy ra sau lần hủy ít nhất vài giây trở lên
- Vẫn có, nhưng chỉ khi database của service thanh toán bị khởi động lại
why: **NTP** (giao thức đồng bộ giờ qua mạng) chỉ kéo các đồng hồ lại gần nhau, không làm chúng bằng nhau. Hai bước cách nhau vài mili giây vẫn có thể đảo. Sửa một máy không sửa được giả định "giờ của hai máy so được với nhau".
:::

Bài bầu leader đã nói đồng hồ không đáng tin và giới thiệu Lamport clock. Bài này đi tiếp: cài cho đúng, và biết nó không trả lời được gì.

# hieu

## Timeout là một lời đoán, có giá hai đầu

Bạn đã biết im lặng không phân biệt máy chết, máy chậm và mạng đứt. Vậy bộ phát hiện lỗi chỉ đoán. Câu hỏi là đoán theo luật nào.

Ví dụ: cứ 5 giây ping replica một lần, chờ tối đa 2 giây. Loại replica sau **N lần hỏng liên tiếp**. Một lần thành công đưa bộ đếm về 0. Nếu máy chết ngay sau một ping tốt, bạn biết muộn nhất sau khoảng N × 5 + 2 giây.

| N | Phát hiện máy chết, lâu nhất | Đĩa đứng 8 giây (hỏng 2 ping) |
|---|---|---|
| 2 | 2 × 5 + 2 = 12 giây | bị loại oan |
| 4 | 4 × 5 + 2 = 22 giây | được giữ |

Tăng N bớt loại oan, nhưng mọi lần chết thật bị phát hiện chậm thêm 10 giây. Đừng chọn theo cảm giác. Ghi lại mỗi lần loại máy, và máy đó có khỏe lại ngay sau đó không. Rồi chỉnh N.

## Hai loại đồng hồ

**Wall clock** (đồng hồ treo tường) cho biết "bây giờ là mấy giờ". Nó trôi nhanh chậm, và có thể **nhảy** tới hoặc lui khi được chỉnh. **Monotonic clock** chỉ tiến, dùng để đo khoảng thời gian trên một máy. Nó không có nghĩa ở máy khác.

Trong Go, `time.Now()` mang cả hai. `t2.Sub(t1)` dùng số monotonic khi cả hai giá trị còn giữ nó. Nhưng lưu vào database hay mã hóa JSON thì số đó **mất**. Trừ hai giờ đọc từ database là trừ hai wall clock. Kết quả có thể âm.

UUID version 7 cũng vậy. Nó bắt đầu bằng mốc thời gian của máy sinh ra nó. Xếp theo id là xếp theo đồng hồ máy đó, không phải theo nhân quả.

## Happens-before: việc nào **có thể** gây ra việc nào

Lamport bỏ đồng hồ đi và hỏi: thông tin đã đi từ A tới B chưa? Ta viết A → B, đọc là "A xảy ra trước B", khi:

1. A và B ở cùng một tiến trình, và A làm trước.
2. A là việc gửi một tin, B là việc nhận đúng tin đó.
3. Bắc cầu: A → C và C → B.

Không có đường nào nối A với B theo cả hai chiều thì chúng **đồng thời** (concurrent). Đồng thời không có nghĩa là cùng lúc. Nó nghĩa là không bên nào biết bên kia khi làm.

Ở đơn 77: khách hủy → gửi tin hủy → thanh toán nhận → hoàn tiền. Có đường nối, nên thứ tự phải đúng dù đồng hồ nói gì.

## Bộ đếm Lamport, cài cho đúng

Mỗi service giữ một số cho **mỗi đơn**. Trước một bước, lấy số lớn hơn giữa số đang giữ và số nhận được, rồi cộng 1. Việc nội bộ coi như nhận số 0. Tin gửi đi mang theo số vừa tính.

| Bước | Service | Số nhận được | Số đang giữ | Số mới |
|---|---|---|---|---|
| Đặt sân | đặt sân | 0 | 0 | 1 |
| Trừ tiền | thanh toán | 1 | 0 | 2 |
| Khách hủy | đặt sân | 0 | 1 | 2 |
| Gửi tin hủy | thông báo | 2 | 0 | 3 |
| Hoàn tiền | thanh toán | 2 | 2 | 3 |

Hoàn tiền (3) đứng sau khách hủy (2), đúng nhân quả, dù đồng hồ máy thanh toán chậm.

:::scene replication-log {"mode": "clock"}
Ở "Thử thay đổi", đổi "Xếp lịch sử theo" giữa giờ máy và số Lamport, và xem việc nào đứng đầu.
:::

Số đó phải **nằm trong database**, cạnh đơn, và được sửa **trong cùng transaction** với bước nghiệp vụ. Bộ đếm trong bộ nhớ về 0 khi restart. Khi đó một lần hoàn tiền mang số 1 sẽ đứng trước cả lần khách hủy. Hai bản chạy song song của một service cũng sẽ có hai bộ đếm lệch nhau.

## Lamport không nói được gì

Luật chỉ một chiều: A → B thì số của A nhỏ hơn. Số nhỏ hơn **không** suy ra được A → B. Trong bảng, "Trừ tiền" (2) và "Khách hủy" (2) đồng thời. "Gửi tin hủy" (3) và "Hoàn tiền" (3) cũng vậy.

Muốn một thứ tự để hiển thị, xếp theo số, bằng nhau thì theo tên service. Thứ tự đó ổn định và không đảo nhân quả. Nhưng nó là thứ tự **bạn chọn**, không phải bằng chứng ai làm trước. Muốn phát hiện hai việc đồng thời, cần version vector ở bài "Nhiều nơi cùng ghi".

Lamport cũng không cho biết **có thiếu** sự kiện hay không. Số nhảy từ 1 lên 3 là bình thường.

## Version theo đơn: khi có một nơi làm chủ

Nếu mọi thay đổi trạng thái của đơn đi qua **một** database, có cách mạnh hơn. Dòng đơn có cột `version`, tăng đúng 1 mỗi lần đổi. Mỗi sự kiện phát ra mang số đó.

Bên nhận biết ba điều mà giờ không cho biết. Số đã thấy rồi: tin lặp, bỏ. Đúng số kế tiếp: áp dụng. Nhảy cóc: còn thiếu tin, giữ lại chờ.

:::sim quorum-rw
Đặt "N: số bản sao" 3, "W: số node phải xác nhận ghi" 2, "R: số node phải trả lời đọc" 2. Bấm "Node 3" một lần cho nó "lỡ ghi", bấm "Ghi", rồi "Đọc xui nhất". Người đọc chọn bản theo số v dưới mỗi node, không theo giờ.
:::

| Dùng gì | Trả lời được | Không trả lời được |
|---|---|---|
| Giờ của máy | Khoảng lúc nào | Việc nào trước, giữa hai máy |
| Số Lamport | Thứ tự không đảo nhân quả | Đồng thời hay không, thiếu tin hay không |
| Version một chủ | Thứ tự thật của một đơn, chỗ thiếu | Thứ tự giữa hai đơn khác nhau |

:::key
Giờ để **hiển thị**, không để xếp thứ tự giữa các máy. Số thứ tự phải đi cùng tin nhắn và được lưu cùng dữ liệu nó đếm.
:::

# lam-theo

## Một bước, một transaction

:::walk go step.go
func (s *Service) Record(ctx context.Context, booking int, step string, received int64) (int64, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	var clock int64
	const next = `UPDATE booking SET lamport = GREATEST(lamport, $2) + 1
		WHERE id = $1 RETURNING lamport`
	if err := tx.QueryRowContext(ctx, next, booking, received).Scan(&clock); err != nil {
		return 0, err
	}

	const ins = `INSERT INTO history (booking_id, step, lamport, at)
		VALUES ($1, $2, $3, now())`
	if _, err := tx.ExecContext(ctx, ins, booking, step, clock); err != nil {
		return 0, err
	}
	return clock, tx.Commit()
}
---
2-6 | Một transaction cho cả bước. Lỗi ở đâu thì số đếm và lịch sử cùng quay lại.
8-13 | Tăng số trong **một câu**. Hai request cùng đơn phải xếp hàng trên dòng đó, nên không nhận trùng số.
15-19 | Cột `at` vẫn lưu giờ để người xem đọc. Nó không tham gia sắp xếp.
20 | Chỉ gửi tin kèm `clock` sau khi commit. Muốn gửi chắc chắn, dùng outbox.
:::

:::parsons go
prompt: Xếp các bước khi một service nhận tin "đơn đã hủy" và phải hoàn tiền.
msg := nhận tin, trong đó có msg.Lamport
tx := db.Begin()
clock := max(số đang lưu của đơn, msg.Lamport) + 1
trong tx: lưu clock vào dòng đơn và ghi bước "hoàn tiền"
tx.Commit()
gửi tin tiếp theo mang theo clock
:::

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
MONSPORT ghi đơn vào **một** PostgreSQL, nên chưa cần Lamport. Thứ tự đổi trạng thái của một đơn được quyết định ngay tại dòng đơn. Quyết định của chủ sân chỉ áp dụng khi đơn còn chờ:

```ts
where: { id: bookingId, status: 'PENDING', confirmDeadline: { gte: now } },
```

Giờ `now` lấy từ lớp `Clock` trong `apps/api/src/modules/database/clock.ts`, nên test có thể thay bằng đồng hồ giả. Bảng `Booking` hiện không có cột `version`, và app không có bảng lịch sử trạng thái riêng. Nếu sau này tách thông báo hay thanh toán thành service có database riêng, đó là lúc cần số đi theo tin.
:::

:::pitfall Bộ đếm sống trong một map của Go
Restart là mất, hai bản là hai bộ đếm. Test trên một process vẫn xanh. Số phải được đọc và ghi trong database.
:::

:::pitfall Có trường lamport nhưng một service quên gửi
Bên nhận coi số thiếu là 0, và thứ tự lại đảo ở đúng đoạn đó. Hãy đếm tỉ lệ tin thiếu trường này và báo động khi khác 0.
:::

## Khi nào không cần

- Một database ghi hết. Dùng sequence, `version` và transaction.
- Chỉ cần biết "khoảng mấy giờ" để hỗ trợ khách. Giờ máy đủ dùng, miễn là bạn không suy ra nhân quả từ nó.
- Bạn cần biết hai lần sửa có đụng nhau không. Lamport không đủ, hãy xem bài sau.
