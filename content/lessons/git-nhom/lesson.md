# doan

## Pull request 2.300 dòng, duyệt trong 4 phút

Chiều thứ sáu, một bạn gửi **pull request** (PR: lời đề nghị gộp branch của mình vào branch chung). PR đổi 31 file, 2.300 dòng: đổi tên hàm, thêm đặt theo tuần, sửa cách tính giá. Người duyệt lướt 4 phút rồi bấm đồng ý (số ví dụ).

Tối đó, giá giờ cao điểm bị tính sai. Lỗi nằm ở 6 dòng giữa đống đổi tên.

:::predict
q: Thay đổi nào giúp người duyệt bắt lỗi này nhất?
- Bắt hai người cùng duyệt nguyên PR 2.300 dòng đó
* Tách thành các PR nhỏ, đổi tên riêng và đổi giá riêng
- Yêu cầu người duyệt dành ít nhất một giờ cho mỗi PR
why: Sáu dòng đổi giá đứng một mình trong một PR thì ai cũng phải đọc. Trộn với hàng nghìn dòng đổi tên, mắt người trôi qua.
:::

Một branch sống lâu còn một vấn đề khác: càng lâu càng lệch khỏi branch chung. Hãy xem nó lệch thế nào.

:::sim git-graph
Ở chế độ "Đồ thị commit": bấm "Tạo branch", "Switch feature", "Commit" ba lần. Rồi "Switch main", "Commit", và "Merge feature vào main". Đếm số commit phải ghép và xem merge commit có hai cha.
:::

# hieu

## Trunk-based và branch sống lâu

**Trunk** là branch chung, thường tên `main`. Có hai cách làm phổ biến:

| Cách | Branch riêng sống bao lâu | Được gì | Trả giá |
|---|---|---|---|
| **Branch sống lâu** | vài tuần, hoặc mãi (`develop`, `release`) | Tách rõ mức ổn định | Gộp muộn, conflict lớn |
| **Trunk-based** | rất ngắn, DORA khuyên tính bằng giờ | Lệch ít, lỗi lộ sớm | Cần test tự động nhanh và duyệt nhanh |

DORA, một chương trình nghiên cứu về giao phần mềm, khuyên gộp vào trunk ít nhất mỗi ngày. Họ cũng khuyên giữ tối đa ba branch đang mở trên một repo.

Tính năng lớn chưa xong thì làm sao gộp? Đặt nó sau một **feature flag** (công tắc bật tắt trong code). Code đã ở `main` nhưng người dùng chưa thấy.

## PR nhỏ

Một PR nên là **một thay đổi trọn vẹn**, chỉ làm một việc, kèm test của nó. Hướng dẫn kỹ thuật của Google nói khoảng 100 dòng thường vừa phải, 1.000 dòng thường quá to. Đây là kinh nghiệm, không phải luật cứng.

Cách chia tính năng "đặt theo tuần" (ví dụ):

1. PR đổi tên, không đổi hành vi.
2. PR thêm hàm sinh danh sách ngày, có test, chưa ai gọi.
3. PR nối hàm đó vào API, sau feature flag.
4. PR bật giao diện.

Mỗi PR gộp được một mình mà `main` vẫn chạy. PR hỏng thì gỡ đúng phần đó.

## Lời nhắn commit

Git khuyên: dòng đầu tóm tắt, khoảng 50 ký tự trở xuống, một dòng trống, rồi phần thân. Phần thân trả lời **vì sao**, vì diff đã cho biết cái gì.

```text title="Một lời nhắn tốt"
fix(price): tính giờ cao điểm theo giờ Việt Nam

Server chạy giờ UTC nên 17h bị coi là 10h.
Đổi giờ trước khi so với khung cao điểm.
```

`fix` và `feat` là tiền tố theo quy ước **Conventional Commits**: `fix` là sửa lỗi, `feat` là tính năng mới. Thêm `!` trước dấu hai chấm, hoặc một dòng `BREAKING CHANGE: ...` ở cuối, để báo thay đổi phá vỡ. Phá vỡ nghĩa là người đang dùng API của bạn phải sửa code.

## Review: đọc gì

Người duyệt không chỉ tìm lỗi chính tả. Đọc theo thứ tự này:

1. **Thiết kế**: thay đổi có đúng chỗ, có nên làm lúc này không?
2. **Hành vi**: làm đúng ý chưa? Giờ kết thúc bằng giờ bắt đầu thì sao? Hai người bấm cùng lúc?
3. **Độ phức tạp**: có thừa thứ chưa ai cần không?
4. **Test**: có test không, và nó có đỏ khi code sai?
5. **Tên, comment, tài liệu**.

Đọc từng dòng người viết. Chỗ không hiểu thì hỏi, đừng đoán là đúng. Ý thích cá nhân thì ghi "Nit:" để biết nó không chặn việc gộp. Nhận xét về code, không về người: "hàm này trả sai khi danh sách rỗng", không phải "bạn ẩu quá".

## Branch được bảo vệ

Trên GitHub, **branch protection** chặn việc làm ẩu bằng máy. Bạn bật được: bắt buộc có người duyệt, bắt buộc các kiểm tra tự động xanh. Với branch được bảo vệ, force push và xóa branch bị chặn mặc định. Quản trị viên vẫn bỏ qua được, trừ khi bạn bật tùy chọn cấm bỏ qua.

## Tag và semver

**Tag** là tên dán cố định vào một commit, để biết bản đang chạy là bản nào. `git tag -a v1.4.2 -m "..."` tạo tag có người tạo và lời nhắn. Tag không tự đi theo `git push`, bạn phải đẩy riêng. Tag đã đẩy thì đừng dời: ra số mới.

**Semantic Versioning** (semver) 2.0.0 viết số `MAJOR.MINOR.PATCH`:

| Thay đổi | Tăng | Từ 1.4.2 thành |
|---|---|---|
| sửa lỗi, không phá vỡ | PATCH | 1.4.3 |
| thêm tính năng, không phá vỡ | MINOR, PATCH về 0 | 1.5.0 |
| phá vỡ API | MAJOR, hai số sau về 0 | 2.0.0 |

Một bản đã phát hành thì không được sửa nội dung. Số `0.y.z` là giai đoạn đầu, cái gì cũng có thể đổi.

:::scene git-graph {"mode":"hotfix"}
Gắn tag cho main rồi phát hành, xem server đổi sang đúng commit mang tag đó.
:::

## Đọc code lạ

Đừng đọc từ file đầu tới file cuối. Bắt đầu từ một hành vi, rồi lần theo:

- `git grep "Price("` tìm nơi gọi.
- Đọc test để biết code được mong đợi làm gì.
- `git blame -L 40,60 price.go` cho biết commit nào sửa từng dòng.
- `git log -S "peakStart"` tìm commit thêm hoặc bớt chuỗi đó. Nó hữu ích khi dòng đã bị xóa.

Sau đó đọc lời nhắn của commit và PR. Đó là lý do lời nhắn tốt đáng công viết.

:::key
Thay đổi càng nhỏ thì càng dễ duyệt, dễ gộp và dễ gỡ. Lời nhắn ghi **vì sao**, máy kiểm những gì máy kiểm được, người đọc phần còn lại.
:::

# lam-theo

## Tách lời nhắn commit bằng Go

Gói `strings` làm được gần hết. `strings.Cut(s, sep)` cắt chuỗi ở chỗ `sep` xuất hiện đầu tiên, trả phần trước, phần sau, và có tìm thấy hay không.

:::walk go header.go
func Type(message string) (kind string, breaking bool) {
	first, _, _ := strings.Cut(message, "\n")
	head, _, found := strings.Cut(first, ": ")
	if !found {
		return "", false
	}
	breaking = strings.HasSuffix(head, "!")
	head = strings.TrimSuffix(head, "!")
	kind, _, _ = strings.Cut(head, "(")
	return kind, breaking
}
---
1 | Hàm trả hai giá trị, có đặt tên: loại commit và có phá vỡ không.
2 | Chỉ lấy dòng đầu. `_` nghĩa là bỏ giá trị này đi.
3-6 | Không có `": "` thì không theo quy ước, trả rỗng.
7-8 | Dấu `!` đứng ngay trước dấu hai chấm. Ghi nhận rồi cắt nó đi.
9-10 | Bỏ phạm vi trong ngoặc: `fix(price)` còn `fix`.
:::

## Phát hành một bản

:::parsons bash
prompt: Xếp các lệnh phát hành v1.5.0 từ main đã được gộp.
git switch main
git pull --ff-only
go test ./...
git tag -a v1.5.0 -m "Dat san theo tuan"
git push origin v1.5.0
:::

`--ff-only` từ chối nếu máy bạn có commit riêng trên `main`, nên bạn không tạo merge ngoài ý muốn. Trên Windows, các lệnh này chạy trong Git Bash.

:::monsport scripts/merge.mjs
MONSPORT gộp PR bằng một script thay vì bấm nút. Script từ chối khi PR còn là bản nháp hoặc kiểm tra chưa xanh, và đòi có lượt duyệt cho đúng commit đầu branch. Lệnh gộp của nó:

```js
export const mergeArgs = (number, pr) => ['pr', 'merge', number, '--merge', '--match-head-commit', pr.headRefOid];
```

`--match-head-commit` làm `gh` (công cụ dòng lệnh của GitHub) từ chối nếu branch đã nhận thêm commit sau lúc kiểm tra. Nhờ vậy code được gộp đúng là code đã được xem. Mẫu PR của dự án cũng hỏi "How tested" và "How to revert".
:::

:::pitfall Sửa nhiều việc "tiện tay" trong một PR
Đổi định dạng cả file trong PR sửa lỗi làm dòng sửa thật chìm mất. Tách thành hai PR.
:::

:::pitfall Gộp khi kiểm tra đang đỏ vì "không liên quan"
Lần sau không ai còn tin màu đỏ. Sửa kiểm tra chập chờn ngay, hoặc gỡ nó ra và ghi lại việc cần sửa.
:::

## Khi nào không cần

Dự án một người, thử nghiệm vài ngày: commit thẳng vào `main` cũng được, miễn có test. Ứng dụng web chỉ có một bản đang chạy có thể không cần số semver, hash commit là đủ. Semver đáng giá khi người khác phụ thuộc vào API của bạn và cần biết nâng cấp có vỡ không.
