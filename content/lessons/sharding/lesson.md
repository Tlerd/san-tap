# doan

## Thêm máy thứ năm, chuyển gần hết dữ liệu

Chuyện giả định, số là ví dụ. Nền tảng đặt sân đã lớn. Đơn đặt sân nằm trên 4 database, chia bằng `venue_id % 4`, với `venue_id` là mã cụm sân. Tổng cộng 2 TB.

Đĩa của cả bốn máy sắp đầy. Bạn quyết định thêm máy thứ năm và đổi công thức thành `venue_id % 5`. Trước khi chạy, bạn thử đếm số khóa đổi chủ.

:::predict
q: Đổi từ `% 4` sang `% 5`, khoảng bao nhiêu phần dữ liệu phải chuyển sang database khác?
- Khoảng 20%, đúng bằng phần của máy mới
- Khoảng 50%, mỗi máy cũ nhường một nửa
* Khoảng 80%, vì hầu hết khóa nhận số dư khác
- 100%, vì mọi khóa đều phải tính lại
why: Một khóa ở yên khi `k % 4 == k % 5`. Trong mỗi 20 số liên tiếp chỉ có 4 số như vậy, tức 20%. Còn lại 80% đổi chỗ, khoảng 1,6 TB, trong lúc app vẫn ghi.
:::

:::scene hash-ring
Mở tab "Thử thay đổi". Ở chế độ "Modulo", thêm một node và xem số khóa phải chuyển. Đổi sang "Vòng băm" rồi làm lại. Kéo "Số node ảo cho mỗi node" từ 1 lên cao.
:::

# hieu

## Đừng sharding vội

**Partition** là chia một bảng thành nhiều phần **trong cùng một database**. PostgreSQL làm sẵn, ví dụ chia booking theo tháng. Nó giúp xóa dữ liệu cũ nhanh và thu nhỏ index, nhưng vẫn là một máy.

**Sharding** là chia dữ liệu sang **nhiều database**. Nó tăng sức ghi. Giá rất đắt: mất JOIN và transaction xuyên máy, thêm bộ định tuyến, mỗi việc vận hành nhân lên theo số máy.

Trước khi tới đó, hãy đo và thử theo thứ tự:

1. Sửa query và index.
2. Máy to hơn.
3. Chuyển tải đọc sang replica và cache. Cách này không giảm tải ghi.
4. Tách **nhóm bảng** nặng và ít liên kết sang database riêng, ví dụ chat hay log thông báo. Bảng vẫn nguyên, chưa cần shard key.
5. Chỉ sharding khi **một bảng** không còn vừa một máy.

Bước 4 đòi bạn đo tỷ lệ ghi của từng nhóm bảng. Đừng đoán: bảng "quan trọng nhất" thường không phải bảng ghi nhiều nhất.

## Chọn shard key

**Shard key** là cột quyết định một dòng nằm ở database nào. Chọn theo ba câu hỏi:

- Query chính có mang theo khóa này không? Không có thì phải hỏi mọi shard.
- Những dòng cần chung một transaction có cùng khóa không?
- Khóa có trải tải đều không?

Với đặt sân, `venue_id` hợp lý. Luật "không trùng giờ" chỉ cần các booking của cùng một sân, mà sân nằm trong một cụm. Đặt `court`, `booking`, `payment` cùng khóa `venue_id` để chúng ở chung máy. Cách xếp này gọi là **co-location**.

Đổi lại, "mọi đơn của tôi" của người chơi phải hỏi nhiều shard. Giải quyết bằng một bảng đọc riêng theo `user_id`, cập nhật qua outbox.

## Ba cách ánh xạ khóa sang database

**Modulo** `key % N`: đơn giản, tải đều, nhưng đổi N là chuyển khoảng N/(N+1) dữ liệu. Băm khóa trước không cứu được, vì số chia vẫn là N.

**Vòng băm** (consistent hashing): băm cả node lẫn khóa lên một vòng tròn. Khóa thuộc node đầu tiên gặp khi đi theo chiều kim đồng hồ. Thêm node thứ năm chỉ lấy khoảng 1/5 khóa, và chỉ lấy **về node mới**.

Mỗi node một điểm thì cung dài ngắn rất lệch. Vì vậy mỗi node đặt nhiều điểm, gọi là **node ảo**. Điểm yếu còn lại: bạn không chọn được **khóa nào** chuyển.

**Bucket và danh bạ**: băm khóa vào một số bucket cố định, ví dụ 256. Một bảng nhỏ ghi bucket nào ở database nào. Thêm máy thì chọn vài bucket, chép, rồi sửa danh bạ.

| Cách | Thêm 1 máy vào 4 máy | Phải chịu |
|---|---|---|
| Modulo | Chuyển khoảng 80% | Không thêm máy dễ dàng |
| Vòng băm | Chuyển khoảng 20% | Không chọn được khóa nào chuyển |
| Bucket và danh bạ | Chuyển khoảng 20%, chọn được | Danh bạ phải luôn đúng và sẵn |

Với bucket, hàm băm không được đổi nữa, và số bucket là trần cho số database. Danh bạ nằm trong một database nhỏ, mỗi instance cache lại. Cache đó có thể cũ. Bài sau xử lý đúng chuyện này.

## Hot key: chia đều khóa chưa phải chia đều tải

Một cụm sân rất lớn mở giải. Mọi request của nó vào một shard, dù số khóa mỗi shard bằng nhau. Đó là **hot key**.

Cách xử lý, từ nhẹ tới nặng:

- Cache phần đọc của cụm đó.
- Cho cụm đó một dòng **ghi đè** trong danh bạ, để nó ở máy riêng.
- Chia nhỏ khóa, ví dụ theo `court_id`. Khi đó "doanh thu cả cụm" phải gộp từ nhiều shard.

Không công cụ nào tự chọn shard key hay tự giải hot key cho bạn.

## Khi dữ liệu nằm trên nhiều máy

**ID duy nhất.** `SERIAL` của mỗi database đếm riêng, nên hai shard cùng sinh id 1001. Dùng UUID. **UUIDv7** có phần đầu là thời gian, nên chèn vào index vẫn gần theo thứ tự.

**Ràng buộc.** `UNIQUE` chỉ đúng trong một database. Mã đặt sân duy nhất toàn hệ thì cần một bảng riêng, hoặc nhét mã shard vào chính mã đó.

**Lookup index.** Cổng thanh toán gọi lại chỉ kèm mã đơn, không có `venue_id`. Hỏi mọi shard thì tốn. Hãy giữ một bảng `ma_don -> venue_id`. Ghi bảng này **trước** khi tạo đơn: thừa một dòng chỉ là rác, thiếu một dòng thì không tìm được đơn.

:::key
Shard key đi theo **query và transaction**, không theo cảm giác. Vị trí của khóa nên tách khỏi số máy, để thêm máy chỉ chuyển một phần.
:::

# lam-theo

## Vòng băm trong Go

:::walk go ring.go
func (r *Ring) Add(node string) {
	for i := range r.vnodes {
		h := hashKey(fmt.Sprintf("%s#%d", node, i))
		r.points = append(r.points, point{h, node})
	}
	slices.SortFunc(r.points, func(a, b point) int {
		return cmp.Compare(a.hash, b.hash)
	})
}

func (r *Ring) Get(key string) string {
	if len(r.points) == 0 {
		return ""
	}
	h := hashKey(key)
	i := sort.Search(len(r.points), func(i int) bool {
		return r.points[i].hash >= h
	})
	return r.points[i%len(r.points)].node
}
---
2-5 | Mỗi node có nhiều điểm. Tên điểm khác nhau nên rơi vào chỗ khác nhau.
6-8 | Giữ các điểm theo thứ tự trên vòng để tìm nhị phân được.
12-14 | Vòng rỗng thì không có chủ.
15-18 | Tìm điểm đầu tiên có hash không nhỏ hơn hash của khóa.
19 | Qua hết vòng thì quay về điểm đầu. Phép `%` làm đúng việc đó.
:::

:::parsons go
prompt: Xếp các bước thành một lần định tuyến theo bucket, có ghi đè cho cụm lớn.
func (r *Router) DB(venueID int) string {
	if db, ok := r.Override[venueID]; ok {
		return db
	}
	bucket := bucketOf(venueID, len(r.Buckets))
	return r.Buckets[bucket]
}
:::

:::monsport apps/api/src/modules/bookings/venue-scope.ts
MONSPORT chạy trên **một** database, không sharding. Nhưng code đã có sẵn thói quen đáng giữ: việc của chủ sân và nhân viên đi qua một phạm vi theo chủ hoặc theo cụm sân.

```ts
export type VenueScope =
  | { ownerId: string; venueId?: undefined }
  | { venueId: string; ownerId?: undefined };
```

Nếu một ngày phải chia theo cụm sân, những đường đã mang `venueId` sẽ dễ định tuyến hơn. Đường chỉ có `ownerId` hay mã đơn sẽ cần bảng tra.
:::

:::pitfall Tin rằng băm thì sẽ đều
Băm trải **khóa** đều, không trải **tải** đều. Hãy đo request và dung lượng theo từng shard, không đếm số khóa.
:::

:::pitfall Query quên shard key
Một query không có `venue_id` sẽ chạy trên mọi shard. Một shard chậm làm cả request chậm. Hãy log và đếm các query kiểu này từ sớm.
:::

## Khi nào không nên sharding

- Dữ liệu và tải ghi còn vừa một máy, kể cả khi đã tính tăng trưởng.
- Nghiệp vụ JOIN và transaction chồng chéo khắp nơi, không có khóa tự nhiên.
- Đội chưa đủ người trực nhiều database.

Database phân tán có sẵn (Citus, Vitess, CockroachDB, DynamoDB) gánh bớt việc định tuyến và chuyển shard. Bạn vẫn phải chọn khóa và vẫn chịu giới hạn khi query xuyên shard.
