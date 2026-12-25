# doan

## Một lỗ nhỏ, cả cụm

Đây là cụm **giả định** của một app đặt sân. Service tạo ảnh thu nhỏ cho sân có một lỗ hổng trong thư viện đọc ảnh. Kẻ tấn công tải lên một file được chế riêng, và chạy được lệnh trong container đó.

Service này chỉ cần đọc ảnh và ghi ảnh nhỏ. Nhưng nó chạy bằng root, dùng chung danh tính cloud với cả hệ thống, và mọi Pod gọi được nhau.

Ba mươi phút sau, bảng khách hàng bị đọc (số ví dụ).

:::predict
q: Lỗ hổng nằm ở service ảnh. Vì sao bảng khách hàng bị đọc?
- Vì lỗ hổng trong thư viện ảnh cũng nằm trong database
- Vì container không mã hóa bộ nhớ của nó
* Vì service ảnh có quyền và đường mạng mà nó không hề cần
- Vì ảnh tải lên được lưu chung đĩa với database
why: Lỗ hổng chỉ mở cửa đầu tiên. Kẻ tấn công đi tiếp bằng **quyền thừa** của chính service đó.
:::

:::scene k8s-cluster
Mở tab "Thử thay đổi". Bấm "Giết pod 1" và xem controller tạo pod thay thế từ mô tả mong muốn. Đó là cách vá an toàn: đổi image trong mô tả, để pod cũ bị thay. Scene không mô hình quyền hay luật mạng.
:::

# hieu

## Câu hỏi đúng: bị chiếm rồi thì sao

Bạn không thể chắc code không có lỗ. Hãy hỏi thêm: nếu service này bị chiếm, nó **làm được gì**? Phạm vi đó gọi là **blast radius** (bán kính thiệt hại). Gia cố hạ tầng là thu nhỏ nó, ở ba chỗ: quyền cloud, quyền trong container, đường mạng.

Cách nghĩ này có tên **zero trust**. NIST SP 800-207 mô tả nó là chuyển phòng thủ từ chu vi mạng cố định sang từng người dùng, tài sản và tài nguyên. Nói gọn: ở trong mạng nội bộ không tự nhiên được tin.

## IAM: ai, được làm gì, trên cái gì

**IAM** (Identity and Access Management) trả lời ba thứ: **danh tính** nào, có **quyền** nào, trên **tài nguyên** nào. Mỗi service cần một **service account** (danh tính cho máy) riêng.

- Đừng gán vai trò rộng như Owner hay Editor ở production.
- Gán ở phạm vi nhỏ nhất: một bucket, không phải cả project.
- Tránh khóa file dài hạn. Dùng danh tính gắn sẵn của nền tảng hoặc OIDC, vì chúng cấp token **ngắn hạn**.

Service ảnh trong tình huống trên chỉ cần đọc một bucket và ghi một bucket. Không quyền database, không quyền đọc secret.

## Metadata endpoint: chỗ phát token

Máy ảo trên cloud có một địa chỉ nội bộ, thường là `169.254.169.254`. Code trong máy gọi nó để lấy thông tin và **token của service account**. Ai khiến app của bạn gọi hộ địa chỉ này (SSRF, đã học ở bài bảo mật đầu) là lấy được token.

Các cloud đặt rào:

- Google Cloud đòi header `Metadata-Flavor: Google` trên mọi request.
- AWS có **IMDSv2**: phải `PUT` lấy token phiên rồi mới đọc được. Phản hồi của lệnh `PUT` mặc định chỉ sống qua một chặng mạng. Hãy bắt buộc IMDSv2 và tắt bản cũ.

Kẻ chạy được lệnh trong container thì tự đặt được header. Rào này chặn SSRF đơn giản, không thay cho quyền tối thiểu.

## Container: bỏ bớt quyền

Container dùng chung kernel với máy chủ. Mỗi quyền bỏ đi là một đường ít hơn để phá ra.

| Thiết lập | Nghĩa |
|---|---|
| `runAsNonRoot: true` | không chạy bằng user 0 |
| `allowPrivilegeEscalation: false` | process không tự nâng quyền được |
| `capabilities.drop: ["ALL"]` | bỏ các quyền lẻ của root, ví dụ cấu hình mạng |
| `seccompProfile: RuntimeDefault` | lọc bớt lời gọi hệ thống |
| `readOnlyRootFilesystem: true` | không sửa được file trong image |

Đĩa chỉ đọc thì chỗ cần ghi tạm, ví dụ `/tmp`, phải gắn một volume `emptyDir`. Thêm `automountServiceAccountToken: false` nếu app không gọi API của Kubernetes.

## Pod Security Standards

Kubernetes định nghĩa ba mức: **Privileged** (không giới hạn), **Baseline** (chặn các đường leo quyền đã biết) và **Restricted** (siết theo thông lệ tốt). Bốn dòng đầu của bảng trên thuộc yêu cầu của Restricted. `readOnlyRootFilesystem` **không** thuộc, nhưng vẫn nên bật.

Áp cho cả namespace bằng nhãn `pod-security.kubernetes.io/enforce: restricted`. Có hai chế độ nhẹ hơn là `warn` và `audit`. Hãy bật chúng trước để thấy cái gì sẽ bị từ chối.

## NetworkPolicy: đường mạng

Mặc định trong Kubernetes, **mọi Pod gọi được mọi Pod**, và gọi ra ngoài tùy ý. **NetworkPolicy** đổi điều đó:

- Pod được một policy chọn theo chiều vào (ingress) hoặc ra (egress) thì chiều đó chỉ còn những gì được liệt kê.
- Nhiều policy **cộng** lại, không có luật "cấm" đè lên.
- Một kết nối cần cả egress của bên gọi và ingress của bên nhận cho phép.
- Chặn egress thì nhớ mở DNS (cổng 53), nếu không app không phân giải được tên.

Một chỗ rất dễ sai:

```yaml
# HOẶC: hai phần tử trong danh sách
- from:
    - namespaceSelector: {matchLabels: {team: a}}
    - podSelector: {matchLabels: {app: web}}
# VÀ: một phần tử có cả hai
- from:
    - namespaceSelector: {matchLabels: {team: a}}
      podSelector: {matchLabels: {app: web}}
```

Chỉ khác một dấu `-`. NetworkPolicy cũng chỉ có tác dụng khi plugin mạng của cụm thực thi nó. Không thì file được nhận mà chẳng chặn gì, nên phải **thử** một kết nối bị cấm.

Ngoài cluster, ý tương tự là subnet riêng và security group. Bài mạng trong cloud nói kỹ.

:::sim cidr-subnet
Kéo "private-b: bắt đầu quanh" vào giữa dải của `private-a` và đọc cảnh báo chồng lấn. Sau đó nhìn hai nhãn public và private: database thuộc loại nào? Sim chỉ tính địa chỉ, không mô hình luật chặn.
:::

## Vá là việc định kỳ

Gia cố xong rồi để nguyên thì mục dần. Image nền, node và plugin đều có bản vá. Đặt hạn theo mức nguy hiểm, ví dụ lỗ đang bị khai thác thì vá trong vài ngày (số ví dụ). Build lại image và thay Pod, đừng vào container sửa tay: sửa tay mất khi Pod bị thay.

:::key
Giả sử service đã bị chiếm. Quyền cloud, quyền container và đường mạng phải vừa đủ để nó làm **đúng việc của nó**, không hơn.
:::

# lam-theo

## Quyền mặc định là không

:::walk go iam.go
type Binding struct {
	Principal, Action, Resource string
}

func Allowed(bindings []Binding, who, action, resource string) bool {
	for _, b := range bindings {
		if b.Principal == who && b.Action == action && b.Resource == resource {
			return true
		}
	}
	return false
}

func Unused(granted []Binding, used map[Binding]bool) (extra []Binding) {
	for _, b := range granted {
		if !used[b] {
			extra = append(extra, b)
		}
	}
	return extra
}
---
5 | Câu hỏi IAM luôn có ba phần: ai, làm gì, trên cái gì.
6-11 | Chỉ khớp đúng mới được. Không có dòng nào thì câu trả lời là **không**.
14-20 | Quyền đã cấp mà log không thấy dùng là ứng viên để gỡ. Xem đủ lâu để không gỡ nhầm việc chạy hàng tháng.
:::

Đây là mô hình rút gọn. IAM thật có vai trò, kế thừa theo cây tài nguyên và điều kiện.

:::parsons bash
prompt: Xếp các bước siết mạng cho một namespace đang chạy mà không làm sập nó.
liệt kê các luồng thật đang cần giữa các service
viết policy cho phép đúng các luồng đó
áp các policy cho phép khi mạng vẫn đang mở
áp policy chặn mặc định cả hai chiều
thử một kết nối bị cấm và một kết nối được phép
:::

:::monsport Dockerfile
Image của MONSPORT không chạy bằng root:

```dockerfile
WORKDIR /app/apps/api
USER node
EXPOSE 8080
```

`node` là tài khoản thường có sẵn trong image nền. MONSPORT chạy trên Cloud Run, không phải Kubernetes, nên không có NetworkPolicy hay Pod Security Standards để đọc ở repo này. Ý tưởng vẫn dùng được: danh tính riêng cho từng việc, và chỉ mở đường cần thiết.
:::

:::pitfall Cấp quyền rộng cho hết lỗi
Deploy báo thiếu quyền, bạn gán Editor cho xong. Quyền đó sẽ không ai gỡ. Đọc tên quyền còn thiếu trong thông báo lỗi và cấp đúng nó.
:::

:::pitfall Nghĩ container là tường bảo mật tuyệt đối
Container chung kernel với máy. Chạy code của người lạ, ví dụ cho khách tải plugin lên, cần lớp cách ly mạnh hơn như máy ảo riêng.
:::

## Khi nào làm gọn hơn

- Một service trên nền tảng quản lý: lo service account riêng và user không phải root trước.
- Cụm chỉ chạy thử trên máy bạn: chưa cần NetworkPolicy.
- Đừng thêm **service mesh** (lớp proxy giữa các service) chỉ để có zero trust. Hãy làm xong IAM và luật mạng trước.
