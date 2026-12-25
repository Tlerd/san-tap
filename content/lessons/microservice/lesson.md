# doan

## "Tách ghép trận ra cho độc lập"

Chuyện giả định, mọi số là ví dụ. App đặt sân là một ứng dụng và một database. Đội có 6 người, chia hai nhóm. Nhóm ghép trận than: "Muốn phát hành phải chờ nhóm đặt sân." Có người đề xuất tách ghép trận thành **microservice**: một service triển khai riêng, giao tiếp qua mạng.

Hôm nay mỗi service đạt độ sẵn sàng 99,9% (tỷ lệ thời gian trả lời được). Sau khi tách, tạo trận phải gọi sang đặt sân, rồi đặt sân gọi sang thanh toán. Ba service nối tiếp.

:::predict
q: Nếu ba service hỏng độc lập, đường "tạo trận" sẵn sàng khoảng bao nhiêu?
- 99,9%, vì service nào cũng đạt mức đó
* 99,7%, vì cả ba phải cùng sống
- 99,97%, vì ba service gánh đỡ cho nhau
- 99,999999%, vì hiếm khi cả ba cùng chết
why: Phụ thuộc nối tiếp thì nhân: 0,999 × 0,999 × 0,999 ≈ 0,997. Trong 30 ngày, 99,9% là khoảng 43 phút ngừng, còn 99,7% là khoảng 130 phút. Gọi qua mạng thêm chỗ hỏng, trừ khi có đường dự phòng.
:::

Lời gọi qua mạng còn kéo theo retry. Hãy xem retry làm gì với một service đang yếu.

:::sim retry-storm
Chọn "Chính sách retry" là "Ngay lập tức", "Số lần thử tối đa" 10, bấm "Chạy" và đọc "Hồi phục sau sự cố". Đổi sang "Lũy thừa + jitter", rồi bật "Retry budget: retry tối đa 10% số request mới" và so "Đỉnh tải".
:::

Sim chỉ có một tầng gọi. Ba tầng mà tầng nào cũng thử 3 lần thì đáy nhận tới 3 × 3 × 3 = 27 lời gọi cho một lần bấm.

# hieu

## Mạng không phải lời gọi hàm

Lời gọi hàm trong một process gần như không tốn thời gian và không "mất tích". Lời gọi qua mạng thì:

- tốn thêm thời gian cho mỗi chặng, và chặng nối tiếp thì cộng dồn;
- có thể trả lời "không biết" khi hết giờ chờ;
- cần hợp đồng giữ được hai phiên bản cùng chạy;
- không chung transaction, nên cần saga hoặc outbox.

Bạn đã gặp timeout, hợp đồng và saga ở các bài trước. Tách service là mua cả bốn thứ cùng lúc.

## Lý do thật để tách

Tách khi có **một lực cụ thể** mà module trong một ứng dụng không giải được:

- Phần này cần **mở rộng** khác hẳn, ví dụ giữ hàng chục nghìn kết nối chat.
- Phần này phải **phát hành** theo nhịp của một đội riêng, và đang bị chặn thật.
- Phần này hỏng **không được** kéo phần khác chết theo.
- Phần này cần công nghệ hoặc mức bảo mật khác.

"Code rối" không nằm trong danh sách. Tách code rối qua mạng cho ra mạng rối.

## Monolith phân tán: giá của hai, lợi của không

**Distributed monolith** là nhiều service nhưng vẫn phải đổi, phát hành và chết cùng nhau. Dấu hiệu:

- Hai service đọc hoặc ghi **chung một bảng**.
- Muốn phát hành A phải phát hành B cùng lúc.
- Một request đi qua chuỗi gọi đồng bộ dài, hoặc gọi vòng lại.

Quy tắc đối nghịch là **database per service**: dữ liệu của service nào chỉ truy cập qua API của service đó. Có thể chung máy chủ database, miễn là mỗi bên một schema và một tài khoản. Cái giá: hết `JOIN` và hết transaction xuyên service.

## Cửa vào: gateway và BFF

**API gateway** là cửa chung trước các service: định tuyến, xác thực, giới hạn tốc độ. Đừng để luật nghiệp vụ chui vào đó.

**BFF** (Backend For Frontend) là một backend riêng cho **một** loại giao diện. Sam Newman tóm tắt: một trải nghiệm, một BFF, thường do chính đội làm giao diện sở hữu. App di động cần gói dữ liệu khác web thì đáng cân nhắc. Một web và ít gọi gộp thì chưa cần.

## Tìm nhau: service discovery

Instance sinh ra và chết đi, địa chỉ IP đổi theo. **Service discovery** trả lời "service `booking` đang ở đâu". Trong Kubernetes, một Service có tên DNS ổn định dạng `booking.prod.svc.cluster.local`. Ngoài Kubernetes, thường có sổ đăng ký: instance gửi **heartbeat** (nhịp báo còn sống), quá hạn thì bị gạch.

Sổ luôn trễ hơn sự thật một chút. Bên gọi vẫn phải có timeout và retry có kiểm soát.

:::scene k8s-cluster
Mở tab "Thử thay đổi". Tắt một node rồi so "Service tin là sẵn sàng" với "Đang chạy thật". Khoảng lệch đó là lúc request đi vào chỗ chết.
:::

## Sidecar và service mesh

**Sidecar** là một proxy chạy cạnh mỗi service, lo mTLS (hai bên xác thực nhau và mã hóa), retry, đo đạc. **Service mesh** quản cả đội proxy đó. Istio còn có **ambient mode**: proxy tầng 4 trên mỗi node, chỉ thêm proxy tầng 7 khi cần. Theo tài liệu Istio, cách này tốn ít tài nguyên hơn sidecar, đổi lại ít tính năng hơn.

Mesh là một hệ thống nữa phải nâng cấp và gỡ lỗi. Với ba service, thư viện HTTP có timeout và TLS thường đủ.

## Luật Conway

Melvin Conway viết: tổ chức thiết kế hệ thống sẽ cho ra thiết kế sao chép cách họ liên lạc. Nghĩa thực dụng: ranh giới service nên trùng ranh giới đội. Một người giữ năm service thì có năm lần việc vận hành, không có năm lần tự do.

## Quyết định: tách ghép trận hay không

Ước lượng (ví dụ):

| Khoản | Số |
|---|---|
| Giờ hai nhóm chờ nhau mỗi tuần | 5 giờ |
| Công tách ban đầu: 6 người-tuần | 240 giờ, chia 52 tuần ≈ 4,6 giờ/tuần |
| Vận hành thêm: pipeline, giám sát, trực | 8 giờ/tuần |
| Thời gian ngừng đường tạo trận | từ 43 lên 130 phút mỗi 30 ngày |

Lợi tối đa là 5 giờ mỗi tuần. Chi phí năm đầu là 4,6 + 8 = 12,6 giờ mỗi tuần. **Chưa tách.**

Thay vào đó, tách **module** có cửa hẹp và để mỗi nhóm sở hữu module của mình. Cần chạy riêng việc nặng thì chạy **worker** từ cùng mã nguồn, không cần API mạng mới.

Cái giá của phương án bị bỏ lại: hai nhóm vẫn chung một lần phát hành. Một lỗi rò bộ nhớ ở ghép trận vẫn có thể làm chết đặt sân. Xem lại khi giờ chờ vượt 12,6 mỗi tuần, hoặc ghép trận cần số instance khác hẳn.

:::key
Tách service khi có lực cụ thể và trả được cái giá: mạng, dữ liệu riêng, vận hành. Không có thì module tốt là đủ.
:::

## Đường về

Gộp lại là một quyết định bình thường. Dấu hiệu: hai service luôn phát hành cùng nhau, hoặc một đội giữ cả hai. Cách làm ngược với tách: đưa code vào chung một ứng dụng sau một interface. Sau đó chuyển lời gọi mạng thành lời gọi hàm, rồi gộp database.

# lam-theo

## Một gateway nhỏ

:::walk go gateway.go
func NewGateway(booking, matching *url.URL) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("/api/bookings/", proxy(booking))
	mux.Handle("/api/matches/", proxy(matching))
	return mux
}

func proxy(target *url.URL) http.Handler {
	p := httputil.NewSingleHostReverseProxy(target)
	p.Transport = &http.Transport{
		ResponseHeaderTimeout: 2 * time.Second,
	}
	return p
}
---
2-5 | Đường dẫn quyết định service nào nhận. Không có luật nghiệp vụ.
9 | `httputil` là thư viện chuẩn của Go.
10-12 | Không chờ vô hạn. Quá 2 giây không có header thì proxy trả lỗi `502`.
:::

:::parsons go
prompt: Xếp các bước tách một service đã quyết là đáng tách.
đặt ranh giới module và cửa hẹp ngay trong ứng dụng hiện tại
cho module đó sở hữu bảng riêng, không ai khác đọc
định hợp đồng API và thêm contract test
triển khai service mới, chưa nhận traffic
chuyển một phần nhỏ request sang và so lỗi, độ trễ
chuyển hết rồi xóa code cũ
:::

:::monsport docs/en/adr/2026/10/2026-10-17-0003-google-cloud-run-cloud-sql.md
MONSPORT chọn một service Cloud Run chạy một image, phục vụ cả API lẫn web đã build:

> One Cloud Run service runs one image. The image serves both the API (`/api`) and the built web app. The session cookie therefore stays on the same origin, and CORS is not needed.

Một service không chỉ là "chưa đủ lớn". Nó đổi được thứ cụ thể: cookie cùng origin, không cần CORS, một chỗ để triển khai.
:::

:::pitfall Tách theo tầng
"Service API", "service logic", "service dữ liệu" bắt mọi tính năng đi qua cả ba. Tách theo năng lực nghiệp vụ.
:::

:::pitfall Chung database cho nhanh
Hai service ghi chung bảng thì không bên nào đổi schema một mình được.
:::

## Khi nào không tách

- Một đội, chưa đo được điểm nghẽn riêng.
- Chưa có triển khai tự động, giám sát và log tập trung. Fowler gọi phần phải trả này là "microservice premium".
- Nghiệp vụ còn đổi ranh giới liên tục.
