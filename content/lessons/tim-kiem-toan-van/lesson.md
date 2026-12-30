# doan

## "cau long" và bốn mươi sân biến mất

Khách mở app trên điện thoại, gõ nhanh `cau long` không dấu. App trả đúng một sân, tên được chủ nhập không dấu. Bốn mươi sân ghi "Cầu lông" không hiện (số ví dụ). Code tìm kiếm chỉ có một dòng:

```sql title="search.sql"
SELECT id, name FROM venue WHERE name ILIKE '%cau long%';
```

:::predict
q: Vì sao bốn mươi sân kia không hiện?
- `ILIKE` phân biệt chữ hoa với chữ thường
* `ILIKE` bỏ qua hoa thường, nhưng "ầ" và "a" vẫn khác nhau
- Thiếu index nên database chỉ quét được một phần bảng
- Dấu `%` ở đầu chỉ khớp chuỗi bắt đầu bằng "cau"
why: `ILIKE` so từng ký tự, chỉ bỏ khác biệt hoa thường. "Cầu" chứa `ầ`, khác `a`. Thêm index không đổi kết quả, chỉ đổi tốc độ. Muốn khớp, cả dữ liệu lẫn câu tìm phải được **chuẩn hóa** giống nhau.
:::

:::sim inverted-index
Để nguyên câu "cau long" và xem kết quả. Bật "Bỏ dấu khi lập index và khi tìm". Rồi bấm "sân bình thạnh" và đổi "Cách ghép từ" giữa "AND: đủ mọi từ" và "OR: có từ nào cũng được". Sim chấm điểm bằng tf × idf, chưa phải BM25 ở phần dưới.
:::

# hieu

## Inverted index: từ trỏ tới tài liệu

B-tree xếp cả chuỗi theo thứ tự, nên `%long%` ở giữa chuỗi làm nó bó tay. **Inverted index** lật bảng lại: mỗi **từ** trỏ tới danh sách tài liệu chứa nó. Danh sách đó gọi là **posting list**. Giống mục lục cuối sách: tra từ, ra số trang.

| Từ | Posting list |
|---|---|
| cầu | 1, 3 |
| lông | 1, 3 |
| đức | 2, 3 |

Tìm "cầu đức" là **giao** hai danh sách: `{1,3} ∩ {2,3} = {3}`. Không cần đọc lại mô tả nào. Trong PostgreSQL, index loại **GIN** làm đúng việc này cho kiểu `tsvector`.

:::scene btree-index {"query":"middle"}
Bấm Chạy với điều kiện tìm chữ ở giữa chuỗi, rồi thử đổi index: B-tree không giúp được.
:::

## Tách từ và chuẩn hóa

Trước khi vào index, chữ đi qua các bước:

1. **Chuẩn hóa Unicode**: `ầ` có thể là một mã, hoặc `a` kèm hai dấu rời. Đưa về một dạng.
2. Đổi thành chữ thường.
3. **Tách từ** (tokenise) theo khoảng trắng và dấu câu.
4. Bỏ dấu, gồm cả `đ` thành `d`.

Câu tìm phải đi qua **đúng các bước đó**. Lệch một bước là không khớp.

Tiếng Việt có hai cái khó. Một từ có thể gồm nhiều âm tiết: tách theo khoảng trắng thì "cầu lông" thành hai từ rời. Bỏ dấu thì "cầu" và "cau" nhập làm một. Cách hay dùng là giữ cả hai: tìm trên bản bỏ dấu để không sót, và cộng điểm khi khớp đúng dấu.

## Xếp hạng: BM25

Tìm ra 300 sân thì sân nào đứng đầu? **BM25** là cách tính điểm mặc định của Elasticsearch. Nó dựa trên ba ý:

- **Từ hiếm nặng hơn.** "pickleball" có ở 3 trên 1.000 mô tả nói nhiều hơn "sân" có ở 990.
- **Lặp lại có bão hòa.** Lần thứ hai đáng kể, lần thứ hai mươi gần như không thêm gì.
- **Tài liệu dài bị giảm điểm**, vì dễ chứa từ một cách tình cờ.

```text title="Điểm của một từ trong một tài liệu (dạng kinh điển)"
idf = ln(1 + (N − n + 0,5) / (n + 0,5))
điểm = idf × tf × (k1 + 1) / (tf + k1 × (1 − b + b × dài / dài_trung_bình))
```

`N` là số tài liệu, `n` là số tài liệu có từ đó, `tf` là số lần xuất hiện. `k1 = 1,2` chỉnh độ bão hòa, `b = 0,75` chỉnh mức phạt độ dài. Đó là mặc định của Elasticsearch.

Ví dụ, tài liệu dài bằng trung bình thì mẫu số là `tf + 1,2`. Phần nhân với idf là `2,2 × tf / (tf + 1,2)`: với `tf` = 1, 2, 10 ra 1,00; 1,38; 1,96.

Hàm `ts_rank` của PostgreSQL chỉ dùng thông tin trong từng tài liệu, không đếm độ hiếm trên toàn bộ. Đừng mong nó xếp giống BM25.

## Gõ sai và lọc theo nhóm

**Fuzzy search** chịu lỗi gõ. Elasticsearch đo **edit distance**: số lần thêm, bớt, đổi một ký tự, hoặc đảo hai ký tự kề nhau. "pikleball" cách "pickleball" một bước. PostgreSQL có extension `pg_trgm`, so hai chuỗi qua các cụm ba ký tự chung.

Với từ rất ngắn, fuzzy khớp bừa: đổi một chữ của "bi" ra cả loạt từ khác.

**Facet** là con số cạnh bộ lọc: "Quận 1 (12), Thủ Đức (7)". Nó là phép đếm theo nhóm trên **tập kết quả hiện tại**, không phải trên cả bảng.

## Giữ index khớp với database

Index tìm kiếm là **bản sao**. Database vẫn là nguồn sự thật.

- Cột `tsvector` sinh tự động nằm trong PostgreSQL, cập nhật cùng transaction. Không lệch được.
- Elasticsearch là hệ thống riêng. Ghi hai nơi từ code sẽ có lúc nơi được nơi không. Bài outbox và nhiều nơi ghi giải chuyện này.
- Sự kiện có thể tới sai thứ tự. Gửi kèm version và bỏ bản cũ hơn.
- Tài liệu bị xóa hay ẩn cũng phải xóa khỏi index.
- Phải có lệnh **dựng lại toàn bộ** từ database.

Elasticsearch còn **gần thời gian thực**: tài liệu mới thấy được sau lần refresh, mặc định mỗi giây với index đang được tìm.

| | PostgreSQL FTS | Elasticsearch |
|---|---|---|
| Vận hành | không thêm gì | thêm một cụm server |
| Độ tươi | ngay khi commit | trễ, phải đồng bộ |
| Xếp hạng, phân tích | cơ bản | BM25, nhiều bộ phân tích, facet, fuzzy |

:::key
Index và câu tìm phải đi qua **cùng một bộ chuẩn hóa**. Và index tìm kiếm luôn là bản sao, phải dựng lại được.
:::

# lam-theo

## Tìm toàn văn trong PostgreSQL, gõ không dấu

Trước hết tạo một cấu hình tìm kiếm có bỏ dấu:

```sql title="search.sql"
CREATE EXTENSION unaccent;
CREATE TEXT SEARCH CONFIGURATION vi (COPY = simple);
ALTER TEXT SEARCH CONFIGURATION vi
  ALTER MAPPING FOR hword, hword_part, word WITH unaccent, simple;

ALTER TABLE venue ADD COLUMN doc tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('vi', name), 'A') ||
  setweight(to_tsvector('vi', coalesce(description, '')), 'B')
) STORED;
CREATE INDEX venue_doc ON venue USING GIN (doc);
```

Trọng số `A` làm khớp ở tên nặng hơn khớp ở mô tả. Hãy tự thử `SELECT unaccent('Đặt sân');` để chắc `đ` được đổi.

:::walk go search.go
const searchSQL = `
SELECT id, name, ts_rank(doc, q) AS score
FROM venue, websearch_to_tsquery('vi', $1) AS q
WHERE doc @@ q
ORDER BY score DESC, id
LIMIT 20`

func (r *Repo) Search(ctx context.Context, text string) ([]Venue, error) {
	rows, err := r.db.QueryContext(ctx, searchSQL, norm.NFC.String(text))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Venue
	for rows.Next() {
		var v Venue
		if err := rows.Scan(&v.ID, &v.Name, &v.Score); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}
---
3 | `websearch_to_tsquery` nhận chữ người dùng gõ như ô tìm web: không lỗi cú pháp, có ngoặc kép và dấu trừ.
4 | `@@` là phép "tài liệu khớp câu tìm", dùng được GIN index.
5 | `id` phá hòa để trang sau không lặp.
9 | Chuẩn hóa Unicode bằng `golang.org/x/text/unicode/norm`. Dữ liệu cũng phải chuẩn hóa khi ghi vào.
:::

:::parsons sql
prompt: Xếp câu đếm facet "mỗi quận có bao nhiêu sân khớp".
SELECT district, COUNT(*) AS total
FROM venue
WHERE doc @@ websearch_to_tsquery('vi', $1)
GROUP BY district
ORDER BY total DESC, district
LIMIT 10
:::

:::monsport apps/api/src/modules/venues/venues.service.ts
MONSPORT tìm sân theo tên bằng **chứa chuỗi**, không phân biệt hoa thường, trên tên đơn vị và tên sân:

```ts
const contains = { contains: query.name, mode: 'insensitive' } as const;
and.push({ OR: [{ name: contains }, { courts: { some: { name: contains } } }] });
```

Code này không bỏ dấu và không xếp hạng, kết quả sắp theo tên. Với vài chục đơn vị, đó là lựa chọn đơn giản và đủ dùng. Khi khách than "gõ không dấu không ra", bước rẻ nhất là thêm một cột tên đã bỏ dấu. Chưa cần máy tìm kiếm.
:::

:::pitfall Chỉ bỏ dấu một phía
Index giữ dấu nhưng câu tìm bị bỏ dấu, hoặc ngược lại, thì gần như không khớp gì. Dùng một hàm chung cho cả hai phía.
:::

:::pitfall Sửa bộ chuẩn hóa mà không dựng lại index
Đổi cách tách từ chỉ ảnh hưởng tài liệu ghi sau. Tài liệu cũ vẫn theo luật cũ. Phải lập index lại toàn bộ.
:::

## Khi nào chưa cần tìm toàn văn

- Vài trăm dòng: `ILIKE` trên cột đã bỏ dấu là đủ.
- Người dùng lọc theo giá, quận, giờ: đó là truy vấn thường, không phải tìm chữ.
- Cần hiểu nghĩa, như "chỗ chơi khi trời mưa": xem bài tìm kiếm embedding.
