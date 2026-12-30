# doan

## Deploy đúng lúc job đang ở bước ba

Chuyện giả định, số là ví dụ. Một đội đặt sân cho giải đấu. App chạy một job bốn bước:

1. Giữ 3 sân.
2. Thu 900.000đ.
3. Xin mã cửa từ nhà cung cấp khóa điện tử, tính phí mỗi mã.
4. Gửi mã cho đội trưởng.

Bạn deploy bản mới đúng lúc job đang ở bước 3. Process tắt. Hàng đợi thấy job chưa **ack** (chưa báo xong) nên giao lại. Job chạy từ dòng đầu. Đội trưởng bị thu 900.000đ lần thứ hai.

:::predict
q: Job được giao lại. Thứ gì đã mất khiến nó thu tiền lần nữa?
- Tin nhắn trong hàng đợi, vì deploy xóa hàng đợi
- Transaction của bước 2, vì deploy rollback nó
* Kết quả các bước đã xong, vì chúng chỉ nằm trong bộ nhớ của process
- Idempotency key của hàng đợi, vì hàng đợi không có key
why: Hàng đợi giao lại **tin nhắn**, không giao lại **tiến độ**. Biến `chargeID` nằm trong RAM của process đã tắt. Process mới không có cách nào biết bước 2 đã xong.
:::

Mỗi bước đều có cùng một khe: **làm** ở bên ngoài, rồi mới **ghi lại** là đã làm. Hãy nhìn khe đó trong mô phỏng.

:::sim outbox-crash
Chọn "Outbox + relay", điểm sập "Sau publish, trước đánh dấu", rồi bấm "Bước". Chạy khi tắt và khi bật "Consumer có inbox để bỏ message trùng".
:::

Trong mô phỏng, relay đã làm xong nhưng chưa kịp đánh dấu. Job của bạn cũng vậy ở cả bốn bước.

# hieu

## Ngừng chờ không phải là ngừng làm

Trước khi nói về crash, hãy nói về timeout. Client chờ 10 giây rồi nhận `504`. Server không biết điều đó. Nó vẫn chạy query, vẫn gửi email ở giây 36.

Nếu việc phải dừng theo, hãy truyền **deadline** (hạn chót) xuống mọi bước, và đừng bắt đầu tác dụng phụ khi không còn đủ thời gian. Nếu việc vốn dài hơn thời gian client chịu chờ, hãy trả `202` kèm mã job. Sau đó chạy nó như một quy trình bền.

## Checkpoint: ghi từng bước vào database

**Checkpoint** là một dòng ghi lại một bước của một lần chạy:

```sql title="Bảng checkpoint"
CREATE TABLE workflow_step (
  run_id TEXT, step TEXT,
  status TEXT,  -- started, done, rejected
  output TEXT,  -- ví dụ charge_id
  PRIMARY KEY (run_id, step)
);
```

`run_id` không đổi qua các lần giao lại. Job vẫn chạy từ dòng đầu, gọi là **replay** (chạy lại). Bước đã `done` trả ngay `output` đã lưu, không gọi ra ngoài.

Replay chỉ đúng khi phần điều phối là **tất định**: chạy lại thì đi đúng con đường cũ. Đừng đọc đồng hồ, sinh số ngẫu nhiên hay UUID ở phần đó. Muốn dùng, hãy sinh nó **trong một bước** để giá trị được lưu.

Key gửi đối tác cũng phải tất định, ví dụ `run-88:charge`. Một UUID mới ở mỗi lần chạy lại sẽ thu tiền lần nữa.

:::scene api-contract {"mode": "durable", "case": "none"}
So job không ghi bước với job ghi từng bước khi deploy cắt ngang.
:::

## Khe hở cuối: hỏi trước khi gửi lại

Ghi `started` **trước** khi gọi, ghi `done` **sau** khi có trả lời. Process mới thấy `started` thì biết: lời gọi có thể đã tới đối tác.

Bảng của bạn ghi **ý định**. Đối tác giữ **sự thật**. Vì vậy hãy hỏi họ bằng mã tham chiếu trước:

- Họ nói đã làm: ghi `done` bằng kết quả của họ.
- Họ đang xử lý: chờ, hỏi lại sau.
- Họ không thấy: chưa chắc là chưa làm. Request có thể còn trên đường. Chỉ gửi lại với **cùng key** mà đối tác nhận ra, hoặc sau khi request cũ chắc chắn hết hạn.
- Không hỏi được: giữ nguyên, đếm số lần, quá lâu thì gọi người trực.

## Đọc timeline lỗi: gửi lại, đối soát hay bù

Chỉ ghi kết luận khi có **bằng chứng**: dòng đã lưu, response đã lưu, hoặc câu trả lời của đối tác. Thời gian trôi qua không phải bằng chứng.

| Bạn biết gì | Làm gì |
|---|---|
| Chưa rõ, và đối tác còn giữ key | **Gửi lại** cùng key, cùng tham số |
| Chưa rõ, nhưng hỏi được trạng thái | **Đối soát**: chỉ đọc rồi sửa dòng của mình |
| Bước sau bị từ chối hẳn, bước trước đã làm | **Bù** từng bước đã làm |
| Key hết hạn và đối tác không thấy gì | **Người trực** quyết định |

`409` "đang xử lý", timeout và lỗi 5xx đều là **chưa rõ**. Đánh dấu `failed` rồi hoàn tiền lúc này dễ trả tiền hai lần.

## Bù đúng những gì đã xảy ra

Bạn đã gặp **bù** (compensation) ở bài lease và bài saga. Trong job bền, có thêm ba việc:

1. Lưu `hold_id`, `charge_id` ngay sau từng bước, để biết phải bù cái gì.
2. Ghi quyết định "bị từ chối, đang bù" **trước** khi gọi lệnh bù. Crash xong thì bù tiếp, không hỏi lại bước đã bị từ chối.
3. Mỗi lệnh bù cũng là một bước có checkpoint.

Mặc định bù theo thứ tự ngược. Hai lệnh bù độc lập thì thứ tự nào cũng được. Gửi mã cửa cho đội trưởng không thu lại được, nên đặt nó sau bước chốt đơn.

## Lần chạy theo lịch cũng là một dòng

Cron báo cáo chạy mỗi 10 phút. Máy tắt 20 phút thì hai lần chạy biến mất, không có log nào. Hãy biến mỗi lần **đến hẹn** thành một dòng `job_run(job, scheduled_for)` với ràng buộc duy nhất. Hai scheduler cùng chèn thì chỉ có một dòng.

Khi sống lại, mỗi job cần một chính sách:

- **Chạy bù hết**: báo cáo theo giờ, thiếu giờ nào cũng sai.
- **Chỉ chạy bản mới nhất**: xuất toàn bộ tồn đọng.
- **Bỏ qua**: nhắc giờ chơi của một trận đã qua.

Ràng buộc duy nhất không chặn lần 18:20 chạy đè lên lần 18:10 còn dở. Muốn vậy, thêm **partial unique index** (index duy nhất chỉ trên các dòng thỏa điều kiện): mỗi job một dòng `running`. Người chạy nhận dòng bằng lease.

## AI agent gọi hoàn tiền hai lần

Một agent hỗ trợ khách có công cụ `refund`. Cổng chậm, công cụ trả "timeout". Model đọc và **gọi lại**. Lần gọi mới có **tool-call ID** mới, nên dùng ID đó làm idempotency key là vô ích.

Runtime (code chạy agent) phải giữ danh tính, không phải model:

- Trước khi gọi, chèn dòng `tool_step` duy nhất theo `(run_id, tool, order_id)`, rồi commit.
- Đã có dòng thì trả trạng thái đã lưu, không gọi ra ngoài.
- Timeout thì đổi `pending` thành `unknown`, và nói với model đúng như vậy.
- Chỉ runtime được gửi lại, với key và tham số đã lưu.

Một cuộc trò chuyện mới có `run_id` mới. Vì vậy vẫn phải kiểm tra đơn còn được hoàn bao nhiêu, như bài sổ cái.

:::key
Ghi ý định trước khi gọi, ghi kết quả sau khi gọi. Gặp `started` thì **hỏi đối tác** trước khi làm tiếp.
:::

# lam-theo

## Một bước bền

:::walk go step.go
func (w *Worker) Step(ctx context.Context, run, name string,
	find, do func(key string) (string, error)) (string, error) {
	key := run + ":" + name
	rec, err := w.store.Load(ctx, run, name)
	if err != nil {
		return "", err
	}
	switch rec.Status {
	case "done":
		return rec.Output, nil
	case "started":
		out, err := find(key)
		if err == nil {
			return out, w.store.Done(ctx, run, name, out)
		}
		if !errors.Is(err, ErrNotFound) {
			return "", err
		}
	default:
		if err := w.store.Start(ctx, run, name); err != nil {
			return "", err
		}
	}
	out, err := do(key)
	if err != nil {
		return "", err
	}
	return out, w.store.Done(ctx, run, name, out)
}
---
3 | Key ghép từ lần chạy và tên bước, nên lần chạy lại dùng đúng key cũ.
9-10 | Bước đã xong: trả kết quả đã lưu, không gọi gì.
11-18 | Bước dở dang: hỏi đối tác. Chỉ đi tiếp khi họ trả lời là không thấy.
19-22 | Bước mới: ghi ý định **trước**, lệnh này tự commit.
24 | Gửi (lại) với cùng key. Nhánh "không thấy" chỉ an toàn khi đối tác bỏ được request trùng key.
:::

:::parsons go
prompt: Xếp các bước của công cụ hoàn tiền trong một AI agent.
nhận lời gọi refund(order) từ model
chèn tool_step (run, tool, order) kèm key của runtime, rồi commit
nếu dòng đã có: trả trạng thái đã lưu và dừng
gọi cổng hoàn tiền với key đã lưu
timeout: đổi pending thành unknown
báo cho model là chưa rõ, đang đối soát
job đối soát hỏi cổng theo mã tham chiếu và ghi kết luận
:::

:::monsport apps/api/src/modules/mcp/mcp.service.ts
MONSPORT cho AI đặt sân qua **MCP**, giao thức để model gọi công cụ. Công cụ `request_booking` tạo đơn, rồi đọc thêm tên sân. Nếu lần đọc này lỗi, đơn **đã** tạo rồi. Công cụ không báo "thất bại":

```ts
const MAYBE_RAN = 'Lệnh có thể đã chạy. Xem list_my_bookings trước khi thử lại';
// ...
if (error instanceof MaybeRanError) return failure(MAYBE_RAN);
```

Câu này đưa cho model đúng bước tiếp theo: hỏi trạng thái trước khi gửi lại. Công cụ ghi cũng được khai báo `idempotentHint: false`, tức gọi lại không được coi là vô hại.

Đặt sân nhiều tuần liền thì không cần checkpoint. `enterRecurringPhoneBooking` chèn mọi tuần còn trống trong **một** transaction.
:::

:::pitfall Catch rồi ghi failed
`catch (err) { status = 'failed' }` coi mọi lỗi là "chưa xảy ra". Timeout không chứng minh điều đó.
:::

:::pitfall Dặn model trong prompt là đừng gọi lại
Prompt là lời nhờ, không phải ràng buộc. Ràng buộc duy nhất trong database mới chặn được.
:::

## Khi nào không cần

- Mọi bước nằm trong một database: dùng một transaction.
- Job một bước, hoặc chạy lại vô hại như tạo lại ảnh thu nhỏ: cứ chạy lại.
- Một máy, lỡ một lần chạy không ai thiệt: crontab là đủ.

Giá phải trả là một lần ghi cho mỗi bước, bảng cần dọn, và kỷ luật giữ phần điều phối tất định. Đổi thứ tự bước khi còn lần chạy dở cũng cần cẩn thận, là chuyện của bài hẹn giờ bền.
