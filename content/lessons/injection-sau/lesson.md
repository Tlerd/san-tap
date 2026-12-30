# doan

## Tên file đi lạc sang thư mục người khác

Đây là một app đặt sân **giả định**. Chủ sân tải báo cáo tháng qua `GET /owner/reports?name=thang-12.csv`. Mỗi chủ có một thư mục riêng, ví dụ `/srv/reports/12`.

```go title="report_v1.go"
dir := filepath.Join("/srv/reports", ownerID) // ownerID lấy từ phiên
data, err := os.ReadFile(filepath.Join(dir, r.FormValue("name")))
```

Code đã đăng nhập, đã lấy `ownerID` từ phiên. Một ngày log có dòng `name=../13/thang-12.csv`, trả `200`.

:::predict
q: Chủ sân số 12 nhận được gì?
- Lỗi "không tìm thấy", vì `filepath.Join` xóa hết dấu `..` khỏi tên
* File của chủ sân số 13, vì `..` đi lên một cấp rồi rẽ sang thư mục khác
- Trang trắng, vì hệ điều hành cấm đường dẫn chứa hai dấu chấm
- File của chính mình, vì thư mục gốc đã ghép từ phiên đăng nhập
why: `filepath.Join` **rút gọn** đường dẫn chứ không giới hạn nó. `Join("/srv/reports/12", "../13/thang-12.csv")` cho ra `/srv/reports/13/thang-12.csv`. Dữ liệu người gửi đã đổi nghĩa của đường dẫn.
:::

Đây là cùng một loại lỗi với SQL injection, chỉ khác "người đọc" chuỗi.

:::sim threat-dfd
Bấm "Luồng API và database" và đọc dòng "Tampering". Bật "Kiểm đầu vào, query có tham số" rồi xem điểm đổi ra sao. Sim chỉ chấm điểm rủi ro, không mô phỏng lệnh, đường dẫn hay regex.
:::

# hieu

## Một nguyên nhân: dữ liệu bị đọc thành lệnh

Chương trình của bạn thường ghép một chuỗi rồi đưa cho một **interpreter** (bộ thông dịch): thứ đọc chuỗi và làm theo. Database đọc SQL, shell đọc dòng lệnh, hệ điều hành đọc đường dẫn. **Injection** xảy ra khi một phần dữ liệu được đọc như cấu trúc của lệnh.

OWASP Top 10:2025 xếp Injection ở mục A05. Thứ tự ưu tiên khi phòng thủ:

1. Dùng API **tách** dữ liệu khỏi lệnh, hoặc không cần interpreter.
2. Phần không tách được thì chọn từ **danh sách cho phép** viết sẵn trong code.
3. Kiểm đầu vào theo hướng "chỉ nhận dạng đúng", như một lớp thêm.

| Interpreter | Dấu hiệu nguy hiểm | Cách tách |
|---|---|---|
| Database | nối chuỗi SQL | tham số `?` hoặc `$1` |
| Shell | `sh -c` kèm biến | `exec.Command` với từng tham số |
| Hệ thống file | ghép tên từ request | `os.Root` |
| Template | parse chuỗi người dùng làm template | template cố định, dữ liệu truyền vào |
| File log | nối chuỗi thành dòng log | log có cấu trúc |

## SQL: hai chỗ tham số không cứu được

Bài Đăng nhập và bài Bảo mật hệ thống đã nói về tham số hóa. Còn hai chỗ hay sót.

**Tên cột và chiều sắp xếp** không tham số hóa được. Tra chúng trong một map, giá trị lạ thì từ chối.

**Ký tự đại diện của `LIKE`.** Với `name LIKE ?`, giá trị vẫn là giá trị, nên không phải injection. Nhưng `%` và `_` vẫn có nghĩa riêng. Người gõ `%` sẽ khớp mọi dòng. Muốn tìm đúng ký tự, hãy thêm dấu thoát trước chúng và khai báo `ESCAPE`.

Còn một bẫy tên **second-order**: chuỗi đã lưu an toàn vào database, sau đó bị nối vào một câu SQL khác. Dữ liệu từ database không tự thành đáng tin.

Quyền tối thiểu của user database không chặn injection. Nó chỉ giới hạn thiệt hại khi lỗi lọt.

## Lệnh hệ điều hành

Ảnh sân cần thu nhỏ, bạn gọi một công cụ ngoài. Gói `os/exec` của Go **không** mở shell, nên `;`, `|` hay `$( )` trong tham số chỉ là chữ. Lỗi quay lại khi bạn tự gọi shell: `exec.Command("sh", "-c", "resize " + name)`.

Không có shell vẫn còn **argument injection**: tên file bắt đầu bằng `-` bị công cụ đọc thành tùy chọn. Cách chặn:

- Kiểm tên theo mẫu chặt, không cho bắt đầu bằng `-`.
- Đặt `--` trước phần tên, nếu công cụ hiểu quy ước "hết tùy chọn" này.
- Nếu có thư viện làm được việc đó, đừng gọi lệnh ngoài.

## Đường dẫn: path traversal

**Path traversal** là dùng `..`, đường dẫn tuyệt đối hay symlink để ra khỏi thư mục cho phép. **Symlink** là file trỏ sang đường dẫn khác.

Lọc chuỗi `..` thì sót đường dẫn tuyệt đối và symlink, lại chặn nhầm tên `a..b.csv`. So tiền tố cũng hỏng: `/srv/reports/120` bắt đầu bằng `/srv/reports/12`.

`filepath.IsLocal(name)` kiểm tra trên **chữ**: không rỗng, không tuyệt đối, không đi ra ngoài. Nó không biết gì về symlink trên đĩa. Từ Go 1.24, `os.Root` và `os.OpenInRoot` mở file **bên trong** một thư mục, và từ chối `..` hay symlink dẫn ra ngoài. Nó không chặn mount point (ổ gắn vào một thư mục) nằm bên trong.

:::scene attack-paths {"mode": "injection", "vector": "path", "separate": false}
Bấm Chạy để theo đường `../13/thang-12.csv` tới hệ thống file, rồi bật lớp tách dữ liệu khỏi lệnh để xem nó dừng ở đâu.
:::

## Template, log, và giải mã dữ liệu

**Template injection.** Gói `text/template` giả định người viết template đáng tin, và không tự mã hóa đầu ra. Đừng `Parse` một chuỗi do chủ sân nhập. Cho họ chọn mẫu có sẵn, rồi truyền tên sân vào như dữ liệu. Sinh HTML thì dùng `html/template`.

**Log injection.** Ghi `"login failed for " + phone` vào file chữ, rồi kẻ gian gửi `phone` chứa ký tự xuống dòng. Log có thêm một dòng giả. Dùng `slog` với `JSONHandler`: giá trị được mã hóa trong chuỗi JSON, nên một bản ghi vẫn là một dòng.

**Deserialization** là dựng lại object từ byte. Một số định dạng, như `pickle` của Python, có thể chạy code khi giải mã dữ liệu độc. `encoding/json` vào một struct không làm thế. Bạn vẫn phải giới hạn cỡ body và kiểm field. Gói `gob` không được thiết kế cho dữ liệu từ người lạ.

## ReDoS: regex làm treo máy

Nhiều bộ máy regex, ví dụ của JavaScript, thử từng đường rồi quay lui. Mẫu có lặp lồng lặp như `^(a+)+$` gặp chuỗi 16 chữ `a` rồi một chữ `X` phải thử 65.536 đường. Thêm một chữ `a` là số đường gấp đôi. Đó là **ReDoS**.

Gói `regexp` của Go theo cú pháp RE2 và bảo đảm chạy **tuyến tính** theo độ dài đầu vào. Đổi lại, nó không hỗ trợ tham chiếu ngược. Bạn vẫn nên giới hạn độ dài: chuỗi 10 MB thì tuyến tính cũng tốn.

:::key
Hỏi ở mỗi chỗ ghép chuỗi: ai sẽ **đọc** chuỗi này, và dữ liệu có đổi được cấu trúc của nó không? Tách dữ liệu khỏi lệnh trước, danh sách cho phép sau, lọc ký tự là lựa chọn cuối.
:::

# lam-theo

## Một hàm tìm sân và một hàm mở file

:::walk go safe.go
var sortCols = map[string]string{"name": "name", "price": "price"}

func SearchCourts(db *sql.DB, q, sort string) (*sql.Rows, error) {
	col, ok := sortCols[sort]
	if !ok {
		return nil, ErrBadSort
	}
	esc := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return db.Query(`SELECT name, price FROM court
		WHERE name LIKE ? ESCAPE '\' ORDER BY `+col, "%"+esc.Replace(q)+"%")
}

func ReadReport(dir, name string) ([]byte, error) {
	if !filepath.IsLocal(name) {
		return nil, ErrNotAllowed
	}
	f, err := os.OpenInRoot(dir, name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return io.ReadAll(io.LimitReader(f, 5<<20))
}
---
1 | Chỉ hai tên cột này được vào câu SQL.
4-7 | Giá trị lạ thì dừng ngay.
8 | Thoát `\` cùng `%` và `_`, để ba ký tự này được tìm đúng nghĩa đen.
9-10 | Cột lấy từ map. Chuỗi người dùng đi qua tham số `?`.
14-16 | Từ chối sớm `..` và đường dẫn tuyệt đối, kèm lỗi rõ ràng.
17-20 | `OpenInRoot` chặn cả symlink trỏ ra ngoài.
22 | Đọc tối đa 5 MB (số ví dụ) để một file khổng lồ không ăn hết RAM.
:::

Kiểm bằng test trên chính máy bạn: tạo hai thư mục tạm, đặt file "bí mật" vào thư mục thứ hai, rồi đòi hàm trả lỗi. Chỉ thử trên code và máy của bạn. Kiểm thử hệ thống của người khác cần giấy phép bằng văn bản.

:::parsons go
prompt: Xếp các bước xử lý yêu cầu tạo ảnh thu nhỏ từ tên file người dùng gửi.
name := r.FormValue("name")
if !validName.MatchString(name) {
	http.Error(w, "Tên file không hợp lệ", http.StatusBadRequest)
	return
}
ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
defer cancel()
err := exec.CommandContext(ctx, "resize", "--", name).Run()
:::

:::monsport apps/api/src/modules/bookings/booking-sync.ts
MONSPORT dùng Prisma. Khi cần SQL thô, code dùng **tagged template**:

```ts
await tx.$executeRaw`SELECT 1 FROM "Court" WHERE "id" = ${courtId}::uuid FOR UPDATE`;
```

Theo tài liệu Prisma, giá trị trong `${...}` được gửi đi thành tham số, không dán vào chuỗi SQL. Dạng `$executeRawUnsafe` nhận một chuỗi ghép sẵn thì không có bảo đảm đó. Tìm trong code `apps/api/src`, dạng `Unsafe` chỉ xuất hiện trong file test.
:::

:::monsport apps/api/src/rust-proxy.ts
Nơi API khởi động tiến trình Rust:

```ts
const child = spawn(bin, options.args ?? [], { stdio: 'inherit', env: process.env });
```

Lệnh và tham số đi riêng, không bật `shell`. Đường dẫn chương trình đến từ biến môi trường của server, không từ request.
:::

:::pitfall Tự viết hàm "làm sạch" chung
Một hàm xóa dấu nháy không đúng cho SQL, shell và HTML cùng lúc. Mỗi interpreter có luật riêng. Hãy tách dữ liệu ở đúng nơi dùng.
:::

:::pitfall Nghĩ ORM là miễn nhiễm
ORM vẫn có hàm nhận chuỗi SQL thô. Tên cột hay điều kiện lấy thẳng từ JSON của client cũng đổi được câu truy vấn.
:::

## Khi nào không nên làm quá

Đừng cấm dấu nháy trong ô tên: người tên O'Brien là khách thật. Đừng thay truy vấn tham số bằng một bộ lọc ký tự. Với công cụ nội bộ chỉ chạy tên file cố định trong code, `os.ReadFile` là đủ.
