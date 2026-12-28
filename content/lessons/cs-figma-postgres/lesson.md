# doan

## Database giờ cao điểm đã 70% CPU

Chuyện giả định, số là ví dụ. App đặt sân lớn nhanh. Tối thứ sáu, máy PostgreSQL lên 70% CPU. Lưu lượng tăng gấp đôi mỗi năm.

Trong cuộc họp, một người đề xuất chuyển sang database phân tán. Người khác đề xuất NoSQL.

Figma gặp tình huống tương tự năm 2020. Họ có một database Postgres lớn trên Amazon RDS, CPU giờ đỉnh trên 65%, lưu lượng database tăng khoảng 3 lần mỗi năm.

:::predict
q: Figma làm gì để qua đoạn đó?
- Chuyển toàn bộ dữ liệu sang một database NoSQL tự mở rộng
- Viết lại backend để mỗi bảng được chia ngang ngay lập tức
* Mua thời gian từng nấc: máy to, replica, pooler, rồi tách nhóm bảng
- Đặt cache trước mọi query và giữ nguyên database như cũ
why: Họ nâng máy lên cỡ lớn nhất, thêm read replica và **PgBouncer** (bộ gộp kết nối), đưa tính năng mới sang database mới. Sau đó tách các nhóm bảng sang database riêng. Chia ngang để sau.
:::

Read replica là nấc rẻ cho tải đọc. Cái giá của nó là dữ liệu chậm.

:::sim replication-lag
Đặt "Lag replica 1 (ví dụ)" là 2000ms, chọn "Read-your-writes: chờ LSN", bấm "Ghi" rồi "Đọc". Xem phải chờ bao lâu.
:::

# hieu

## Vì sao không đọc hết từ replica

Figma viết rằng không phải lượt đọc nào cũng chuyển được sang replica, vì ứng dụng nhạy với độ trễ sao chép. Tải **ghi** cũng chiếm phần lớn, mà replica không đỡ được ghi. Bài replication đã nói kỹ.

## Nấc 1: tách dọc theo nhóm bảng

**Vertical partitioning** ở đây là chuyển **cả nhóm bảng** sang database riêng. Mỗi bảng vẫn nguyên vẹn. Figma chọn nhóm theo hai tiêu chí:

- **Tác động**: nhóm đó có chiếm phần tải đáng kể không. Họ đo số phiên đang hoạt động theo bảng, lấy mẫu `pg_stat_activity`.
- **Độ tách rời**: nhóm đó ít JOIN và transaction với bảng khác không.

Họ không đoán tiêu chí thứ hai. Họ gắn bộ ghi vào ứng dụng để xem query và transaction thật chạm những bảng nào.

Tách ra thì mất JOIN, transaction và khóa ngoại giữa hai bên.

## Chuyển một nhóm bảng mà gần như không dừng

**LSN** là vị trí trong nhật ký ghi (WAL) của Postgres. Trình tự của Figma, rút gọn:

1. Chép dữ liệu sang database mới bằng **logical replication**, tức chép theo thay đổi của dòng, chọn được từng bảng.
2. Tạm dừng query mới ở PgBouncer, hủy vài query còn dở.
3. Lấy LSN của database cũ, chờ database mới replay qua mốc đó.
4. Đổi chiều sao chép từ mới về cũ, để còn đường lùi.
5. Đổi route sang database mới và cho query chạy tiếp.

Chép lần đầu chậm vì index bị cập nhật từng dòng. Họ bỏ index ở đích, chép xong mới dựng lại, rút từ nhiều ngày còn vài giờ. Mỗi lần chuyển, khoảng 30 giây có một phần request lỗi (cỡ 2%). Cuối 2022 họ có một tá database tách dọc.

## Nấc 2: chia ngang, khi một bảng quá to

Tách dọc có trần: đơn vị nhỏ nhất là **một bảng**. Một số bảng của Figma đã tới vài terabyte và hàng tỷ dòng. `VACUUM`, việc dọn bắt buộc của Postgres, bắt đầu ảnh hưởng độ tin cậy. Lượng ghi cũng sắp chạm trần IOPS của RDS.

Họ xem CockroachDB, TiDB, Spanner, Vitess, và vẫn chọn tự chia trên Postgres. Lý do theo bài 2024:

- Đổi kho là một cuộc di trú lớn, trong khi họ chỉ còn vài tháng dư địa.
- Đội đã hiểu rõ cách vận hành RDS Postgres. Đổi là học lại từ đầu.
- Mô hình dữ liệu quan hệ phức tạp, NoSQL đòi viết lại gần hết backend.

Họ cũng nói sẽ xem lại quyết định này khi có thời gian. Đây là lựa chọn theo hoàn cảnh, không phải chân lý.

### Bốn ý trong cách chia

Cách chọn shard key đã học ở bài sharding. Figma thêm bốn ý:

- **Colo**: các bảng cùng shard key, cùng cách chia. Trong một colo, JOIN và transaction vẫn dùng được khi giới hạn ở một giá trị khóa. Khóa của họ gồm user, file, tổ chức. Họ băm khóa vì nhiều id tăng theo thời gian.
- **Shard logic trước, shard vật lý sau**: mỗi shard logic là một **view** trên cùng database. App chạy như đã chia, lỗi thì tắt cờ là quay lại trong vài giây.
- **DBProxy**: một service Go đứng giữa app và PgBouncer, đọc SQL, tìm shard key, chọn database.
- **Shadow readiness**: chạy thử bộ lập kế hoạch trên query thật, để biết khóa nào làm query nào hỏng, trước khi chia.

```sql title="Shard logic bằng view (hash_key là hàm ví dụ)"
CREATE VIEW booking_shard_0 AS
SELECT * FROM booking
WHERE hash_key(venue_id) >= 0 AND hash_key(venue_id) < 16;
```

Thiếu shard key thì query phải **scatter-gather**: hỏi mọi shard rồi gộp. DBProxy chỉ hỗ trợ một tập con SQL, đủ cho 90% query phổ biến. JOIN chỉ được phép trong cùng colo và trên shard key. Họ không làm transaction nguyên tử xuyên shard.

Bảng đầu tiên được chia tháng 9 năm 2023, sau khoảng chín tháng làm. Lúc chuyển, primary bị gián đoạn một phần khoảng 10 giây.

:::key
Mỗi nấc chỉ đi khi đã **đo** được trần của nấc trước. Và mỗi nấc đều có đường lùi.
:::

# lam-theo

## Nấc đầu cho app đặt sân: tách nhóm bảng

Giả sử chat và thông báo ghi nhiều nhất. Bạn cho chúng sang database riêng, và ép code không được lén trộn hai bên.

:::walk go groups.go
var groupOf = map[string]string{
	"booking": "core", "court": "core", "venue": "core",
	"message": "social", "notification": "social",
}

func (r *Router) Pick(tables ...string) (*sql.DB, error) {
	group := ""
	for _, t := range tables {
		g, ok := groupOf[t]
		if !ok {
			return nil, fmt.Errorf("bảng %q chưa khai nhóm", t)
		}
		if group != "" && g != group {
			return nil, ErrCrossGroup
		}
		group = g
	}
	if group == "" {
		return nil, errors.New("chưa nêu bảng nào")
	}
	return r.dbs[group], nil
}
---
1-4 | Danh sách nhóm nằm một chỗ. Ban đầu cả hai nhóm có thể trỏ cùng một database.
10-12 | Bảng mới quên khai nhóm thì lỗi ngay, không được đoán.
13-15 | JOIN hay transaction chạm hai nhóm bị từ chối. Chạy bước này **trước** khi tách để tìm chỗ phải sửa.
18-20 | Không nêu bảng thì không biết đi đâu.
:::

Đó là cùng ý với việc Figma chuẩn bị ở tầng ứng dụng trước khi di chuyển dữ liệu.

:::parsons go
prompt: Xếp các bước chuyển một nhóm bảng sang database mới, khi logical replication đã gần kịp.
tạm dừng query mới của nhóm bảng ở pooler
đợi ngắn rồi hủy các query còn dở
lsn := vị trí WAL hiện tại của database cũ
chờ database mới replay qua lsn
dừng chép cũ sang mới, bật chép ngược mới về cũ
đổi route sang database mới
cho query chạy tiếp
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT dùng một database PostgreSQL. Schema cho thấy hai việc phải làm trước nếu muốn đi các nấc trên:

```prisma
model Booking {
  id              String        @id @default(uuid(7)) @db.Uuid
  courtId         String        @db.Uuid
```

`Booking` không có cột `venueId`, chỉ `Court` có. Chia theo cụm sân sẽ phải thêm cột và điền dữ liệu cũ. `Notification` có khóa ngoại tới `Booking`, nên tách nó sang database khác sẽ mất ràng buộc đó.
:::

:::pitfall Tách bảng vì tên gọi
"Chat thì tách" là đoán. Đo tải theo bảng, rồi xem transaction thật có chạm bảng khác không.
:::

:::pitfall Chia vật lý trước khi app sẵn sàng
Lỗi định tuyến phát hiện sau khi dữ liệu đã rời nhau rất khó lùi. Chia logic trước, đổi một cờ là quay lại.
:::

## Khi nào đừng làm theo

- 70% CPU thường hạ được nhiều bằng index, sửa query N+1 và cache. Làm các việc đó trước.
- Một máy lớn hơn tốn tiền, nhưng rẻ hơn nhiều tháng của một đội.
- DBProxy là một database engine thu nhỏ. Figma có đội database riêng. Nếu cần chia ngang, hãy xem sản phẩm có sẵn trước.
- Chưa đo được trần thì chưa biết còn bao nhiêu dư địa. Đo đã.
