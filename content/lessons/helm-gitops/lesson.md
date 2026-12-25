# doan

## Số Pod tự tụt lúc đông nhất

Tối thứ bảy, API đặt sân chạy trên Kubernetes với 4 Pod. Trang chậm dần. Đồng nghiệp gõ `kubectl scale deployment/booking --replicas=10`. Mọi thứ nhanh lại.

Vài giây sau, số Pod tự về 4. Trang lại chậm (số ví dụ). Anh gõ lại lệnh, và nó lại về 4. Không ai khác đang gõ gì. Cluster này dùng Argo CD, đã bật tự đồng bộ và tự chữa.

:::predict
q: Thứ gì đang đổi số Pod về 4?
- Kubernetes tự giảm vì CPU của Pod mới còn thấp
- Deployment giữ lại bản cũ cho tới khi rollout xong
* Argo CD thấy cluster khác Git, nên sửa cluster về đúng Git
- Node hết chỗ, nên scheduler xóa bớt Pod vừa tạo
why: Git vẫn ghi `replicas: 4`. Với `selfHeal`, sửa tay bị coi là lệch và bị ghi đè. Muốn 10 Pod thì sửa trong Git.
:::

:::scene k8s-cluster
Mở tab "Thử thay đổi". Giết một pod và xem cluster tạo lại cho đủ "Số pod mong muốn (replicas)". GitOps dùng cùng kiểu vòng lặp, nhưng đích được đọc từ Git. Cảnh này không có Git hay Argo CD.
:::

# hieu

## Vấn đề: nhiều môi trường, YAML gần giống nhau

Bài Kubernetes đã viết một Deployment. Bạn cần nó cho môi trường thử và thật: khác số Pod, image, cấu hình. Chép ra hai file thì sẽ sửa một chỗ, quên chỗ kia. Có hai cách quen thuộc.

### Helm: template và values

**Helm** đóng gói manifest thành **chart**. File trong chart là **template** có chỗ trống. Giá trị điền vào gọi là **values**.

```yaml title="templates/deployment.yaml (một phần)"
spec:
  replicas: {{ .Values.replicas }}
  template:
    spec:
      containers:
        - name: api
          image: "registry.example/booking:{{ .Values.image.tag }}"
```

Giá trị được gộp theo thứ tự, cái sau thắng: `values.yaml` trong chart, rồi file đưa bằng `-f`, rồi `--set`. `helm install` tạo một **release**, tức một lần cài có tên. Mỗi `helm upgrade` tăng số phiên bản của release, và `helm rollback` quay về một số cũ.

Xem kết quả trước khi áp bằng `helm template`. Lỗi thụt lề trong template chỉ lộ ra ở YAML đã sinh.

### Kustomize: base và overlay

**Kustomize** không có chỗ trống. **Base** là YAML hoàn chỉnh. **Overlay** trỏ tới base và **vá** (patch) phần khác.

```yaml title="overlays/prod/kustomization.yaml"
resources:
  - ../../base
patches:
  - target:
      kind: Deployment
      name: booking
    patch: |-
      - op: replace
        path: /spec/replicas
        value: 4
```

`kubectl apply -k overlays/prod` áp kết quả. `configMapGenerator` gắn mã băm vào tên ConfigMap. Đổi cấu hình thì tên đổi, và Deployment tự rollout.

| | Helm | Kustomize |
|---|---|---|
| Cách tùy biến | điền vào template | vá lên YAML thật |
| Hợp khi | phát hành cho người khác cài, cài phần mềm có sẵn | app của mình, vài môi trường |
| Giá phải trả | template khó đọc | nhiều khác biệt thì patch rối |

## GitOps: cluster đi theo Git

**GitOps** có bốn nguyên tắc theo OpenGitOps:

1. Trạng thái mong muốn được **khai báo**.
2. Nó được lưu **có phiên bản**, không sửa lịch sử.
3. Phần mềm trong hệ thống **tự kéo** về.
4. Nó **liên tục** so và sửa.

So với pipeline đẩy: CI chạy `kubectl apply` thì cần giữ quyền ghi vào cluster. Với GitOps, bộ điều khiển nằm trong cluster và đọc Git. CI chỉ cần sửa Git.

### Vòng lặp của Argo CD

**Argo CD** là một bộ điều khiển như vậy. Một đối tượng `Application` ghi: đọc repo nào, thư mục nào, áp vào namespace nào. Vòng lặp:

1. Sinh manifest từ Git. Với Helm, Argo CD chạy `helm template`, nên `helm ls` không thấy release.
2. So với thứ đang chạy. Khác thì trạng thái là **OutOfSync**.
3. Nếu được bật tự đồng bộ thì áp.

Ba công tắc, mặc định **tắt** cả ba:

| Công tắc | Bật thì |
|---|---|
| `automated` | commit mới được áp mà không cần bấm |
| `prune` | đối tượng đã xóa khỏi Git cũng bị xóa khỏi cluster |
| `selfHeal` | sửa tay trên cluster bị ghi đè |

Không bật `prune`, file đã xóa trong Git vẫn để lại đối tượng chạy. Bật `prune` thì xóa nhầm một thư mục là xóa thật, nên review kỹ.

### Sync wave: cái nào trước

Migration database phải chạy trước app mới. Ghi chú `argocd.argoproj.io/sync-wave: "-1"` đặt đối tượng vào đợt -1. Số nhỏ chạy trước, không ghi là 0. Argo CD đợi đợt trước **khỏe** rồi mới sang đợt sau. Vì vậy một Job lỗi giữ toàn bộ bản mới lại.

Một Job đã chạy thì không sửa được phần lớn cấu hình của nó. Trong dự án thật, đánh dấu Job là **hook** bằng `argocd.argoproj.io/hook: Sync`. Argo CD mặc định xóa Job cũ trước khi tạo lại.

Bài CI/CD đã dạy expand trước, contract sau. Sync wave chỉ lo thứ tự. Nó không làm migration tương thích ngược.

## Bí mật không nằm trong Git

`Secret` của Kubernetes chỉ mã hóa base64, ai đọc repo cũng giải được. Tài liệu Argo CD khuyên để bí mật được tạo **ngay trong cluster** đích, bằng công cụ như External Secrets Operator hoặc Sealed Secrets. Git chỉ ghi **tên** bí mật, hoặc bản đã mã hóa mà chỉ cluster giải được.

## Đưa bản mới qua môi trường, và quay lại

**Promotion** (thăng cấp) là đưa đúng image đã kiểm ở môi trường thử sang thật. Trong GitOps, đó là một commit đổi tag ở overlay `prod`, qua pull request. Không build lại.

**Rollback** là `git revert` commit đó. Lịch sử giữ nguyên, và Argo CD kéo cluster về. Khi tự đồng bộ đang bật, lệnh `argocd app rollback` bị từ chối. `helm rollback` cũng không phải đường đúng, vì Git vẫn ghi bản mới.

:::sim rolling-update
Bật "Bản v2 bị hỏng", bấm "Bước" vài lần rồi bấm "Rollback". Trong GitOps, nút đó tương ứng một commit revert, không phải lệnh gõ tay. Sim không mô hình Git hay Argo CD.
:::

:::key
Trong GitOps, muốn đổi cluster thì đổi Git. Muốn quay lại thì revert. Sửa tay chỉ sống tới lần đồng bộ sau.
:::

## Request đặt sân đang ở đâu

Request không đi qua Argo CD. Nó tới Pod mà Argo CD đã giữ đúng như Git ghi. Argo CD chết thì request vẫn chạy, chỉ là thay đổi mới không được áp.

# lam-theo

## Một Application cho production

:::walk yaml application.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: booking-prod
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://git.example/san/deploy.git
    targetRevision: main
    path: overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: booking
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
---
1-5 | Application cũng là một đối tượng Kubernetes, nằm trong namespace của Argo CD.
8-11 | Đọc gì: repo, nhánh, thư mục overlay.
12-14 | Áp vào đâu: cluster hiện tại, namespace `booking`.
15-18 | Ba công tắc đều bật. Địa chỉ repo là giả.
:::

:::parsons bash
prompt: Xếp các bước đưa image mới lên production theo GitOps.
# CI build image và gắn tag bằng mã commit
# môi trường thử chạy tag đó và qua kiểm tra
git switch -c promote-booking
# sửa tag trong overlays/prod
git commit -am "prod: booking len tag moi"
# mở pull request, review, merge
# Argo CD kéo commit mới và đồng bộ
:::

:::monsport .github/workflows/deploy.yml
MONSPORT không dùng Kubernetes, Helm hay GitOps. Nó chạy một service trên Cloud Run, và workflow **đẩy** bản mới lên:

```yaml
env_vars_update_strategy: merge
```

`merge` giữ lại biến đã đặt từ trước trên service. Không có vòng lặp nào so service với git giữa hai lần deploy. Sửa tay trên console vì vậy còn đó, cho tới khi một lần deploy ghi đè đúng cờ ấy. Với một service, đây là đánh đổi hợp lý.
:::

:::pitfall HPA và Git giành nhau
Git ghi `replicas: 4`, HPA đổi thành 8, `selfHeal` đổi về 4. Khi dùng HPA, bỏ trường `replicas` khỏi manifest trong Git.
:::

:::pitfall Tag bị ghi đè
Git ghi `booking:latest` thì image đổi mà Git không đổi. Không còn biết cluster chạy gì, revert cũng vô ích. Dùng tag theo commit hoặc digest.
:::

## Khi nào đừng dùng

- Một service trên nền tảng quản lý sẵn: pipeline đẩy đơn giản hơn nhiều.
- Chỉ một môi trường, ít YAML: chưa cần Helm hay Kustomize.
- Nhóm chưa quen review Git: GitOps biến mỗi commit sai thành thay đổi thật.
