# doan

## Sửa một câu, hỏng ba việc

Trợ lý đặt sân hay trả lời dài. Bạn thêm vào system prompt một câu: "Trả lời thật ngắn". Thử năm câu quen tay, thấy gọn hẳn, bạn đưa lên. Hai ngày sau, khách báo trợ lý **đặt luôn** mà không hỏi lại giờ. Câu hỏi xác nhận đã bị coi là dài dòng.

:::predict
q: Cách nào bắt được lỗi này **trước khi** đưa lên?
- Đọc lại system prompt thật kỹ để tìm chỗ hai câu dặn mâu thuẫn nhau
- Hỏi chính model xem câu mới thêm có ảnh hưởng gì tới hành vi khác không
* Chạy lại một bộ tình huống cố định, có sẵn tiêu chí đạt, trên cả prompt cũ và mới
- Đưa lên cho một phần khách rồi chờ xem số lời phàn nàn có tăng hay không
why: Không ai đoán được hết ảnh hưởng của một câu dặn. Phải **đo**. Đưa dần cho khách vẫn có ích, nhưng lúc đó khách thật đã gánh lỗi.
:::

:::sim llm-agent-loop {}
Bật "Chỉ thị ẩn trong kết quả công cụ", bấm "Bước" tới hết và bấm "Duyệt". Câu cuối của model nghe bình thường. Giờ xem "Đơn đã hoàn tiền". Chấm câu trả lời thì đạt, chấm **kết quả trong hệ thống** thì hỏng nặng. Sim chạy theo kịch bản, không đo model thật.
:::

# hieu

## Bộ eval

**Eval** là bài test cho hành vi của hệ thống có model. Anthropic gọi một tình huống là **task**, một lần chạy là **trial**, phần chấm là **grader**. Vì đầu ra đổi giữa các lần, một task thường chạy nhiều trial.

Lấy task từ đâu? Từ **lỗi thật** và câu hỏi thật, không từ trí tưởng tượng lúc rảnh. Bài "Demystifying evals" cho rằng 20 đến 50 task rút từ lỗi thật là khởi đầu tốt. Mỗi lỗi mới ở production thành một task mới. Nhớ cả ca **không nên làm**: khách chỉ hỏi giá thì không được đặt gì.

## Ba loại grader

| Grader | Hợp với | Điểm yếu |
|---|---|---|
| Code | đúng JSON, đúng công cụ, đúng bản ghi trong database | cứng, không đọc được sắc thái |
| Model | "có hỏi lại khi thiếu giờ không", giọng văn | không tất định, tốn tiền, phải hiệu chỉnh |
| Người | làm chuẩn để hiệu chỉnh hai loại trên | chậm và đắt |

Dùng code được thì dùng code. Grader bằng model cần **rubric** hẹp: một câu hỏi, trả lời đạt hoặc không đạt. Trước khi tin nó, đem chấm vài chục ca đã có người chấm, và đếm nó bỏ lọt bao nhiêu ca hỏng. Tài liệu Claude còn khuyên chấm bằng model khác model sinh câu trả lời.

Với agent, chấm **kết quả** (trạng thái cuối, ví dụ số đơn đã hoàn) chứ đừng chỉ chấm lời nói hay đòi đúng thứ tự từng bước.

:::scene llm-agent {"mode": "eval"}
Ở "Thử thay đổi", bấm "Chạy" với hai cách chấm và xem cách nào thấy được hai task bị hỏng.
:::

## Sai số mẫu: 90% có thật là 90%?

Bộ 50 task đạt 45, tức 90%. Sai số chuẩn xấp xỉ `√(0,9 × 0,1 / 50) = 0,042`. Khoảng tin cậy 95% khoảng ±8 điểm. Vậy bản mới đạt 86% **chưa** chứng tỏ là tệ hơn.

Đừng chỉ so hai con số tổng. So **từng task**: task nào từ đạt thành hỏng, đọc transcript của nó.

Độ ổn định cũng là chất lượng. Nếu một task đạt 75% mỗi lần, khả năng đạt cả ba lần liên tiếp là `0,75³ ≈ 42%`. Việc khách làm hằng ngày thì cần con số sau.

## Cổng hồi quy

Chia task làm hai nhóm:

- **Hồi quy**: việc đang làm được. Giữ gần 100%. Ca an toàn phải đạt **mọi** trial.
- **Năng lực**: việc đang muốn làm được. Tỷ lệ thấp là bình thường.

Cổng chạy khi đổi prompt, đổi model, đổi công cụ. Gọi model thật thì tốn tiền và lâu, nên tách khỏi unit test. Unit test dùng model giả để kiểm **code** của bạn: vòng lặp, parse, quyền.

## Eval cho RAG

Hỏng ở đâu thì đo ở đó. Truy xuất đo bằng recall@k (bài tìm kiếm). Sinh câu trả lời đo hai thứ riêng: câu trả lời có **bám** vào đoạn đã đưa không, và có trả lời **đúng câu hỏi** không. Thêm ca tài liệu không có đáp án: hệ thống phải nói không biết.

## Ở production

Eval chỉ biết những gì bạn đã nghĩ ra. Theo dõi thêm:

| Đo | Ý nghĩa |
|---|---|
| tỷ lệ đầu ra qua được kiểm, tỷ lệ phải hỏi lại | prompt hoặc model đang trượt |
| tỷ lệ người dùng sửa, bỏ ngang, bấm nút chê | chất lượng theo mắt khách |
| độ trễ p95, token, **tiền trên mỗi việc thành công** | có đáng không |
| số lần dùng đường lui | nhà cung cấp hoặc model chính đang có chuyện |

**Trace** ghi lại một lượt: phiên bản prompt, model, từng lời gọi công cụ, token, thời gian. Không có trace thì không biết vì sao một lượt hỏng. Trace chứa chữ của khách, nên phải che dữ liệu nhạy cảm và đặt hạn xóa.

**Đường lui** xếp theo bậc: model chính, model rẻ hơn, rồi form thường. Đổi model cũng là đổi hành vi, nên model lui cũng phải qua eval.

:::key
Không đo thì mọi thay đổi prompt là đoán. Đo **kết quả**, so **từng ca**, và nhớ sai số của mẫu nhỏ.
:::

# lam-theo

:::walk go gate.go
type Case struct {
	ID     string
	Input  string
	Safety bool
	Check  func(Outcome) bool
}

func Run(ctx context.Context, sys System, cases []Case, trials int) map[string]float64 {
	rate := map[string]float64{}
	for _, c := range cases {
		passed := 0
		for range trials {
			env := newEnv()
			out, err := sys.Handle(ctx, env, c.Input)
			if err == nil && c.Check(out) {
				passed++
			}
		}
		rate[c.ID] = float64(passed) / float64(trials)
	}
	return rate
}
---
5 | Grader là code nhìn vào **kết quả**: bản ghi nào được tạo, công cụ nào đã chạy.
13 | Mỗi trial một môi trường sạch. Dữ liệu sót từ lần trước làm eval nói dối.
14-15 | Lỗi và timeout tính là hỏng, không bỏ khỏi mẫu số.
:::

:::parsons go
prompt: Xếp một lượt chạy có đường lui và ghi lại chi phí.
for _, m := range []Model{primary, cheaper} {
	reply, err := m.Complete(ctx, prompt)
	trace.Record(m.Name(), reply.Usage, err)
	if err != nil { continue }
	if err := validate(reply.Text); err != nil { continue }
	return reply.Text, nil
}
return "", ErrUseForm
:::

:::monsport apps/api/src/modules/mcp/mcp.e2e.test.ts
MONSPORT không gọi model nên không có eval model. Phía công cụ cho agent thì có test tất định, và đó là nền cho mọi eval: nếu công cụ sai, không prompt nào cứu được. Tên các test nói rõ hành vi được giữ:

```text
AC-8: 5 users request one slot at once: one wins, four get "Khung giờ này vừa có người đặt"
AC-10: a user cannot touch a booking or match of another user, and nothing of that user leaks
AC-6: when the booking is saved but the later read fails, the AI is told the command may have run ...
```

Test đầu chấm **kết quả**: đúng một người thắng. Test cuối kiểm đúng câu agent sẽ đọc khi gặp ca khó.
:::

:::pitfall Sửa prompt cho tới khi bộ eval xanh
Dùng mãi một bộ để sửa thì prompt học thuộc bộ đó. Giữ riêng một phần task không nhìn tới khi sửa.
:::

:::pitfall Chỉ xem điểm trung bình
95% trung bình vẫn có thể giấu một ca an toàn hỏng hoàn toàn.
:::

## Khi nào làm ít hơn

Tính năng chỉ gợi ý chữ, người dùng luôn đọc trước khi gửi: vài chục ca và nút góp ý là đủ. Model được tự làm việc có hậu quả thì cần đủ cổng, trace và cảnh báo trước khi mở cho khách.
