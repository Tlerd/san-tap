# doan

## Deploy lúc 19:00

Thứ sáu, 19:00, giờ đông nhất. Bạn đẩy bản mới của API đặt sân. Trong 40 giây, khoảng một trong mười người bấm "Đặt" nhận lỗi `502` (số ví dụ). Sau đó mọi thứ lại bình thường. Code không có bug.

Hai chuyện xảy ra. Pod mới nhận request trước khi mở xong kết nối database. Pod cũ bị tắt khi đang xử lý dở.

:::predict
q: Bạn đặt `livenessProbe` gọi một đường dẫn có truy vấn database. Database chậm 30 giây giữa giờ cao điểm. Điều gì xảy ra?
- Kubernetes chỉ ngừng gửi request tới các Pod đó một lúc
* Mọi Pod bị khởi động lại, và hệ thống càng tệ hơn
- Kubernetes khởi động lại database
- Không gì cả, liveness không quan tâm database
why: Liveness trượt thì kubelet **khởi động lại container**. Khởi động lại app không chữa được database chậm. Nó còn bỏ các kết nối đang mở và tạo thêm tải.
:::

:::sim rolling-update
Giữ `maxSurge` 1, `maxUnavailable` 0, bật "Bản v2 bị hỏng" rồi bấm "Chạy". Sau đó đặt lại, tắt "Có readiness probe" và so số request lỗi.
:::

# hieu

## Ba loại probe

**Probe** là câu hỏi kubelet hỏi container theo chu kỳ, ví dụ một request HTTP `GET`.

| Probe | Câu hỏi | Trượt nhiều lần thì |
|---|---|---|
| startup | đã khởi động xong chưa? | khởi động lại, và hoãn hai probe kia tới khi đạt |
| readiness | nhận request được chưa? | gỡ Pod khỏi Service, **không** khởi động lại |
| liveness | có kẹt không thể tự thoát không? | khởi động lại container |

Vì vậy `/livez` chỉ trả lời "process còn phản hồi". `/readyz` mới kiểm tra thứ Pod cần để phục vụ. Thận trọng cả ở đó: nếu mọi Pod cùng trượt vì database, Service không còn Pod nào.

Trước khi đọc tiếp, hãy xem lại cluster. Service chỉ gửi request tới Pod đã sẵn sàng.

:::scene k8s-cluster
Mở tab "Thử thay đổi". Bấm "Tắt node 2" rồi so "Service tin là sẵn sàng" với "Đang chạy thật" và số request lỗi. Khi hai số lệch nhau, request đang rơi vào Pod đã chết.
:::

## Tắt cho êm

Khi xóa một Pod, hai việc chạy **song song**: Pod bị gỡ khỏi EndpointSlice, và container nhận `SIGTERM`. Việc gỡ cần một lúc để tới mọi node. Trong lúc đó request mới vẫn có thể tới.

App tắt êm làm bốn việc:

1. Nhận `SIGTERM`, báo `/readyz` không sẵn sàng.
2. Chờ vài giây, vẫn phục vụ request tới muộn.
3. Ngừng nhận kết nối mới, làm nốt request đang dở.
4. Thoát.

Nếu quá `terminationGracePeriodSeconds` (mặc định 30 giây), process nhận `SIGKILL` và chết ngay. Một hook `preStop` chạy trước `SIGTERM` cũng tính vào quỹ thời gian đó.

## Requests và limits

- **requests**: phần tối thiểu. Scheduler dùng nó để chọn node.
- **limits**: trần. Kernel thi hành bằng cgroup.

`cpu: 500m` là nửa nhân (`m` là phần nghìn). Vượt limit CPU thì bị throttle: kernel dừng process tới chu kỳ sau, và p99 tăng dù app không lỗi. Từ Go 1.25, runtime tự đặt `GOMAXPROCS` theo limit CPU để bớt bị throttle.

Vượt limit RAM thì bị OOM kill, `kubectl describe pod` hiện `OOMKilled`. Đơn vị RAM là `Mi`, `Gi`. Viết `512m` cho RAM là sai lớn: `m` là phần nghìn byte.

## HPA: thêm bớt Pod theo tải

**HorizontalPodAutoscaler** (HPA) sửa số `replicas` theo số đo. Công thức: số Pod mới = làm tròn lên của `số hiện tại × giá trị đo / giá trị đích`.

Phần trăm CPU được tính trên **request**, không phải limit. Thiếu request thì HPA không tính được. Lệch không quá 10% thì nó bỏ qua. Khi giảm, mặc định nó giữ khuyến nghị cao nhất của 5 phút gần đây để khỏi nhấp nhổm.

HPA không chữa được mọi thứ. Nếu nghẽn ở database, thêm Pod chỉ thêm kết nối.

## Rolling update và rollback

Deployment thay Pod từ từ. `maxSurge` là số Pod được tạo dư. `maxUnavailable` là số Pod được phép thiếu. Mặc định cả hai là 25%. Đặt `maxUnavailable: 0` thì không tắt Pod cũ trước khi có Pod mới Ready.

Bản mới không bao giờ Ready thì rollout **kẹt**. Sau 600 giây mặc định, Deployment báo quá hạn, nhưng **không tự quay lại**.

```bash
kubectl rollout status deployment/booking
kubectl rollout undo deployment/booking
```

## Cấu hình, bí mật, và thứ có trạng thái

**ConfigMap** giữ cấu hình thường. **Secret** giữ bí mật, nhưng base64 chỉ là mã hóa ký tự, không phải bảo vệ. Mặc định Secret nằm không mã hóa trong etcd. Hãy bật mã hóa và giới hạn quyền đọc.

**StatefulSet** dành cho thứ cần tên ổn định và ổ đĩa riêng cho từng bản, như database tự vận hành. API không giữ dữ liệu riêng (**stateless**) thì dùng Deployment.

:::key
Readiness quyết định **ai nhận request**. Liveness quyết định **ai bị khởi động lại**. Tắt êm và `maxUnavailable: 0` giữ cho deploy không rớt request.
:::

## Đọc triệu chứng

Bắt đầu bằng `kubectl get pods`, rồi `kubectl describe pod <tên>` để xem Events.

| Bạn thấy | Nghĩa là | Xem tiếp |
|---|---|---|
| `Pending` | chưa có node nhận | requests có quá lớn không |
| `ImagePullBackOff` | không kéo được image | tên, tag, quyền registry |
| `CrashLoopBackOff` | container chết liên tục | `kubectl logs --previous` |
| `OOMKilled` | vượt trần RAM | limit, rò bộ nhớ |
| `Running` nhưng `0/1` Ready | readiness trượt | log app, database |

`CrashLoopBackOff` không phải nguyên nhân. Nó chỉ nói kubelet đang giãn dần thời gian giữa các lần khởi động lại: 10 giây, 20, 40, tối đa 5 phút theo mặc định.

## Request đặt sân đang ở đâu

Request đi qua Service tới một Pod **Ready**. Nếu Pod đang tắt, nó vẫn nên làm nốt. Nếu cgroup hết CPU, request chờ. Nếu RAM vượt trần, request chết cùng process và client phải thử lại.

# lam-theo

## HPA tính số Pod

:::walk go hpa.go
func desired(current int, value, target float64, min, max int) int {
	ratio := value / target
	if math.Abs(ratio-1) <= 0.1 {
		return current
	}
	n := int(math.Ceil(float64(current) * ratio))
	if n < min {
		return min
	}
	if n > max {
		return max
	}
	return n
}
---
2 | Tỉ lệ giữa số đo và đích, ví dụ CPU 90% với đích 60% là 1,5.
3-5 | Trong dung sai 10% thì giữ nguyên, tránh đổi qua đổi lại.
6 | Làm tròn **lên**: thiếu một Pod tệ hơn dư một Pod.
7-13 | Không vượt ra ngoài `minReplicas` và `maxReplicas`.
:::

Đây là bản rút gọn. Bản thật còn xử lý Pod chưa Ready, thiếu số đo và cửa sổ ổn định khi giảm.

:::parsons go
prompt: Xếp trình tự tắt êm một HTTP server khi nhận SIGTERM.
ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM)
<-ctx.Done()
ready.Store(false)
time.Sleep(5 * time.Second)
srv.Shutdown(shutdownCtx)
:::

:::monsport .github/workflows/deploy.yml
Trên Cloud Run, MONSPORT tự làm phần "kiểm tra rồi quay lại":

```yaml
- name: Roll back to the previous revision
  if: failure() && steps.latest.outputs.deploy == 'true' && ...
  run: gcloud run services update-traffic monsport --region asia-southeast1 --to-revisions "..."
```

Trước đó workflow gọi `/api/health` của bản mới. Trượt thì traffic quay về revision cũ. Ghi chú trong file nhắc một điều quan trọng: migration đã chạy thì vẫn còn đó. Vì vậy mỗi migration phải để bản cũ chạy được.

Phần tắt êm: `setup-app.ts` gọi `app.enableShutdownHooks()` của NestJS. Nhờ vậy khi nhận `SIGTERM`, `onModuleDestroy` trong `prisma.service.ts` chạy và đóng kết nối database. Thiếu dòng đó, NestJS không chạy hook tắt theo tín hiệu.
:::

:::pitfall Một endpoint cho cả hai probe
`/api/health` của MONSPORT trả `503` khi mất database. Làm readiness thì hợp. Đem làm liveness trên Kubernetes thì database chập chờn sẽ kéo theo khởi động lại hàng loạt.
:::

:::pitfall Đặt limit CPU quá thấp
App "chậm ngẫu nhiên" dù CPU trung bình thấp. Trung bình che mất các đợt bùng ngắn bị throttle. Xem số liệu throttling trước khi đổ cho code.
:::

## Khi nào đừng thêm

- Không đặt liveness nếu app tự thoát khi hỏng: kubelet đã khởi động lại nó.
- Không bật HPA khi nghẽn nằm ở database.
- Không tự chạy database bằng StatefulSet nếu có dịch vụ quản lý phù hợp.
