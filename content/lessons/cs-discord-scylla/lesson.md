# doan

## Một thông báo giải đấu, 5.000 người mở cùng kênh

Chuyện giả định, số là ví dụ. App đặt sân có kênh chat cho mỗi cụm sân. Ban tổ chức đăng lịch giải và gắn thẻ tất cả.

Trong vài giây, 5.000 điện thoại cùng mở kênh và xin 50 tin mới nhất. Database có ba bản sao và trước đó chạy nhàn. Giờ độ trễ tăng vọt, và cả những kênh khác cũng chậm.

Bài viết năm 2023 của Discord dùng đúng cảnh thông báo gắn thẻ mọi người để giải thích điểm nóng.

:::predict
q: Vì sao thêm máy database gần như không cứu được kênh đang nóng?
- Vì máy mới phải chép hết dữ liệu trước khi nhận việc
* Vì mọi request đọc cùng một phân vùng, nằm trên đúng vài máy đó
- Vì database chỉ cho một người đọc một kênh tại một thời điểm
- Vì thông báo gắn thẻ làm hỏng cache của toàn bộ cụm máy
why: Một phân vùng nằm trên một nhóm bản sao cố định. Thêm máy chỉ chia **các phân vùng** ra rộng hơn. Nó không chia **một phân vùng** ra. Gọi là **hot partition**.
:::

:::sim partition-log
Đặt "Số partition" là 3 và "Số consumer trong group" là 5, rồi xem ai ngồi không. Sau đó so "Key = booking id" với "Key ngẫu nhiên".
:::

Mô phỏng này là log kiểu Kafka, không phải Discord. Điều nó cho thấy vẫn đúng ở đây: **khóa** quyết định dữ liệu vào đâu, và một phân vùng không tự chia đôi. Nó không mô hình hot partition.

# hieu

## Ba đời kho tin nhắn

Theo hai bài viết của Discord:

| Năm | Database | Vì sao đổi |
|---|---|---|
| 2015 | MongoDB, một replica set | Đến khoảng 100 triệu tin, dữ liệu và index không còn vừa RAM |
| 2017 | Cassandra, 12 node, 3 bản sao | Thêm máy được, chịu mất node, ít việc vận hành |
| 2022 | ScyllaDB | Cassandra đã lên 177 node, độ trễ thất thường, trực đêm nhiều |

Lần đầu họ chọn MongoDB để làm nhanh sản phẩm, và **đã tính trước** việc sẽ chuyển.

## Khóa phân vùng: kênh và khoảng thời gian

Cassandra chia dữ liệu theo **partition key**. Trong một phân vùng, các dòng được sắp theo **clustering key**. Discord hỏi "tin mới nhất của kênh này", nên khóa là kênh, sắp theo mã tin.

Mã tin là **Snowflake**: một số 64 bit mà phần đầu là thời gian. Sắp theo mã cũng là sắp theo giờ.

Chỉ dùng `channel_id` thì một kênh sống nhiều năm thành một phân vùng khổng lồ. Họ thấy cảnh báo phân vùng trên 100 MB. Lời giải năm 2017 là thêm **bucket**, một khoảng khoảng 10 ngày:

```sql title="Lược đồ rút gọn theo bài 2017"
CREATE TABLE messages (
  channel_id bigint,
  bucket     int,
  message_id bigint,
  author_id  bigint,
  content    text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
```

Đọc tin mới nhất là đọc bucket hiện tại, chưa đủ thì lùi một bucket. Kênh vắng phải lùi nhiều lần.

Bucket giới hạn **kích thước**, không giới hạn **tải**. Mọi người đang đọc tin mới vẫn dồn vào bucket hiện tại.

## Điều gì làm Cassandra mệt

- **Tombstone**: xóa trong Cassandra là ghi một dấu "đã xóa", dọn sau. Một kênh chỉ còn một tin nhưng đã xóa hàng triệu tin mất 20 giây để mở. Họ giảm thời gian giữ tombstone từ 10 ngày xuống 2, và nhớ bucket rỗng.
- **Compaction**: gộp các file trên đĩa. Chạy không kịp thì đọc càng đắt.
- **GC pause**: máy ảo Java dừng để dọn bộ nhớ, làm độ trễ nhảy. ScyllaDB viết bằng C++ nên không có bộ dọn rác kiểu này.
- **Hot partition**: đọc và ghi dùng **quorum**, tức đa số bản sao phải trả lời. Một máy quá tải kéo chậm mọi query đi qua nó.

:::sim quorum-rw
Giữ N = 3, W = 2, R = 1. Bấm "Ghi" rồi "Đọc xui nhất". Kéo R lên 2 và làm lại: xem dòng "R + W".
:::

## Lớp data service: che chắn database

ScyllaDB vẫn có thể có hot partition. Vì vậy họ thêm một lớp đứng giữa API và database, viết bằng Rust. Nó không chứa nghiệp vụ. Nó làm hai việc:

- **Request coalescing** (gộp request): nhiều người xin cùng một thứ cùng lúc thì chỉ một query đi xuống. Những người tới sau đăng ký chờ kết quả đó.
- **Định tuyến theo kênh**: request của cùng một kênh luôn tới cùng một instance, bằng consistent hashing. Nhờ vậy chúng gặp nhau để được gộp.

Thiếu định tuyến, 10 instance có thể gửi 10 query giống nhau. Gộp chỉ xảy ra trong một process.

Gộp khác cache. Kết quả bị quên ngay khi query xong, nên không có chuyện dữ liệu cũ kéo dài. Bài cache đã dùng `singleflight`; bài này bạn tự viết nó.

## Chuyển nhà

Họ viết công cụ chuyển dữ liệu bằng Rust, đọc theo từng khoảng token và lưu điểm dừng. Ước tính giảm từ ba tháng còn chín ngày, tốc độ tới 3,2 triệu tin mỗi giây. Một phần nhỏ request đọc cả hai database để so kết quả. Họ đổi sang ScyllaDB tháng 5 năm 2022.

Theo bài 2023: 177 node Cassandra thành 72 node ScyllaDB. Đọc lịch sử tin từ p99 40–125 ms còn 15 ms. **p99** là mốc mà 99% lượt nhanh hơn. Đây là số của cỡ Discord, phần cứng của Discord, không phải lời hứa cho bạn.

:::key
Khóa phân vùng quyết định **cả** kích thước lẫn điểm nóng. Bucket trị kích thước. Gộp request và cache mới trị điểm nóng đọc.
:::

# lam-theo

## Đưa hai ý đó vào chat của app đặt sân

Mỗi instance chọn đúng chủ của kênh, rồi gộp các lần đọc giống nhau.

:::walk go chat.go
func owner(instances []string, channel string) string {
	best, bestScore := "", uint64(0)
	for _, in := range instances {
		h := fnv.New64a()
		h.Write([]byte(in + "/" + channel))
		if s := h.Sum64(); s >= bestScore {
			best, bestScore = in, s
		}
	}
	return best
}

var group singleflight.Group

func (s *Service) Latest(ctx context.Context, channel string) ([]Message, error) {
	ch := group.DoChan(channel, func() (any, error) {
		c, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
		defer cancel()
		return s.repo.Latest(c, channel, 50)
	})
	select {
	case r := <-ch:
		if r.Err != nil {
			return nil, r.Err
		}
		return slices.Clone(r.Val.([]Message)), nil
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}
---
1-11 | **Rendezvous hashing**, một dạng consistent hashing: instance có điểm cao nhất làm chủ kênh. Bớt một instance chỉ đổi chủ các kênh của nó.
16 | Khóa gộp là kênh. Câu hỏi khác nhau, như trang cũ hơn, phải có khóa khác nhau.
17-19 | Query chung không chết theo người đầu tiên bỏ đi. Nó vẫn có hạn riêng.
21-26 | Ai cũng nhận bản sao slice, để người này sửa không ảnh hưởng người kia.
27-28 | Người hết kiên nhẫn rời hàng, query vẫn chạy cho người khác.
:::

Gộp dùng chung cả **lỗi**: một lần database trục trặc thì cả đám nhận lỗi. Và kiểm tra quyền phải làm **trước** khi gộp, riêng cho từng người.

:::parsons go
prompt: Xếp các bước đổi kho tin nhắn của app đặt sân mà không dừng máy.
dựng kho mới, chưa cho ai đọc
ghi mọi tin mới vào cả kho cũ lẫn kho mới
chép lịch sử cũ theo từng khoảng, lưu điểm dừng
đọc đối chiếu một phần request ở cả hai kho
chuyển đọc chính sang kho mới
ngừng ghi vào kho cũ sau thời gian theo dõi
:::

Đây là khung chung, không phải trình tự của Discord. Ghi đôi có thể lệch khi một bên lỗi, nên bước đối chiếu là bắt buộc.

:::monsport apps/api/prisma/schema.prisma
Thứ gần nhất trong MONSPORT với "tin mới nhất của một người" là bảng `Notification`:

```prisma
  @@index([userId, createdAt(sort: Desc)])
  @@index([userId, readAt])
```

Id là UUIDv7, có phần đầu là thời gian, cùng ý với Snowflake. Index đặt người trước, thời gian sau, giống partition key rồi clustering key. Đây vẫn là một bảng PostgreSQL thường, không chia bucket.
:::

:::pitfall Chọn bucket theo cảm tính
Hãy tính: số tin mỗi ngày × số byte mỗi tin × số ngày. Ví dụ 100.000 tin × 1 KB × 10 ngày là khoảng 1 GB, vượt xa mốc 100 MB.
:::

:::pitfall Gộp cả request ghi
Hai lần "gửi tin" giống nhau là hai tin. Chỉ gộp **đọc**. Chống gửi trùng là việc của idempotency key.
:::

## Khi nào đừng làm theo

- Vài triệu tin nhắn nằm thoải mái trong PostgreSQL với một index đúng. Đo trước khi đổi.
- Cassandra và ScyllaDB bắt bạn thiết kế bảng theo từng query, không có JOIN. Ghi đè và xóa có luật riêng.
- Đội nhỏ không có người vận hành cụm thì dùng dịch vụ có người lo, hoặc ở lại chỗ cũ.
- Lớp data service là thêm một service phải deploy và giám sát. Một app một instance chỉ cần `singleflight` ngay trong app.
