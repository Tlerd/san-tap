# doan

## Kế hoạch quay lại chưa ai chạy thử

Bạn đã có đủ mảnh: Dockerfile, Deployment, cảnh báo, và một dòng trong ghi chú: "lỗi thì rollback". Tối thứ sáu, bản mới làm 5% lượt đặt sân lỗi (số ví dụ).

Chuông kêu muộn hơn bạn tưởng. Lúc rollback, bạn không nhớ tên Deployment. Migration đã đổi cột. Kế hoạch nằm trên giấy chưa từng được chạy.

:::predict
q: SLO 99,9%, lưu lượng đều. Bản mới làm 5% request lỗi. Luật gọi người "burn rate 14,4 trong cả 1 giờ và 5 phút" kêu sau khoảng bao lâu?
- Ngay phút đầu, vì 5% lớn hơn 0,1% rất nhiều
- Sau khoảng 2 phút, khi cửa sổ 5 phút vượt ngưỡng
* Sau khoảng 18 phút, khi trung bình 1 giờ vượt ngưỡng
- Sau đúng 60 phút, khi cửa sổ 1 giờ đầy lỗi
why: Ngưỡng là 14,4 × 0,1% = 1,44%. Trước đó một giờ sạch lỗi. Sau `k` phút, trung bình 1 giờ là `5% × k / 60`, vượt 1,44% khi `k` hơn 17,3. Cửa sổ 5 phút đã vượt từ phút thứ 2, nhưng luật cần cả hai.
:::

:::sim rolling-update
Giữ "Có readiness probe" bật, bật "Bản v2 bị hỏng", bấm "Chạy" cho tới khi kẹt, rồi bấm "Rollback". Làm lại khi tắt probe và so số request lỗi. Sim không mô hình cảnh báo hay database.
:::

# hieu

## Sản phẩm của dự án

Bạn làm một gói phát hành cho API đặt sân viết bằng Go:

1. Image nhỏ, chạy user thường, biết mình được build từ commit nào.
2. Manifest: Deployment, Service, PodDisruptionBudget.
3. Bộ tính cảnh báo và phán quyết canary.
4. Kế hoạch diễn tập, chạy trên môi trường thử.

Các bài Dockerfile, Kubernetes và quan sát đã dạy từng mảnh. Dự án này tập **ghép** chúng và thử đường quay lại.

## Image: truy được về commit

Khi sự cố, câu đầu tiên là "đang chạy bản nào?". Gắn tag theo mã commit, và ghi nhãn vào image bằng tên chuẩn của OCI:

```dockerfile
ARG REVISION
LABEL org.opencontainers.image.revision=$REVISION
```

Lúc build: `docker build --build-arg REVISION=$(git rev-parse --short HEAD)`. Đặt hai dòng này ở cuối, vì giá trị đổi mỗi commit sẽ phá cache của các layer sau nó.

Migration nên là **một lệnh riêng**, chạy một lần trước khi đổi code. Để nó trong lệnh khởi động thì mỗi Pod mới đều chạy lại, và Pod chậm sẵn sàng.

## Manifest: ba đối tượng khớp nhau

Deployment tạo Pod. **Service** cho chúng một địa chỉ chung. Nó tìm Pod bằng **selector** khớp nhãn. Selector lệch một chữ thì Service không có Pod nào, dù mọi Pod đều xanh.

**PodDisruptionBudget** (PDB) giới hạn số Pod bị đuổi **có chủ ý** cùng lúc, ví dụ khi bảo trì node bằng `kubectl drain`. Nó không chặn node tự chết. Đặt `minAvailable` bằng đúng `replicas` thì không Pod nào được đuổi, và việc bảo trì kẹt mãi.

Ba bản nằm chung một node thì một node chết là mất cả ba. `topologySpreadConstraints` với khóa `kubernetes.io/hostname` rải chúng ra.

:::scene k8s-cluster
Mở tab "Thử thay đổi". Đặt "Số pod mong muốn (replicas)" là 3, bấm "Tắt node 2" và xem Pod được tạo lại ở đâu. So "Service tin là sẵn sàng" với "Đang chạy thật" trong lúc chuyển. Cảnh không mô phỏng PDB hay topology spread.
:::

## Cảnh báo: tính trước khi tin

Cộng ví dụ ở đầu bài cho rõ. Mỗi phút 1.000 request, 30 ngày là 43,2 triệu. Budget 0,1% là 43.200 lượt lỗi. Lỗi 5% trong 18 phút tạo 900 lượt, khoảng **2%** budget. Đúng bằng con số ở bảng của SRE Workbook.

| Tỉ lệ lỗi | Tầng nhanh (14,4) kêu sau | Budget đã mất lúc đó |
|---|---|---|
| 100% | khoảng 1 phút | khoảng 2% |
| 5% | khoảng 18 phút | khoảng 2% |
| 0,5% | không bao giờ | cần tầng chậm hơn |

Lỗi 0,5% là burn rate 5, dưới cả 6 và 14,4. Tầng ticket, burn rate 1 trong 3 ngày, mới bắt được nó.

### Phán quyết canary

**Canary** là bản mới nhận một phần nhỏ traffic. So nó với bản cũ **cùng lúc**, không so với hôm qua. Bốn kết luận:

- Chưa đủ mẫu: chờ.
- Canary vượt mức SLO cho phép và gấp hơn đôi bản cũ: rollback.
- Cả hai cùng lỗi nặng: đó là sự cố chung, rollback không chữa được.
- Còn lại: cho thêm traffic.

Luật này là ví dụ đơn giản. Traffic ít thì vài lỗi ngẫu nhiên đủ làm tỉ lệ nhảy.

## Diễn tập sự cố

**Game day** là buổi cố ý gây lỗi có kiểm soát, để thử hệ thống và người. Kế hoạch một trang:

| Mục | Ví dụ |
|---|---|
| Giả thuyết | "Xóa một Pod, không request nào lỗi" |
| Môi trường | môi trường thử, dữ liệu giả, có tải giả |
| Phạm vi | một service, trong 30 phút |
| Điều kiện dừng | lỗi trên 20% quá 5 phút, hoặc ảnh hưởng ra ngoài môi trường thử |
| Vai trò | một người gây lỗi, một người trực, một người ghi giờ |
| Đo | phút phát hiện, phút chặn được, phút hồi phục |

Chỉ diễn tập trên hệ thống của bạn. Hệ thống của người khác cần được cho phép bằng văn bản.

Bốn bài tập phá, từ dễ tới khó: xóa một Pod, deploy image không khởi động được, làm `/readyz` luôn lỗi, chặn đường tới database. Mỗi bài phải có lệnh quay lại được viết sẵn.

## Đường quay lại

```bash
kubectl rollout history deployment/booking
kubectl rollout undo deployment/booking
kubectl rollout status deployment/booking
```

`undo` quay cấu hình Pod, không quay database. Vì vậy migration phải theo expand rồi contract, như bài CI/CD. Nếu dùng GitOps, quay lại bằng `git revert`.

:::key
Chưa diễn tập thì chưa biết kế hoạch có chạy không. Đo ba mốc: phát hiện, chặn được, hồi phục, rồi sửa chỗ chậm nhất.
:::

## Request đặt sân đang ở đâu

Request đi qua Service tới một trong ba Pod Ready ở ba node. Bộ đếm lỗi tăng nếu nó hỏng. Đủ nhiều thì chuông kêu, runbook mở, và người trực quay về bản cũ.

# lam-theo

## Phán quyết canary

:::walk go verdict.go
func verdict(base, canary Stat, slo float64, minReq int) string {
	if canary.Total < minReq {
		return "wait"
	}
	allowed := 1 - slo
	b, c := base.ErrorRate(), canary.ErrorRate()
	switch {
	case c > allowed && c > 2*b:
		return "rollback"
	case c > 14.4*allowed:
		return "incident"
	}
	return "promote"
}
---
2-4 | Chưa đủ request thì chưa kết luận gì.
5 | Phần được phép hỏng theo SLO.
8-9 | Xấu hơn mức cho phép **và** xấu hơn hẳn bản cũ: lỗi do bản mới.
10-11 | Canary lỗi nặng nhưng bản cũ cũng vậy: tìm nguyên nhân chung.
13 | Không thấy gì xấu hơn thì tăng traffic.
:::

:::parsons bash
prompt: Xếp các bước một buổi diễn tập "deploy image hỏng".
# viết giả thuyết và điều kiện dừng
# chạy tải giả, ghi số liệu lúc bình thường
kubectl set image deployment/booking api=registry.example/booking:hong
# ghi phút cảnh báo kêu hoặc rollout kẹt
kubectl rollout undo deployment/booking
# ghi phút hồi phục và việc cần sửa
:::

:::monsport .github/workflows/deploy.yml
MONSPORT dùng Cloud Run, không dùng Kubernetes, nhưng có đủ hai đầu của đường lui. Trước khi deploy, workflow ghi lại revision đang phục vụ. Nếu kiểm sức khỏe trượt:

```yaml
- name: Roll back to the previous revision
  if: failure() && steps.latest.outputs.deploy == 'true' && steps.needed.outputs.deploy == 'true' && steps.deploy.outcome == 'success' && steps.previous.outputs.revision != ''
  run: gcloud run services update-traffic monsport --region asia-southeast1 --to-revisions "${{ steps.previous.outputs.revision }}=100"
```

Ghi chú ngay trên nhắc rằng migration đã chạy thì vẫn còn. Một bước nhỏ khác: chỉ commit mới nhất của `main` được deploy, để hai lần merge sát nhau không đẩy bản cũ đè bản mới.
:::

:::pitfall Diễn tập mà không có tải
Không có request thì tỉ lệ lỗi luôn bằng 0. Chạy tải giả đều trước khi phá.
:::

:::pitfall Rollback rồi bỏ đó
Commit lỗi vẫn ở `main`. Lần merge kế tiếp đẩy nó lên lại. Revert commit hoặc sửa ngay.
:::

## Khi nào làm nhẹ hơn

- App chạy trên nền quản lý sẵn: không cần manifest, nhưng vẫn cần diễn tập quay lại.
- Nhóm một người: một giờ mỗi quý, thử khôi phục bản sao lưu và quay lại bản cũ.
- Chưa có cảnh báo và runbook: làm chúng trước, rồi mới diễn tập.
