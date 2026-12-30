# doan

## "Đã xong" lúc 21 giờ, lỗi lúc 8 giờ sáng

Bạn gõ cho **coding agent** (trợ lý AI tự đọc file, sửa code và chạy lệnh): "làm app quản lý đơn hàng có đăng nhập". Đơn hàng ở đây là đơn nước và thuê vợt ở sân. Bốn mươi phút sau nó báo "đã xong, đăng nhập hoạt động, test xanh".

Sáng hôm sau, khách Bình đổi số trên thanh địa chỉ từ `/orders/41` thành `/orders/40`. Bình thấy đơn của An (câu chuyện ví dụ).

:::predict
q: Đề bài đó thiếu gì nhiều nhất để tránh chuyện này?
- Một câu dặn agent phải viết code thật an toàn và cẩn thận
- Tên framework và thư viện giao diện mà bạn muốn dùng
* Luật "ai được xem đơn nào", kèm ca mà người khác phải bị từ chối
why: Agent không đoán được luật nghiệp vụ. "Có đăng nhập" chỉ nói **bạn là ai**, không nói **bạn được xem gì**. Một ca phải bị từ chối thì kiểm được bằng máy.
:::

Trước khi bàn đề bài, hãy xem agent "nhớ" câu chuyện bằng cách nào.

:::sim llm-agent-loop {}
Để nguyên các công tắc. Bấm "Bước" tới khi được hỏi, bấm "Duyệt", rồi "Bước" tới hết. Mỗi lần "Lần gọi model" tăng, xem "Token vào / ra" tăng bao nhiêu. Sim là vòng agent hỗ trợ khách theo kịch bản: nó không mô phỏng file ngữ cảnh hay việc tóm tắt khi đầy.
:::

# hieu

## Token và context window

**Token** là mẩu chữ mà model đọc và viết: một từ, một phần từ, hay một ký tự. **Context window** là lượng chữ tối đa model nhìn thấy trong một lần trả lời. Hãy coi nó là bàn làm việc: cái gì không nằm trên bàn thì agent không thấy.

Trong sim, ba lần gọi model gửi 840, 1.200 rồi 1.360 token, tổng 3.400. Lần sau gửi lại cả những gì đã có, nên con số lớn dần.

Với coding agent, thứ chiếm bàn gồm lời dặn, file ngữ cảnh, mỗi file đã đọc và output của mỗi lệnh. Khi bàn gần đầy, Claude Code tự **compact**: tóm tắt cuộc trò chuyện cũ để lấy chỗ. Chi tiết có thể rơi mất. Vì vậy quy tắc cần giữ lâu thì ghi vào file, đừng chỉ nói trong chat. Xong một việc, sang việc khác không liên quan thì mở phiên mới hoặc dùng `/clear`.

:::scene llm-agent {"mode": "code"}
Ở "Thử thay đổi", chạy tới hết và đếm số khối trong ngữ cảnh, rồi bật subagent và so lại.
:::

## CLAUDE.md và AGENTS.md

Mỗi phiên bắt đầu với bàn trống. File ngữ cảnh là tờ giấy được đặt lên bàn đầu tiên.

- `CLAUDE.md`: file Claude Code đọc ở đầu mỗi phiên.
- `AGENTS.md`: định dạng mở cho nhiều công cụ agent. Mặc định, Claude Code đọc nó khi dự án không có `CLAUDE.md`.

Ví dụ với app đặt sân: "giá tính bằng đồng, số nguyên", "chạy test bằng `go test ./...`", "không sửa migration đã chạy". Giữ ngắn: tài liệu Claude Code khuyên dưới 200 dòng mỗi file.

Đây là **lời dặn, không phải hàng rào**. Việc bắt buộc phải chặn thì dùng test, quyền hạn, hay **hook** (lệnh tự chạy tại một thời điểm, có thể chặn hành động).

## Plan mode, spec và tiêu chí nghiệm thu

**Plan mode** là chế độ agent đọc code và viết kế hoạch trước khi sửa. Trong Claude Code, bạn bấm `Shift+Tab` để chuyển tới chế độ này. Sửa file thường bị chặn tới khi bạn duyệt. Lệnh shell chạy lúc lập kế hoạch vẫn có thể đổi file, nên đừng coi nó là hộp cát.

Sửa một kế hoạch sai tốn vài dòng. Sửa 900 dòng code sai tốn cả buổi.

**Spec** (đặc tả) là bản mô tả cần làm gì. **Tiêu chí nghiệm thu** (acceptance criteria) là các câu trong spec mà bạn trả lời được đúng hay sai. Bài "Viết code cùng AI" đã dạy viết chúng. Ở đây thêm một loại hay bị quên: **ca phải bị từ chối**.

```text title="Tiêu chí cho tính năng đơn hàng (ví dụ)"
AC-1: tạo đơn không có món nào -> bị từ chối, không có dòng mới.
AC-2: chủ đơn mở đơn của mình -> thấy đủ các món.
AC-3: chưa đăng nhập mở đơn -> 401, không lộ gì.
AC-4: người khác mở đơn -> 404, không lộ gì.
```

## Một đề yếu và một đề tốt

Đề yếu: "làm app quản lý đơn hàng có đăng nhập". Agent phải tự đoán mọi thứ còn lại.

```text title="Đề tốt (ví dụ)"
Lập kế hoạch trước, chưa sửa file. Chờ tôi duyệt.
Đơn hàng thuộc một người dùng; mỗi đơn có ít nhất một món.
Bảng món có khóa ngoại tới đơn. Mọi đổi schema đi qua migration.
Danh sách đơn có phân trang, mỗi trang 20.
Đăng nhập bằng session. Mật khẩu lưu dạng hash.
Server kiểm quyền từng đơn, không để lỗ IDOR.
Cấu hình database ở .env, và .env nằm trong .gitignore.
Unit test: không tạo được đơn không có món.
Integration test: khách lạ và người khác không đọc được đơn.
Làm trên branch riêng, mỗi tính năng một commit, gửi tôi kết quả test.
Deploy lên staging trước. Không đụng production.
```

| Chữ trong đề | Nghĩa đời thường | Không nói thì dễ gặp |
|---|---|---|
| khóa ngoại | database bắt món phải thuộc một đơn có thật | món mồ côi |
| migration | file ghi từng bước đổi cấu trúc bảng | máy bạn chạy, máy khác lỗi |
| phân trang | trả từng phần của danh sách | tải cả vạn đơn một lần |
| session | server nhớ ai đang đăng nhập, trình duyệt giữ mã phiên | tin `userId` do client gửi |
| IDOR | đổi mã trong URL là xem được của người khác | chính câu chuyện đầu bài |
| hash mật khẩu | lưu dấu vân tay một chiều, không lưu chữ gốc | lộ database là lộ mật khẩu |
| `.env`, `.gitignore` | file cấu hình bí mật, và danh sách git bỏ qua | mật khẩu database lên repo |
| staging | bản chạy thử giống bản thật | thử ngay trên khách |

Khi hash mật khẩu, OWASP khuyên dùng Argon2id qua thư viện sẵn có. Đừng tự chế. Lưu ý: `.gitignore` không gỡ được file đã commit. Lỡ commit mật khẩu thì phải đổi mật khẩu.

## Skill, MCP, subagent

- **Skill**: một thư mục có file `SKILL.md`, ghi cách làm một việc lặp lại, ví dụ "quy trình thêm migration". Lúc đầu agent chỉ thấy phần mô tả. Thân bài chỉ được nạp khi dùng.
- **MCP** (Model Context Protocol): chuẩn mở để nối ứng dụng AI với công cụ và dữ liệu bên ngoài. Ví dụ agent tìm sân trống qua MCP server của app. Bài "Function calling, agent và MCP" đã mổ xẻ nó.
- **Subagent**: một agent phụ có context window riêng. Nó đọc 30 file để tìm chỗ tính giá, rồi chỉ trả về bản tóm tắt. Bàn của bạn gọn hơn, nhưng vẫn tốn token.

## Hallucination và refactor

**Hallucination** là model nói một điều sai bằng giọng rất tự tin. Trong code, dạng hay gặp là **gọi hàm không tồn tại**, ví dụ `prisma.booking.findManyPaginated()`. Tên nghe hợp lý, nhưng Prisma Client không có hàm đó. Compiler hay type-check bắt được nhiều trường hợp. Hàm có thật mà dùng sai nghĩa thì chỉ test mới lộ.

**Refactor** là đổi cấu trúc code mà **giữ nguyên hành vi**. Ví dụ tách hàm tính giá khỏi handler. Dặn rõ: không thêm tính năng, không sửa test. Test xanh trước và xanh sau. Chưa có test thì viết test ghi lại hành vi hiện tại trước.

## Đọc báo cáo "đã xong"

Báo cáo là lời kể. **Diff** (phần khác giữa trước và sau) và output test mới là bằng chứng.

| Agent nói | Bạn mở ra xem | Hỏi lại |
|---|---|---|
| "Đã thêm trạng thái đơn" | diff có cột `status`, không có file migration | "Ở production ai thêm cột này? Gửi file migration." |
| "Đã xử lý IDOR" | chỉ có dòng kiểm đăng nhập | "Test nào chứng minh tài khoản A không đọc được đơn của B?" |
| "Test đều qua" | không có output | "Dán lệnh đã chạy và kết quả." |
| "Đã refactor" | test cũ bị sửa | "Vì sao giá trị mong đợi đổi?" |

Test IDOR cần **hai tài khoản** và cả ca chủ đơn vẫn xem được. Nếu không, một server từ chối tất cả cũng "an toàn".

## Đừng nhồi thuật ngữ

Viết thêm "áp dụng SOLID, clean architecture, CQRS" không làm kết quả đúng hơn. Agent có thể làm theo thật, và bạn nhận một đống lớp không cần. Thuật ngữ giúp bạn **hỏi đúng câu**: "migration đâu?", "ai được gọi API này?". Câu nào bạn không giải thích được bằng lời thường thì chưa nên đưa vào đề.

:::key
Đề bài nói **đúng** trông thế nào, kể cả ca phải bị từ chối. Báo cáo "đã xong" chỉ được tin sau khi bạn thấy diff và test.
:::

# lam-theo

## Server kiểm quyền, và test cho nó

Đây là thứ bạn mong thấy trong diff, và là cách chứng minh nó.

:::walk go orders.go
func GetOrder(orders map[int]Order) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		user, ok := sessionUser(r)
		if !ok {
			http.Error(w, "cần đăng nhập", http.StatusUnauthorized)
			return
		}
		id, err := strconv.Atoi(r.PathValue("id"))
		o, found := orders[id]
		if err != nil || !found || o.Owner != user {
			http.NotFound(w, r)
			return
		}
		json.NewEncoder(w).Encode(o)
	}
}
---
3-7 | Ai đang gọi lấy từ phiên đăng nhập do server giữ (`sessionUser` là hàm của bạn). Không lấy từ URL hay body.
8-9 | Mã đơn thì do client chọn, nên coi là không tin được.
10-13 | Không có đơn và đơn của người khác trả **cùng một kết quả**, để không dò được mã nào tồn tại.
14 | Tới đây mới được trả dữ liệu.
:::

:::parsons go
prompt: Xếp test chứng minh Bình không đọc được đơn số 1 của An.
req := httptest.NewRequest("GET", "/orders/1", nil)
loginAs(req, "binh")
rec := httptest.NewRecorder()
mux.ServeHTTP(rec, req)
if rec.Code != http.StatusNotFound {
	t.Fatalf("Bình mở đơn của An: muốn 404, nhận %d", rec.Code)
}
:::

`httptest` cho bạn gọi handler ngay trong test, không cần mở cổng mạng.

:::monsport apps/api/src/modules/idor.e2e.test.ts
MONSPORT có một file test riêng cho IDOR. Mỗi ca dùng người thứ hai thử đụng tài nguyên của người thứ nhất:

```ts
it('IDOR-1: userB cannot cancel the booking of userA (POST /api/bookings/:id/cancel)', async () => {
  const id = await booking('userA', 'courtA', 'PENDING');
  const res = await as('userB')(http().post(`/api/bookings/${id}/cancel`));
  expectDenied(res);
  expect(await db.booking.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: 'PENDING', cancelledAt: null });
});
```

Test không dừng ở mã trả về. Nó đọc lại database để chắc rằng không có gì bị đổi.

File `AGENTS.md` của dự án cũng đặt luật kiểm được: tên test bắt đầu bằng nhãn tiêu chí, và việc chỉ xong khi `pnpm check` qua. `.gitignore` bỏ qua `.env`, giữ lại `.env.example`.
:::

:::pitfall Duyệt kế hoạch mà không đọc
Kế hoạch là chỗ rẻ nhất để bắt hiểu lầm. Tìm trong đó: bảng nào đổi, file nào sửa, tiêu chí nào được test.
:::

:::pitfall Một phiên làm mười việc
Bàn đầy chuyện cũ thì agent dễ lẫn. Mỗi việc một phiên, quy tắc chung nằm trong file.
:::

## Khi nào làm gọn hơn

Đổi một dòng chữ trên nút thì không cần plan mode hay spec. Bản thử bỏ đi sau một buổi, dữ liệu giả, không cần staging. Đề dài chỉ đáng khi làm sai thì đắt: tiền, dữ liệu người khác, schema, quyền.
