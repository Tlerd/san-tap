# doan

## Rollback xong vẫn hỏng

Bạn deploy bản mới, trong đó cột `price_k` được đổi tên thành `price_vnd`. Năm phút sau phát hiện lỗi giao diện. Bạn bấm rollback. Bản cũ quay lại, và **mọi** lần đặt sân đều lỗi.

Code đã quay lại. Database thì không.

:::predict
q: Vì sao bản cũ lỗi sau rollback?
- Rollback làm mất dữ liệu trong bảng
* Bản cũ tìm cột `price_k`, nhưng cột đó không còn
- Image cũ đã bị xóa khỏi registry
- Database tự khóa sau mỗi lần deploy
why: Rollback đổi **code**, không đổi schema. Mọi thay đổi schema phải để cả bản cũ lẫn bản mới cùng chạy được.
:::

:::sim rolling-update
Bật "Bản v2 bị hỏng", bấm "Bước" vài lần, rồi bấm "Rollback". Trong lúc chuyển, hai phiên bản code cùng nhận request. Tắt "Có readiness probe" để thấy lỗi lọt tới người dùng.
:::

# hieu

## Đường ống CI/CD

**CI** (continuous integration): mỗi lần đẩy code, máy tự build và test. **CD** (continuous delivery hoặc deployment): bản đã qua kiểm được đưa ra môi trường thật. Chuỗi bước đó gọi là **pipeline**.

Nguyên tắc: build **một lần**, rồi đưa đúng **artifact** (thứ đã build, ví dụ image) qua các môi trường. Gắn tag bằng mã commit để biết production đang chạy gì. Build lại cho production là chạy thứ chưa được test.

## GitHub Actions trong một phút

Workflow là file YAML trong `.github/workflows/`.

- `on`: sự kiện nào kích hoạt, ví dụ `push` vào `main`.
- `jobs`: các công việc, mặc định chạy **song song** trên máy tạm.
- `needs`: job này đợi job kia thành công.
- `steps`: lệnh `run`, hoặc hành động có sẵn qua `uses`.
- `concurrency`: chỉ một lượt cùng nhóm chạy tại một thời điểm.

Quên `needs: test` thì deploy chạy cùng lúc với test, và code lỗi vẫn lên.

## Bí mật và quyền

`secrets` của GitHub được che trong log, nhưng ai sửa được workflow là dùng được chúng. Tốt hơn là **không giữ khóa nào**: dùng **OIDC**. GitHub cấp cho mỗi lượt chạy một giấy chứng nhận ngắn hạn. Cloud tin giấy đó, ví dụ qua **Workload Identity Federation** của Google. Muốn vậy job cần quyền `id-token: write`.

Thêm hai luật:

- `permissions` chỉ cấp đúng thứ cần, thường là `contents: read`.
- Ghim action bên ngoài bằng **SHA** đầy đủ. Tag như `v3` có thể bị dời sang code khác.

Bí mật lúc chạy đặt ở **secret manager**. Cloud Run gắn vào bằng `--set-secrets`, dạng biến môi trường hoặc file. Không để trong git, image hay log.

## Tung bản mới ra

| Cách | Làm gì | Giá |
|---|---|---|
| Rolling | thay dần từng instance | hai bản cùng chạy |
| Blue-green | dựng đủ bản mới, đổi traffic một lần | tạm tốn gấp đôi |
| Canary | cho vài phần trăm vào bản mới, xem số liệu rồi tăng | cần đo tốt |

Cả ba đều có lúc **hai phiên bản code cùng nói chuyện với một database**.

## Xem trước khi cho khách dùng

Cloud Run tách hai việc: **deploy** (tạo revision) và **chuyển traffic**. Nhờ vậy bạn thử bản mới bằng URL riêng trước:

```bash
gcloud run deploy booking --image IMAGE_URL --no-traffic --tag thu
gcloud run services update-traffic booking --to-revisions booking-00042=5,booking-00041=95
gcloud run services update-traffic booking --to-revisions booking-00041=100
```

Dòng đầu tạo bản mới không nhận khách. Dòng hai cho 5% vào bản mới. Dòng ba là rollback. Tên revision trong ví dụ là giả.

Rollback nhanh vì revision cũ còn đó, không phải build lại. Sau một lần ghim traffic vào revision cũ, lần deploy sau **không tự nhận traffic**. Muốn trở lại bình thường thì chạy `update-traffic --to-latest`.

## Expand, migrate, contract

Muốn đổi tên cột mà không gãy, đi nhiều lần deploy:

1. **Expand**: thêm cột mới, cho phép trống. Bản cũ không để ý.
2. **Code ghi cả hai**, đọc cột mới, thiếu thì đọc cột cũ.
3. **Migrate**: chép dữ liệu cũ sang cột mới, chỉ điền chỗ còn trống.
4. **Code chỉ dùng cột mới**.
5. **Contract**: xóa cột cũ, khi chắc không bản nào còn dùng.

Chậm hơn, nhưng mỗi bước đều rollback được. Migration chạy **trước** code mới, và phải chạy được với code cũ.

Bảng lớn thì chép theo từng lô nhỏ, để không giữ khóa lâu.

:::scene delivery-pipeline {"mode": "cicd", "strategy": "rollback", "expandContract": false}
Bấm Chạy để xem rollback về v1 gãy khi cột cũ đã bị đổi tên, rồi bật `expand-contract` và thử chuyển sang canary 5%.
:::

## Kiểm tra sau khi deploy

Pipeline chưa xong khi lệnh deploy trả về. Bước tiếp theo là gọi một đường dẫn sức khỏe của bản mới, rồi xem tỉ lệ lỗi vài phút. Trượt thì tự chuyển traffic về revision trước.

Test trước deploy và kiểm tra sau deploy bắt hai loại lỗi khác nhau. Cái đầu bắt lỗi trong code. Cái sau bắt lỗi của môi trường: thiếu bí mật, sai quyền, database không nối được.

## Hạ tầng bằng code

**Infrastructure as Code** (IaC): mô tả service, database, quyền trong file, ví dụ Terraform. `plan` cho xem sẽ tạo, sửa, xóa gì. `apply` mới làm thật. File **state** ghi thứ Terraform đang quản, có thể chứa bí mật, nên cần cất kín. Lợi ích: review được, dựng lại được. Bấm tay trên console thì tuần sau không ai nhớ.

:::key
Code rollback được trong vài giây, dữ liệu thì không. Mọi migration phải chạy được với **bản code đang phục vụ**.
:::

## Request đặt sân đang ở đâu

Lúc đang deploy, request của An có thể rơi vào revision cũ, request của Bình vào revision mới. Cả hai ghi vào cùng bảng `booking`. Nếu schema chỉ hợp với một bên, người còn lại nhận lỗi.

# lam-theo

## Đọc được cả dòng cũ lẫn dòng mới

:::walk go price.go
type Row struct {
	PriceK   sql.NullInt64 // cột cũ, nghìn đồng
	PriceVND sql.NullInt64 // cột mới, đồng
}

func price(r Row) (int64, bool) {
	if r.PriceVND.Valid {
		return r.PriceVND.Int64, true
	}
	if r.PriceK.Valid {
		return r.PriceK.Int64 * 1000, true
	}
	return 0, false
}

func insertArgs(vnd int64) (priceK, priceVND int64) {
	return vnd / 1000, vnd
}
---
1-4 | Trong giai đoạn chuyển, một dòng có thể chỉ có một trong hai cột.
7-9 | Ưu tiên cột mới.
10-12 | Dòng do bản cũ ghi chỉ có cột cũ, đổi đơn vị khi đọc.
13 | Không rõ giá thì nói không rõ, đừng trả 0: 0 đồng nghĩa là miễn phí.
16-18 | Bản mới ghi **cả hai**, để bản cũ vẫn đọc được sau rollback.
:::

:::parsons bash
prompt: Xếp các bước đổi cột giá mà không lúc nào làm hỏng bản đang chạy.
thêm cột price_vnd cho phép NULL
deploy code ghi cả hai cột và đọc có dự phòng
chép dữ liệu cũ sang cột price_vnd theo lô
deploy code chỉ đọc và ghi price_vnd
xóa cột price_k
:::

:::monsport .github/workflows/deploy.yml
MONSPORT deploy khi workflow `ci` trên `main` đã xanh. Nó không giữ khóa Google trong GitHub:

```yaml
permissions:
  contents: read
  id-token: write
```

```yaml
- uses: google-github-actions/auth@7c6bc770dae815cd3e89ee6cdf493a5fab2cc093 # v3.0.0
```

Action được ghim SHA, ghi chú tên phiên bản bên cạnh. `concurrency` với `cancel-in-progress: false` để hai lần deploy không chồng nhau và không bị cắt ngang. Trong `ci.yml`, job `image` build Dockerfile, bật nó với Postgres thật và chạy luồng đặt sân trước khi merge.
:::

:::pitfall Chèn thẳng dữ liệu người ngoài vào lệnh
`run: echo "${{ github.event.pull_request.title }}"` để tiêu đề PR trở thành lệnh shell. Đưa giá trị qua `env:` rồi dùng `"$TITLE"`.
:::

:::pitfall Migration chạy lúc app khởi động
MONSPORT chạy `prisma migrate deploy` trong `CMD`. Đơn giản, và Prisma dùng khóa để hai instance không chạy cùng lúc. Đổi lại, migration dài làm instance khởi động chậm hoặc quá hạn. Khi đó tách migration thành một bước riêng.
:::

## Khi nào làm gọn hơn

- Chưa có người dùng: đổi tên cột một phát, khỏi năm bước.
- Dự án một người: chưa cần Terraform, nhưng hãy ghi lại lệnh đã chạy.
- Canary vô ích khi vài phần trăm traffic chỉ là vài request mỗi giờ.
