# doan

## "Tháng sau tải gấp 100 lần"

Chuyện giả định, mọi số là ví dụ. Một liên đoàn thể thao muốn dùng app đặt sân của bạn cho cả nước. Hôm nay giờ cao điểm có 20 request mỗi giây. Họ nói: "Chuẩn bị cho 2.000".

Bạn hỏi một AI agent. Nó trả về sơ đồ có sharding, Kafka, ba region và mười hai service. Sơ đồ rất đẹp. Không có con số nào trong đó.

:::predict
q: Việc đầu tiên nên làm là gì?
- Tách thành microservice để mỗi phần mở rộng riêng
- Sharding database theo cụm sân trước khi quá muộn
* Viết ra giả định và ước lượng phần nào quá tải trước
- Thuê máy to nhất có thể rồi theo dõi
why: Chưa biết phần nào quá tải thì mọi thành phần thêm vào đều là phỏng đoán. Mỗi thành phần còn mang thêm cách hỏng mới và việc vận hành.
:::

:::sim queue-latency
Đặt λ = 150 req/s, 10 worker, xử lý 50 ms rồi bấm "Chạy". Tăng thời gian xử lý lên 80 ms và xem hàng đợi. Sau đó bật "Giới hạn số request đồng thời" và so goodput.
:::

# hieu

## Bước 1: yêu cầu thành con số

Hỏi rõ trước khi vẽ:

- Đỉnh bao nhiêu request mỗi giây, kéo dài bao lâu?
- Bao nhiêu phần là đọc, bao nhiêu là ghi?
- Người dùng chịu chờ bao lâu? Lịch trống được cũ mấy giây?
- Điều gì **không bao giờ** được sai? Ở đây: không đặt trùng sân.
- Ngân sách và số người trực là bao nhiêu?

Giả sử trả lời được: đỉnh 2.000 req/s, trong đó 1.950 đọc và 50 ghi. Thời gian xử lý trung bình 100 ms.

## Bước 2: ước lượng

**Little's Law**: số request đang trong hệ thống bằng tốc độ đến nhân thời gian ở lại. 2.000 × 0,1 = **200** request cùng lúc.

Một instance giữ được 50 request cùng lúc, và bạn chỉ muốn dùng 60%. Vậy mỗi instance tính 30. Cần 7 instance. Muốn mất một trong 3 zone vẫn đủ, hai zone còn lại phải gánh cả 7, nên mỗi zone 4: tổng **12**.

Database: mỗi lần đọc 2 query, mỗi lần ghi 4 query. Tổng là 1.950 × 2 + 50 × 4 = **4.100 query mỗi giây**. Giả sử bạn đo được máy hiện tại chịu an toàn 3.000.

Kết nối: 12 instance, mỗi cái pool 10, là 120. So với giới hạn kết nối của database bạn thuê. Vượt thì instance thứ mười mấy sẽ lỗi, dù CPU còn rảnh.

Dung lượng: 20.000 đơn mỗi ngày × 1 KB × 365 ngày ≈ 7 GB mỗi năm. Không phải vấn đề.

## Bước 3: tiến hóa theo triệu chứng

| Triệu chứng đo được | Bước thêm | Chỉ số theo dõi |
|---|---|---|
| Query chậm, CPU database cao | Index, sửa query | Thời gian query p99 |
| CPU app cao | Thêm instance stateless sau load balancer | CPU, request mỗi instance |
| Hết kết nối database | Giảm pool, thêm bộ gom kết nối | Số request chờ kết nối |
| Đọc lịch trống chiếm phần lớn query | Cache có TTL ngắn | Hit ratio |
| Báo cáo chủ sân làm chậm đặt sân | Đọc replica | Replication lag |
| Request chậm vì phải chờ gửi thông báo | Outbox và worker | Tuổi việc cũ nhất |
| Đỉnh đột ngột, độ trễ leo | Rate limit, từ chối sớm | Tỷ lệ 429 và 503 |

Bảng không phải công thức theo thứ tự. Chỉ thêm khi triệu chứng xuất hiện hoặc ước lượng chỉ ra nó sắp xuất hiện. Sharding không nằm trong bảng: 50 lệnh ghi mỗi giây và 7 GB mỗi năm chưa cần.

## Bước 4: so hai phương án bằng số

Vượt trần là 4.100 so với 3.000, và phần lớn là đọc lịch trống.

- **Phương án A: hai read replica.** Đọc chia cho ba máy. Được: dữ liệu chỉ trễ theo lag. Chịu: thêm hai database, và phải lo read-your-writes.
- **Phương án B: cache lịch trống, TTL 2 giây.** Nếu hit ratio 90%: 1.950 × 0,1 × 2 + 200 = **590 query**. Chịu: lịch có thể cũ 2 giây, thêm một thành phần, và lo cache stampede.

B rẻ hơn nếu người dùng chấp nhận lịch cũ 2 giây. Luật không trùng sân **vẫn nằm ở database**, nên lịch cũ chỉ gây lỗi "đã có người đặt", không gây trùng.

## Bước 5: ghi quyết định

**ADR** (architecture decision record) là một trang ghi quyết định. Gồm bối cảnh, số liệu, lựa chọn, cái giá, và **điều kiện đảo ngược**. Ví dụ: "Bỏ cache nếu hit ratio dưới 80% trong một tuần, hoặc nghiệp vụ không chấp nhận lịch cũ".

## Bước 6: diễn tập sự cố

Hỏi "nếu nó hỏng thì sao" cho từng thành phần mới. Cache chết: database nhận lại 4.100 query, vượt trần 3.000. Vậy cần kế hoạch trước: giới hạn số truy vấn lịch trống đồng thời, trả `503` sớm cho phần đọc, và giữ đường đặt sân sống.

Một zone mất: 8 instance còn lại đủ cho 200 request. Primary database mất: ghi ngừng cho tới khi bản dự phòng lên, và retry phải dùng idempotency key.

:::scene cloud-datacenter
Mở tab "Thử thay đổi". Ở "Mất một zone", so "Chỉ zone A" với "Rải 3 zone" khi tắt zone A.
:::

:::scene k8s-cluster
Mở tab "Thử thay đổi". Đặt số pod mong muốn, tắt một node và xem pod được tạo lại ở đâu.
:::

:::key
Đo hoặc ước lượng trước, thêm thành phần sau. Mỗi thành phần phải có triệu chứng, chỉ số theo dõi, và câu trả lời cho lúc nó hỏng.
:::

# lam-theo

## Lõi phải đúng trước khi phải nhanh

Mọi bản sao và cache đều vô ích nếu lõi đặt sân sai. Đây là thứ tự của một lệnh đặt sân.

:::walk go book.go
func (s *Service) Book(userID, key string, req Request) (Booking, error) {
	if !valid(userID, key, req) {
		return Booking{}, ErrInvalid
	}
	if !s.allow(userID) {
		return Booking{}, ErrLimited
	}
	var out Booking
	err := s.store.InTx(func(tx Tx) error {
		if rec, ok := tx.IdemGet(userID + "|" + key); ok {
			return replay(rec, req, &out)
		}
		if tx.Overlaps(req.CourtID, req.Start, req.End) {
			return ErrTaken
		}
		return save(tx, userID, key, req, &out)
	})
	if err != nil {
		return Booking{}, err
	}
	return out, nil
}
---
2-4 | **Model** trước: dữ liệu vô lý không được đi tiếp.
5-7 | **Giới hạn** trước khi chạm database, để người bấm liên tục không chiếm kết nối.
9 | Một **transaction** cho mọi việc bên dưới.
10-12 | **Idempotency**: khóa đã dùng thì trả lại đúng kết quả cũ, hoặc từ chối nếu nội dung khác.
13-15 | Kiểm tra trùng trong cùng transaction với lệnh ghi. Database thật cần thêm exclusion constraint hoặc khóa.
16 | `save` chèn booking, ghi **outbox** và lưu khóa. Cả ba cùng sống hoặc cùng mất.
:::

:::parsons go
prompt: Xếp các bước của relay gửi outbox, sao cho không mất tin.
for _, e := range s.store.Pending() {
	if err := send(e); err != nil {
		return err
	}
	if err := s.store.MarkSent(e.ID); err != nil {
		return err
	}
}
return nil
:::

:::monsport apps/api/src/modules/database/prisma.service.ts
MONSPORT đặt trần kết nối ngay trong code, thay vì để mặc định:

```ts
const POOL_MAX = 6;
```

```ts
transactionOptions: { maxWait: 10_000, timeout: 10_000 },
```

Mỗi instance thêm vào là thêm một pool. Vì vậy tăng số instance phải đi cùng phép nhân: pool × instance, so với giới hạn của database.
:::

:::pitfall Thêm instance để chữa database chậm
Mười instance gửi nhiều query hơn vào cùng một database. Tìm điểm nghẽn trước, rồi mới nhân.
:::

:::pitfall Chỉ nhìn đường thành công
Một thiết kế chưa trả lời "cache chết thì sao" là chưa xong. Diễn tập trên môi trường thử, không đợi ngày thật.
:::

## Khi nào chưa cần làm gì

Nếu đỉnh dự báo chỉ là 100 req/s, hệ hiện tại có thể đủ. Đặt ngưỡng cảnh báo, ghi ADR "chưa đổi", và đo lại khi số liệu đổi. Không làm gì cũng là một quyết định, miễn là có số đi kèm.
