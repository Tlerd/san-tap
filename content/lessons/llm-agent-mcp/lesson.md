# doan

## Trợ lý hoàn tiền hai lần

Bạn cho model hai công cụ: `xem_don` và `hoan_tien`. Khách nhắn: "Sân bị ngập, hoàn tiền giúp tôi đơn 12". Model xem đơn, rồi gọi `hoan_tien`. Cổng thanh toán đã nhận lệnh, nhưng trả lời quá chậm. Vòng lặp của bạn báo lỗi cho model. Model làm đúng điều một người sẽ làm: **gọi lại**.

:::predict
q: Cổng thanh toán đã chạy lệnh đầu. Model gọi `hoan_tien(12)` lần hai. Điều gì ngăn được hoàn tiền hai lần?
- Viết trong system prompt rằng mỗi đơn chỉ được hoàn một lần
- Đặt giới hạn sáu lần gọi model cho mỗi cuộc trò chuyện
- Chọn một model mạnh hơn, ít gọi nhầm công cụ hơn
* Code của công cụ nhận ra lệnh này đã chạy và không chạy lại
why: Lời dặn và model mạnh hơn chỉ làm lỗi **hiếm đi**. Giới hạn số lần gọi chặn vòng lặp vô tận, nhưng lần gọi thứ hai vẫn nằm trong hạn. Chỉ code thực thi mới bảo đảm được.
:::

:::sim llm-agent-loop {}
Bấm "Bước" tới hết, bấm "Duyệt" khi được hỏi. Bật "Công cụ luôn lỗi" rồi chạy lại: vòng dừng ở 6 lần gọi. Tắt "Giới hạn 6 lần gọi model" và chạy lại: so "Token vào / ra" và "Tiền (giá ví dụ)". Sim chạy theo kịch bản, không có model thật.
:::

Trong sim, công cụ luôn lỗi tốn 10.440 token vào khi có giới hạn, và 85.200 khi chạy tới 20 lần. Mỗi vòng gửi lại cả lịch sử, nên tiền tăng nhanh hơn số vòng.

# hieu

## Model không chạy gì cả

**Function calling** (hay tool use) là một thỏa thuận. Bạn gửi danh sách công cụ: tên, mô tả, và JSON Schema của đầu vào. Model trả về một **yêu cầu** có cấu trúc. Code của bạn quyết định có chạy không.

```json title="Định nghĩa công cụ (Claude API)"
{
  "name": "hoan_tien",
  "description": "Hoàn tiền một đơn của người đang hỏi. Chỉ dùng khi đơn đã trả tiền.",
  "input_schema": {
    "type": "object",
    "properties": { "orderId": { "type": "integer" } },
    "required": ["orderId"]
  }
}
```

Chú ý: schema không có `userId`. Người dùng là ai do **server** biết từ phiên đăng nhập. Cho model điền `userId` là cho phép nó chọn làm thay người khác.

## Vòng lặp

1. Gửi lịch sử và danh sách công cụ.
2. Nếu `stop_reason` là `tool_use`, chạy từng khối `tool_use`.
3. Thêm câu trả lời của model vào lịch sử, nguyên vẹn.
4. Thêm một tin `user` chứa đủ `tool_result`, mỗi khối mang `tool_use_id` tương ứng.
5. Lặp. Gặp lý do dừng khác thì thoát.

Mỗi `tool_use` phải có một `tool_result`, kể cả khi công cụ lỗi. Lỗi thì đặt `is_error: true` và viết rõ nên làm gì. "Không có đơn 99" giúp model sửa, "failed" thì không.

:::scene llm-agent {"mode": "tools"}
Ở "Thử thay đổi", bấm "Chạy", duyệt khi được hỏi, rồi bật "Công cụ idempotent" và so số lần hoàn tiền.
:::

## Bốn hàng rào quanh vòng lặp

| Hàng rào | Chặn gì |
|---|---|
| Trần số lần gọi model, trần thời gian, trần tiền | vòng lặp vô tận |
| Kiểm đầu vào và **quyền** trong công cụ | model bịa mã đơn, hoặc bị xúi |
| Công cụ idempotent | gọi lại, retry, đứt mạng |
| Người duyệt trước hành động khó đảo ngược | quyết định sai nhưng hợp lệ |

**Idempotent** nghĩa là gọi nhiều lần cho kết quả như một lần. Khóa nên gắn với **ý định**, ví dụ `refund:đơn-12`, không gắn với `tool_use_id`. Lần gọi lại của model mang id mới. Bài idempotency đã dạy cách lưu khóa.

Màn duyệt phải hiện **đúng tham số** sẽ chạy, do code dựng ra. Đừng hiện lời model tả hành động. Người bị hỏi quá nhiều sẽ bấm đồng ý theo quán tính, nên chỉ hỏi ở việc đáng hỏi.

## Trạng thái nằm ở đâu

API model không nhớ. Lịch sử, việc đang chờ duyệt, lệnh đã chạy đều do bạn lưu. Người duyệt có thể trả lời sau một giờ. Vì vậy đừng giữ request HTTP chờ: lưu trạng thái vào database, trả lời "đang chờ duyệt", rồi chạy tiếp khi có quyết định.

## MCP: viết công cụ một lần, nhiều ứng dụng dùng

**Model Context Protocol (MCP)** là giao thức mở, dựa trên JSON-RPC, để ứng dụng AI dùng công cụ và dữ liệu từ bên ngoài. Bài này theo đặc tả ngày `2026-07-28`.

| Vai | Là gì | Ví dụ |
|---|---|---|
| Host | ứng dụng chứa model, giữ hội thoại, xin người dùng đồng ý | app chat trên máy bạn |
| Client | phần của host nói chuyện với đúng một server | một kết nối |
| Server | nơi cung cấp công cụ, tài nguyên, prompt | backend đặt sân |

Client hỏi `tools/list`, rồi gọi `tools/call`. Lỗi của công cụ trả về với `isError: true`, để model đọc được. Bản này bỏ bắt tay `initialize` và phiên: mỗi request tự mang phiên bản và khả năng. SDK đang dùng có thể còn theo bản cũ, nên kiểm trước khi làm.

Đặc tả dặn ba điều liên quan an toàn:

- Nên luôn có người có thể từ chối một lời gọi công cụ.
- `annotations` như `readOnlyHint` chỉ là **gợi ý**. Client phải coi là không tin được, trừ khi tin server đó.
- Qua HTTP, server phải kiểm header `Origin`, để trang web lạ không điều khiển được server.

## Workflow hay agent

**Workflow**: code định sẵn các bước, model làm vài bước trong đó. **Agent**: model tự chọn bước tiếp theo. Bài "Building effective agents" khuyên chọn cách đơn giản nhất đủ dùng, vì agent đổi tiền và độ trễ lấy sự linh hoạt.

Hoàn tiền có luật rõ: đơn của ai, đã trả chưa, lý do gì. Đó là workflow, và model chỉ cần đọc hiểu lời khách. Agent đáng dùng khi bạn **không biết trước** số bước, và mỗi bước có cách kiểm kết quả.

:::key
Quyền, giới hạn và chống chạy lặp nằm trong **code thực thi công cụ**, không nằm trong prompt.
:::

# lam-theo

:::walk go tools.go
func (r *Runner) Refund(ctx context.Context, userID int, in RefundInput) Result {
	order, err := r.orders.Get(ctx, in.OrderID)
	if err != nil || order.UserID != userID {
		return Fail("không có đơn %d của bạn", in.OrderID)
	}
	if !r.approvals.Granted(ctx, userID, "refund", order.ID, order.Amount) {
		r.approvals.Ask(ctx, userID, "refund", order.ID, order.Amount)
		return Fail("đang chờ người duyệt, đừng gọi lại")
	}
	key := fmt.Sprintf("refund:%d", order.ID)
	if err := r.gateway.Refund(ctx, key, order.Amount); err != nil {
		r.log.Error("refund", "order", order.ID, "err", err)
		return Fail("chưa rõ đã hoàn hay chưa, đã báo nhân viên")
	}
	return OK("đã hoàn %d đồng cho đơn %d", order.Amount, order.ID)
}
---
1 | `userID` đến từ phiên đăng nhập, không đến từ `in`.
3-4 | Đơn của người khác và đơn không tồn tại trả **cùng một câu**, để không dò được mã đơn.
6-8 | Duyệt gắn với đúng đơn và đúng số tiền. Số tiền đổi thì duyệt cũ hết hiệu lực.
10-11 | Khóa theo ý định. Cổng thanh toán nhận lại cùng khóa thì không trừ lần nữa (phải kiểm cổng của bạn có hỗ trợ).
12-13 | Chi tiết lỗi vào log. Model chỉ nhận câu đủ để không tự thử bừa.
:::

:::parsons go
prompt: Xếp một vòng agent có trần.
for call := 0; call < maxCalls; call++ {
	turn, err := model.Next(ctx, history)
	if err != nil { return "", err }
	history = append(history, turn.Message())
	if turn.StopReason != "tool_use" { return turn.Text, nil }
	history = append(history, runAll(ctx, userID, turn.Calls))
}
return "", ErrStepLimit
:::

:::monsport apps/api/src/modules/mcp/mcp.service.ts
MONSPORT là một **MCP server**: agent của người dùng tìm sân, gửi yêu cầu đặt, vào trận. Vài quyết định đáng học:

```ts
const add = <I, O>(name: McpToolName, def: ToolDef<I, O>) => {
  if (ctx.scope === 'READ' && def.write) return;
  this.register(server, ctx, name, def);
};
```

Token chỉ đọc **không thấy** công cụ ghi, thay vì thấy rồi bị từ chối. Vai khác `USER` không có công cụ nào. `userId` lấy từ ngữ cảnh xác thực, và công cụ gọi đúng các service mà API thường dùng, nên luật nghiệp vụ không viết hai lần. Khi đã ghi xong mà bước đọc lại hỏng, server trả câu "Lệnh có thể đã chạy. Xem list_my_bookings trước khi thử lại". `request_booking` chỉ tạo yêu cầu chờ chủ sân xác nhận, tức có người duyệt nằm sẵn trong nghiệp vụ.

`mcp.controller.ts` dựng server mới cho mỗi request, không giữ phiên, và từ chối request có header `Origin`.
:::

:::pitfall Một công cụ làm được mọi thứ
`run_sql(query)` hay `call_api(url)` biến mọi nhầm lẫn thành sự cố lớn, và không viết nổi luật quyền cho nó. Cho công cụ hẹp theo việc.
:::

:::pitfall Trả cả bản ghi cho model
Mỗi trường thừa là token trả tiền lại ở mọi vòng sau, và có thể là dữ liệu người khác. Trả đúng thứ cần.
:::

## Khi nào không dùng

Không cần agent khi một form hoặc một chuỗi bước cố định làm được. Không cần MCP khi chỉ ứng dụng của bạn gọi công cụ của chính bạn: một map tên tới hàm là đủ. MCP đáng làm khi người dùng muốn nối dịch vụ của bạn vào trợ lý **của họ**.
