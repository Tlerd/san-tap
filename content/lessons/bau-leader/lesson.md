# doan

## Script tự cứu lại tạo ra hai primary

Chuyện giả định, số là ví dụ. Bạn có hai database: `db-1` là primary, `db-2` là replica. Sợ `db-1` chết lúc nửa đêm, bạn viết một script trên `db-2`. Cứ 2 giây nó ping `db-1`. Ba lần liền không trả lời thì nó **promote**: biến `db-2` thành primary mới.

Một đêm, mạng giữa hai máy chập chờn 10 giây. Script đếm đủ ba lần và promote `db-2`. `db-1` vẫn sống, vẫn nhận đơn từ một nửa số app.

Sáng ra có hai bản dữ liệu. Sân 3 lúc 19:00 được bán cho hai đội, mỗi đội nằm trên một máy.

:::predict
q: Bạn sửa script, đợi 30 lần ping hỏng thay vì 3 lần. Lỗi này còn xảy ra không?
- Không, 60 giây đủ lâu để chắc chắn `db-1` đã chết
* Vẫn xảy ra, chỉ hiếm hơn: mạng đứt lâu hơn 60 giây thì kết quả y hệt
- Không, vì `db-2` sẽ nhận được dữ liệu của `db-1` trước khi promote
- Vẫn xảy ra, nhưng chỉ khi đĩa của `db-1` hỏng
why: Im lặng không cho biết máy đã chết, đang chậm, hay chỉ bị cắt mạng. Tăng thời gian chờ chỉ đổi tần suất. Cần thêm ý kiến thứ ba và một cách buộc máy cũ dừng ghi.
:::

:::scene leader-election
Mở tab "Thử thay đổi". Bấm "Cắt mạng 2 | 3" và để cảnh chạy tới khi phía 3 node bầu xong. Thử "Ghi vào" cả hai leader, xem phía nào commit được, rồi "Nối lại mạng".
:::

# hieu

## Hỏng một phần

Trên một máy, hàm hoặc chạy hoặc cả chương trình sập. Trên nhiều máy, một phần hỏng còn phần kia vẫn chạy. Đó là **partial failure**. Bạn gửi yêu cầu, không nhận trả lời. Có thể yêu cầu lạc đường, máy kia đang dọn bộ nhớ, hoặc câu trả lời lạc đường. Từ phía bạn, ba trường hợp giống hệt nhau.

## Đồng hồ không đáng tin để xếp thứ tự

Đồng hồ treo tường của hai máy luôn lệch một chút, và có thể bị chỉnh lùi. Vì vậy đừng quyết định "ai ghi sau thì thắng" bằng giờ của hai máy khác nhau.

- Để **đo khoảng thời gian** trên một máy, dùng **monotonic clock** (đồng hồ chỉ tiến). `time.Since` của Go làm sẵn việc này.
- Để **xếp thứ tự sự kiện** giữa các máy, dùng **Lamport clock**: mỗi máy giữ một số. Trước mỗi sự kiện thì tăng một. Gửi tin thì kèm số đó. Nhận tin thì lấy số lớn hơn rồi cộng một.

Lamport clock bảo đảm: nếu A gây ra B thì số của A nhỏ hơn. Chiều ngược lại không đúng. Số nhỏ hơn không có nghĩa là A gây ra B.

## Đa số: hai nhóm quá bán luôn chung một người

**Quorum** là số phiếu tối thiểu để một quyết định có giá trị. Với bầu leader, quorum là **quá bán** tổng số thành viên, kể cả máy đang không liên lạc được.

| Số node | Cần | Chịu được hỏng |
|---|---|---|
| 2 | 2 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

Vì hai nhóm quá bán bất kỳ luôn chung ít nhất một node, hai phía bị cắt không thể cùng đủ phiếu. Số chẵn không lợi hơn số lẻ liền dưới. Node thứ ba có thể là **witness**: chỉ bỏ phiếu, không chứa dữ liệu.

## Term: đánh số từng nhiệm kỳ

Trong thuật toán **Raft**, thời gian chia thành các **term** (nhiệm kỳ) tăng dần. Luật bỏ phiếu:

1. Không nghe leader quá một khoảng chờ ngẫu nhiên thì node tăng term và ứng cử.
2. Mỗi node chỉ bỏ **một** phiếu trong một term.
3. Không bầu cho ứng viên có log cũ hơn mình. So term của mục cuối trước, rồi mới so độ dài.
4. Thấy term cao hơn thì lùi về follower ngay.

Luật 2 cộng với quá bán cho ta: mỗi term nhiều nhất một leader. Luật 3 giữ cho leader mới không quên mục đã commit.

## Leader cũ không tự biết mình đã cũ

Bầu cử chỉ quyết định **ai** là leader. Nó không đóng các kết nối đang mở tới leader cũ. Cần thêm ba lớp.

**Lease** (quyền có hạn): đa số cấp cho leader quyền ghi trong, ví dụ, 10 giây. Leader phải gia hạn trước khi hết. Không gia hạn được thì tự ngừng ghi. Người bỏ phiếu không cấp cho ai khác trước khi hết hạn **cộng một khoảng dư**, để bù đồng hồ chạy lệch.

**Fencing token**: mỗi lệnh ghi mang số term. Nơi lưu dữ liệu nhớ số lớn nhất đã thấy và từ chối số nhỏ hơn. Bạn đã gặp ý này ở bài lease.

**STONITH** ("bắn vào đầu node kia"): tắt nguồn máy cũ trước khi máy mới nhận ghi.

Chú ý một lỗ hổng của fencing token. Nơi lưu **chưa thấy** số mới thì vẫn nhận lệnh ghi muộn mang số cũ. Vì vậy leader mới nên ghi một lệnh đầu tiên vào nơi lưu ngay khi nhậm chức, để dựng hàng rào. Thông báo "tôi là leader mới" cho các app thì không đủ: app nào không nghe vẫn ghi vào chỗ cũ.

:::key
Bầu cử chọn người mới. Chỉ **nơi nhận lệnh ghi** mới chặn được người cũ. Lease tự ngắt, fencing token làm nơi lưu từ chối.
:::

## Quorum đọc ghi: R + W > N

Một số kho dữ liệu không có leader. Mỗi bản ghi nằm trên N node. Lệnh ghi chờ W node xác nhận, lệnh đọc hỏi R node. Nếu `R + W > N`, tập đọc và tập ghi chung ít nhất một node. Người đọc lấy bản có **version** cao nhất.

Đừng đọc công thức này là "luôn đúng". Lệnh ghi thất bại giữa chừng vẫn để lại bản mới trên vài node. Hai lệnh ghi song song cần luật phân xử. Một số hệ còn ghi tạm sang node ngoài danh sách khi node chính hỏng, và khi đó phần giao biến mất.

:::sim quorum-rw
Đặt N = 3, W = 1, R = 1 rồi bấm "Đọc xui nhất". Sau đó tăng W và R tới khi số đọc cũ không tăng nữa.
:::

## CAP nói đúng điều gì

CAP chỉ nói về lúc mạng **đang bị chia cắt**. Khi đó một hệ phải chọn: giữ linearizable (C) và từ chối một số yêu cầu, hoặc để mọi node trả lời (A) và có thể trả dữ liệu cũ. Lúc mạng lành, CAP không bắt bạn bỏ gì. Và đừng dán nhãn "CP" cho cả database: mỗi tính năng có thể chọn khác nhau.

# lam-theo

## Một phiếu trong một term

:::walk go vote.go
func (v *Voter) HandleVote(r VoteReq) (uint64, bool) {
	if r.Term < v.Term {
		return v.Term, false
	}
	if r.Term > v.Term {
		v.Term = r.Term
		v.VotedFor = ""
	}
	upToDate := r.LastTerm > v.LastTerm ||
		(r.LastTerm == v.LastTerm && r.LastIndex >= v.LastIndex)
	if !upToDate {
		return v.Term, false
	}
	if v.VotedFor != "" && v.VotedFor != r.Candidate {
		return v.Term, false
	}
	v.VotedFor = r.Candidate
	return v.Term, true
}
---
2-4 | Ứng viên từ nhiệm kỳ cũ. Trả term hiện tại để nó biết mà lùi.
5-8 | Nhiệm kỳ mới: nhận term mới và xóa phiếu cũ. Phiếu của term trước không còn ràng buộc.
9-13 | Không bầu người có log cũ hơn. Nhờ vậy leader mới luôn có các mục đã commit.
14-16 | Đã bầu người khác trong term này thì từ chối. Hỏi lại từ **cùng** ứng viên vẫn được "đồng ý".
17-18 | Ghi nhớ phiếu. Node thật phải ghi `Term` và `VotedFor` xuống đĩa trước khi trả lời.
:::

:::parsons go
prompt: Xếp các bước thành một lần ứng cử giữ đúng luật.
term++
votes := voteForSelf(term) // trả về 1
for _, p := range peers {
	if ok := ask(p, term); ok { votes++ }
}
if votes*2 > clusterSize {
	becomeLeader(term)
}
:::

:::monsport apps/api/src/modules/database/prisma.service.ts
MONSPORT dùng **một** PostgreSQL quản lý, kết nối qua pool nhỏ:

```ts
const POOL_MAX = 6;
```

App không tự bầu leader và không tự promote. Việc đó, khi cần, thuộc về dịch vụ database. Đây là lựa chọn hợp lý: tự viết bầu leader rất khó đúng. Phần bạn cần làm là biết dịch vụ hứa gì, và app phản ứng ra sao khi kết nối đứt giữa chừng.
:::

:::pitfall Tự viết consensus cho production
Code bỏ phiếu ở trên để hiểu. Raft thật còn chép log, lưu đĩa, đổi thành viên, snapshot. Dùng thư viện hoặc hệ đã được kiểm chứng như etcd, hoặc dịch vụ quản lý.
:::

:::pitfall Đếm quá bán trên số node còn sống
Nếu quorum là quá bán của số node **liên lạc được**, phía chỉ còn một node cũng "đủ phiếu". Mẫu số phải là tổng số thành viên đã cấu hình.
:::

## Khi nào không cần bầu leader tự động

- Ngừng vài phút chờ người xử lý vẫn nằm trong RTO. Failover tay đơn giản và an toàn hơn.
- Bạn chỉ có hai máy. Tự động promote khi đó dễ tạo hai primary.
- Database quản lý đã làm việc này. Đừng chồng thêm một script của bạn.

Đổi lại, tự động hóa có giá: thêm witness, thêm công cụ, và một khoảng ngừng bằng lease cộng khoảng dư cộng thời gian bầu.
