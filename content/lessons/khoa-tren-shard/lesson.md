# doan

## Bốn shard, một máy làm hết việc

Chuyện giả định, số là ví dụ. Đơn đặt sân được chia vào 4 database theo **quý tạo đơn**: quý 1 vào máy 1, quý 2 vào máy 2, cứ thế. Cách này dễ hiểu và dễ xóa dữ liệu cũ.

Tháng 11, máy 4 chạy 90% CPU. Ba máy kia dưới 10%. Dữ liệu trên bốn máy gần bằng nhau. Có người đề nghị: sang năm chia theo tháng, thêm 8 máy nữa.

:::predict
q: Chia theo tháng và thêm máy thì máy đang quá tải có nhẹ đi không?
- Có, vì mỗi máy giờ chỉ giữ một phần ba dữ liệu
- Có, vì 12 máy chia nhau lượt ghi đều hơn 4 máy
* Không, mọi đơn mới vẫn vào máy của tháng hiện tại
- Không, vì số CPU tổng cộng của cụm không đổi
why: Tải ghi đi theo **dòng mới**, không theo dữ liệu đã có. Khóa tăng dần như thời gian hay số tự tăng, chia theo khoảng, thì mọi dòng mới rơi vào khoảng cuối. Thêm máy chỉ chuyển điểm nóng sang máy mới nhất.
:::

Bài sharding đã nói cách chọn shard key: ở đây là `venue_id`. Đổi khóa xong, lượt ghi trải ra bốn máy. Nhưng bốn việc trước đây database làm hộ bạn giờ không còn: cấp ID, tìm theo cột khác, giữ duy nhất và giữ cân.

# hieu

## ID không trùng giữa các shard

`bigserial` đếm riêng trong từng database, nên hai shard cùng cấp đơn 1001. Callback thanh toán chỉ mang số 1001 sẽ tìm thấy hai đơn. Nhảy số đếm lên cao chỉ cứu đơn cũ, không cứu đơn mới.

### Cách 1: cấp theo khối

Một nơi trung tâm giữ số đếm. Mỗi instance xin một **khối**, ví dụ 1000 số, rồi tự phát dần. Nơi trung tâm chỉ bị gọi 1 lần cho 1000 đơn. `CACHE` của sequence PostgreSQL làm đúng ý này cho từng session.

Cái giá: instance chết thì phần còn lại của khối mất, dãy có lỗ. ID cũng không còn theo thứ tự thời gian giữa các instance.

### Cách 2: UUIDv7

128 bit: 48 bit đầu là thời gian tính bằng mili giây, phần còn lại chủ yếu ngẫu nhiên. Không cần hỏi ai. Chèn vào index gần theo thứ tự. ID không nói đơn nằm ở shard nào, và ai cầm ID cũng đọc được giờ tạo.

### Cách 3: thời gian, shard, số đếm

Kiểu này hay gọi là Snowflake. Một số 63 bit, vừa `BIGINT`:

| Phần | Số bit | Đủ cho |
|---|---|---|
| Thời gian (ms từ mốc riêng) | 41 | 2^41 ms, gần 70 năm |
| Shard logic | 10 | 1024 shard |
| Số đếm trong 1 ms | 12 | 4096 ID mỗi ms mỗi shard |

**Shard logic** là số bucket cố định trong danh bạ ở bài sharding, không phải số máy. Có ID là biết bucket, tra danh bạ là biết máy. Callback hỏi đúng một database.

Cái giá: công thức từ cụm sân ra shard logic bị đóng đinh vào mọi ID đã phát. Hai tiến trình cùng phát cho một shard phải có cách không trùng. Đồng hồ có thể **lùi** khi máy chỉnh giờ, nên bộ sinh phải tự chặn. JavaScript chỉ giữ chính xác số nguyên tới 2^53 − 1, nên gửi ID qua JSON dưới dạng chuỗi.

| Lúc tra bạn có gì? | Chọn |
|---|---|
| Chỉ có ID (callback, link trong email) | ID chứa shard logic |
| ID kèm `venue_id` | UUIDv7 |
| Một database | `bigserial` hay UUIDv7 đều ổn |

## Tìm theo số điện thoại

Khách gọi: "Tôi đặt sân mà quên mất cụm nào". Nhân viên chỉ có số điện thoại. Số đó không cho biết `venue_id`, nên app phải hỏi **mọi** shard rồi gộp. Cách này gọi là **scatter-gather** (rải ra rồi gom về).

Gọi song song thì thời gian bằng shard **chậm nhất**. Ví dụ bốn shard trả sau 20, 25, 30 và 900 ms: người dùng chờ 900 ms, kể cả khi shard chậm không có đơn nào. Càng nhiều shard càng dễ dính. Nếu mỗi shard chậm trong 1% thời gian, độc lập nhau, thì hỏi 8 shard gặp chậm khoảng 1 − 0,99^8 ≈ 8% số lần. Mỗi lần tìm còn tốn một query trên từng máy.

**Lookup index** là bảng dẫn xuất khóa theo đúng cột bạn tìm: `phone -> (venue_id, booking_id)`. Tra bảng này trước, rồi chỉ hỏi những shard có đơn. Nó nằm ngoài các shard, nên không chung transaction với đơn. Ghi nó bằng cách nào?

- **Ghi trước đơn**, như mã đơn ở bài sharding: không bao giờ thiếu, nhưng đường đặt sân chậm thêm một lần ghi.
- **Ghi sau qua outbox**, như bài outbox: đường đặt sân không phải chờ, nhưng bảng tra trễ vài giây.

Với outbox, bảng tra cũ theo ba cách:

| Cũ kiểu gì | Người dùng thấy | Xử lý |
|---|---|---|
| Đơn mới chưa tới | Tìm không ra | Theo dõi độ trễ của worker |
| Đơn đã đổi số hay đã xóa | Trỏ sai | Đọc đơn từ shard rồi lọc lại |
| Một lần ghi bị mất | Không bao giờ ra | Job đối soát dựng lại từ shard |

Shard là **nguồn sự thật**, bảng tra dựng lại được. Màn hình ít dùng và phải đúng tức thì thì cứ giữ scatter-gather.

## Duy nhất trong shard không phải duy nhất toàn hệ

Mỗi cụm sân có link riêng, như `/san/thong-nhat`. Mỗi shard có `UNIQUE (slug)`, mà hai cụm ở hai shard vẫn cùng lấy được `thong-nhat`. Không database nào báo lỗi. Đây cũng không phải race: hai lần đăng ký có thể cách nhau cả tháng.

Một giá trị duy nhất toàn hệ cần **đúng một nơi quyết định**: bảng `venue_slug` với khóa chính là `slug`, ở một database nhỏ dùng chung. Đăng ký thành ba lần ghi:

1. **Giữ chỗ**: chèn `slug` với trạng thái `reserved`, kèm token của lần đăng ký này.
2. **Tạo** cụm sân trên shard của nó.
3. **Kích hoạt**: đổi sang `active`, chỉ khi dòng vẫn mang token đó.

Thứ tự quan trọng. Giữ chỗ trước thì sự cố chỉ để lại một chỗ giữ thừa. Tạo trước thì có thể ra cụm sân trùng tên.

Một job dọn chỗ giữ quá hạn. Nó không được xóa vội: tiến trình cũ có thể đã tạo xong cụm sân, hoặc đang tạo chậm. Đã tạo thì job kích hoạt hộ. Chưa tạo thì job xóa chỗ giữ. Lần kích hoạt muộn sẽ thất bại, và tiến trình cũ phải tự gỡ cụm sân nó vừa tạo.

Giá: thêm hai lần ghi và một điểm phụ thuộc. Database chung sập thì không đăng ký cụm mới được. Chấp nhận được cho việc hiếm, không nên đặt trên đường đặt sân.

## Đều số khóa, lệch dung lượng

Băm `venue_id` chia đều **số cụm sân**, không chia đều **cỡ** của chúng. Ví dụ mỗi database giữ 64 bucket, đĩa đã dùng 85%, 45%, 42% và 40%. Trung bình 53%. Độ lệch = đầy nhất / trung bình = 85 / 53 ≈ 1,6.

Chờ thêm không tự hết, vì các cụm lớn vẫn ở đó. Đổi hàm băm thì chuyển gần hết dữ liệu. Danh bạ cho phép làm nhẹ hơn: chuyển **vài bucket nặng nhất** từ máy đầy sang máy rảnh. Chuyển hai bucket nặng 9 và 8 điểm đi hai máy rảnh nhất, máy đầy còn 68%. Độ lệch còn 68 / 53 ≈ 1,3.

:::scene hash-ring
Mở tab "Thử thay đổi", chọn "Vòng băm". Kéo "Số node ảo cho mỗi node" lên cao và xem ô "Node nặng nhất so với trung bình". Ô này chỉ đếm khóa, vì mọi khóa trong cảnh nặng như nhau.
:::

Trong cảnh, nhiều node ảo làm số khóa gần đều. Trong app thật, mỗi khóa là một cụm sân có cỡ riêng, nên đếm khóa không thấy được độ lệch.

Một cụm quá lớn có thể làm một bucket lấn át cả máy. Khi đó chuyển riêng cụm ấy bằng dòng ghi đè trong danh bạ. Cách chuyển khi app vẫn chạy là bài sau.

:::key
Sau khi chia shard, database chỉ còn bảo đảm trong phạm vi **một** shard. Việc gì vượt shard thì phải có một nơi chịu trách nhiệm: ID, bảng tra, bảng tên.
:::

# lam-theo

## Tìm qua bảng tra trong Go

:::walk go find.go
func (s *Search) ByPhone(ctx context.Context, phone string) ([]Booking, error) {
	refs, err := s.lookup.ByPhone(ctx, phone)
	if err != nil {
		return nil, err
	}
	byShard := map[int][]int64{}
	for _, r := range refs {
		shard := s.directory.Shard(r.VenueID)
		byShard[shard] = append(byShard[shard], r.BookingID)
	}
	var out []Booking
	for shard, ids := range byShard {
		rows, err := s.shards[shard].Bookings(ctx, ids)
		if err != nil {
			return nil, err
		}
		for _, b := range rows {
			if b.Phone == phone {
				out = append(out, b)
			}
		}
	}
	return out, nil
}
---
2-5 | Hỏi bảng tra trước. Nó cho biết đơn nằm ở cụm nào.
6-10 | Gom theo shard để mỗi shard chỉ bị hỏi một lần.
12-16 | Chỉ chạm shard có đơn. Ví dụ này gọi lần lượt cho dễ đọc. Nhiều shard thì gọi song song và đặt timeout.
17-20 | Bảng tra có thể cũ, nên lọc lại bằng dữ liệu thật trên shard.
:::

:::parsons go
prompt: Xếp các bước đăng ký tên cụm sân sao cho không bao giờ có hai cụm dùng chung tên.
token := mã ngẫu nhiên cho lần đăng ký này
if !names.Reserve(slug, token) { return ErrTaken }
if err := shard.Create(venue); err != nil { return err }
if !names.Activate(slug, token) {
	shard.Delete(venue.ID)
	return ErrExpired
}
return nil
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT chạy trên một database, không sharding. Xem schema để biết nếu chia theo cụm sân thì chỗ nào đổi.

```prisma
model Court {
  // ...
  @@unique([venueId, name])
}
```

- Khóa chính của `User`, `Court`, `Booking` là `uuid(7)`, nên hai database không cấp trùng ID.
- `Court` duy nhất theo `(venueId, name)`. Ràng buộc chứa shard key, nên từng shard tự giữ được.
- `User.phone` là `@unique` và không gắn với cụm sân. Nếu bảng tài khoản cũng bị chia, nó cần một bảng giữ chỗ chung.
- `Booking` không có cột `venueId`, chỉ có `courtId`. Chia theo cụm sân thì phải thêm cột đó trước.
:::

:::pitfall Gửi ID 64 bit dưới dạng số JSON
Trình duyệt làm tròn số lớn hơn 2^53 − 1. Hai đơn khác nhau có thể thành cùng một số. Gửi chuỗi.
:::

:::pitfall Xóa chỗ giữ tên chỉ vì quá hạn
"Quá 15 phút" không chứng minh cụm sân chưa được tạo. Hãy hỏi shard trước, và luôn kiểm tra token khi kích hoạt.
:::

## Khi một database vẫn đủ

Thử tính trước khi chia. Ví dụ 20.000 đơn mỗi ngày là khoảng 7,3 triệu đơn mỗi năm. Nếu mỗi đơn chiếm 1 KB cả index, đó là khoảng 7,3 GB mỗi năm. Trung bình chưa tới 0,3 đơn mỗi giây. Các số này là giả định, hãy thay bằng số đo của bạn.

Ở mức đó, một database là đủ. Bạn được `UNIQUE`, `JOIN`, transaction và một số đếm, không cần dòng code nào của bài này. Chỉ chia khi đo tải thấy máy ghi đã chạm trần, như bài sharding.
