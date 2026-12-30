# doan

## Sửa một dòng, mất một database

Bạn mô tả hạ tầng của app đặt sân bằng Terraform: service, database, bucket ảnh. Một hôm bạn đổi vùng của database từ Singapore sang Jakarta trong file, rồi chạy `terraform apply`. Bạn gõ `yes` mà không đọc.

Vài phút sau, app báo không kết nối được. Database mới đã lên, sạch trơn. Database cũ, với 14.000 lượt đặt (số ví dụ), đã bị xóa.

:::predict
q: Vì sao đổi một dòng vùng lại xóa dữ liệu?
- Vì Terraform luôn xóa mọi thứ rồi dựng lại ở mỗi lần apply
* Vì nhiều thuộc tính không sửa tại chỗ được, phải xóa cái cũ rồi tạo cái mới
- Vì file state bị mất nên Terraform không biết database đã có
- Vì Google tự xóa database khi nó không còn ở vùng mặc định
why: Cloud không cho "dời" một database sang vùng khác. Provider đánh dấu thuộc tính đó là buộc thay thế. Plan đã in `-/+` và dòng `forces replacement`. Đọc plan là thấy trước.
:::

:::sim rolling-update
Để mặc định, bấm "Bước" vài lần: hệ thống đi từng bước từ hiện trạng tới đích mà bạn khai báo. Bật "Bản v2 bị hỏng" để thấy đích sai thì đi tới đích sai. Mô hình này tự chạy tiếp như Kubernetes. Terraform **chỉ** làm khi bạn chạy lệnh, và sim không có state hay plan.
:::

# hieu

## Khai báo đích, không viết từng bước

Bài CI/CD đã nói: IaC là mô tả hạ tầng bằng file. Bài này mở nắp. Với Terraform, bạn viết **desired state** (trạng thái mong muốn). Bạn không viết "tạo database, rồi tạo user". Terraform tự tìm thứ tự từ các tham chiếu giữa chúng.

**Provider** là plugin biết nói chuyện với một nền tảng, ví dụ `google`, `aws`, `cloudflare`. Mỗi **resource** là một thứ provider quản:

```hcl title="main.tf"
resource "google_storage_bucket" "photos" {
  name     = "san-anh-demo"
  location = "ASIA-SOUTHEAST1"
}
```

`google_storage_bucket` là loại, `photos` là tên trong code. Tên đầy đủ, gọi là **địa chỉ**, là `google_storage_bucket.photos`. Ngôn ngữ này tên là **HCL**.

## Ba thứ được so với nhau

1. **Cấu hình**: file `.tf` của bạn, điều bạn muốn.
2. **State**: sổ ghi của Terraform, nối địa chỉ trong code với ID thật trên cloud.
3. **Hạ tầng thật**: thứ đang chạy.

`terraform plan` hỏi cloud hiện trạng của mọi thứ trong state (**refresh**), so với cấu hình, rồi in ra việc sẽ làm. `apply` mới làm thật.

| Ký hiệu | Nghĩa |
|---|---|
| `+` | tạo mới |
| `~` | sửa tại chỗ |
| `-` | xóa |
| `-/+` | xóa rồi tạo lại |

Dòng cuối của plan đếm số thêm, đổi, xóa. Thói quen tốt: thấy số xóa khác 0 thì dừng lại đọc từng dòng.

Vì sao cần state? Cloud không biết bucket nào ứng với dòng code nào. Xóa một resource khỏi file, Terraform nhờ state mà biết phải xóa nó thật. Mất state, Terraform tưởng chưa có gì và định tạo lại từ đầu.

## State phải ở chỗ chung, có khóa

State mặc định là file `terraform.tfstate` trên máy bạn. Hai người, hai file, hai sự thật khác nhau. Nhóm dùng **backend** từ xa, ví dụ một bucket GCS.

Backend có **lock** (khóa): khi một lệnh có thể ghi state đang chạy, lệnh khác bị từ chối. Nhờ vậy hai người không ghi đè nhau. `terraform force-unlock` mở khóa bằng tay, chỉ dùng khi chính khóa của bạn bị kẹt. Với GCS, nên bật **versioning** cho bucket để lấy lại state cũ.

### Bí mật nằm trong state

State chứa giá trị thuộc tính, gồm cả mật khẩu database. Biến đánh dấu `sensitive = true` chỉ được **che trên màn hình**. Nó vẫn nằm nguyên trong state và trong file plan đã lưu.

Ba lớp bảo vệ:

- Coi bucket chứa state như kho bí mật: ít người đọc được, không bao giờ commit vào git.
- Từ Terraform 1.10, giá trị `ephemeral` chỉ sống trong lúc chạy.
- Từ 1.11, **write-only argument** (tên kết thúc bằng `_wo`) gửi giá trị tới provider mà không lưu lại.

## Drift: thực tế đi lệch

Lúc sự cố, một người vào console tăng cỡ database bằng tay. Hạ tầng thật giờ khác file. Đó là **drift**. Lần `plan` sau, Terraform thấy và đề xuất **đưa về đúng file**, tức là hạ cỡ database lại.

Hai lối đi:

- Thay đổi tay là đúng: sửa file cho khớp, rồi plan thấy không có gì phải làm.
- Thay đổi tay là sai: apply để trả về.

`terraform plan -refresh-only` chỉ cho xem hiện trạng đã khác state ra sao, không đề xuất sửa hạ tầng. Tài nguyên tạo tay mà chưa có trong state thì Terraform **không nhìn thấy**. Muốn quản nó, dùng **import**:

```hcl
import {
  to = google_storage_bucket.photos
  id = "san-anh-demo"
}
```

Bạn vẫn phải viết khối `resource` tương ứng. Sau đó plan phải báo import mà không sửa gì. Nếu nó muốn đổi, file của bạn chưa khớp thực tế.

## Chặn lệnh xóa nhầm

```hcl
lifecycle {
  prevent_destroy = true
}
```

Khi có dòng này, plan nào cần xóa resource sẽ báo lỗi, kể cả `-/+`. Nhưng có một lỗ: **xóa cả khối resource** thì dòng bảo vệ biến mất theo, và Terraform vẫn xóa. Muốn thôi quản mà giữ vật thật, gỡ nó khỏi state.

Thêm lớp thứ hai ở phía cloud. Database Cloud SQL trong provider `google` có `deletion_protection`, mặc định bật.

:::scene delivery-pipeline {"mode": "terraform", "tfChange": "region-replace", "preventDestroy": false}
Bấm Chạy với thay đổi vùng (`-/+`) khi tắt và bật `prevent_destroy`, rồi thử đổi sang sửa `tier` (`~`) và chỉnh tay trên console.
:::

## Module: gói lại để dùng nhiều lần

**Module** là một thư mục file `.tf` được gọi như một hàm, có biến vào và `output` ra. Một module "service đặt sân" dùng cho cả môi trường thử lẫn thật, chỉ khác biến. Ghim phiên bản module và provider, để hôm nay và tháng sau cho cùng kết quả. Đừng gói một resource thành module: thêm một tầng mà không được gì.

## Terraform và Ansible

| | Terraform | Ansible |
|---|---|---|
| Bạn viết | đích mong muốn | danh sách task chạy theo thứ tự |
| Nhớ đã tạo gì | có, trong state | không có state file |
| Bỏ một mục khỏi file | vật bị xóa | vật vẫn còn |
| Hay dùng cho | tạo hạ tầng cloud | cấu hình bên trong máy |

Task Ansible dùng module thường chạy lại được an toàn. Lệnh `shell` tự viết thì không chắc.

:::key
Plan là bản xem trước của một việc không hoàn tác được. State vừa là sổ cái, vừa là kho bí mật: khóa nó, giấu nó, sao lưu nó.
:::

## Request đặt sân đang ở đâu

Request không đi qua Terraform. Terraform dựng ra service, database, quyền mà request dùng. Một `apply` sai làm biến mất thứ request đang đứng lên, trong khi code không đổi chữ nào.

# lam-theo

## Một database được giữ cẩn thận

:::walk hcl main.tf
terraform {
  backend "gcs" {
    bucket = "san-tfstate-demo"
  }
}

resource "google_sql_database_instance" "db" {
  name                = "booking-db"
  database_version    = "POSTGRES_17"
  region              = "asia-southeast1"
  deletion_protection = true

  settings {
    tier = "db-f1-micro"
  }

  lifecycle {
    prevent_destroy = true
  }
}
---
1-5 | State nằm ở bucket chung, có khóa. Bucket này phải tạo trước.
7-10 | Đổi `region` sẽ buộc thay thế. Hai dòng bảo vệ bên dưới sẽ chặn.
11 | Chặn ở phía provider và API.
13-15 | `tier` đổi được tại chỗ, plan hiện `~`. Cỡ này chỉ là ví dụ.
17-19 | Chặn ngay ở bước plan.
:::

:::parsons bash
prompt: Xếp quy trình áp dụng một thay đổi hạ tầng trong nhóm.
terraform init
terraform validate
terraform plan -out=tfplan
terraform show tfplan
# người thứ hai đọc và đồng ý
terraform apply tfplan
:::

`apply tfplan` làm đúng kế hoạch đã duyệt, không tính lại. File `tfplan` chứa bí mật ở dạng đọc được, nên đừng đính nó vào chỗ công khai.

:::monsport .github/workflows/deploy.yml
MONSPORT **không có file Terraform nào**. Service Cloud Run được cấu hình một lần, rồi workflow giữ lại. Ghi chú ngay trên bước deploy:

```yaml
# The service keeps its Cloud SQL link, secrets, and memory from the first deploy.
```

Với một service và một người, cách này đủ dùng. Cái giá là phần cấu hình đó không nằm trong git, nên không review được và phải dựng lại bằng tay. Workflow chỉ ghi vài cờ, ví dụ số request đồng thời mỗi máy, để lần deploy không quay về mặc định.
:::

:::pitfall `apply -auto-approve` từ máy cá nhân
Bỏ bước đọc plan là bỏ lớp bảo vệ rẻ nhất. Chạy apply trong pipeline, từ file plan đã được duyệt.
:::

:::pitfall Một state cho tất cả
Mọi môi trường chung một state thì một lỗi ở môi trường thử có thể chạm production. Tách state theo môi trường.
:::

## Khi nào chưa cần

- Một service, một người, ít đổi: một file ghi lại các lệnh đã chạy có thể đủ.
- Cài phần mềm bên trong máy ảo: Terraform không hợp, hãy dùng image hoặc Ansible.
- Thứ thay đổi theo từng deploy, như traffic giữa các revision: để pipeline lo, đừng để hai công cụ giành nhau.
