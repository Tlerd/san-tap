# doan

## 02:00 sáng, một máy chủ chết

App đặt sân chạy trên ba máy, mỗi máy một container, bạn bật bằng tay. Lúc 02:00 máy thứ hai hỏng ổ đĩa. Không ai thức. Sáng hôm sau một phần ba request lỗi, và người đi đá bóng sớm không đặt được sân.

Bạn muốn một "người trực" không ngủ: thấy thiếu container thì bật thêm trên máy còn sống. **Kubernetes** (viết tắt K8s) là hệ thống làm việc đó trên một nhóm máy, gọi là **cluster**.

:::predict
q: Bạn đã khai báo "chạy 3 bản". Bạn xóa tay một bản. Kubernetes làm gì?
- Không làm gì, vì bạn là người xóa
- Gửi email hỏi bạn có muốn tạo lại không
* Thấy chỉ còn 2 trong khi muốn 3, nên tạo một bản mới
- Khởi động lại đúng bản vừa xóa, giữ nguyên tên và IP
why: Kubernetes không nhớ "ai làm gì". Nó chỉ so **số muốn có** với **số đang có**. Bản mới là một đối tượng khác, IP khác.
:::

:::scene k8s-cluster
Mở tab "Thử thay đổi". Bấm "Giết pod", rồi "Tắt node 2", và xem hai con số "Mong muốn" và "Đang chạy thật". Sau đó sang tab "Từng bước" và bấm "Tiếp" tới hết.
:::

# hieu

## Khai báo, không ra lệnh

Với `docker run`, bạn ra lệnh từng bước. Với Kubernetes, bạn viết một file mô tả **desired state** (trạng thái mong muốn) rồi nộp nó:

```bash
kubectl apply -f deployment.yaml
```

`kubectl` là công cụ dòng lệnh. Lệnh trả về ngay, lúc chưa container nào chạy. Phần còn lại do các vòng lặp làm.

## Bốn phần của control plane

**Control plane** là bộ não của cluster. **Node** là máy chạy ứng dụng.

| Thành phần | Việc |
|---|---|
| API server | cửa vào duy nhất, kiểm tra và lưu mọi đối tượng |
| etcd | kho key-value giữ trạng thái của cluster |
| Scheduler | chọn node cho Pod chưa có chỗ |
| Controller manager | chạy các vòng so sánh và sửa |

Trên mỗi node có **kubelet** (người thợ: bật và theo dõi container), **container runtime** như containerd, và thường có **kube-proxy** (đặt luật mạng cho Service).

## Vòng lặp reconcile

Mỗi **controller** lặp một việc: đọc mong muốn, đọc thực tế, làm một bước để chúng gần nhau hơn. Đó là **reconcile**.

Điểm quan trọng: controller nhìn **trạng thái hiện tại**, không dựa vào việc nhận đủ từng sự kiện. Lỡ mất một thông báo, vòng sau vẫn sửa đúng. Vì vậy nó phải an toàn khi chạy lại: đã đủ Pod thì không làm gì.

## Pod, ReplicaSet, Deployment

- **Pod**: đơn vị nhỏ nhất, một hoặc vài container chung địa chỉ IP. Pod không được sửa chữa. Nó hỏng thì bị thay.
- **ReplicaSet**: giữ đúng số Pod cùng một mẫu.
- **Deployment**: quản lý ReplicaSet, nhờ đó đổi phiên bản từ từ và quay lại được.

Bạn gần như luôn viết Deployment.

## Từ apply tới Pod chạy

1. API server kiểm tra Deployment và lưu vào etcd.
2. Deployment controller tạo ReplicaSet. ReplicaSet controller tạo 3 đối tượng Pod.
3. Scheduler thấy Pod chưa có node, chọn node đủ CPU và RAM, ghi tên node vào Pod.
4. Kubelet của node đó thấy việc của mình, kéo image, bật container.
5. Kubelet báo trạng thái về API server.

Không phần nào gọi thẳng phần kia. Tất cả đọc và ghi qua API server.

## Label và selector

**Label** là cặp khóa và giá trị dán lên đối tượng, ví dụ `app: booking`. **Selector** là câu lọc theo label. ReplicaSet đếm "Pod của tôi" bằng selector, không bằng tên. Trong Deployment, `selector` phải khớp label trong mẫu Pod, nếu không API server từ chối.

## Service và cửa vào

Pod bị thay thì IP đổi. **Service** là một tên và IP cố định đứng trước các Pod khớp selector. Kubernetes giữ danh sách IP sau lưng nó trong **EndpointSlice**. Pod chưa sẵn sàng thì không nằm trong danh sách.

- `port`: cổng của Service.
- `targetPort`: cổng app nghe trong Pod.

Trong cluster, gọi `http://booking` là đủ nếu cùng namespace (một ngăn chứa đối tượng trong cluster, khác namespace của Linux).

Loại mặc định `ClusterIP` chỉ gọi được từ bên trong. Để đón người dùng HTTP từ ngoài, người ta dùng `LoadBalancer`, **Ingress** hoặc **Gateway API**. Ingress đã đóng băng tính năng, dự án khuyên dùng Gateway API cho việc mới.

:::key
Bạn ghi **điều mong muốn**. Controller so với thực tế và sửa, lặp mãi. Pod là đồ thay thế được, label mới là thứ nối các phần với nhau.
:::

## Request đặt sân đang ở đâu

Người dùng gọi tên miền. Load balancer đưa gói vào cluster. Ingress hoặc gateway đọc đường dẫn `/api/bookings` và chuyển tới Service `booking`. Luật mạng trên node chọn một IP trong EndpointSlice. Gói tới network namespace của Pod đó, rồi vào process app. Vẫn là cgroup và overlayfs ở bài đầu.

# lam-theo

## Service chọn Pod thế nào

:::walk go endpoints.go
type Pod struct {
	IP     string
	Labels map[string]string
	Ready  bool
}

func matches(selector, labels map[string]string) bool {
	for k, v := range selector {
		if labels[k] != v {
			return false
		}
	}
	return len(selector) > 0
}

func Endpoints(selector map[string]string, pods []Pod) []string {
	var ips []string
	for _, p := range pods {
		if p.Ready && matches(selector, p.Labels) {
			ips = append(ips, p.IP)
		}
	}
	return ips
}
---
7-12 | Mọi cặp trong selector phải có ở Pod. Pod có **thêm** label khác vẫn khớp.
13 | Trong mô hình này, selector rỗng không chọn ai.
18 | Hai điều kiện: khớp label **và** sẵn sàng.
:::

## Phòng thí nghiệm trên máy bạn

Trong Docker Desktop, mở Settings, mục Kubernetes, bật lên và chọn kiểu `kubeadm`. Sau đó đứng ở thư mục app Sân Tập:

```bash
kubectl config use-context docker-desktop
docker build -t santap:local .
kubectl apply -f deploy/k8s/santap.yaml
kubectl get pods --watch
kubectl port-forward service/santap 8088:8088
```

Kiểu `kind` chạy node trong container riêng, có thể không thấy image bạn vừa build. Mở terminal khác, xóa Pod rồi nhìn Pod mới xuất hiện:

```bash
kubectl delete pod -l app=santap
kubectl describe pod -l app=santap
kubectl logs deployment/santap
```

File của Sân Tập đặt `replicas: 1` và `strategy: Recreate`. SQLite là một file trên một ổ đĩa, nên không chạy hai bản. Số bản không phải lúc nào cũng nên tăng.

:::parsons bash
prompt: Xếp các việc xảy ra sau khi bạn gõ kubectl apply một Deployment mới.
API server lưu Deployment vào etcd
Deployment controller tạo ReplicaSet
ReplicaSet controller tạo các đối tượng Pod
scheduler gán mỗi Pod vào một node
kubelet kéo image và bật container
Pod sẵn sàng và được thêm vào EndpointSlice của Service
:::

:::monsport .github/workflows/deploy.yml
MONSPORT **không** dùng Kubernetes. Nó giao image cho Cloud Run:

```yaml
with:
  service: monsport
  region: asia-southeast1
  source: .
```

Cloud Run tự lo việc đặt container lên máy, giữ số bản và chia request. Ý tưởng vẫn giống: bạn khai báo, nền tảng kéo thực tế về đúng. Với một service và một người làm, đây là lựa chọn ít việc hơn nhiều.
:::

:::pitfall Selector và label lệch một chữ
Service chọn `app: booking`, Pod dán `app: booking-api`. Không lỗi nào hiện ra. Service tồn tại, nhưng EndpointSlice trống và mọi request thất bại. Kiểm tra bằng `kubectl get endpointslices`.
:::

:::pitfall Sửa tay trong Pod
`kubectl exec` rồi sửa file trong container. Pod bị thay là mất hết, và ba bản chạy ba kiểu. Sửa ở mã nguồn hoặc file YAML (gọi là manifest) rồi deploy lại.
:::

## Khi nào không dùng Kubernetes

- Một hai service, đội nhỏ: nền tảng như Cloud Run rẻ công hơn.
- Bạn chưa có ai biết vận hành mạng, lưu trữ và nâng cấp cluster.
- App chỉ chạy được một bản, như SQLite: lợi ích giảm nhiều.
