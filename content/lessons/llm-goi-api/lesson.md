# doan

## "Đặt giúp tôi sân 2 tối mai" thành một đơn sai

Bạn thêm ô chat vào app đặt sân. Backend gửi câu của khách cho một model ngôn ngữ, nhờ trả JSON gồm sân, ngày, giờ. Rồi đem JSON đó đi đặt.

Demo chạy ngon. Tuần đầu, một khách gõ một đoạn dài kể lịch của cả đội. Server nhận về:

```json title="Câu trả lời bị cắt (ví dụ)"
{"courtId": 2, "date": "2026-12-26", "hour": 1
```

Code cũ thấy JSON hỏng, bèn "vá" bằng cách thêm dấu `}`. Đơn được đặt lúc **1 giờ sáng**. Khách muốn 19 giờ.

:::predict
q: HTTP trả 200. Dấu hiệu nào cho biết đoạn JSON này không được dùng?
- Thời gian trả lời dài hơn mức trung bình của endpoint
- Số token đầu vào lớn hơn những request khác trong ngày
* Trường `stop_reason` trong response nói model dừng vì hết `max_tokens`
- Không có dấu hiệu nào, phải đoán từ nội dung của đoạn chữ
why: Với API của model, **200 chỉ nghĩa là request được xử lý**. Vì sao model dừng nằm trong một trường riêng. Dừng vì hết giới hạn thì đoạn chữ là dở dang, dù nhìn gần giống đủ.
:::

Trước khi sửa, hãy xem một lượt trò chuyện tốn những gì.

:::sim llm-agent-loop {}
Bấm "Bước" nhiều lần và nhìn "Lần gọi model", "Token vào / ra" và "Tiền (giá ví dụ)". Khi vòng dừng chờ, bấm "Duyệt". Sim không mô phỏng stream hay sampling: nó cho thấy mỗi lần gọi đều gửi lại cả lịch sử.
:::

# hieu

## Token và context window

Model không đọc chữ cái hay từ. Nó đọc **token**: mảnh chữ, có khi là cả từ, có khi là vài ký tự. Cùng một ý, tiếng Việt và tiếng Anh có số token khác nhau. Đừng đoán bằng số chữ: hãy đọc trường `usage`, hoặc gọi API đếm token trước khi gửi.

**Context window** là tổng số token model nhìn được trong một lần gọi, gồm cả câu trả lời. System prompt, mọi tin nhắn cũ, định nghĩa công cụ và đầu ra đều tính vào. Theo tài liệu Claude ngày 2026-12-25, nhiều model có cửa sổ 1 triệu token, có model chỉ 200.000. Cửa sổ lớn không có nghĩa nên nhét đầy: càng dài, model càng dễ bỏ sót.

API không nhớ gì giữa hai lần gọi. Muốn model "nhớ", bạn gửi lại lịch sử. Vì vậy hội thoại 20 lượt đắt hơn nhiều so với 20 câu hỏi lẻ.

## Sampling: vì sao hai lần hỏi ra hai câu

Ở mỗi bước, model tính xác suất cho từng token tiếp theo rồi **bốc** một token. **Temperature** chỉnh độ liều: thấp thì gần như luôn chọn token đứng đầu, cao thì chọn đa dạng hơn. Vì vậy cùng một prompt có thể cho câu trả lời khác nhau.

Temperature thấp cũng không hứa hai lần giống hệt. Và không phải API nào còn cho chỉnh: Claude API phiên bản `2026-10-21` trả lỗi 400 nếu gửi `temperature`, `top_p` hay `top_k`. Hãy thiết kế để hệ thống **đúng dù câu chữ đổi**.

## Các phần của một prompt

| Phần | Chứa gì | Ai viết |
|---|---|---|
| system | vai trò, luật, định dạng | bạn |
| tools | công cụ model được đề nghị gọi (bài sau) | bạn |
| messages | hội thoại, tài liệu, câu khách gõ | khách và hệ thống |

Đặt phần cố định lên trước, phần đổi theo request xuống cuối. Lý do nằm ở mục cache bên dưới. Phần khách gõ là **dữ liệu không tin được**, bài bảo mật LLM nói kỹ.

## Streaming qua SSE

Một câu dài có thể mất chục giây. **Streaming** gửi từng mảnh ngay khi có, qua **SSE** (Server-Sent Events): một response HTTP để mở, ghi dần từng sự kiện dạng chữ. Với Claude, thứ tự là:

```text title="Luồng sự kiện (rút gọn)"
message_start          usage.input_tokens
content_block_start
content_block_delta    text_delta: "Sân 2 "
content_block_delta    text_delta: "còn trống."
content_block_stop
message_delta          stop_reason, usage.output_tokens (cộng dồn)
message_stop
```

Ba điều dễ sai. Một: lỗi có thể đến **sau** status 200, dưới dạng sự kiện `error`, ví dụ `overloaded_error`. Hai: kết nối đứt trước `message_stop` thì câu trả lời **chưa đủ**, dù đã đọc được nhiều chữ. Ba: có thể có `ping` và loại sự kiện mới, code phải bỏ qua loại lạ.

## stop_reason: đọc trước khi dùng

| `stop_reason` | Nghĩa | Làm gì |
|---|---|---|
| `end_turn` | model nói xong | dùng được |
| `max_tokens` | đụng trần đầu ra | coi là bị cắt |
| `tool_use` | đề nghị gọi công cụ | bài sau |
| `refusal` | model từ chối | báo người dùng, đừng parse |
| `model_context_window_exceeded` | đầy cửa sổ | coi là bị cắt |

Còn vài giá trị nữa, và danh sách có thể dài thêm. Viết nhánh `default` là **không dùng**, đừng viết nhánh `default` là thành công.

:::scene llm-agent {"mode": "call"}
Ở "Thử thay đổi", gửi một lượt khi câu trả lời bị cắt, rồi bật "Kiểm stop_reason" và xem đơn đặt khác đi thế nào.
:::

## Đầu ra có cấu trúc

Xin "hãy trả JSON" trong prompt thì đôi khi nhận thêm lời chào hoặc thiếu trường. Nhiều API cho gửi kèm **JSON Schema**. Với Claude, đó là `output_config.format`, loại `json_schema`, và model được ép sinh đúng hình dạng đó.

Schema lo **hình dạng**, không lo **đúng sai**. `courtId: 99` vẫn là số nguyên hợp lệ. Giới hạn độ dài chuỗi không được API ép. Và khi bị cắt hoặc bị từ chối, đầu ra có thể không khớp schema. Vì vậy luôn có ba lớp:

1. Kiểm `stop_reason`.
2. Parse chặt: trường lạ là lỗi.
3. Kiểm nghiệp vụ: sân có thật, giờ mở cửa, ngày không ở quá khứ.

Sai ở lớp 2 hoặc 3 thì có thể hỏi lại **một lần**, kèm thông báo lỗi. Sau đó chuyển sang form thường.

## Timeout và retry

Lời gọi model chậm và thất thường, nên áp đủ luật của bài timeout và retry. Thêm mấy điểm riêng:

- 429 là bạn vượt hạn mức, 529 là nhà cung cấp đang quá tải. Đọc header `retry-after` nếu có.
- 400 và 401 gửi lại vẫn hỏng.
- SDK chính thức tự retry mặc định 2 lần. Bạn bọc thêm 3 lần là thành tối đa 9 lượt gọi.
- Retry một lời gọi **đã sinh ra chữ** nghĩa là trả tiền lần nữa.

## Chi phí và cache

Giá tính theo token, đầu ra thường đắt hơn đầu vào nhiều lần. Ví dụ giá 3 USD mỗi triệu token vào, 15 USD mỗi triệu token ra (giá ví dụ). Một lượt gửi 2.000 token và nhận 300:

```text title="Tiền một lượt"
2.000 × 3 / 1.000.000  = 0,0060
  300 × 15 / 1.000.000 = 0,0045
tổng                     0,0105 USD  ->  10.000 lượt/ngày = 105 USD
```

**Prompt caching** cho dùng lại phần đầu prompt giống hệt nhau, theo thứ tự `tools`, `system`, `messages`. Với Claude, ghi cache 5 phút tốn 1,25 lần giá vào. Đọc lại tốn 0,1 lần, vài model còn thấp hơn. Phần đầu ngắn quá mức tối thiểu thì không được cache, và API **không báo lỗi**. Chỉ một ký tự đổi ở đầu, ví dụ giờ hiện tại trong system prompt, là trượt cache. Kiểm bằng `cache_read_input_tokens`.

:::key
Model là một dependency **chậm, tốn tiền và không chắc chắn**. Kiểm lý do dừng, kiểm hình dạng, kiểm nghiệp vụ, rồi mới tin.
:::

# lam-theo

## Chuyển stream tới trình duyệt

Khóa API nằm ở backend, nên trình duyệt không gọi thẳng model. Backend đọc stream rồi chuyển tiếp.

:::walk go ask.go
func (h *Handler) Ask(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	rc := http.NewResponseController(w)
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")

	usage, err := h.model.Stream(ctx, r.FormValue("q"), func(delta string) error {
		data, _ := json.Marshal(map[string]string{"text": delta})
		if _, err := fmt.Fprintf(w, "data: %s\n\n", data); err != nil {
			return err
		}
		return rc.Flush()
	})
	h.meter.Add(usage)
	if err != nil {
		fmt.Fprint(w, "event: error\ndata: {}\n\n")
		return
	}
	fmt.Fprint(w, "event: done\ndata: {}\n\n")
}
---
2-3 | `r.Context()` bị hủy khi khách đóng tab. Hủy xuống tới model để thôi sinh chữ.
8 | `h.model` là **interface**. Test cắm model giả, không mạng, không khóa.
9-13 | Mã hóa JSON để chữ có xuống dòng không phá khung SSE. `Flush` đẩy đi ngay, không nằm chờ trong bộ đệm.
15 | Ghi nhận token **cả khi lỗi**: phần đã sinh vẫn có thể bị tính tiền.
16-20 | Status 200 đã gửi rồi, nên lỗi và kết thúc đều phải là sự kiện. Trình duyệt không thấy `done` thì coi là chưa đủ.
:::

:::parsons go
prompt: Xếp các bước xử lý một câu trả lời có cấu trúc.
reply, err := model.Complete(ctx, msgs)
if err != nil { return classify(err) }
if reply.StopReason != "end_turn" { return ErrNotUsable }
b, err := decodeStrict(reply.Text)
if err != nil { return askAgain(err) }
if err := b.Validate(courts, today); err != nil { return askAgain(err) }
return book(ctx, b)
:::

:::monsport apps/api/src/modules/mcp/mcp.service.ts
MONSPORT **không gọi model ngôn ngữ nào** trong code. Nó đi chiều ngược lại: mở công cụ cho AI agent bên ngoài gọi vào (bài sau). Nguyên tắc "đừng tin hình dạng" vẫn thấy ở đó. Kết quả mỗi công cụ được kiểm theo schema đầu ra trước khi trả đi:

```ts
const out = def.output.parse(await def.run(args));
return { content: [{ type: 'text' as const, text: JSON.stringify(out) }], structuredContent: out as Record<string, unknown> };
```

Nếu service trả dữ liệu sai dạng, `parse` ném lỗi và agent nhận một lỗi chung, không nhận dữ liệu lạ.
:::

:::pitfall Vá JSON bị cắt
Thêm ngoặc cho đủ sẽ cho ra JSON hợp lệ mang giá trị sai. Bị cắt thì bỏ, tăng `max_tokens` hoặc yêu cầu trả ngắn hơn.
:::

:::pitfall Đặt khóa API trong app
Mọi thứ trong app di động hay web đều lấy ra được. Khóa chỉ nằm ở server, và endpoint của bạn phải có đăng nhập cùng hạn mức.
:::

## Khi nào không cần model

Khách chọn sân, ngày, giờ bằng ba nút thì nhanh hơn, rẻ hơn và không bao giờ đoán sai. Việc có luật rõ như đọc số điện thoại hay tính giá thì viết code. Model đáng dùng khi đầu vào là ngôn ngữ tự do, và khi sai thì người dùng **thấy và sửa được** trước khi có hậu quả.
