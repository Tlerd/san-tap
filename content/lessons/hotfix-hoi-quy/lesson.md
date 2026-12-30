# doan

## Hóa đơn âm 30.000 đồng

19 giờ thứ bảy, bản `v1.4.0` vừa lên được một giờ. Một khách gửi ảnh: đơn thuê vợt 50.000 đồng, mã giảm giá 80.000 đồng, **tổng phải trả: -30.000**. Trong `main` còn 12 commit chưa phát hành, một nửa đang dở (số ví dụ).

Bản `v1.3.0` không có mã giảm giá. Lần lên `v1.4.0` chỉ thêm một cột cho phép để trống, nên code cũ vẫn chạy được với database mới.

:::predict
q: Việc đầu tiên nên làm là gì?
- Sửa thẳng trên `main` rồi phát hành cả 12 commit kèm bản sửa
* Đưa lưu lượng về `v1.3.0`, rồi mới sửa cho đàng hoàng
- Đọc log và tìm cho ra nguyên nhân gốc trước khi đụng vào gì
why: Chặn thiệt hại trước, tìm gốc sau. Ở đây quay lại bản cũ là an toàn và nhanh. Phát hành `main` kéo theo 12 thay đổi chưa ai muốn đưa ra.
:::

Sau đó vẫn phải sửa lỗi, mà không lôi theo việc đang dở. Đó là việc của nhánh **hotfix** (bản sửa gấp, tách riêng từ bản đang chạy).

:::sim git-graph
Ở chế độ "Đồ thị commit": bấm "Commit" (coi là `v1.4.0`), "Tạo branch" (coi `feature` là nhánh hotfix), rồi "Commit" hai lần trên main. Bấm "Switch feature", "Commit" (bản sửa), "Switch main", "Merge feature vào main". Xem merge commit có hai cha. Sim không có tag và không mô phỏng conflict.
:::

# hieu

## Ca biên: nơi lỗi nấp

**Edge case** (ca biên) là đầu vào ở rìa của luật. Code viết cho trường hợp đẹp thường vỡ ở đó. Với tổng tiền đơn, hãy đi qua bốn loại:

| Loại | Ví dụ | Cần quyết định |
|---|---|---|
| rỗng | đơn không có món | từ chối, hay tổng 0? |
| đúng biên | mã giảm bằng đúng tiền hàng | tổng 0 có hợp lệ không? |
| âm | số lượng -1, giá -5.000 | từ chối |
| trùng | một món xuất hiện hai dòng | cộng gộp hay báo lỗi? |

Cột cuối là **quyết định nghiệp vụ**. Code không tự biết. Ghi câu trả lời thành ca trong test.

## Regression và test chống tái phát

**Regression** (lỗi hồi quy) là thứ đang chạy đúng bỗng hỏng sau một thay đổi. **Regression test** là test giữ cho một lỗi đã sửa không quay lại. Bài "Tìm lỗi có phương pháp" đã dạy cho nó đỏ trước khi sửa, và cách tìm **root cause** (nguyên nhân gốc).

Ở đây thêm một điều: gốc thường rộng hơn triệu chứng. Triệu chứng là "tổng âm". Gốc là "không ai quyết định mã giảm lớn hơn tiền hàng thì sao". Vậy hãy rà cả các phép trừ tiền khác.

## Ba đường thoát

| Cách | Làm gì | Hợp khi | Không hợp khi |
|---|---|---|---|
| **Rollback** | chạy lại bản trước | bản trước an toàn với dữ liệu hiện tại | migration đã xóa hay đổi thứ bản cũ cần |
| **Fix forward** | sửa trên `main`, phát hành bản mới | sửa nhỏ, `main` sẵn sàng phát hành | `main` đang đầy việc dở |
| **Hotfix** | tách nhánh từ tag đang chạy, sửa, phát hành | cần giữ tính năng mới, chưa được đưa `main` ra | quy trình không cho phát hành ngoài `main` |

Ba cách không loại nhau. Bạn có thể rollback lúc 19:05 cho khách hết thấy lỗi, rồi hotfix lúc 20:00.

Rollback bản chạy khác với `git revert`. Rollback đổi **bản đang phục vụ**, code trong repo vẫn còn lỗi. `git revert` tạo một commit mới đảo ngược thay đổi, không viết lại lịch sử. Revert một merge commit cần `-m 1`, và có một bẫy. Gộp lại đúng nhánh đó sau này sẽ **không** mang thay đổi trở lại. Muốn có lại, bạn revert chính commit revert.

Không cách nào sửa dữ liệu đã sai. Các đơn âm đã lưu cần được tìm và xử lý riêng.

## Hotfix từng bước

```bash title="Từ tag đang chạy"
git switch -c hotfix/tong-am v1.4.0
# viết test đỏ, sửa, chạy test
git commit -am "fix(order): tổng không được âm"
git tag -a v1.4.1 -m "Sửa tổng tiền âm"
git push origin v1.4.1
```

Nhánh mọc từ `v1.4.0`, nên `v1.4.1` chỉ khác đúng bản sửa. Tag và số semver đã có ở bài "Làm việc nhóm".

Phát hành xong **chưa hết việc**. Bản sửa chưa nằm trong `main`, thì lần phát hành sau lỗi quay lại. Đó là một regression do quy trình.

## Đưa về main: conflict

Gộp nhánh hotfix vào `main`. Nếu `main` cũng đã sửa đúng đoạn đó, git dừng và đánh dấu:

```text title="Conflict (ví dụ)"
<<<<<<< HEAD
	total := subtotal - voucher - memberDiscount
=======
	total := max(subtotal - voucher, 0)
>>>>>>> hotfix/tong-am
```

Phía trên là `main`: thêm giảm giá hội viên. Phía dưới là hotfix: chặn số âm. Chọn một phía là mất việc của phía kia. Phải giữ **cả hai ý**: `max(subtotal-voucher-memberDiscount, 0)`.

Sau đó chạy test, rồi `git add` và `git merge --continue`. Lỡ rối thì `git merge --abort` để quay về trước khi gộp. Regression test đi cùng hotfix chính là thứ bắt bạn khi gỡ conflict sai.

Có đội làm ngược lại: sửa trên `main` trước, rồi `git cherry-pick -x` commit đó sang nhánh phát hành. Sách SRE của Google mô tả cách này. `-x` ghi lại commit gốc. Conflict vẫn có thể xảy ra, chỉ đổi phía.

:::scene git-graph {"mode":"hotfix"}
Tách hotfix, sửa, phát hành, rồi thử phát hành từ main trước và sau khi gộp.
:::

## Chậm: đo trước khi tối ưu

**Bottleneck** (nút cổ chai) là chỗ chiếm phần lớn thời gian. Ví dụ một request mất 900 ms: database 780, mã hóa JSON 40, còn lại 80.

- Làm JSON nhanh gấp đôi: bớt 20 ms, khoảng 2%.
- Làm database nhanh gấp đôi: bớt 390 ms, khoảng 43%.

Đoán thì dễ chọn nhầm việc thứ nhất. Bài "Đo và tăng tốc" đã dạy benchmark và profile.

## Memory leak: bộ nhớ chỉ đi lên

**Memory leak** (rò bộ nhớ) là chương trình giữ mãi thứ không còn cần. Go có bộ dọn rác, nhưng thứ còn được tham chiếu thì không bị thu.

Dấu hiệu: bộ nhớ sau mỗi lần dọn vẫn cao dần; chạy lâu thì chậm, rồi bị giết vì hết bộ nhớ; khởi động lại thì khỏe, vài ngày sau lặp lại.

Hai thủ phạm hay gặp:

- **Cache không trần**: map lưu kết quả theo từ khóa người dùng gõ. Mỗi mục 2 KB, mỗi ngày 50.000 từ mới là 100 MB. Giới hạn 512 MB, gốc 150 MB, còn 362 MB: khoảng 3,6 ngày là chết.
- **Goroutine kẹt**: chờ một channel không ai gửi. Số goroutine chỉ tăng.

Xác nhận bằng số: heap profile (`pprof`) chỉ ra chỗ cấp phát đang giữ nhiều bộ nhớ, `runtime.NumGoroutine()` đếm goroutine. Khởi động lại định kỳ chỉ **che** lỗi.

:::key
Chặn thiệt hại trước, sửa gốc sau. Một hotfix chỉ xong khi có regression test và đã nằm trong `main`.
:::

# lam-theo

## Test theo bảng cho ca biên

**Table-driven test**: mỗi dòng của bảng là một ca, một vòng lặp chạy chung.

:::walk go order_test.go
func TestPayable(t *testing.T) {
	cases := []struct {
		name            string
		subtotal, off   int
		want            int
	}{
		{"không giảm", 50000, 0, 50000},
		{"giảm đúng bằng tiền hàng", 50000, 50000, 0},
		{"giảm lớn hơn tiền hàng", 50000, 80000, 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Payable(c.subtotal, c.off); got != c.want {
				t.Errorf("Payable(%d, %d) = %d, muốn %d", c.subtotal, c.off, got, c.want)
			}
		})
	}
}
---
2-6 | Khuôn của một ca: tên, đầu vào, kết quả mong đợi.
7-8 | Ca thường và ca đúng biên.
9 | Ca gây sự cố. Đây là regression test: nó đỏ trên `v1.4.0`.
11-16 | Thêm ca mới chỉ tốn một dòng trong bảng. `t.Run` cho biết ngay ca nào vỡ.
:::

:::parsons bash
prompt: Xếp trình tự: hotfix từ v1.4.0, phát hành xong mới đưa về main.
git switch -c hotfix/tong-am v1.4.0
git commit -am "fix(order): tổng không được âm"
git tag -a v1.4.1 -m "Sửa tổng tiền âm"
git push origin v1.4.1
git switch main
git merge hotfix/tong-am
go test ./...
:::

:::monsport .github/workflows/deploy.yml
MONSPORT tự rollback khi bản mới không qua bước kiểm tra sau deploy. Bước cuối của file:

```yaml
# A revision that starts but fails its health check must not keep the traffic.
# A migration that already ran stays: write each migration so the old revision still works with it.
- name: Roll back to the previous revision
  if: failure() && steps.latest.outputs.deploy == 'true' && steps.needed.outputs.deploy == 'true' && steps.deploy.outcome == 'success' && steps.previous.outputs.revision != ''
  run: gcloud run services update-traffic monsport --region asia-southeast1 --to-revisions "${{ steps.previous.outputs.revision }}=100"
```

Hai dòng chú thích là bài học chính: rollback code **không** rollback database. Health check chỉ biết dịch vụ còn trả lời. Nó không biết tổng tiền có âm hay không. Loại lỗi đó cần test và người báo.

Mẫu pull request của dự án cũng có mục "How to revert". Còn `AGENTS.md` yêu cầu deploy hỏng thì sửa bằng một PR mới, tức fix forward.
:::

## Đặt trần cho cache

Cache cần trả lời được: **tối đa bao nhiêu mục, và đầy thì bỏ ai?** Bỏ mục cũ nhất theo thứ tự vào là **FIFO**. Bỏ mục lâu không dùng nhất là **LRU**, đã gặp ở bài về cây và đồ thị.

:::pitfall Xóa sạch cache khi đầy
Đúng là không rò nữa. Nhưng ngay sau đó mọi request đều trượt và dồn xuống database cùng lúc. Bỏ từng mục cũ.
:::

:::pitfall Sửa hotfix "tiện tay" thêm việc khác
Đổi tên hàm, nâng thư viện trong nhánh hotfix làm bản sửa khó duyệt và khó đoán. Chỉ sửa đúng lỗi và test của nó.
:::

## Khi nào làm gọn hơn

Dự án chỉ có một bản chạy và `main` luôn sẵn sàng phát hành: fix forward là đủ, không cần nhánh hotfix. Lỗi chính tả không hại ai: chờ lần phát hành kế. Request 900 ms mà mỗi đêm chạy một lần thì chưa cần tối ưu.
