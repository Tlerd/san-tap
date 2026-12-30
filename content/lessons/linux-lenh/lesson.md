# doan

## File log 2 GB và một câu hỏi

Tối thứ bảy, khách báo đặt sân lỗi. Server Linux không có màn hình, chỉ có dòng lệnh. File log nặng 2 GB (số ví dụ). Mở bằng editor thì treo. Câu cần trả lời: **đường dẫn nào lỗi nhiều nhất?**

Một bạn thử `awk '{print $2}' app.log | uniq -c` và thấy mỗi đường dẫn hiện hàng trăm lần, lần nào cũng đếm rất nhỏ.

:::predict
q: Ba dòng đầu vào là `/book`, `/login`, `/book`. Lệnh `uniq -c` (đếm dòng lặp) in ra gì?
- `2 /book` rồi `1 /login`
* `1 /book`, `1 /login`, `1 /book`
- Chỉ `1 /login`, vì `/book` bị bỏ
why: `uniq` chỉ so các dòng **đứng cạnh nhau**. Muốn đếm đúng thì phải `sort` trước để các dòng giống nhau xếp liền nhau.
:::

Trước khi làm việc với log, bạn cần được phép đọc nó. Hãy thử quyền file.

:::sim permission-bits
Bấm nút "640", chọn người dùng "khach (người khác)" và hành động "r: đọc". Rồi đổi sang "minh (nhóm dev)". Sau đó bật "Đây là thư mục", bấm "044" và chọn "lan (chủ file)".
:::

# hieu

## Một cây duy nhất

Linux không có ổ `C:` hay `D:`. Mọi thứ nằm dưới một gốc `/`.

| Thư mục | Chứa gì |
|---|---|
| `/etc` | file cấu hình của máy |
| `/var/log` | file log |
| `/home/ten` | thư mục riêng của người dùng |
| `/tmp` | file tạm, có thể bị xóa bất cứ lúc nào |
| `/usr` | chương trình và thư viện |
| `/opt`, `/srv` | phần mềm cài thêm, dữ liệu được phục vụ |

`pwd` cho biết đang ở đâu, `ls -l` liệt kê, `cd` di chuyển, `find` tìm file.

## Quyền: ai được làm gì

`ls -l` in một dòng như `-rw-r----- lan dev report.txt`. Ký tự đầu là loại (`-` file, `d` thư mục). Chín ký tự sau chia ba nhóm: **owner** (chủ), **group** (nhóm), **others** (còn lại). Mỗi nhóm có `r` đọc, `w` ghi, `x` chạy.

Viết bằng số: `r`=4, `w`=2, `x`=1, cộng lại. `640` là chủ đọc ghi (6), nhóm đọc (4), người khác không gì (0). `chmod 640 report.txt` đặt đúng như vậy. `chmod u+x deploy.sh` chỉ thêm quyền chạy cho chủ.

Ba điều hay gây nhầm:

- Kernel chọn **đúng một** nhóm: chủ, nếu không thì nhóm, nếu không thì others. Chủ bị tắt quyền đọc thì không được "mượn" của others.
- Trên thư mục, `x` nghĩa là được **đi qua**. Muốn mở `/srv/app/.env`, bạn cần `x` trên `/`, `/srv` và `/srv/app`.
- `root` bỏ qua hầu hết kiểm tra. Riêng chạy một file thì file phải có ít nhất một bit `x`.

**umask** tắt bớt quyền khi tạo file mới. Chương trình xin `666`, umask thường là `022`, kết quả `644`. Với file chứa mật khẩu, đặt `chmod 600`. Đừng "chữa" lỗi bằng `chmod 777`: ai trên máy cũng sửa được file.

## Ống lệnh

Mỗi process có ba luồng: **stdin** (vào), **stdout** (ra), **stderr** (lỗi). `>` ghi stdout vào file (**đè** nội dung cũ), `>>` ghi nối thêm, `2>` chuyển stderr.

Dấu `|` là **ống**: stdout của lệnh trước thành stdin của lệnh sau. Các lệnh chạy cùng lúc, mỗi lệnh một process, đọc dần từng khúc.

```bash title="Ba đường dẫn lỗi nhiều nhất"
awk '$3 >= 500 {print $2}' app.log | sort | uniq -c | sort -rn | head -n 3
```

`awk` chia mỗi dòng thành cột: `$2` là đường dẫn, `$3` là mã trạng thái. `grep` thì lọc dòng chứa một mẫu chữ. `sort -rn` sắp theo số, lớn trước. Lọc theo **cột** quan trọng: `grep 500` còn khớp cả dòng mất `500` mili giây.

## Process, mã thoát, signal

`ps aux` liệt kê process, mỗi cái có số **PID**. Khi kết thúc, process trả **mã thoát**: `0` là thành công, khác 0 là lỗi. `$?` giữ mã vừa rồi. Bash dùng `127` cho không tìm thấy lệnh, `126` cho không chạy được, và `128+N` khi process chết vì signal số N.

**Signal** là tin nhắn hệ điều hành gửi cho process:

| Signal | Số | Khi nào | Chương trình bắt được không |
|---|---|---|---|
| `SIGINT` | 2 | bạn bấm Ctrl+C | được |
| `SIGTERM` | 15 | `kill PID`, xin dừng | được |
| `SIGKILL` | 9 | `kill -9 PID`, giết ngay | **không** |

Luôn thử `kill` trước. Server nhận `SIGTERM` có thể trả nốt request đang dở. Với `kill -9`, nó không kịp làm gì.

**Biến môi trường** là cặp tên và giá trị mà process con được chép từ process cha. `PORT=8080 ./server` đặt cho riêng lần chạy đó. Đừng in biến chứa mật khẩu vào log.

## Script shell an toàn

Mặc định, bash chạy tiếp khi một lệnh lỗi. Nếu `cd` thất bại rồi tới `rm`, bạn xóa nhầm chỗ.

```bash title="Ba dòng đầu của một script"
#!/usr/bin/env bash
set -euo pipefail
dir="${1:?thiếu thư mục}"
```

`-e` dừng khi có lệnh lỗi (trừ một số ngữ cảnh như trong `if` hay trước `||`). `-u` coi biến chưa đặt là lỗi. `pipefail` làm cả ống báo lỗi khi một mắt xích lỗi. Bình thường mã của ống là mã của lệnh cuối. Luôn bọc biến trong ngoặc kép: `"$dir"`, vì tên có dấu cách sẽ bị chẻ đôi.

:::scene disk-storage {"linux":true}
Đưa một đơn xuống ổ rồi bấm rm file: chỉ bản backup còn giữ nó.
:::

:::pitfall rm -rf không có thùng rác
`rm -rf` xóa cả cây thư mục, không hỏi, và không có nút hoàn tác. Một biến rỗng trong `rm -rf "$dir/"` thành `rm -rf /`. Trước khi xóa, chạy `ls` hoặc `find` với đúng đường dẫn đó để xem. An toàn hơn: `mv` vào một thư mục thùng rác, xóa sau vài ngày, hoặc dùng `rm -ri` để được hỏi từng file.
:::

:::key
Đọc lỗi trước khi đổi quyền. Lọc theo cột, sắp rồi mới đếm. Xin dừng trước khi giết.
:::

# lam-theo

## Trên máy Windows

| Việc | Git Bash | WSL (Linux thật) |
|---|---|---|
| `grep`, `awk`, `sort`, `uniq`, ống lệnh | chạy được | chạy được |
| `chmod`, chủ và nhóm | **gần như không tác dụng** | đúng như Linux, trong thư mục của Linux |
| `/var/log`, `systemctl`, signal như server | không | dùng WSL hoặc server Linux |

Cài WSL: mở PowerShell quyền quản trị, gõ `wsl --install`, khởi động lại máy. Hãy làm bài quyền trong thư mục home của Linux. File trong `/mnt/c` mặc định không lưu quyền kiểu Linux.

## Một mắt xích trong ống, viết bằng Go

Chương trình này giữ lại các dòng chứa một từ. Nó cư xử như công cụ Linux: đọc stdin, ghi stdout, lỗi ra stderr, báo bằng mã thoát.

:::walk go keep.go
package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "cách dùng: keep TU")
		os.Exit(2)
	}
	found := false
	in := bufio.NewScanner(os.Stdin)
	for in.Scan() {
		if strings.Contains(in.Text(), os.Args[1]) {
			fmt.Println(in.Text())
			found = true
		}
	}
	if err := in.Err(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	if !found {
		os.Exit(1)
	}
}
---
11-14 | `os.Args` là các từ trên dòng lệnh, phần tử 0 là tên chương trình. Sai cách dùng thì thoát mã 2.
16 | **Scanner** đọc từng dòng, nên file 2 GB không phải nằm hết trong RAM.
17-22 | `Scan` trả `false` khi hết dữ liệu hoặc gặp lỗi. Kết quả đi ra stdout.
23-26 | Phải hỏi `Err` để phân biệt hết file với đọc hỏng.
27-29 | Không thấy dòng nào thì mã 1, giống `grep`.
:::

Chạy trong Git Bash: `cat app.log | go run keep.go /book | wc -l`. Lưu ý `go run` không chuyển nguyên mã thoát của chương trình. Muốn xem mã 1 hay 2, hãy `go build` rồi chạy file và gõ `echo $?`.

:::parsons bash
prompt: Xếp ống lệnh trả ba đường dẫn có nhiều mã 500 nhất.
grep ' 500 ' app.log |
  awk '{print $2}' |
  sort |
  uniq -c |
  sort -rn |
  head -n 3
:::

:::monsport Dockerfile
Image chạy app của MONSPORT có hai dòng áp đúng bài này:

```dockerfile
USER node
EXPOSE 8080
# Migrations run before the server starts. Prisma takes an advisory lock. An instance that waits too long for it fails, and Cloud Run starts it again.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
```

`USER node` cho app chạy bằng người dùng thường, không phải root. `&&` chỉ chạy server khi **migration** (bước cập nhật cấu trúc database) thoát mã 0. `exec` thay shell bằng `node` ngay trong process đó. Nhờ vậy `node` là bên nhận signal dừng, không bị shell đứng chắn.
:::

:::pitfall Chuyển hướng vào chính file đang đọc
`sort data.txt > data.txt` làm shell xóa trắng file trước khi `sort` kịp đọc. Ghi ra file khác rồi `mv` đè lên.
:::

## Khi nào không nên viết shell

Script dài quá một màn hình, có nhiều rẽ nhánh hay phải đọc JSON: viết bằng Go. Bạn có test, có kiểu dữ liệu, và chạy được trên Windows. Log nhiều máy thì dùng hệ thống log tập trung, đừng `grep` từng máy.
