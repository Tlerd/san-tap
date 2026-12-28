# doan

## 3,2 triệu USD một năm cho máy đi thuê

37signals làm hai sản phẩm quen tên: Basecamp (quản lý dự án) và HEY (email). Đội đã tối ưu hóa đơn cloud khá kỹ. Theo FAQ của David Heinemeier Hansson (đồng sở hữu, CTO) năm 2023, năm 2022 họ vẫn trả **3,2 triệu USD** tiền cloud.

Tháng 10/2022, ông công bố: công ty sẽ rời cloud. **Cloud** ở đây là thuê máy và dịch vụ của AWS theo lượng dùng. Rời cloud là mua máy chủ của mình và đặt ở datacenter.

Bản nhỏ của câu chuyện này có thể đến với bạn. Hóa đơn app đặt sân tăng đều, và một người bạn nói: "Thuê hẳn máy riêng đi, rẻ hơn nhiều."

:::predict
q: Loại tải nào làm việc tự sở hữu máy có lý nhất?
- Tải nhảy vọt vài chục lần vào những ngày không đoán trước được
* Tải khá đều, tăng chậm và đoán được, nên mua máy là dùng gần hết
- Sản phẩm mới ra mắt, chưa biết tuần sau có người dùng hay không
- App vài chục người dùng, không ai trong đội từng quản máy chủ
why: Máy đã mua thì trả tiền dù dùng hay không. Bài công bố năm 2022 nêu đúng hai trường hợp cloud hợp: app đơn giản ít traffic, và tải rất thất thường. Họ cho rằng Basecamp và HEY không thuộc trường hợp nào.
:::

Trước khi đọc tiếp, hãy xem cái giá của "mua sẵn cho giờ cao điểm".

:::scene cloud-datacenter {"view": "scale"}
Mở tab "Thử thay đổi". Ở "Chọn thí nghiệm" chọn "Máy ảo hay serverless". Để "Số máy ảo" là 8, đọc "Giờ máy phải trả" và "Giờ máy ngồi chơi". Sang "Cách chạy" chọn "Serverless" và so. Mô hình đếm giờ máy, không tính tiền mua máy hay công người.
:::

# hieu

## Con số họ công bố

Mọi số dưới đây là **do chính công ty công bố**, không phải kiểm toán độc lập.

| Mốc | Họ nói gì |
|---|---|
| 10/2022 | Riêng HEY trả hơn 500.000 USD mỗi năm cho RDS (database thuê sẵn) và dịch vụ tìm kiếm |
| 06/2023 | Bảy ứng dụng, gồm HEY, đã chạy trên máy của họ sau sáu tháng |
| 12/2023 | Mua máy Dell khoảng 600.000 USD; ước tiết kiệm 7 triệu USD trong 5 năm |
| 10/2024 | Hóa đơn cloud từ mức 3,2 triệu mỗi năm còn 1,3 triệu cho 2024, gần như đỡ 2 triệu mỗi năm |
| 03/2025 | S3 còn gần 1,5 triệu USD mỗi năm; mua kho lưu trữ Pure Storage khoảng 1,5 triệu USD |
| 01/2026 | Đội kỹ thuật kể đã chuyển phần lớn dữ liệu khỏi S3, không dừng dịch vụ |

**S3** là kho lưu file của AWS. Bài 10/2024 nói tiền mua khoảng 700.000 USD máy Dell đã thu hồi trong năm 2023. Con số này khác 600.000 ở FAQ vì hai bài viết ở hai thời điểm; bài này không đoán phần chênh. Cùng bài đó nâng tổng dự kiến lên hơn 10 triệu USD trong 5 năm.

## Vì sao họ tiết kiệm được

Thuê cloud là trả tiền cho ba thứ: máy, công vận hành nhà cung cấp làm hộ, và quyền đổi ý bất cứ lúc nào. Ai không cần thứ thứ ba thì đang trả thừa. Cách Hansson ví: trả bảo hiểm động đất khi nhà không ở gần đường đứt gãy.

Ba điều kiện của họ:

1. **Tải đoán được.** Mua một lần, dùng nhiều năm. FAQ tính khấu hao 5 năm. **Khấu hao** là chia tiền mua máy ra các năm sử dụng.
2. **Đã có người vận hành.** Theo bài 2023, đội ops (vận hành) giữ nguyên cỡ. Vẫn những người đó, trước lo app trên cloud, nay lo app trên máy mình.
3. **Quy mô đủ lớn.** Tiết kiệm vài triệu USD đáng cho nhiều tháng di chuyển. Tiết kiệm vài trăm nghìn đồng thì không.

Họ cũng không tự tay làm mọi thứ. Công ty Deft nhận máy, lắp vào rack ở hai datacenter cách xa nhau. Đội của 37signals làm việc từ xa.

## Họ thay dịch vụ bằng gì

- Máy ảo của AWS thay bằng **KVM**, phần mềm chia một máy thật thành nhiều máy ảo.
- App đóng gói bằng Docker (một kiểu container).
- **Kamal**, công cụ deploy mã nguồn mở họ viết, đưa bản mới lên qua SSH mà không dừng dịch vụ.
- RDS thay bằng MySQL 8 tự chạy, OpenSearch thay bằng Elasticsearch.

## Cái họ phải nhận lấy

| Bỏ | Phải tự lo |
|---|---|
| Co giãn trong vài phút | Mua dư, và máy mới mất cỡ một tuần mới chạy |
| Database quản sẵn | Sao lưu, vá lỗi, chuyển dự phòng |
| Trả dần theo tháng | Bỏ vốn trước, rồi thay máy khi hỏng hay cũ |
| Nhiều zone có sẵn | Tự dựng datacenter thứ hai |

FAQ cũng nêu giới hạn: công ty thường xuyên gặp đỉnh gấp khoảng 5 tới 10 lần mức nền vẫn có thể hợp cloud. Một cách lai là mua đủ cho tải nền cộng dự phòng, rồi thuê thêm khi có đỉnh.

## Phép tính với giờ máy

Scene cho một ngày ví dụ: cần tổng **54** giờ máy, đỉnh **8** máy cùng lúc. Sở hữu 8 máy là có 8 × 24 = **192** giờ máy mỗi ngày, dù chỉ dùng 54. Tỷ lệ sử dụng là 54 / 192 = **28%**.

Giả sử giờ máy thuê giá 100 (số ví dụ) và chỉ trả lúc dùng: mỗi ngày tốn 5.400. Máy sở hữu muốn rẻ hơn thì mỗi giờ, kể cả công lo, phải dưới 5.400 / 192 ≈ 28. Tức là rẻ hơn giá thuê khoảng 3,5 lần.

Tải càng phẳng, ngưỡng này càng dễ đạt. Nếu cần đều 8 máy suốt ngày, chỉ cần rẻ hơn giá thuê một chút.

Đừng quên hai khoản hay bị bỏ sót:

- **Chi phí chạy hằng tháng**: chỗ đặt, điện, mạng, hỗ trợ, công người.
- **Thời gian chạy đôi**: trong lúc di chuyển, bạn trả cả hóa đơn cũ lẫn máy mới.

Bài chi phí đã dạy unit cost và mua cam kết. Cam kết dài hạn là nấc giữa: rẻ hơn mà chưa phải mua máy.

:::key
Đừng hỏi "cloud đắt hay rẻ". Hỏi: tải của mình phẳng tới đâu, ai lo máy lúc 3 giờ sáng, và tiền tiết kiệm có đáng công chuyển không.
:::

# lam-theo

## App đặt sân muốn chạy trên máy riêng cần gì

Muốn giữ đường lui, app đừng dính vào một nhà cung cấp. Kamal cần một container và một endpoint kiểm tra sức khỏe. Mặc định proxy của nó gọi `/up` mỗi giây cho tới khi app trả lời hoặc hết hạn deploy.

```yaml title="config/deploy.yml (rút gọn, giá trị ví dụ)"
service: san-tap
image: ban/san-tap
servers:
  - 192.0.2.10
registry:
  username: ban
  password:
    - REGISTRY_TOKEN
proxy:
  host: san.example.com
  app_port: 8080
  healthcheck:
    path: /up
env:
  secret:
    - DATABASE_URL
```

`app_port` mặc định là 80, nên app nghe cổng 8080 phải khai rõ. Secret nằm trong file `.kamal/secrets`, không đưa lên git.

:::walk go main.go
func up(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := db.PingContext(ctx); err != nil {
			http.Error(w, "db down", http.StatusServiceUnavailable)
			return
		}
		w.Write([]byte("ok"))
	}
}

func serve(ctx context.Context, srv *http.Server) error {
	done := make(chan error, 1)
	go func() {
		<-ctx.Done()
		stop, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		done <- srv.Shutdown(stop)
	}()
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return <-done
}
---
1-11 | Endpoint `/up`. Nó ping database có hạn 2 giây. Khi deploy, bản mới không nối được database sẽ không được đưa vào phục vụ.
13-20 | Khi `ctx` bị hủy (thường do `SIGTERM`), ngừng nhận request mới và chờ request đang dở tối đa 10 giây.
21-24 | `ErrServerClosed` là bình thường sau `Shutdown`. Phải chờ `done`, nếu không process thoát khi request còn dở.
:::

Đoạn này chạy được cả trên Cloud Run lẫn máy riêng. Đó là phần rẻ nhất để giữ đường lui.

:::parsons go
prompt: Xếp các bước quyết định rời cloud cho một app, từ đo tới làm.
tách hóa đơn theo dịch vụ trong 12 tháng gần nhất
vẽ tải theo giờ và tìm đỉnh
tính chi phí máy riêng gồm vốn, chạy hằng tháng và công người
tìm tháng hoàn vốn, tính cả giai đoạn chạy đôi
chuyển một dịch vụ ít rủi ro trước
so hóa đơn thật với dự tính rồi mới chuyển tiếp
:::

:::monsport Dockerfile
MONSPORT đóng cả API và web vào một image. Ba dòng cuối:

```dockerfile
USER monsport
EXPOSE 8080
CMD ["sh", "-c", "monsport-api migrate && exec monsport-api serve"]
```

App có sẵn route `/api/health` (`apps/api-rs/src/app.rs`). Hướng dẫn deploy của repo cho thấy nó chạy trên Cloud Run với Cloud SQL, và gợi ý đặt cảnh báo ngân sách ví dụ 10 USD mỗi tháng. Ở cỡ đó không có lý do để tự sở hữu máy. Image là container thường, nên đổi chỗ chạy sau này không phải viết lại app. Database, secret và sao lưu thì vẫn phải lo riêng.
:::

:::pitfall Chỉ so giá máy với hóa đơn
Giá mua máy chia cho hóa đơn tháng cho ra con số đẹp. Nó bỏ quên chỗ đặt, điện, người trực, máy dự phòng, datacenter thứ hai và những tháng chạy đôi.
:::

:::pitfall Coi số của người khác là số của mình
37signals có đội vận hành sẵn, tải đoán được và hóa đơn hàng triệu USD. Thiếu một trong ba thì phép tính của bạn khác hẳn.
:::

## Khi nào không nên bắt chước

- Tải nhảy vọt khó đoán, hoặc đêm gần như bằng không.
- Sản phẩm còn đang tìm người dùng. Bạn cần đổi hướng nhanh hơn cần tiết kiệm.
- Không ai trong đội muốn nhận việc trực máy, sao lưu và khôi phục.
- Hóa đơn nhỏ. Công chuyển đổi lớn hơn tiền đỡ được trong nhiều năm.

Giữa hai đầu còn nhiều nấc: tối ưu hóa đơn, mua cam kết, thuê máy riêng của nhà cung cấp, hoặc chỉ đưa phần tải nền ra ngoài.
