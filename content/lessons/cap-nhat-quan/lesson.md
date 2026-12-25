# doan

## "Tôi vừa đặt mà không thấy đơn"

Chuyện giả định, mọi số là ví dụ. Để giảm tải, bạn chuyển mọi lệnh đọc sang một bản sao (replica) trễ tối đa vài giây. Ba loại lệnh đọc cùng đi đường đó: lịch trống, trang "đơn của tôi", và bước kiểm tra trước khi đặt.

Một khách đặt xong, mở "đơn của tôi", thấy trống, rồi đặt lần nữa. Một khách khác tải lại trang hai lần: lần đầu thấy đơn đã xác nhận, lần sau thấy đơn đang chờ.

:::predict
q: Cách sửa nào hợp lý nhất?
- Chuyển mọi lệnh đọc về primary để không ai thấy dữ liệu cũ
- Giữ nguyên và ghi dòng "dữ liệu có thể trễ vài giây" trên mọi trang
* Chọn mức nhất quán riêng cho từng thao tác theo lời hứa nó cần
- Bắt mỗi lệnh ghi chờ mọi replica áp dụng xong rồi mới trả lời
why: Ba thao tác cần ba lời hứa khác nhau. Lịch trống chịu được cũ, "đơn của tôi" cần thấy thứ mình vừa ghi, còn chống trùng cần bản mới nhất. Một mức chung cho tất cả thì hoặc quá đắt, hoặc quá lỏng.
:::

:::sim quorum-rw
Đặt "N: số bản sao" 3, "W: số node phải xác nhận ghi" 2, "R: số node phải trả lời đọc" 1. Bấm "Ghi" rồi "Đọc xui nhất". Tăng R lên 2 và bấm lại.
:::

Sim đo một thứ: một lệnh đọc **sau** khi ghi xong có thấy bản mới không. Nó không mô phỏng hai lệnh chạy chồng nhau, nên chưa nói gì về linearizable.

# hieu

## CAP và PACELC

Bài bầu leader đã nói: CAP chỉ bàn lúc mạng bị chia cắt. Khi đó chọn C (linearizable) hoặc A (mọi node đều trả lời).

Phần lớn thời gian mạng lành, mà bản sao vẫn tạo ra một đánh đổi khác. Daniel Abadi gọi tên nó trong **PACELC**: nếu **P**artition thì chọn **A** hay **C**; **E**lse (bình thường) thì chọn **L** (độ trễ thấp) hay **C**. Chờ bản sao xác nhận thì chậm hơn. Không chờ thì có lúc đọc cũ.

## Thang mức nhất quán

| Mức | Lời hứa | Ví dụ bị phá |
|---|---|---|
| Linearizable | mỗi thao tác như xảy ra tức thì giữa lúc gọi và lúc trả lời | ghi xong rồi, người khác vẫn đọc bản cũ |
| Sequential | mọi người thấy cùng một thứ tự, giữ thứ tự của từng client | hai người thấy hai thứ tự khác nhau |
| Causal | nguyên nhân luôn được thấy trước hệ quả | thấy "đã hủy" mà chưa thấy đơn được tạo |
| Eventual | ngừng ghi thì rồi các bản giống nhau | hai bản lệch nhau mãi |

Khác biệt giữa hai mức đầu là **thời gian thật**. Sequential cho phép mọi người cùng thấy một lịch sử chậm hơn đồng hồ.

## Lời hứa theo phiên

Nhiều khi chỉ cần người dùng không thấy chính mình bị lừa. Đó là **session guarantees**:

- **Read your writes**: tôi thấy thứ tôi vừa ghi.
- **Monotonic reads**: đã thấy bản mới thì không thấy lại bản cũ.
- **Monotonic writes**: các lệnh ghi của tôi được áp dụng đúng thứ tự.
- **Writes follow reads**: tôi ghi sau khi đọc X, thì ai thấy bản ghi đó cũng thấy X.

Một cách làm: phiên nhớ **version** cao nhất đã ghi và đã đọc. Chỉ đọc từ bản sao đã tới version đó, không có thì đọc primary.

## Chọn theo từng thao tác

| Thao tác (tải ví dụ) | Mức cần | Đường đi |
|---|---|---|
| Đặt sân, 8/s | linearizable cho giờ sân đó | ghi vào primary, database chặn trùng |
| "Đơn của tôi", 20/s | read your writes, monotonic reads | replica đủ mới, không thì primary |
| Lịch trống, 400/s | eventual, cũ tối đa 10 giây | replica hoặc cache |

Lịch trống cũ chỉ làm khách bấm vào giờ đã mất. Primary vẫn từ chối, nên không trùng.

## Một quyết định: chờ bản sao ở đâu

PostgreSQL cho đặt `synchronous_commit` theo từng transaction. Có replica đồng bộ, mức `on` chờ bản sao ghi xuống đĩa. Mức `remote_apply` chờ cả việc áp dụng, nên đọc trên bản sao đó thấy ngay.

| Số ví dụ | Bản đồng bộ cùng region, khác zone | Bản đồng bộ khác region |
|---|---|---|
| Thêm vào mỗi lần ghi | 2 ms | 60 ms |
| Thời gian giữ khóa (10 ms việc + phần chờ) | 12 ms | 70 ms |
| Số lần đặt một sân mỗi giây, xếp hàng sau khóa | khoảng 83 | khoảng 14 |
| Mất cả region | mất vài giao dịch cuối | không mất |

Một sân không bao giờ nhận 14 lượt đặt mỗi giây liên tục, nhưng phút mở lịch có thể gần. **Chọn cùng region**, sao lưu sang region khác theo kiểu bất đồng bộ. Cái giá của lựa chọn: mất region thì mất vài giây đơn gần nhất. Cái giá của phương án bị bỏ: mọi lần đặt chậm thêm 60 ms, mỗi ngày, để phòng một sự cố hiếm.

## Chờ đồng bộ làm giảm độ sẵn sàng ghi

Tài liệu PostgreSQL cảnh báo: bản đồng bộ duy nhất chết thì commit có thể treo mãi, khóa vẫn giữ. Muốn tránh, khai nhiều ứng viên, ví dụ `ANY 1 (s1, s2)`. Khi đó một bản chết không chặn ghi.

## Toán độ sẵn sàng

Phụ thuộc **nối tiếp** (cần tất cả): nhân các tỷ lệ. Phụ thuộc **song song** (cần một): 1 trừ tích các tỷ lệ hỏng.

```text title="Số ví dụ"
hai app 99%, song song:      1 − 0,01 × 0,01            = 99,99%
load balancer 99,99%, hai app, database 99,95%, nối tiếp:
0,9999 × 0,9999 × 0,9995                                ≈ 99,93%
30 ngày = 43.200 phút, ngừng khoảng 0,07% × 43.200      ≈ 30 phút
```

Phép song song giả định hai bản hỏng **độc lập**. Cùng một bản deploy lỗi làm cả hai chết thì dư thừa không cứu được. Thời gian phát hiện và chuyển đổi cũng phải tính là ngừng.

Để ý database 99,95% chiếm hơn nửa phần ngừng. Thêm app thứ ba gần như không đổi gì.

:::key
Hỏi **thao tác này cần lời hứa gì**, rồi trả giá độ trễ và độ sẵn sàng cho đúng lời hứa đó.
:::

# lam-theo

## Token theo phiên

:::walk go session.go
type Session struct{ floor uint64 }

func (s *Session) Wrote(v uint64) { s.floor = max(s.floor, v) }

func (s *Session) Read(replica, primary Store) Row {
	src := replica
	if replica.Version() < s.floor {
		src = primary
	}
	row := src.Get()
	s.floor = max(s.floor, row.Version)
	return row
}
---
1 | `floor` là version thấp nhất phiên này chấp nhận đọc.
3 | Ghi xong thì nâng sàn: đó là read your writes.
6-9 | Replica chưa đuổi kịp thì đi primary.
10-11 | Đọc được bản nào thì nâng sàn tới đó: đó là monotonic reads.
:::

Version ở đây là vị trí của dòng thay đổi trên primary và tăng dần. Trên nhiều instance app, `floor` phải đi theo người dùng, ví dụ trong cookie đã ký.

:::parsons go
prompt: Xếp các bước chọn mức nhất quán cho một tính năng đọc dữ liệu có bản sao.
liệt kê từng thao tác đọc và ghi của tính năng
ghi điều xấu nhất xảy ra nếu thao tác đó thấy bản cũ
chọn mức yếu nhất vẫn ngăn được điều đó
định đường đi: primary, replica đủ mới hay cache
đo độ trễ và lượng tải dồn về primary
viết test giả lập replica trễ
:::

:::scene leader-election
Mở tab "Thử thay đổi". Bấm "Cắt mạng 2 | 3", đợi phía 3 node bầu xong rồi thử "Ghi vào" từng leader. Xem "Mục đã commit" và "Mục chưa commit": đó là lựa chọn C khi có partition.
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
Đường đặt sân của MONSPORT đọc và ghi trong một transaction, trên một database. Nó khóa dòng sân trước khi làm tiếp:

```ts
await tx.$executeRaw`SELECT 1 FROM "Court" WHERE "id" = ${courtId}::uuid FOR UPDATE`;
```

Vì không đọc từ bản sao nào, đường này không gặp chuyện đọc cũ kể trên. Nếu sau này thêm replica, đường đặt sân nên ở lại primary.
:::

:::pitfall "Database của tôi là CP nên mọi thứ nhất quán"
Đọc từ replica bất đồng bộ hay từ cache thì đường đọc đó không còn linearizable. Phải xét cả đường đi, không xét nhãn.
:::

:::pitfall Read your writes chỉ trên một máy
Nhớ sàn trong bộ nhớ của instance A thì request kế vào instance B sẽ quên.
:::

## Khi nào không cần bàn

- Một database, không replica, không cache: bạn đang đọc từ một nguồn, hãy chú ý isolation level thay vì CAP.
- Số liệu thống kê xem theo ngày: eventual là đủ.
- Chưa đo thấy primary quá tải: đừng mở đường đọc bản sao chỉ để "chuẩn bị".
