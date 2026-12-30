# doan

## "Đôi khi tiền chia sai"

Một người chơi nhắn: "Chia tiền sân bị lệch, lúc đúng lúc sai." Tuần trước còn đúng, và từ đó tới nay có 40 commit mới (số ví dụ).

Cách dễ nhất là mở code, đoán, sửa vài chỗ, đẩy lên, chờ tin nhắn tiếp theo. Cách đó không cho bạn biết mình đã sửa được gì.

:::predict
q: Việc đầu tiên nên làm là gì?
- Đọc lại 40 commit từ mới tới cũ để tìm dòng đáng ngờ
* Tìm một bộ số cụ thể làm nó sai lần nào cũng sai
- Thêm thật nhiều log vào khắp nơi rồi chờ có lỗi
why: Chưa làm lỗi xuất hiện theo ý mình thì không kiểm được giả thuyết nào, cũng không biết bản sửa có tác dụng không.
:::

Khi đã có ca chạy lại được, 40 commit không còn phải đọc từng cái.

:::sim git-graph
Chọn chế độ "git bisect". Kéo "Số commit cần dò" lên 40. Bấm "Bước" cho tới khi tìm ra commit lỗi, đếm số lần kiểm tra. Rồi bấm "Đổi commit lỗi" và làm lại. Sim giả định lịch sử thẳng và mỗi lần kiểm tra luôn chính xác.
:::

# hieu

## Một vòng lặp, sáu việc

1. **Tái hiện**: tìm đầu vào và các bước làm lỗi xảy ra mỗi lần.
2. **Thu nhỏ**: bỏ bớt cho tới khi bỏ thêm thì lỗi mất.
3. **Đặt giả thuyết**: một câu có thể sai, ví dụ "lỗi khi tổng không chia hết cho số người".
4. **Kiểm**: làm một phép thử mà kết quả phân biệt đúng sai.
5. **Sửa gốc**.
6. **Khóa lại** bằng test.

Mỗi lần thử nên đổi **một** thứ. Đổi ba thứ rồi hết lỗi thì bạn không biết thứ nào có tác dụng.

Lỗi "lúc có lúc không" thường có một biến ẩn: giờ trong ngày, thứ tự duyệt map, hai request chạy cùng lúc, dữ liệu cũ. Ghi lại mọi thứ quanh lần lỗi để tìm ra nó.

## Đọc stack trace

Khi Go **panic** (dừng vì lỗi không xử lý), nó in thông báo và **stack trace**: chuỗi hàm đang gọi nhau lúc đó.

```text title="Gọi a[len(a)] trên slice 3 phần tử"
panic: runtime error: index out of range [3] with length 3

goroutine 1 [running]:
main.last(...)
        /home/ban/app/main.go:6
main.main()
        /home/ban/app/main.go:10 +0xa
exit status 2
```

Đọc dòng đầu trước: **cái gì** sai. Ở đây chỉ số 3 vượt quá độ dài 3, vì chỉ số hợp lệ là 0, 1, 2. Rồi đọc từ trên xuống: hàm trên cùng là nơi nổ, hàm dưới là người gọi. Với trace dài, tìm dòng **đầu tiên thuộc code của bạn**. Nơi nổ chưa chắc là nơi gây lỗi: giá trị xấu có thể tới từ người gọi.

## Log hay debugger

**Debugger** dừng chương trình và cho xem biến tại chỗ. Go có Delve. Hợp khi bạn chạy lại được trên máy mình.

**Log** ghi lại chuyện đã xảy ra. Hợp với server thật, lỗi hiếm, hay lỗi về thời điểm, vì dừng chương trình làm thời điểm khác đi. Một dòng log có ích ghi giá trị cụ thể và ID của request, không chỉ "vào hàm rồi".

```bash title="Chạy đúng một test, hiện chi tiết"
go test -run TestSplit -v -count=1 ./...
```

`-run` nhận biểu thức khớp tên test. `-count=1` buộc chạy lại thay vì lấy kết quả đã lưu.

## Chia đôi: git bisect

Biết một commit đúng và một commit sai, `git bisect` checkout commit ở giữa. Bạn thử, báo `good` hay `bad`, nó loại một nửa. 40 commit cần cỡ 6 lần.

```bash title="Phiên bisect bằng tay"
git bisect start
git bisect bad
git bisect good v1.2.0
git bisect reset
```

Sau lệnh `good`, git đưa bạn tới commit giữa. Lặp `good` / `bad` tới khi nó nêu commit đầu tiên bị lỗi. `git bisect reset` đưa bạn về chỗ cũ. Cất việc đang dở trước khi bắt đầu.

`git bisect run <lệnh>` làm tự động theo mã thoát: `0` là tốt, `1` đến `127` là xấu, riêng `125` là "không thử được, bỏ qua", ví dụ commit không build nổi.

Cùng ý chia đôi dùng được cho dữ liệu: một file 1.000 dòng làm hỏng việc nhập, thử từng nửa.

:::scene git-graph {"mode":"bisect"}
Bấm Một nhịp và đếm số lần thử để tìm ra commit gây lỗi.
:::

## Sửa gốc và test chống tái phát

Triệu chứng: "tổng các phần thiếu 1 đồng". Che triệu chứng: cộng 1 đồng vào người đầu. Sửa gốc: hiểu rằng phép chia nguyên bỏ phần dư, rồi chia **toàn bộ** phần dư theo một luật rõ ràng.

Viết test **trước khi sửa** và thấy nó đỏ. Test chưa bao giờ đỏ không chứng minh được gì. Sửa, thấy nó xanh, giữ nó lại trong CI.

:::key
Chưa tái hiện được thì chưa sửa được. Một thay đổi mỗi lần, và bản sửa phải làm một test chuyển từ đỏ sang xanh.
:::

# lam-theo

## Thu nhỏ đầu vào bằng code

Danh sách 200 lượt đặt làm hàm báo cáo sai. Lượt nào thật sự cần?

:::walk go shrink.go
func Shrink(in []int, fails func([]int) bool) []int {
	for i := 0; i < len(in); {
		smaller := append(slices.Clone(in[:i]), in[i+1:]...)
		if fails(smaller) {
			in = smaller
		} else {
			i++
		}
	}
	return in
}
---
1 | `fails` là câu hỏi "đầu vào này còn gây lỗi không?". Hàm được truyền vào như một giá trị.
3 | Bản sao **bỏ phần tử thứ i**. `Clone` để không ghi đè mảng gốc.
4-5 | Vẫn lỗi: phần tử đó không liên quan, bỏ luôn.
6-7 | Hết lỗi: nó cần thiết, giữ lại và xét cái tiếp theo.
:::

Kết quả thường còn một hai phần tử, và nhìn vào đó là thấy giả thuyết.

## Test chống tái phát

:::parsons go
prompt: Lỗi cũ: hai lượt đặt nối đuôi nhau bị báo trùng. Xếp lại test giữ cho nó không quay lại.
func TestTouchingSlots(t *testing.T) {
	a, b := Slot{600, 660}, Slot{660, 720}
	got := Overlaps(a, b)
	if got {
		t.Errorf("Overlaps(%v, %v) = true, want false", a, b)
	}
}
:::

Thông báo lỗi nêu đầu vào, kết quả nhận được và kết quả mong đợi. Người đọc CI biết ngay chuyện gì xảy ra.

:::monsport harness/boundaries.test.mjs
MONSPORT dùng công cụ kiểm luật `import`. File cấu hình ghi lại một bẫy: với một phiên bản TypeScript không được hỗ trợ, công cụ tìm thấy 0 module và **cho qua mọi thứ**. Kiểm tra xanh mà không kiểm gì. Test này khóa lại chuyện đó bằng các file cố tình vi phạm:

```js
test('allowed imports pass', () => {
  expect(violatedRules('good')).toEqual([]);
});
```

Test bên cạnh nó đòi thư mục `bad` phải làm **từng luật** báo lỗi. Công cụ im lặng thì test đỏ.
:::

:::pitfall Sửa được mà không biết vì sao
Thêm `if x == nil { return }` làm hết panic, nhưng câu hỏi "vì sao `x` nil" còn nguyên. Lỗi sẽ quay lại dưới dạng khác, khó thấy hơn.
:::

:::pitfall Test viết theo kết quả đang có
Chép giá trị hàm đang trả vào `want` là đóng khung cả lỗi. Tính giá trị mong đợi từ yêu cầu.
:::

## Khi nào không cần đủ vòng

Lỗi chính tả hay một thông báo trình biên dịch chỉ thẳng dòng thì sửa luôn. Sự cố đang làm khách không đặt được sân thì **khôi phục trước** (quay về bản cũ), rồi mới điều tra theo vòng này. Bisect vô ích khi lỗi đến từ dữ liệu hay cấu hình, không nằm trong commit.
