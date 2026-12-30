# doan

## Test xanh hết, khách vẫn mất tiền

Bạn nhờ trợ lý AI: "thêm hoàn tiền khi hủy sân". Nó trả về 300 dòng ở 9 file, kèm câu "mọi test đều qua". Bạn lướt, thấy gọn gàng, merge.

Tuần sau, người hủy sát giờ chơi vẫn được hoàn đủ. Trong diff có một test cũ bị sửa giá trị mong đợi, và bạn đã không đọc tới (câu chuyện ví dụ).

:::predict
q: Việc nào giúp **nhiều nhất** để tránh chuyện này?
- Viết yêu cầu dài hơn, thêm câu "hãy cẩn thận, đừng làm sai"
* Viết trước vài ví dụ đầu vào và kết quả đúng, chạy được thành test
- Nhờ trợ lý tự xem lại code của nó rồi nói có ổn không
why: Ví dụ cụ thể biến "đúng" thành thứ máy kiểm được, và do **bạn** quyết định. Lời nhắc chung chung không kiểm được gì, còn lời tự nhận xét không phải bằng chứng.
:::

Nhận thay đổi theo bước nhỏ thì bỏ một bước sai rất rẻ.

:::sim git-graph
Ở chế độ "Đồ thị commit": bấm "Tạo branch", "Switch feature", rồi "Commit" ba lần, coi mỗi commit là một bước đã review. Bấm "Reset --hard HEAD~1" để bỏ bước cuối, tìm commit "mồ côi", rồi "Reset về HEAD@{1}". Sim không có file: ở git thật, `reset --hard` còn **xóa mọi sửa đổi chưa commit** và reflog không cứu được chúng.
:::

# hieu

## Bạn vẫn là người chịu trách nhiệm

Trợ lý viết code đoán ra đoạn code hợp lý từ ngữ cảnh nó thấy. Hợp lý chưa phải là đúng. Tài liệu của GitHub về Copilot ghi rằng code sinh ra có thể trông hợp lệ mà sai, có thể không an toàn, và cần được review và test.

## Đặc tả và test trước

Trước khi nhờ, viết **tiêu chí nghiệm thu** (acceptance criteria): câu trả lời được đúng hay sai.

```text title="Tiêu chí hoàn tiền (ví dụ)"
AC-1: hủy trước giờ chơi từ 24 giờ: hoàn 100%.
AC-2: từ 2 giờ tới dưới 24 giờ: hoàn 50%.
AC-3: dưới 2 giờ: không hoàn.
AC-4: chủ sân hủy: luôn hoàn 100%.
```

Số `24` và `2` là **biên**: chỗ code hay sai nhất, nên test đúng tại đó. Viết test, thấy đỏ, rồi mới để trợ lý làm cho xanh. Và dặn rõ: không được sửa test.

:::scene llm-agent {"mode": "code"}
Ở "Thử thay đổi", chạy vòng agent hai lần, có và không có ca phải bị từ chối, rồi đọc câu báo cuối.
:::

## Diff nhỏ

**Diff** là phần khác nhau giữa trước và sau. Diff 40 dòng bạn đọc kỹ được. Diff 900 dòng bạn chỉ lướt. Chia việc thành bước, mỗi bước một commit, chạy kiểm tra giữa các bước. Nói rõ file nào được sửa.

## File ngữ cảnh

Trợ lý không biết quy ước của dự án nếu không ai viết ra. `AGENTS.md` là định dạng mở, một file Markdown ở gốc repo cho agent: lệnh build và test, quy ước code, lưu ý bảo mật, quy tắc commit. Thư mục con có thể có file riêng, file gần nhất được ưu tiên.

Giữ nó ngắn và đúng. Quy tắc nào **bắt buộc** thì biến thành test hay lint, vì chữ trong file chỉ là lời nhắc.

## Review code sinh ra

Đọc diff như code của người lạ. Các lỗi đáng tìm:

| Lỗi | Dấu hiệu |
|---|---|
| Bịa API hay gói | tên nghe hợp lý, tài liệu chính thức không có |
| Sai ở biên | `<` thay vì `<=`, danh sách rỗng, múi giờ |
| Nuốt lỗi | `_ = err`, `catch` rỗng, trả giá trị mặc định |
| Làm yếu kiểm tra | sửa giá trị mong đợi, thêm `t.Skip`, tắt lint |
| Lan phạm vi | file không liên quan bị đổi, thêm thư viện mới |
| Thiếu kiểm quyền | đổi dữ liệu theo ID mà không hỏi của ai |
| Bí mật trong code | mật khẩu, token viết thẳng |

Với gói mới, kiểm đúng tên, đúng chủ, rồi mới cài. Với câu "đã test", tự chạy lại và xem output.

## Học hay thuê làm

Một nghiên cứu thử nghiệm ngẫu nhiên (Shen và Tamkin, 2026) cho lập trình viên học một thư viện mới, nhóm có AI và nhóm không. Nhóm dùng AI kém hơn về hiểu khái niệm, đọc code và debug, còn thời gian trung bình không nhanh hơn đáng kể. Những người vẫn chủ động suy nghĩ khi dùng AI thì giữ được việc học. Đó là một nghiên cứu trên một loại việc, không phải luật chung.

Khi đang **học**: tự thử trước, nhờ giải thích thay vì nhờ viết, hỏi "vì sao không làm cách kia", rồi đóng cửa sổ và viết lại.

## Bí mật và bản quyền

- Đừng dán khóa, token, mật khẩu hay dữ liệu khách hàng vào công cụ. Kiểm chính sách công ty và điều khoản công cụ: dữ liệu được gửi đi đâu, giữ bao lâu.
- Lỡ lộ một bí mật thì **đổi nó ngay**. Xóa tin nhắn hay commit là chưa đủ.
- Push protection của GitHub chặn nhiều loại bí mật lúc push. Nó là lưới đỡ, không bắt được hết.
- Code công khai **không có giấy phép** mặc định vẫn thuộc độc quyền tác giả. Code sinh ra có thể trùng code công khai: đoạn dài và lạ thì tìm nguồn, kiểm giấy phép.

Đây không phải tư vấn pháp lý. Luật về code do AI sinh đang thay đổi: hỏi người phụ trách khi việc quan trọng.

:::key
Bạn quyết định "đúng" là gì bằng test, đọc hết diff, và không merge thứ mình không giải thích được.
:::

# lam-theo

## Một đoạn đáng nghi, sau khi sửa

"Sân còn trống không?" Bản nháp thường gặp so `<=` và bỏ qua lượt đã hủy. Bản đã review:

:::walk go free.go
func IsFree(bookings []Booking, start, end int) bool {
	if end <= start {
		return false
	}
	for _, b := range bookings {
		if b.Cancelled {
			continue
		}
		if start < b.End && b.Start < end {
			return false
		}
	}
	return true
}
---
2-4 | Khoảng ngược hay rỗng không phải là "trống". Bản nháp hay quên.
6-8 | Lượt đã hủy không chiếm sân. Đây là luật nghiệp vụ, model không tự biết.
9 | Dấu `<` hai phía: lượt nối đuôi nhau không tính là trùng.
:::

## Test theo bảng

:::parsons go
prompt: Xếp vòng chạy các ca kiểm theo tiêu chí.
for _, c := range cases {
	t.Run(c.name, func(t *testing.T) {
		got := Refund(c.price, c.hours, c.byOwner)
		if got != c.want {
			t.Errorf("got %d, want %d", got, c.want)
		}
	})
}
:::

Đặt tên ca theo tiêu chí (`AC-2 đúng 2 giờ`). Đọc kết quả là biết luật nào vỡ.

:::monsport AGENTS.md
MONSPORT được viết cùng coding agent, và file ngữ cảnh ở gốc repo đặt luật kiểm được:

```md
- Start each test name with its criterion label, for example `AC-1: ...`.
```

Các luật như cấm `any` được ghi là `(check)`: có test trong `harness/` làm chúng đỏ khi vi phạm, không chỉ trông vào việc agent nhớ.
:::

:::pitfall Để trợ lý sửa cho tới khi xanh
Không nói gì thêm, cách nhanh nhất để xanh có thể là sửa test. Xem diff của **file test** trước tiên.
:::

:::pitfall Cho agent chạy lệnh mà không xem
Lệnh xóa file, đẩy code hay đụng database thật cần bạn đọc trước. Chạy agent ở nơi không có khóa của hệ thống thật.
:::

## Khi nào làm ít hơn

Script dùng một lần trên dữ liệu giả thì không cần bộ tiêu chí. Đổi tên một biến thì công cụ của editor chắc chắn hơn AI. Việc bạn chưa hiểu đủ để viết nổi một ví dụ đúng thì chưa nên giao: hỏi để hiểu trước.
