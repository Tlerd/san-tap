# doan

## "Đã lên cloud rồi, sao vẫn sập?"

App đặt sân chạy trên Cloud Run ở Singapore. Tối chung kết, lượng người vào gấp mười. Cloud Run bật thêm nhiều bản app, đúng như quảng cáo. Rồi mọi request bắt đầu lỗi: database từ chối kết nối mới.

"Cloud tự co giãn" đúng với phần app. Nó không làm database của bạn to ra.

:::predict
q: Mỗi bản app giữ tối đa 6 kết nối. Database chỉ nhận 50 (số ví dụ). Cloud Run được phép bật tới 100 bản. Lúc đông điều gì xảy ra?
- Cloud Run tự dừng ở 8 bản vì biết giới hạn database
- Database tự tăng trần kết nối theo số bản
* Số bản tăng, tổng kết nối vượt 50 và các bản mới bị từ chối
- Các bản dùng chung một pool nên không bao giờ quá 6
why: Mỗi bản có pool riêng trong bộ nhớ của nó. Tổng là `số bản × 6`. Không ai biết giới hạn thay bạn, nên bạn phải đặt `max-instances`.
:::

:::scene cloud-datacenter
Mở tab "Thử thay đổi". Ở "Mất một zone", chọn "Chỉ zone A" rồi bấm "Tắt zone A". Đổi sang "Rải 3 zone" và làm lại. Chọn "Máy ảo hay serverless" để so hai cách chạy. Cuối cùng sang tab "Từng bước" đi từ Region tới CPU.
:::

# hieu

## Từ bản đồ xuống con chip

**Region** là một khu vực địa lý, ví dụ `asia-southeast1` ở Singapore. Trong region có các **zone**, mỗi zone là một miền hỏng riêng. Zone gồm datacenter, trong đó là **rack** (tủ xếp máy chủ) có nguồn và switch chung.

Trên mỗi máy chủ, **hypervisor** chia thành máy ảo cho nhiều khách. Container của bạn chạy trong đó. Cuối cùng vẫn là một nhân CPU chạy lệnh máy.

Người dùng ở Việt Nam gọi tới Singapore nhanh hơn gọi tới Mỹ, vì quãng đường ngắn hơn. Đặt app và database **cùng region** để mỗi câu query không phải đi xa.

## Zone và region hỏng

Một tài nguyên **zonal** sống trong một zone. Zone hỏng thì nó mất. Tài nguyên **regional** được rải trên nhiều zone.

Cloud SQL cấu hình **HA** (high availability) có một bản chính và một bản chờ ở hai zone. Ghi chỉ được coi là commit khi đã nằm ở cả hai. Bản chính hỏng thì bản chờ lên thay, gián đoạn cỡ 60 giây theo tài liệu, và chi phí gấp đôi. HA không cứu được khi cả region hỏng, cũng không cứu khỏi lệnh xóa nhầm. Cái sau cần backup.

## Ba loại chỗ chứa

- **Block storage**: ổ đĩa gắn qua mạng vào máy ảo. Database dùng loại này.
- **Object storage** (Cloud Storage): cất từng file vào **bucket**, gọi qua HTTP. Không sửa một đoạn giữa file, mà thay cả object. Hợp cho ảnh sân.
- Đĩa trong container Cloud Run: thực ra là **RAM**, mất khi instance dừng, và ghi nhiều có thể làm hết bộ nhớ.

**Managed database** là database do nhà cung cấp cài, vá, backup. Bạn trả thêm tiền để bớt việc.

## Cloud Run chạy app thế nào

Bạn đưa image, Cloud Run chạy các **instance** (bản đang chạy) và chia request. Mỗi lần deploy tạo một **revision** bất biến. Hợp đồng với container:

- Nghe ở `0.0.0.0`, đúng cổng trong biến `PORT` (mặc định 8080).
- Khởi động xong trong thời hạn cho phép.
- Khi bị tắt, nhận `SIGTERM` và có 10 giây trước `SIGKILL`.

**Concurrency** là số request một instance xử lý cùng lúc. Gần đầy thì Cloud Run bật thêm instance. Không có request thì nó có thể về 0. Request đầu tiên sau đó phải chờ instance khởi động, gọi là **cold start**. `min-instances` giữ sẵn vài bản, đổi lấy tiền.

Số request đang ở trong hệ thống xấp xỉ `request mỗi giây × thời gian mỗi request`. Đó là định luật Little. 100 request mỗi giây, mỗi cái 200 ms, là khoảng 20 request cùng lúc.

## Nối Cloud SQL

Cloud Run gắn một **Unix socket** (cổng liên lạc dạng file trong cùng máy) ở `/cloudsql/<project>:<region>:<instance>`. Kết nối đi qua đó được mã hóa sẵn. Mỗi instance Cloud Run bị giới hạn 100 kết nối, và database cũng có trần riêng.

Vì vậy phải giữ pool nhỏ và đặt `max-instances`. Nhớ rằng lúc deploy, revision cũ và mới có thể cùng sống.

## Tiền và trách nhiệm

Mặc định Cloud Run tính theo request: trả cho CPU và RAM khi instance đang khởi động, xử lý hoặc tắt, cộng phí mỗi triệu request. Ngoài giờ có request, CPU bị cắt. Việc chạy nền kiểu `setInterval` có thể không chạy. Cloud SQL thì tính theo giờ dù không ai dùng. Kiểm tra trang giá trước khi quyết, vì giá đổi.

**Shared responsibility**: nhà cung cấp lo tòa nhà, phần cứng, mạng nền. Bạn **luôn** lo quyền truy cập và dữ liệu. Cloud không sửa lỗ hổng trong code của bạn.

:::key
Tính toán co giãn dễ, database thì không. Tổng kết nối là `số instance × pool`, và đó là thứ bạn phải tự chặn.
:::

## Request đặt sân đang ở đâu

Điện thoại, mạng di động, điểm vào của Google, rồi tới region Singapore. Cloud Run chọn một instance còn chỗ, có thể phải bật mới. Code mở query qua socket tới Cloud SQL, database ghi xuống block storage ở zone chính và bản chờ. Câu trả lời đi ngược lại.

# lam-theo

## App hợp đồng với Cloud Run

:::walk go main.go
func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	db.SetMaxOpenConns(6)
	db.SetMaxIdleConns(3)
	db.SetConnMaxIdleTime(time.Minute)
	log.Fatal(http.ListenAndServe(":"+port, routes(db)))
}
---
2-5 | Đọc `PORT`, có giá trị mặc định để chạy ở máy bạn.
6-9 | Địa chỉ database đến từ biến môi trường, không nằm trong image.
10-12 | **Trần** kết nối mỗi instance. Con số này nhân với số instance phải nhỏ hơn trần database.
13 | `":"+port` nghe mọi địa chỉ, không phải chỉ `127.0.0.1`. Bản thật cần thêm tắt êm như bài trước.
:::

:::parsons bash
prompt: Xếp các bước khi một request tới lúc Cloud Run đang có 0 instance.
request tới địa chỉ của service
Cloud Run thấy không còn instance nào
nó tải image và khởi động container
app mở cổng PORT và báo đã sẵn sàng
request được chuyển vào instance
app mở kết nối tới Cloud SQL qua socket và trả lời
:::

:::monsport .github/workflows/deploy.yml
MONSPORT chạy một service ở `asia-southeast1` và đặt concurrency trong mỗi lần deploy:

```yaml
region: asia-southeast1
source: .
labels: commit=...
flags: --concurrency=60
```

Tài liệu deploy của repo còn đặt `--max-instances=2` ở lần đầu, và code đặt pool 6 kết nối mỗi instance. Vậy tối đa khoảng 12 kết nối, gấp đôi trong lúc hai revision cùng sống. Luồng cập nhật trực tiếp của lobby giữ request mở lâu, nên chiếm chỗ trong concurrency. App tự giới hạn 40 luồng mỗi instance để chừa 20 chỗ cho đặt sân.
:::

:::pitfall Quên request sống lâu
Kết nối đẩy dữ liệu liên tục (SSE, WebSocket) mở hàng phút vẫn tính là một request đang chạy. 60 người ngồi xem lobby có thể làm đầy một instance dù CPU gần như rảnh.
:::

:::pitfall Ghi file rồi tin nó còn
Trên Cloud Run, file ghi vào đĩa nằm trong RAM của một instance. Request sau có thể rơi vào instance khác. Ảnh và hóa đơn phải vào Cloud Storage.
:::

## Khi nào serverless không hợp

- Tải cao và đều suốt ngày: máy ảo luôn chạy có thể rẻ hơn. Hãy tính bằng số của bạn.
- Cần CPU giữa các request cho việc nền: dùng chế độ tính tiền theo instance, job riêng hoặc máy ảo.
- Cần kiểm soát kernel hay phần cứng đặc biệt.
