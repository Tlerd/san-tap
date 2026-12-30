# doan

## File lịch mùa giải gửi ba lần

Một chủ sân nhập lịch cả mùa giải bằng file CSV 6.000 dòng. Server xử lý 20 dòng mỗi giây (số ví dụ). Cả file mất 300 giây. Cổng phía trước API (**gateway**) chỉ chờ 60 giây rồi trả `504 Gateway Timeout`.

Chủ sân thấy lỗi nên bấm gửi lại, ba lần. Gateway đã bỏ cuộc, nhưng server thì không. Ba lượt nhập cùng chạy.

:::predict
q: Nâng timeout của gateway lên 400 giây có giải quyết được không?
- Được, vì mọi request đều kịp trả kết quả trước khi bị cắt
- Được, miễn là chủ sân không đóng màn hình trong lúc chờ
* Không, vì file sẽ còn lớn hơn và mọi chặng chờ khác vẫn có thể cắt trước
- Không, vì gateway không được phép chờ lâu hơn 60 giây
why: Chờ lâu chỉ dời giới hạn. File 12.000 dòng cần 600 giây. App, proxy, mạng di động đều có lúc bỏ cuộc. Và client vẫn không biết việc đã tới đâu.
:::

Cách ra khỏi bẫy là trả lời ngay "tôi nhận rồi", rồi làm ở phía sau. Một **worker** (process chạy nền) sẽ làm việc đó. Worker cũng có thể chết. Hãy xem chuyện gì xảy ra khi worker cũ tỉnh lại.

:::sim lease-fencing {}
Để "TTL của lease (ví dụ)" là 10s và "Worker 1 dừng vì GC" là 20s. Bấm "Bước" tới hết, rồi bật "Storage kiểm tra fencing token" và chạy lại. Sơ đồ chỉ có một lần ghi, nó không vẽ các khúc và mốc của file.
:::

# hieu

## 202: nhận rồi, chưa xong

Trước khi nhận, hãy kiểm tra những thứ **rẻ**: người gọi có quyền không, file có tồn tại không, dòng tiêu đề đúng không. Sai thì trả lỗi 4xx ngay. Đúng thì tạo một **job**, là một dòng trong database ghi lại việc cần làm.

```http title="Tạo việc và hỏi tiến độ"
POST /schedule-imports
Idempotency-Key: 7f3a9c

HTTP/1.1 202 Accepted
Location: /schedule-imports/imp_81
Retry-After: 10

GET /schedule-imports/imp_81

HTTP/1.1 200 OK
{"status": "running", "rowsDone": 2000, "rowsFailed": 3}
```

`202` nghĩa là đã nhận để xử lý, **chưa** biết có thành công không. `Location` chỉ chỗ hỏi. `Retry-After` gợi ý bao lâu nữa hãy hỏi lại. RFC 9110 định nghĩa header này chủ yếu cho 503 và chuyển hướng, nên dùng với 202 là quy ước của bạn.

Lời hứa phải đứng vững: ghi job xuống database **trước** khi trả 202. Chỉ giữ trong bộ nhớ thì process restart là mất việc.

Mạng rớt thì client không biết job đã được tạo chưa. Vì vậy client gửi cùng một khóa khi thử lại, và server trả **đúng job cũ**. Cùng khóa mà nội dung khác thì từ chối. Bài idempotency đã nói kỹ phần này.

:::scene message-queue {"mode": "log", "kind": "queue"}
Bấm Một nhịp: việc vào hàng ngay, worker làm xong sau đó mới xoá khỏi queue.
:::

## Trạng thái và điểm kết thúc

| Trạng thái | Nghĩa | Kết thúc? |
|---|---|---|
| `queued` | Chờ worker | Không |
| `running` | Đang làm | Không |
| `succeeded` | Đã đọc hết file | Có |
| `failed` | Không làm tiếp được | Có |
| `cancelled` | Đã dừng theo yêu cầu | Có |

Trạng thái kết thúc không đổi nữa, nên client biết khi nào ngừng hỏi. `running` kèm số dòng đã xong để người dùng thấy việc đang nhúc nhích.

Hỏi mỗi 10 giây cho việc 300 giây là khoảng 30 lần gọi. Hỏi mỗi giây là 300 lần. Con số `Retry-After` quyết định tải của bạn.

Hủy là một hành động: `POST /schedule-imports/imp_81/cancellation`. Job còn `queued` thì hủy ngay, trả 200. Job đang chạy thì chỉ ghi lời yêu cầu, trả 202, worker dừng ở ranh giới khúc kế tiếp. Job đã kết thúc thì trả 409. Hợp đồng phải nói rõ: hủy **không** gỡ những dòng đã nhập.

Kết quả không sống mãi. Ví dụ giữ file báo lỗi 7 ngày, giữ trạng thái job 30 ngày, và ghi hạn đó vào response. AIP-151 của Google cũng cho phép xóa thao tác đã xong sau một thời gian.

## Nhập file lớn

Tách hai bước. Bước một tải file lên kho và nhận `fileId`. Bước hai tạo job với `fileId`. Tải lại một file hỏng mạng không tạo ra job nào.

Worker **đọc từng dòng** (stream), không nạp cả file vào bộ nhớ. Nó gom thành **khúc**, ví dụ 500 dòng. Mỗi khúc là một transaction ghi ba thứ cùng lúc:

1. Dữ liệu của các dòng tốt.
2. Lỗi của các dòng xấu: số dòng, cột, mã lỗi.
3. **Checkpoint**: số dòng đã xử lý xong.

Vì cả ba nằm trong một transaction, không có cảnh "đã ghi dữ liệu mà quên dời mốc". Worker chết ở dòng 2.300 thì mốc đang là 2.000. Người sau bỏ qua 2.000 dòng đầu và làm tiếp.

Checkpoint chỉ chống lặp **trong một job**. Hai file trùng nội dung vẫn tạo lịch đôi. Chặn điều đó cần khóa nghiệp vụ trong database, ví dụ ràng buộc sân và khung giờ từ bài transaction.

## Một phần dòng hỏng thì sao?

Đây là câu hỏi của hợp đồng, không phải của code. Có hai lựa chọn hợp lý:

- `skip_row`: nhập dòng tốt, báo cáo dòng xấu. `succeeded` kèm `rowsFailed: 3`.
- `reject_file`: kiểm tra hết file trước, có một dòng xấu thì không ghi gì.

Đừng để client đoán. `succeeded` nghĩa là "đã đọc tới cuối", không phải "mọi dòng đều vào".

## Worker chết, worker khác làm tiếp

Worker nhận job bằng một **lease**, khóa có hạn, và gia hạn đều đặn. Bài lease và reconcile đã giải thích. Điểm cần nhớ ở đây: câu ghi checkpoint phải kiểm tra **mình còn là chủ**. Worker cũ tỉnh dậy sẽ sửa 0 dòng, và cả transaction của nó bị hủy. Nhiều worker cùng tìm việc thì PostgreSQL có `FOR UPDATE SKIP LOCKED` để mỗi người lấy một job khác nhau.

:::key
202 là một lời hứa: việc đã được ghi xuống, có chỗ để hỏi, và sẽ kết thúc ở một trạng thái rõ ràng. Mỗi khúc ghi dữ liệu, lỗi và mốc trong **một** transaction.
:::

# lam-theo

## Một vòng worker

:::walk go import.go
func (w *Worker) Run(ctx context.Context, job Job, f io.Reader) error {
	r := csv.NewReader(f)
	r.FieldsPerRecord = -1
	chunk := Chunk{Owner: w.id, From: job.Checkpoint, To: job.Checkpoint}
	for n := 1; ; n++ {
		rec, err := r.Read()
		if err == io.EOF {
			return w.store.Finish(ctx, job.ID, chunk)
		}
		if err != nil {
			return err
		}
		if n <= job.Checkpoint {
			continue
		}
		row, err := parseRow(rec)
		if err != nil {
			chunk.Failed = append(chunk.Failed, RowError{n, err.Error()})
		} else {
			chunk.Rows = append(chunk.Rows, row)
		}
		chunk.To = n
		if n%500 == 0 {
			if err := w.store.Commit(ctx, job.ID, chunk); err != nil {
				return err
			}
			chunk = Chunk{Owner: w.id, From: n, To: n}
		}
	}
}
---
2-3 | `csv.Reader` đọc từng bản ghi. `-1` cho phép số cột lệch, để `parseRow` báo lỗi theo dòng.
6-12 | Hết file thì ghi khúc cuối và đánh dấu xong. Lỗi đọc file thì dừng cả job.
13-15 | Dòng nằm trước mốc đã ghi ở lần chạy trước. Đọc qua, không ghi lại.
16-21 | Dòng xấu vào danh sách lỗi, không làm dừng cả file.
23-27 | `Commit` là một transaction. Nó trả lỗi nếu ta không còn là chủ job, và ta phải dừng.
:::

:::parsons go
prompt: Xếp các bước của một lần ghi khúc trong transaction.
tx := db.Begin()
dời checkpoint, chỉ khi còn là chủ và mốc cũ khớp
không dòng nào được sửa thì rollback
ghi các lịch đặt của khúc
ghi các dòng lỗi của khúc
tx.Commit()
:::

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
MONSPORT chưa có nhập file và chưa trả 202. Việc "nhiều dòng một lần" gần nhất là đặt lịch cố định qua điện thoại, hàm `enterRecurringPhoneBooking`.

Số tuần bị chặn trên bởi schema (`weeks` từ 2 tới 12 trong `packages/shared/src/booking.ts`). Việc nhỏ và có giới hạn, nên nó chạy ngay trong request, trong một transaction.

Phần đáng học là hợp đồng cho thành công một phần. Response có `created` là các buổi đã đặt và `skipped` là các buổi trùng giờ:

```ts
if (overlap) {
  skipped.push({ startAt: occ.startAt.toISOString(), endAt: occ.endAt.toISOString() });
} else {
  toInsert.push(occ);
}
```

Người dùng biết chính xác tuần nào phải xếp lại.
:::

:::pitfall Coi 202 là thành công
Client thấy 202 rồi báo "đã nhập xong". Sau đó job `failed`. Chỉ báo xong khi trạng thái kết thúc nói vậy.
:::

:::pitfall Một transaction cho cả file
Nó giữ khóa hàng phút, và chết ở dòng cuối thì mất hết. Chỉ chọn nó khi file nhỏ và yêu cầu thật sự là tất cả hoặc không.
:::

## Khi nào không cần 202

Việc luôn xong trong vài giây thì làm ngay trong request, như đặt lịch 12 tuần ở trên. AIP-151 gợi ý mốc khoảng 10 giây để cân nhắc. 202 tốn thêm bảng job, worker, dọn dẹp và vòng hỏi phía client. Đừng trả giá đó cho việc 200 mili giây.
