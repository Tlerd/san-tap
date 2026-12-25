# doan

## "Sân nào gần tôi còn trống lúc 19 giờ?"

App có 20.000 sân (số ví dụ). Khách đứng ở Thủ Đức bấm "quanh đây". Cách đầu tiên ai cũng viết: tính khoảng cách tới **mọi** sân, sắp xếp, lấy 20.

Lúc cao điểm có 200 lượt tìm mỗi giây. Đó là 200 × 20.000 = 4 triệu phép tính khoảng cách mỗi giây, cho một câu hỏi mà đáp án chỉ nằm trong vài km.

Thêm B-tree trên `lat` và `lon` chỉ giúp một phần: nó lọc được một dải vĩ độ chạy vòng quanh Trái Đất, rồi vẫn phải duyệt trong dải. Ý khác: cắt bản đồ thành **ô**, mỗi sân ghi mã ô của mình, chỉ xem ô nơi khách đứng.

:::predict
q: Chỉ tìm trong đúng ô khách đang đứng. Sai ở đâu?
- Không sai, sân gần nhất luôn cùng ô với khách
* Sân cách vài chục mét nhưng nằm bên kia đường biên bị bỏ sót
- Chậm hơn quét toàn bảng
- Mã ô không index được
why: Đường biên ô không biết khách đứng đâu. Khách đứng sát mép thì sân bên kia mép rất gần mà mang mã khác. Phải xem cả **các ô xung quanh**, rồi đo khoảng cách thật để loại sân xa.
:::

:::sim geohash-grid
Để "Chỉ ô của mình" và đọc dòng kết quả xem sót sân nào. Chuyển sang "Ô mình và 8 ô quanh". Rồi kéo "Precision: số lần chia 4" lên 4 và "Bán kính tìm" lên 2 km, xem 9 ô có còn đủ không. Sim dùng bản đồ phẳng và mã chữ số 0 đến 3, không phải geohash thật.
:::

# hieu

## Yêu cầu và ước lượng

- Vào: vị trí, bán kính, giờ muốn chơi. Ra: 20 sân còn trống, gần trước.
- Sân đổi vị trí gần như không bao giờ. Lịch đặt đổi liên tục.

Hai loại dữ liệu đổi với tốc độ khác nhau, nên tách ra: tìm theo **vị trí** trước, hỏi **giờ trống** sau.

20.000 sân, mỗi sân vài trăm byte, là vài MB (số ví dụ). Chuyện khó không phải dung lượng mà là số phép tính mỗi lượt.

## Geohash: biến hai số thành một chuỗi

Chia kinh độ làm đôi: bên đông ghi 1, bên tây ghi 0. Rồi chia vĩ độ làm đôi. Cứ luân phiên, mỗi lần thu hẹp một nửa. Gom 5 bit thành một ký tự.

Hai điểm **chung tiền tố** thì nằm chung một ô lớn hơn. Nhờ vậy index B-tree thường tìm được theo tiền tố. Chiều ngược lại **không đúng**: hai điểm sát nhau qua biên có thể khác ngay ký tự đầu.

| Số ký tự | Ô ở xích đạo, rộng × cao |
|---|---|
| 4 | 39 km × 19,5 km |
| 5 | 4,9 km × 4,9 km |
| 6 | 1,2 km × 0,6 km |
| 7 | 150 m × 150 m |

Chọn độ dài sao cho cạnh ô **không nhỏ hơn** bán kính. Khi đó ô của khách cộng 8 ô kề phủ hết vòng tròn. Bán kính 3 km thì dùng 5 ký tự. Ô nhỏ hơn bán kính thì 9 ô vẫn sót.

Càng xa xích đạo, ô càng hẹp theo chiều đông tây, vì các kinh tuyến chụm lại.

## Quadtree, S2 và H3

- **Quadtree**: chia một ô làm bốn, **chỉ chỗ nào đông** mới chia tiếp. Trung tâm thành phố có ô nhỏ, ngoại thành có ô lớn. Đổi lại phải giữ và cập nhật một cái cây.
- **S2**: thư viện chiếu Trái Đất lên mặt cầu và chia thành ô phân cấp, tránh méo của bản đồ phẳng.
- **H3**: chia thế giới thành ô **lục giác**. Ô con không nằm gọn hoàn toàn trong ô cha, chỉ gần đúng.

Với vài chục nghìn điểm tĩnh, không cần tự làm cái nào: dùng index không gian của database.

## Haversine: khoảng cách trên mặt cầu

Một độ vĩ luôn khoảng 111 km. Một độ kinh thì co lại theo `cos(vĩ độ)`. Vì vậy không được lấy căn tổng bình phương của độ.

**Haversine** tính khoảng cách theo cung trên hình cầu:

```text title="Công thức"
a = sin²(Δlat/2) + cos(lat1) × cos(lat2) × sin²(Δlon/2)
d = 2 × R × asin(√a)          R ≈ 6371 km
```

Trái Đất không tròn hẳn. Redis dùng haversine và ghi rằng sai số xấu nhất tới 0,5%. Với câu "sân cách bạn 2,3 km" thì quá đủ. Đây là đường chim bay, không phải đường đi: con sông giữa hai điểm làm quãng đường thật dài hơn nhiều.

## PostGIS

PostGIS là extension không gian của PostgreSQL. Cột kiểu `geography` đo bằng **mét**, và index **GiST** lo phần chia ô.

- `ST_DWithin(a, b, mét)` dùng index để lọc trước, rồi mới đo.
- `ORDER BY geo <-> điểm` lấy **K gần nhất** bằng index, không cần đoán bán kính.

Redis có lệnh `GEOADD` và `GEOSEARCH`: nó lưu geohash trong sorted set, cũng xem 9 vùng rồi bỏ điểm thừa.

## Xếp hạng và ghép giờ trống

Luồng đi từ rẻ tới đắt:

1. Lọc thô theo ô: còn vài trăm sân.
2. Đo khoảng cách thật, bỏ sân ngoài bán kính.
3. Xếp hạng: khoảng cách, có thể thêm giá và đánh giá.
4. Kiểm tra giờ trống theo thứ tự đó, đủ 20 thì dừng.

Lấy 20 sân gần nhất **rồi mới** lọc giờ trống là sai: giờ cao điểm có thể còn 2 sân, trong khi sân thứ 21 trở đi vẫn trống. Giới hạn phải đặt **sau** mọi điều kiện lọc.

## Cache

Danh sách sân trong một ô gần như tĩnh, cache theo mã ô rất hợp. Mọi khách đứng trong cùng ô dùng chung một mục. Đừng cache theo tọa độ chính xác: mỗi người một khóa, không ai trúng.

Giờ trống thì cache rất ngắn hoặc không cache. Danh sách hiển thị có thể cũ vài giây, còn lúc đặt thì database quyết định bằng ràng buộc.

:::key
Ô chỉ để **lọc thô** và phải xem cả ô lân cận. Khoảng cách thật quyết định ai ở trong, và `LIMIT` đặt sau mọi điều kiện lọc.
:::

# lam-theo

## Một câu truy vấn đủ dùng

:::walk go nearby.go
const nearbySQL = `
SELECT v.id, v.name, ST_Distance(v.geo, p.geo) AS meters
FROM venue v,
     (SELECT ST_MakePoint($1, $2)::geography AS geo) p
WHERE ST_DWithin(v.geo, p.geo, $3)
  AND EXISTS (
    SELECT 1 FROM court c
    WHERE c.venue_id = v.id AND NOT EXISTS (
      SELECT 1 FROM booking b
      WHERE b.court_id = c.id AND b.status <> 'CANCELLED'
        AND tstzrange(b.start_at, b.end_at) && tstzrange($4, $5)))
ORDER BY meters, v.id
LIMIT 20`
---
4 | `ST_MakePoint` nhận **kinh độ trước, vĩ độ sau**. Đảo thứ tự là lỗi hay gặp nhất.
5 | Lọc theo mét, dùng được index GiST trên cột `geo`.
6-11 | Còn ít nhất một sân con không có booking chồng giờ.
12-13 | `LIMIT` chạy sau khi đã lọc giờ trống.
:::

## Ghép luồng khi tự lọc theo ô

:::parsons go
prompt: Xếp các bước của hàm tìm sân quanh một điểm, dùng ô geohash.
cells := Neighborhood(q.Lat, q.Lon, 5)
candidates := store.InCells(ctx, cells)
near := withinRadius(candidates, q, radius)
slices.SortFunc(near, byDistanceThenID)
for _, v := range near {
	if store.HasFreeCourt(ctx, v.ID, slot) { out = append(out, v) }
	if len(out) == 20 { break }
}
:::

:::monsport apps/api/prisma/schema.prisma
MONSPORT **chưa tìm theo khoảng cách**. Model `Venue` lưu địa chỉ dạng chữ, không có tọa độ:

```prisma
name     String  @db.VarChar(100)
address  String  @db.VarChar(200)
```

Muốn thêm, bước đầu là thu tọa độ khi chủ sân khai địa chỉ. Sau đó một cột `geography` và `ST_DWithin` là đủ, chưa cần tự chia ô.
:::

:::pitfall Cache theo tọa độ thô
Khóa như `near:10.850123,106.771456` gần như không bao giờ trùng. Làm tròn về mã ô trước khi làm khóa.
:::

:::pitfall Tin vị trí gửi lên
Tọa độ do máy khách gửi, có thể giả. Đừng dùng nó để quyết định quyền hay giá. Vị trí là dữ liệu cá nhân: chỉ giữ khi cần.
:::

## Khi nào không cần

- Vài trăm sân: tính haversine cho tất cả trong bộ nhớ là xong trong chớp mắt.
- Khách chọn theo quận: một cột `district` và index thường đơn giản hơn.
- Đã có PostgreSQL: dùng PostGIS trước khi tự viết geohash hay dựng quadtree.
