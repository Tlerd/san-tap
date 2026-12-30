# doan

## Không ai sửa code, mà token bị gửi đi

Đây là tình huống **giả định**. Tối thứ ba, bạn chạy lệnh cài thư viện cho app đặt sân. Lệnh chạy xong, không lỗi. Code của bạn không đổi dòng nào.

Nhưng một thư viện nằm sâu ba tầng dưới đã có phiên bản mới. Phiên bản đó kèm một **install script** (lệnh tự chạy lúc cài). Script đọc token phát hành trong máy và gửi ra ngoài.

OWASP kể một vụ thật cùng kiểu: sâu `Shai-Hulud` năm 2025 dùng script sau khi cài trong các gói npm, rồi dùng token lấy được để phát hành thêm bản độc.

:::predict
q: Bạn chưa hề `import` thư viện đó vào code. Script của nó có chạy không?
- Không, vì code chỉ chạy khi được import
* Có, nếu trình quản lý gói cho chạy script lúc cài
- Không, vì test của dự án sẽ chặn nó trước
- Có, nhưng chỉ khi app được deploy lên production
why: Script cài đặt chạy ngay khi cài, với quyền của người đang gõ lệnh hoặc của job CI. Code của bạn không cần gọi gì cả.
:::

:::sim image-layers
Chọn "Không đổi" rồi bấm "Chạy": mọi layer lấy từ cache, nên bản vá của nền không tự vào. Chọn "Base image" để thấy đổi nền thì build lại hết. Bật "Multi-stage" và xem image cuối còn bao nhiêu thứ phải theo dõi. Sim chỉ mô hình cache, không mô hình kẻ tấn công hay chữ ký.
:::

# hieu

## Chuỗi cung ứng gồm những gì

**Supply chain** (chuỗi cung ứng) là mọi thứ góp vào sản phẩm mà bạn không tự viết hay tự chạy tay: thư viện, image nền, trình build, action trong CI, registry, tiện ích trong trình soạn code.

OWASP Top 10:2025 có hai mục liên quan. **A03** nói về hỏng hóc trong chuỗi này. **A08** nói về **tin một thứ mà không kiểm tính toàn vẹn**: bản cập nhật, file tải về, dữ liệu do client gửi ngược lên.

Điều cần nhớ: thư viện chạy với **cùng quyền** như app của bạn. Trình build chạy với quyền của job.

## Lockfile: cài đúng thứ đã xem

**Lockfile** ghi phiên bản chính xác và mã băm của mọi thư viện, kể cả thư viện của thư viện. **Mã băm** (hash) là dấu vân tay của nội dung: đổi một byte là đổi mã.

- npm: `npm ci` cài đúng theo lockfile. Lệch với `package.json` thì báo lỗi, không tự sửa.
- pnpm: `pnpm install --frozen-lockfile`.
- Go: `go.sum` giữ mã băm của module. Module mới còn được đối chiếu với **checksum database** tại `sum.golang.org`.

Lockfile bảo đảm nội dung **không đổi**. Nó không bảo đảm nội dung **tốt**. Nếu bạn khóa đúng một bản độc, nó sẽ cài bản độc đó rất ổn định.

## Lúc thêm một thư viện

**Typosquatting** là đặt tên gói gần giống gói nổi tiếng, chờ người gõ nhầm. AI viết code cũng có thể gợi ý một tên nghe hợp lý mà sai. Trước khi thêm, xem bốn điều: tên đúng chính tả, repo nguồn, ai bảo trì, và có thật cần không.

Hai rào tự động đáng bật:

- **Chặn install script** trừ danh sách cho phép. pnpm mặc định đã chặn. npm có cờ `--ignore-scripts`, đổi lại vài gói cần build sẽ hỏng và phải xử lý riêng.
- **Chờ tuổi phát hành**: không cài bản vừa ra vài giờ. pnpm gọi là `minimumReleaseAge`, tính bằng phút.

## CI là nơi quyền tụ lại

Job CI thường có thứ kẻ tấn công muốn: quyền ghi repo, quyền deploy. Bài CI/CD đã dạy ghim action bằng SHA và dùng OIDC. Bài này thêm một ranh giới: **code chưa được duyệt** và **quyền phát hành** không được ở cùng một job.

- `pull_request` từ fork chạy với quyền hạn chế và không có secret.
- `pull_request_target` chạy trong quyền của repo đích. Nếu nó checkout và chạy code của PR, người lạ chạy được lệnh với quyền của bạn. Tài liệu GitHub khuyên tránh.
- Đặt `permissions: contents: read` cho cả workflow, chỉ nâng quyền ở đúng job cần.

## SBOM: bạn đang chạy gì

Khi có tin "thư viện X bị lỗ hổng", câu hỏi đầu tiên là "mình có dùng không, bản nào, ở đâu". **SBOM** (Software Bill of Materials) là danh sách thành phần của một bản build, theo định dạng như CycloneDX hoặc SPDX. Tạo nó lúc build và lưu cạnh artifact. Với Go, `go version -m <file>` đã đọc được danh sách module trong file chạy.

## Nguồn gốc và chữ ký

**Provenance** (chứng nhận nguồn gốc) nói: artifact có mã băm này được **ai build**, từ **repo và commit nào**. Nó có chữ ký, nên sửa nội dung là chữ ký sai.

**SLSA** là bộ mức độ cho việc này. Nhánh build của bản 1.2:

| Mức | Có gì thêm |
|---|---|
| L0 | không bảo đảm gì |
| L1 | có provenance |
| L2 | build trên nền tảng hosted, provenance được nền tảng ký |
| L3 | các lượt build cách ly nhau, bước build của bạn không chạm được khóa ký |

GitHub có **artifact attestations**: theo tài liệu, tự nó đạt mức Build L2 của SLSA 1.0, và kiểm bằng `gh attestation verify`.

Chữ ký đúng mà **không ai kiểm** thì vô ích. Lúc deploy phải kiểm bốn thứ: chữ ký đúng khóa tin cậy, mã băm khớp artifact, builder được phép, repo và nhánh đúng. Attestation không nói code an toàn. Nó chỉ nói artifact đến từ đâu.

:::scene delivery-pipeline {"mode": "supply", "threat": "tampered-artifact", "verifyAll": false}
Bấm Chạy để xem image bị tráo lọt lên cloud hoặc install script chạy trộm, rồi bật khóa lockfile và kiểm chữ ký SLSA để chặn.
:::

## Phân loại cảnh báo lỗ hổng

Máy quét sẽ báo nhiều. **Triage** là xếp xem cái nào xử lý trước:

1. **Chạm tới được không?** `govulncheck` xem code bạn có gọi hàm bị lỗi không. Loại chỉ import mà không gọi được xếp riêng.
2. **Ai với tới được?** Đường công khai gấp hơn công cụ chạy trên máy dev.
3. **Có bản vá không?** Có thì nâng. Chưa có thì chặn đường vào, hoặc thay thư viện.
4. **Ghi quyết định.** Bỏ qua thì ghi lý do và **ngày hết hạn**.

Công cụ không xác định được lời gọi (npm, image) thì bạn đọc mô tả lỗ hổng và tự đánh giá. Đừng tắt cả máy quét vì ồn.

:::key
Khóa để cài đúng thứ đã xem, tách code lạ khỏi quyền phát hành, và chỉ deploy artifact **chứng minh được** nguồn gốc.
:::

# lam-theo

## Kiểm mã băm như lockfile

:::walk go lock.go
var (
	ErrNotLocked = errors.New("phiên bản chưa có trong lockfile")
	ErrChanged   = errors.New("nội dung khác mã băm đã khóa")
)

func Check(lock map[string]string, name, version string, content []byte) error {
	want, ok := lock[name+"@"+version]
	if !ok {
		return ErrNotLocked
	}
	sum := sha256.Sum256(content)
	if hex.EncodeToString(sum[:]) != want {
		return ErrChanged
	}
	return nil
}
---
1-4 | Hai lỗi khác nhau: thiếu trong danh sách, và bị đổi ruột.
7-10 | Khóa gồm cả tên lẫn phiên bản. Không có thì từ chối, đừng tự thêm.
11-14 | Băm lại nội dung vừa tải rồi so. Máy chủ trả gì khác cũng bị phát hiện.
:::

:::parsons bash
prompt: Xếp đường đi của một bản phát hành có kiểm nguồn gốc.
CI build artifact từ commit đã merge
tính mã băm của artifact vừa build
nền tảng ký provenance chứa mã băm đó
lưu artifact và provenance vào registry
bước deploy kiểm chữ ký, mã băm và nguồn
deploy đúng artifact theo mã băm
:::

:::monsport pnpm-workspace.yaml
MONSPORT đặt rào ngay ở trình quản lý gói:

```yaml
allowBuilds:
  '@prisma/engines': true
  '@swc/core': true
  prisma: true
minimumReleaseAge: 1440
blockExoticSubdeps: true
trustPolicy: no-downgrade
```

Chỉ ba gói được chạy script build. Bản mới phải đủ một ngày tuổi (1440 phút). `blockExoticSubdeps` chặn thư viện con lấy từ git hay đường dẫn lạ. `trustPolicy` chặn bản có mức tin cậy tụt so với bản trước. File còn có danh sách ngoại lệ ghi rõ từng phiên bản.

Trong `ci.yml`, job `deps` quét `pnpm-lock.yaml` bằng osv-scanner ở mọi thay đổi. Mỗi cảnh báo được bỏ qua trong `osv-scanner.toml` phải có lý do và ngày hết hạn.
:::

:::pitfall Tự động merge mọi bản nâng cấp
Bot nâng phiên bản mỗi ngày mà CI xanh là tự merge thì bản độc vào production nhanh nhất có thể. Để bản mới "nguội" vài ngày và có người xem phần thay đổi của thư viện quan trọng. Ngoại lệ là bản vá lỗ hổng đang bị khai thác.
:::

:::pitfall Cài lại lockfile khi CI đỏ
Xóa lockfile rồi cài lại cho "hết lỗi" là đổi hàng trăm phiên bản mà không ai xem. Đọc lỗi trước, sửa đúng gói gây lỗi.
:::

## Khi nào làm gọn hơn

- Dự án một người, chỉ chạy trên máy mình: lockfile và quét lỗ hổng là đủ.
- Chưa phát hành artifact cho ai: chưa cần SBOM và attestation.
- Đừng dựng registry riêng chỉ vì nghe an toàn. Không ai duyệt gói trong đó thì nó chỉ là một bản sao chậm hơn.
