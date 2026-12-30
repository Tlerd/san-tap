# doan

## Ba commit biến mất lúc 23 giờ

Bạn làm tính năng "đặt sân theo tuần" trên một branch riêng, đã commit ba lần (số ví dụ). Bạn còn đang sửa dở 40 dòng, chưa commit. Một bài trên mạng bảo: "Muốn bỏ commit thử thì gõ `git reset --hard HEAD~2`."

Bạn gõ. Hai commit không còn trong `git log`. 40 dòng đang sửa cũng biến mất.

:::predict
q: Sau lệnh đó, thứ gì gần như không lấy lại được bằng git?
- Cả hai commit vừa biến khỏi git log
* 40 dòng đang sửa mà chưa từng commit hay add
- Cả hai commit và 40 dòng đang sửa
why: Commit đã tạo vẫn nằm trong kho của git một thời gian, và reflog ghi lại đường tới chúng. 40 dòng chưa commit thì git chưa từng lưu, nên lệnh `--hard` ghi đè lên là hết.
:::

Trước khi đọc giải thích, hãy tự làm hỏng một repo giả. Ở đó không mất gì thật.

:::sim git-graph
Ở chế độ "Đồ thị commit": bấm "Tạo branch", "Commit", "Switch feature", "Commit", rồi "Rebase feature lên main". Tìm commit "mồ côi". Sau đó bấm "Reset về HEAD@{1}" và xem branch quay lại đâu.
:::

# hieu

## Ba nơi chứa một file

| Nơi | Là gì | Lệnh đưa thay đổi vào |
|---|---|---|
| **Working tree** (cây làm việc) | File thật bạn đang mở trong editor | bạn gõ code |
| **Index** (vùng staging) | Bản nháp của commit kế tiếp | `git add` |
| **Repository** (kho, thư mục `.git`) | Các commit đã ghi | `git commit` |

Nhờ index, bạn sửa năm file mà chỉ commit hai file liên quan với nhau.

## Commit là một ảnh chụp

Git lưu ba loại **object** (đối tượng) chính:

- **Blob**: nội dung một file, không kèm tên.
- **Tree**: một thư mục, gồm tên file và địa chỉ của blob hoặc tree con.
- **Commit**: một tree gốc, các commit cha, tác giả, thời gian và lời nhắn.

Mỗi object có một địa chỉ là **hash** (mã băm), một chuỗi tính từ chính nội dung của nó. Nội dung đổi một byte thì hash đổi.

Commit không lưu "dòng nào đã đổi". Nó trỏ tới **ảnh chụp** cả dự án. File không đổi thì hai commit cùng trỏ một blob, nên không tốn chỗ hai lần. Diff bạn thấy được tính ra bằng cách so hai ảnh.

Vì commit ghi hash của cha, đổi cha thì commit có hash mới. Nhớ điều này để hiểu rebase.

## Đồ thị, branch và HEAD

Commit trỏ ngược về cha, tạo thành một **DAG** (đồ thị có hướng, không vòng): đi theo mũi tên không bao giờ quay về chỗ cũ.

**Branch** chỉ là một cái tên trỏ tới một commit. **HEAD** là "bạn đang đứng đâu", thường trỏ tới một branch. Khi commit, git tạo commit mới rồi dời branch đó tới. Tạo branch không chép file nào.

Hãy nghĩ tới sổ đặt sân viết bằng bút mực: trang cũ không tẩy, branch là cái kẹp đánh dấu trang. So sánh này hỏng ở chỗ: git sẽ vứt trang không còn kẹp nào dẫn tới, sau một thời gian.

## Merge base và hai kiểu merge

**Tổ tiên** của một commit là chính nó, cha nó, cha của cha, và cứ thế. **Merge base** của hai commit là tổ tiên chung "gần nhất": không có tổ tiên chung nào khác là con cháu của nó.

```text title="main và feature tách nhau ở C"
A -- B -- C -- D        main
           \
            E -- F      feature
```

Merge base của D và F là C. B cũng là tổ tiên chung, nhưng C là con của B nên C tốt hơn. Một lịch sử merge chéo nhau có thể có hai merge base.

- Nếu branch hiện tại là tổ tiên của branch kia, git **fast-forward**: chỉ dời tên, không tạo commit.
- Nếu hai bên đều có commit riêng, git so ba bản: merge base, bản của bạn, bản của họ. Đó là **three-way merge**, kết quả là một commit có hai cha.

So ba bản giúp git biết **ai** đã đổi. Dòng chỉ một bên đổi thì lấy bên đó. Hai bên đổi cùng chỗ theo hai cách khác nhau thì là **conflict** (xung đột):

```text title="File đang conflict"
<<<<<<< HEAD
const openHour = 5
=======
const openHour = 6
>>>>>>> feature
```

Sửa file thành nội dung đúng, xóa ba dòng đánh dấu, `git add`, rồi `git merge --continue`. Muốn bỏ cuộc: `git merge --abort`. Hãy commit hoặc stash trước khi merge, vì việc dở có thể không khôi phục đủ.

Git chỉ so chữ. Merge không conflict vẫn có thể hỏng: một bên đổi tên hàm, bên kia thêm chỗ gọi tên cũ. Luôn chạy test sau merge.

## Rebase viết lại lịch sử

`git rebase main` lấy các commit riêng của branch bạn và **chép lại** từng cái lên đầu `main`. E và F thành E' và F', có cha mới nên có hash mới. Lịch sử thẳng, dễ đọc. Mặc định rebase bỏ các merge commit.

Khi conflict lúc rebase, chữ "ours" và "theirs" đảo vai: "ours" là phía `main` đang được chép lên. Sửa xong thì `git add` rồi `git rebase --continue`, hoặc `git rebase --abort`.

Luật: **đừng rebase commit người khác đã dựa vào**. Họ còn giữ E và F, còn bạn đẩy lên E' và F'.

:::scene git-graph {"mode":"graph"}
Bấm merge, làm lại, rồi bấm rebase: so số thẻ mới, mũi tên và thẻ mồ côi.
:::

## Hoàn tác: chọn đúng công cụ

| Lệnh | Làm gì | Mất gì |
|---|---|---|
| `git revert <commit>` | Tạo commit mới làm ngược lại | Không mất gì |
| `git reset --soft HEAD~1` | Dời branch lùi, giữ index và file | Không mất gì |
| `git reset HEAD~1` | Dời branch lùi, bỏ khỏi index, giữ file | Phần đã chọn để commit |
| `git reset --hard HEAD~1` | Dời branch và ghi đè index, file | **Mọi sửa đổi chưa commit** |
| `git stash push -u` | Cất việc dở, kể cả file mới | Không mất, lấy lại bằng `git stash pop` |

`git reset --hard` không xóa file git chưa theo dõi, trừ khi commit đích có file cùng tên và ghi đè lên. Trước khi dùng nó, hãy chạy `git status`. Nếu còn việc dở, stash trước.

**Reflog** là nhật ký mọi chỗ HEAD và branch đã đứng, chỉ có trên máy bạn. `git reflog` cho thấy `HEAD@{1}`, là chỗ đứng ngay trước. Cứu an toàn nhất: `git branch cuu HEAD@{1}`, tạo một tên mới, không ghi đè gì. Mặc định, dòng reflog của commit không còn tới được bị dọn sau 30 ngày.

`git revert` cần cây làm việc sạch. Revert một merge commit cần `-m 1`, và lần merge lại sau đó sẽ không mang các thay đổi cũ về.

## Force push

Sau rebase, `git push` bị từ chối vì server có commit mà bạn không còn. `git push --force` ghi đè: **commit của đồng nghiệp trên branch đó biến mất khỏi server**. Lựa chọn an toàn hơn là `git push --force-with-lease`: chỉ ghi đè nếu server vẫn đúng như lần cuối bạn thấy. Nếu editor tự chạy `git fetch` nền, "lần cuối thấy" đã đổi mà bạn chưa đọc. Thêm `--force-if-includes` để chặn trường hợp đó.

:::key
Commit hầu như không mất. Việc chưa commit thì mất được. Trước mọi lệnh nguy hiểm: `git status`, rồi commit hoặc stash.
:::

# lam-theo

## Thử trên máy bạn

Trên Windows, cài Git for Windows rồi mở **Git Bash**. Mọi lệnh trong bài chạy được ở đó, không cần Linux. Lần đầu dùng git, đặt `git config --global user.name` và `user.email`. Cảnh báo "LF will be replaced by CRLF" là chuyện ký tự xuống dòng của Windows, chưa phải lỗi.

```bash title="Một repo vứt đi"
mkdir thu-git && cd thu-git && git init -b main
echo "mo cua 5h" > lich.txt
git add lich.txt && git commit -m "lich dau tien"
echo "dong cua 22h" >> lich.txt
git commit -am "them gio dong cua"
git reset --hard HEAD~1      # mất dòng "22h" khỏi file
git reflog                   # tìm HEAD@{1}
git branch cuu 'HEAD@{1}'    # giữ lại commit đó
git cat-file -p cuu          # xem commit: tree, parent, lời nhắn
```

## Đi tìm tổ tiên bằng Go

Đồ thị commit viết được thành một **map**: bảng tra từ khóa ra giá trị. Ở đây khóa là tên commit, giá trị là **slice** (danh sách) các cha. Đoạn code dưới gom mọi tổ tiên của một commit.

:::walk go ancestors.go
func Ancestors(parents map[string][]string, start string) map[string]bool {
	seen := map[string]bool{}
	todo := []string{start}
	for len(todo) > 0 {
		id := todo[len(todo)-1]
		todo = todo[:len(todo)-1]
		if seen[id] {
			continue
		}
		seen[id] = true
		todo = append(todo, parents[id]...)
	}
	return seen
}
---
1 | `map[string][]string`: khóa là chữ, giá trị là danh sách chữ. Hàm trả một map dùng làm "tập hợp".
2-3 | `seen` ghi commit đã thăm. `todo` là việc còn lại, bắt đầu với một commit.
4 | Go chỉ có `for`. `len` là số phần tử.
5-6 | Lấy phần tử cuối, rồi cắt nó khỏi danh sách.
7-9 | Gặp lại thì bỏ qua. Sau merge, hai đường cùng dẫn về một commit.
10-11 | Đánh dấu, rồi thêm mọi cha. `...` trải danh sách thành từng phần tử.
:::

Đọc khóa không có trong map không gây lỗi: `seen["x"]` cho `false`, `parents["A"]` cho danh sách rỗng.

:::parsons bash
prompt: Xếp các lệnh để đưa branch của bạn lên trên main mới nhất rồi đẩy lần đầu.
git switch -c dat-theo-tuan
git add booking.go
git commit -m "feat: dat san theo tuan"
git fetch origin
git rebase origin/main
go test ./...
git push -u origin dat-theo-tuan
:::

`fetch` chỉ tải về, không đụng file của bạn. Test chạy **sau** rebase, vì đó là code sắp được đẩy.

:::monsport .github/workflows/ci.yml
CI (máy chủ tự chạy kiểm tra) của MONSPORT quét bí mật trong các commit mới. Nó phải tính "commit mới" là khoảng nào:

```bash
elif [ -n "$BEFORE" ] && git cat-file -e "$BEFORE^{commit}" 2>/dev/null; then
  range="$BEFORE..$GITHUB_SHA"
else
  range="$GITHUB_SHA"
fi
```

`A..B` nghĩa là commit tới được từ B mà không tới được từ A: đúng phép trừ hai tập tổ tiên. `git cat-file -e` hỏi commit cũ còn không. Sau một lần viết lại lịch sử, nó có thể không còn trong bản clone, và script quét toàn bộ.
:::

:::pitfall Dùng reset để hoàn tác commit đã đẩy
Server vẫn giữ commit đó. Muốn đẩy bạn phải force, và người đã pull sẽ lệch lịch sử. Dùng `git revert`.
:::

:::pitfall Xóa dòng đánh dấu conflict cho xong
Giữ đại một bên là vứt công của bên kia mà không ai biết. Đọc cả hai, hỏi người viết nếu cần, rồi chạy test.
:::

## Khi nào không cần

Làm một mình, chưa đẩy đi đâu: đừng mất công dọn lịch sử cho đẹp. Branch đã có nhiều người cùng dùng: merge, đừng rebase. File lớn đổi liên tục như video hay file build thì không nên vào git, hãy ghi chúng vào `.gitignore`.
