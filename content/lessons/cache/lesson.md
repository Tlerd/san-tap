# doan

## Cứ mười phút, database lại đứng hình vài giây

Trang chủ app đặt sân có khối "Sân đang hot". Nó đến từ một câu query gộp dữ liệu, chạy 300ms. Bạn cache kết quả với TTL 10 phút. **TTL** (time to live) là thời gian một bản cache còn được dùng.

Trang chủ được đọc 2.000 lần mỗi giây (số ví dụ). Database gần như rảnh, trừ một thói quen lạ. Cứ đúng 10 phút, CPU vọt lên 100% và trang chủ chậm vài giây.

:::predict
q: Đúng lúc key "Sân đang hot" hết hạn, chuyện gì xảy ra với database?
- Nó nhận một query, vì cache chỉ cần nạp lại một lần
* Nó nhận hàng trăm query giống hệt nhau trong lúc chưa ai nạp xong
- Nó không nhận query nào, vì cache trả bản cũ cho tới khi có bản mới
- Nó nhận đúng một query cho mỗi instance của app, không hơn
why: Trong 300ms chạy query, có 2.000 × 0,3 = **600** request tới. Request nào cũng thấy cache trống và tự đi hỏi database. Cache thường không tự xếp hàng hay giữ bản cũ. Muốn vậy bạn phải viết thêm. Hiện tượng này tên là **cache stampede** (đàn gia súc giẫm đạp).
:::

:::sim cache-stampede
Chọn "1 key nóng, 500 req/s", chạy "Cache-aside thường" rồi nhìn đỉnh query. Đổi lần lượt sang ba cách còn lại. Sau đó chọn "100 key" và xem TTL jitter giúp gì.
:::

# hieu

## Cache-aside: cách dùng phổ biến nhất

**Cache** là bản sao đặt gần hơn và rẻ hơn để đọc. Với **cache-aside**, app tự lo cả hai phía:

1. Đọc: hỏi cache. Có thì trả (gọi là **hit**). Không có (**miss**) thì đọc database, ghi vào cache, rồi trả.
2. Ghi: sửa database, rồi **xóa** key liên quan.

Giá trị của cache nằm ở **hit ratio**, tỉ lệ request trúng cache:

```text title="Tải còn lại cho database"
query vào database = request đọc × (1 − hit ratio)
2.000 × (1 − 0,99) = 20 query/s
2.000 × (1 − 0,90) = 200 query/s
```

Hit ratio tụt từ 99% xuống 90% nghe nhỏ. Database lại chịu gấp mười. Vì vậy hãy theo dõi con số này, và tính trước lúc cache trống hoàn toàn.

:::scene cache-layers {"mode": "path"}
Gửi request vài lần, chờ, rồi sửa giá: nhìn tầng nào trả lời và khi nào khách thấy giá cũ.
:::

### Thiết kế key

Key phải chứa **mọi thứ làm kết quả khác đi**: `availability:court:7:2026-12-27`. Thiếu ngày thì người xem chủ nhật thấy lịch thứ bảy. Thiếu user id ở dữ liệu riêng tư thì người này thấy dữ liệu người kia.

Ngược lại, nhét quá nhiều vào key làm hit ratio thấp. Mỗi tổ hợp là một bản riêng, ít khi được đọc lại.

## Cuộc đua: xóa rồi mà vẫn cũ

Chủ sân đổi giá từ 99k sang 149k. App ghi database, rồi xóa key. Nghe ổn. Nhưng đường đọc có hai bước rời nhau: đọc database, rồi ghi cache.

| Lúc | Người đọc | Người sửa giá |
|---|---|---|
| t1 | miss, đọc database: 99k | |
| t2 | (bị chậm, ví dụ do GC) | ghi 149k, commit |
| t3 | | xóa key: chưa có gì để xóa |
| t4 | ghi 99k vào cache | |

99k nằm trong cache suốt cả TTL. Không lỗi nào được ghi. Đây lại là mẫu check-then-act: dữ liệu đọc từ trước được ghi sau.

Xóa trước khi commit còn tệ hơn: mọi miss trong khoảng đó nạp lại giá cũ. Ghi giá mới vào cache thay vì xóa thì hai người sửa có thể đến sai thứ tự.

Cách chặn là cho mỗi bản ghi một **version** tăng dần, tăng ngay trong câu `UPDATE`. Cache chỉ nhận dữ liệu **không cũ hơn** thứ nó đang biết. Khi sửa giá, thay vì xóa, bạn để lại một **tombstone**: dấu "đã xóa ở version 8". Người đọc coi tombstone là miss. Bản 99k mang version 7 tới muộn thì bị từ chối.

Việc so version và ghi phải nguyên tử, ví dụ bằng một script Lua trong Redis. TTL của tombstone phải dài hơn nhiều so với một lần đọc chậm nhất.

Không phải dữ liệu nào cũng cần thế. Lượt xem lệch vài giây không sao. Giá tiền và chỗ còn trống thì đáng làm.

## Chặn stampede

Số request cùng lao xuống database xấp xỉ **tốc độ đọc × thời gian nạp**. 1.000 req/s × 5ms = 5 thì kệ nó. 2.000 req/s × 300ms = 600 thì phải chặn.

**Single-flight**: trong một process, chỉ request đầu tiên được nạp. Những request còn lại **chờ kết quả của nó**. Sáu instance thì còn tối đa sáu query.

**Khóa phân tán**: dùng `SET lock:hot token NX PX 2000` trong Redis. `NX` là chỉ ghi khi chưa có, `PX` là tự hết hạn sau số mili giây. Chỉ bên lấy được khóa mới nạp. Khóa này chỉ **giảm việc thừa**, không bảo đảm đúng: nó có thể hết hạn khi chủ còn đang chạy.

**TTL jitter**: cộng trừ ngẫu nhiên vào TTL, ví dụ 20%. Hàng nghìn key ghi cùng một phút sẽ không chết cùng một giây. Jitter không giúp gì cho **một** key nóng.

**Stale-while-revalidate**: mỗi bản có hai hạn. Quá hạn mềm thì vẫn trả bản cũ ngay, và một tác vụ nền nạp bản mới. Quá hạn cứng mới phải chờ. Không ai đợi, đổi lại dữ liệu cũ thêm một chút.

| Cách | Chữa được | Không chữa được |
|---|---|---|
| Single-flight | nhiều request cùng một key | nhiều instance cùng nạp |
| Khóa phân tán | trùng lặp giữa các instance | người chờ vẫn phải chờ |
| TTL jitter | nhiều key hết hạn cùng lúc | một key nóng |
| Stale-while-revalidate | độ trễ lúc hết hạn | lần đầu, khi chưa có gì |

## CDN: cache ở gần người dùng

**CDN** là mạng máy chủ đặt gần người dùng, giữ bản sao của response. Ảnh sân và file JavaScript rất hợp. App điều khiển bằng header `Cache-Control`: `max-age` là số giây được dùng lại, `no-store` là cấm lưu. Response mang dữ liệu riêng của một người không được để cache chung giữ.

:::key
Cache là **bản sao có thể cũ**. Trước khi thêm, trả lời ba câu: cũ bao lâu thì chấp nhận được, ai xóa nó, và khi nó trống thì database có chịu nổi không.
:::

# lam-theo

## Cache-aside có single-flight

:::walk go hot.go
import "golang.org/x/sync/singleflight"

type Hot struct {
	cache Cache
	db    DB
	group singleflight.Group
}

func (h *Hot) Courts(ctx context.Context) (string, error) {
	if v, ok := h.cache.Get("hot"); ok {
		return v, nil
	}
	v, err, _ := h.group.Do("hot", func() (any, error) {
		if v, ok := h.cache.Get("hot"); ok {
			return v, nil
		}
		v, err := h.db.HotCourts(context.WithoutCancel(ctx))
		if err != nil {
			return "", err
		}
		h.cache.Set("hot", v, jitter(10*time.Minute, 0.2))
		return v, nil
	})
	if err != nil {
		return "", err
	}
	return v.(string), nil
}
---
10-12 | Đường nhanh: trúng cache thì trả ngay.
13 | `Do` chạy hàm một lần cho mỗi key đang bay. Người tới sau chờ và nhận cùng kết quả.
14-16 | Đọc cache **lần nữa**. Có thể một lượt nạp vừa xong ngay trước khi ta vào.
17 | Nhiều người đang chờ kết quả này. Người đầu bỏ đi thì không được hủy query của cả nhóm.
18-20 | Lỗi được trả cho cả nhóm và **không** ghi vào cache. Lần gọi sau thử lại.
21 | TTL có jitter.
:::

:::parsons go
prompt: Xếp các bước sửa giá sân sao cho bản cũ đến muộn bị từ chối.
tx := db.Begin()
UPDATE court SET price = $1, version = version + 1 RETURNING version
tx.Commit()
cache.Invalidate("court:7", version) // để lại tombstone
trả kết quả cho chủ sân
:::

:::monsport apps/api/src/modules/venues/availability.service.ts
MONSPORT **không cache** lịch trống. Mỗi lần xem, service đọc thẳng booking còn hiệu lực:

```ts
const busy = await this.prisma.booking.findMany({
  where: {
    courtId: court.id,
    ...overlapWhere(new Date(dayStart + opensAt * MINUTE), new Date(dayStart + closesAt * MINUTE)),
    OR: [{ status: 'CONFIRMED' }, { status: 'PENDING', confirmDeadline: { gte: now } }],
  },
  select: { startAt: true, endAt: true },
});
```

Ở tải hiện tại đó là lựa chọn đúng: không có gì để cũ, không có gì để xóa. Hai chỗ có dùng header cache: metadata OAuth đặt `public, max-age=3600`, còn response chứa token đặt `no-store`.
:::

:::pitfall Dùng khóa cache để bảo vệ tính đúng
Khóa `SET NX` có thể hết hạn giữa chừng. Đừng dùng nó để trừ tồn kho hay giữ chỗ. Việc đó thuộc về transaction và ràng buộc trong database.
:::

:::pitfall Cache cả lỗi
Lưu kết quả rỗng khi database lỗi sẽ biến một lỗi vài giây thành lỗi mười phút. Chỉ ghi cache khi đọc thành công.
:::

## Khi nào không nên cache

- Query đã nhanh và database còn rảnh. Thử thêm index trước.
- Dữ liệu đổi liên tục, đọc lại ít: hit ratio sẽ thấp.
- Người dùng cần thấy đúng ngay, ví dụ lúc bấm đặt. Đường ghi phải hỏi database.

Cache thêm một thành phần phải vận hành, một nguồn dữ liệu cũ, và một kiểu sự cố mới khi nó trống.
