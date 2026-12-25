# doan

## "Sân nào chơi được khi trời mưa?"

Bạn làm ô hỏi đáp cho app đặt sân. Khách gõ: "Trời mưa thì chơi ở đâu?". Mô tả sân Cầu Vồng ghi: "Có mái che toàn bộ". Không chữ nào trùng nhau, nên tìm theo chuỗi trả về rỗng.

Đội bạn chuyển sang tìm theo nghĩa. Nó chạy tốt. Một tháng sau, có model mới. Một người đổi model trong phần xử lý câu hỏi ngay, còn 40.000 đoạn tài liệu thì ghi đè dần trong nền. Ở tốc độ 50 đoạn mỗi giây (số ví dụ), việc đó mất 800 giây.

:::predict
q: Hai model đều cho vector 1.024 số. Trong 800 giây đó, ô hỏi đáp chạy thế nào?
- Báo lỗi ngay, vì database phát hiện hai model khác nhau
- Vẫn đúng, vì vector cùng độ dài thì so sánh được với nhau
* Trả kết quả sai mà không báo lỗi, vì câu hỏi và tài liệu khác hệ tọa độ
- Chạy chậm gấp đôi, nhưng kết quả vẫn đúng như cũ
why: Cùng số chiều nên phép tính vẫn chạy. Nhưng mỗi model tự đặt ý nghĩa cho từng chiều. So vector mới với vector cũ cho ra con số vô nghĩa, và không có exception nào.
:::

Trước khi tìm "gần nghĩa", hãy xem index thường trả lời câu hỏi nào.

:::sim btree-lookup {}
Để "Số khóa trong cây" là 12. Kéo "Khóa cần tìm (khóa có thật là số chẵn)" về 14 rồi bấm "Bước". Sau đó tìm 13. Cây chỉ trả lời "có đúng khóa đó không". Sơ đồ không mô phỏng index vector.
:::

# hieu

## Tra đúng và tìm gần là hai việc khác nhau

B-tree xếp khóa theo thứ tự. Nó giỏi trả lời `=`, khoảng, và tiền tố. "Trời mưa" và "mái che" không đứng gần nhau theo thứ tự chữ cái nào cả. Ta cần một cách đo **khoảng cách về nghĩa**.

**Embedding** là một dãy số mà model tạo ra từ một đoạn chữ. Đoạn chữ cùng ý thì dãy số hướng gần giống nhau. Dãy số đó gọi là **vector**. Số phần tử của nó là **số chiều**.

Giống tọa độ trên bản đồ: hai điểm gần nhau thì ở cùng khu. Ví dụ này sai ở chỗ: vector có hàng trăm chiều, và không chiều nào đọc được như "kinh độ".

Độ giống thường đo bằng **cosine similarity**: tích vô hướng chia cho tích hai độ dài. Nó đo góc, không đo độ lớn. Thử với vector hai chiều cho dễ, câu hỏi là `q = (3, 4)`:

| Đoạn | Vector | Phép tính | Cosine |
|---|---|---|---|
| A | (6, 8) | (18 + 32) / (5 × 10) | 1,00 |
| B | (4, 3) | (12 + 12) / (5 × 5) | 0,96 |
| C | (4, −3) | (12 − 12) / (5 × 5) | 0,00 |

A dài gấp đôi `q` nhưng cùng hướng, nên được 1. Một số model, ví dụ của Voyage AI, trả vector dài đúng bằng 1. Khi đó tích vô hướng bằng luôn cosine.

So câu hỏi với từng đoạn là **tìm chính xác**, đúng nhưng chậm dần theo số đoạn. Index vector như HNSW trong pgvector tìm **gần đúng**: nhanh hơn, đổi lại có thể sót vài kết quả.

## RAG: tìm trước, trả lời sau

**RAG** (Retrieval-Augmented Generation) là đưa tài liệu tìm được cho model ngôn ngữ trước khi nó trả lời. Luồng có hai nửa.

Lúc nạp tài liệu:

1. **Cắt đoạn** (chunk): mỗi đoạn một ý trọn, ví dụ vài trăm chữ.
2. **Embed** từng đoạn.
3. Lưu vector kèm chữ gốc, id tài liệu, quyền xem, tên model và phiên bản.

Lúc hỏi:

1. Embed câu hỏi bằng **cùng model** đó.
2. Lấy k đoạn gần nhất **mà người hỏi được xem**.
3. Đưa các đoạn vào prompt, yêu cầu trả lời dựa trên chúng và ghi nguồn.

Nguồn giúp người dùng kiểm tra lại. Nó không bảo đảm câu trả lời đúng: model vẫn có thể hiểu sai đoạn văn. Giá sân và giờ trống thì đừng lấy từ đây. Hãy truy vấn thẳng database, vì đoạn chữ cũ sẽ nói giá cũ.

## Đổi model: dựng bên cạnh, rồi chuyển

Vector của hai model không so được với nhau. Vậy đổi model nghĩa là **tính lại toàn bộ**, vào một index mới. Index cũ tiếp tục phục vụ với model cũ.

1. Tạo index mới, ghi rõ model của nó.
2. **Backfill**: embed lại mọi đoạn từ nguồn sự thật, không từ vector cũ.
3. Trong lúc đó, tài liệu vẫn được sửa và xóa. Ghi thay đổi vào **cả hai** index, hoặc phát lại từ log.
4. Backfill không được đè bản mới hơn. So phiên bản trước khi ghi.
5. Chạy một **bộ câu hỏi mẫu** trên cả hai.
6. Chuyển **alias**: một cái tên mà app dùng, trỏ tới index đang phục vụ.
7. Giữ index cũ, và vẫn cập nhật nó, tới khi chắc chắn không cần quay lại.

Ở bước 5, lấy ví dụ 200 câu, mỗi câu đã biết đoạn đúng. Index cũ có đoạn đúng trong 5 kết quả đầu ở 184 câu, tức 92%. Chỉ số này gọi là **recall@5** khi mỗi câu có một đoạn đúng. Index mới phải đạt ít nhất bằng. Đọc cả những câu từng đúng mà nay sai, đừng chỉ nhìn số tổng.

Alias phải chuyển **cả model embed câu hỏi**, không chỉ index. Elasticsearch đổi alias trong một thao tác nguyên tử. Với database khác, một dòng cấu hình `{index, model}` làm cùng việc, miễn là đọc một lần cho mỗi request.

## Tài liệu đã xóa và quyền xem

Index là **bản sao** của dữ liệu. Xóa bài viết mà quên xóa vector thì ô hỏi đáp vẫn trích nó. Lệnh xóa phải tới mọi index, kể cả index đang dựng và index giữ để quay lại.

Quyền cũng vậy. Ghi chú nội bộ của sân A không được vào prompt của khách sân B. Lọc quyền phải nằm **trong lúc truy xuất**, trước khi lấy k kết quả. Lọc sau thì k kết quả có thể rơi hết vào thứ bị cấm, và khách nhận rỗng. Đừng nhờ model "đừng tiết lộ". Thứ không được xem thì không đưa vào prompt.

Index gần đúng cần để ý thêm. Bộ lọc `WHERE` có thể áp sau khi quét index, nên kết quả ít hơn k. pgvector có cách quét lặp để bù, nhưng vẫn có giới hạn. Hãy đọc phần Filtering trong tài liệu đúng phiên bản bạn dùng.

:::key
Một index chỉ đi với **một** model. Đổi model là dựng index mới bên cạnh, đo, rồi chuyển cả index lẫn model câu hỏi cùng lúc. Xóa và quyền phải đúng ở mọi index.
:::

# lam-theo

## Truy xuất đúng model, đúng quyền

:::walk go search.go
func (s *Service) Search(q string, venueID, k int) []string {
	s.mu.RLock()
	idx := s.active
	s.mu.RUnlock()

	qv := idx.embedder.Embed(q)

	s.mu.RLock()
	defer s.mu.RUnlock()
	var hits []hit
	for id, e := range idx.entries {
		if e.venueID != 0 && e.venueID != venueID {
			continue
		}
		hits = append(hits, hit{id, cosine(qv, e.vec)})
	}
	slices.SortFunc(hits, func(a, b hit) int {
		return cmp.Compare(b.score, a.score)
	})
	return ids(hits[:min(k, len(hits))])
}
---
2-4 | Đọc alias **một lần**. Từ đây model và vector luôn cùng một index, dù có người chuyển giữa chừng.
6 | Embed câu hỏi ngoài khóa, vì gọi model là gọi qua mạng.
11-14 | Lọc quyền trước khi xếp hạng. `venueID` 0 là tài liệu công khai.
17-20 | Xếp giảm dần rồi mới cắt k.
:::

:::parsons go
prompt: Xếp các bước đổi model embedding mà không gián đoạn.
tạo index mới gắn với model mới
bắt đầu ghi thay đổi vào cả hai index
backfill từ nguồn sự thật, không đè bản mới hơn
so recall trên bộ câu hỏi mẫu
chuyển alias sang index và model mới
sau thời gian an toàn thì xóa index cũ
:::

:::monsport apps/api/src/modules/venues/venues.service.ts
MONSPORT **không dùng embedding**. Ô tìm sân khớp chuỗi con trong tên địa điểm hoặc tên sân, không phân biệt hoa thường:

```ts
if (query.name) {
  const contains = { contains: query.name, mode: 'insensitive' } as const;
  and.push({ OR: [{ name: contains }, { courts: { some: { name: contains } } }] });
}
```

Với vài trường ngắn như tên, cách này dễ đoán và không tốn hạ tầng. Công cụ `search_venues` cho AI agent cũng gọi hàm này. RAG chỉ đáng thêm khi có nhiều văn bản tự do, ví dụ nội quy và hỏi đáp.
:::

:::pitfall Ghi đè vector tại chỗ
Nhìn thì tiết kiệm dung lượng. Nhưng suốt thời gian ghi đè, index trộn hai model, và bạn không còn đường quay lại.
:::

## Khi nào không cần

Tìm mã đơn, số điện thoại, tên sân: dùng tra đúng hoặc full-text search. Vài chục câu hỏi đáp thì đưa cả tài liệu vào prompt. Kho nhỏ và được phép tạm ngừng tìm thì tắt, embed lại, bật lên. Hai index chỉ đáng giá khi phải phục vụ liên tục, và nó tốn gấp đôi chỗ lưu trong lúc chuyển.
