# doan

## Đổi giờ mở cửa thành object, app cũ trắng màn hình

API của bạn trả giờ mở cửa dạng chuỗi: `"openHours": "05:00-22:00"`. App cắt chuỗi ở dấu `-` để vẽ lưới giờ. Bạn muốn một object rõ ràng hơn: `{"opensAt": 300, "closesAt": 1320}`, tính bằng phút.

Bạn sửa server và app trong cùng một pull request, rồi deploy. Web chạy đúng. Nhưng app cài trên điện thoại thì không tự đổi. Mỗi ngày có 10.000 lượt mở màn đặt sân, 30% từ bản cũ (số ví dụ). Bản cũ gọi `.split` trên một object, ném lỗi, và màn hình trắng. Đó là 3.000 lượt hỏng mỗi ngày, và sửa server không vá được code đã cài.

:::predict
q: Cách nào đổi được kiểu dữ liệu mà bản cũ đang cài vẫn chạy?
* Thêm field mới bên cạnh, giữ nguyên field cũ, chờ bản cũ hết rồi mới xóa
- Đổi kiểu vào lúc nửa đêm, khi ít người mở app nhất
- Phát hành app mới trước, đợi hai tuần rồi đổi kiểu của field cũ
- Trả field cũ dạng object, kèm header báo cho app biết định dạng đã đổi
why: Field cũ phải giữ **đúng kiểu và đúng định dạng** chừng nào còn người đọc. Chờ hai tuần không ép được ai cập nhật. Bản cũ cũng không đọc header mà nó chưa từng biết.
:::

Ngay trong lúc deploy, bản server cũ và mới cũng cùng chạy. Hãy xem điều đó.

:::sim rolling-update
Để "maxSurge" là 1 và "maxUnavailable" là 0, bấm "Bước" cho tới khi thấy pod v1 và pod v2 cùng "✓ Ready". Lúc đó một client nhận response của cả hai bản. Sau đó bật "Bản v2 bị hỏng", bấm "Bước" vài lần rồi bấm "Rollback". Sim không mô phỏng dữ liệu hay schema, bạn tự hình dung v1 đọc dữ liệu v2 vừa ghi.
:::

# hieu

## Đổi kiểu: thêm cạnh, ghi cả hai, đọc mới, xóa cũ

Đừng **đổi** một field. Hãy **thêm** field khác, ở cả response lẫn database.

| Bước | Database | API |
|---|---|---|
| 1. Thêm cạnh | thêm cột `opens_at`, `closes_at` | chưa đổi gì |
| 2. Ghi cả hai | mỗi lần ghi điền cả cột cũ và mới | response có `openHours` và `hours` |
| 3. Chép dữ liệu cũ | **backfill**: điền cột mới cho dòng cũ, từng lô nhỏ | |
| 4. Đọc mới | server đọc cột mới | app mới đọc `hours` |
| 5. Xóa cũ | xóa cột cũ | xóa `openHours` |

Mỗi bước là một lần deploy riêng, và lùi lại được. Ở bước 4 có lỗi, bạn quay về đọc cột cũ, vì nó vẫn được ghi. Bước 5 là bước duy nhất không lùi được.

Trong server chỉ có **một** mô hình: số phút. Chuỗi cũ được dựng từ nó ở lớp ngoài cùng. Định dạng chuỗi cũng là hợp đồng: thiếu số 0, `5:00-22:00`, có thể làm bản cũ đọc sai.

Chiều request thì ngược lại: app cũ vẫn **gửi** chuỗi. Server nhận cả hai dạng. Gửi cả hai mà lệch nhau thì từ chối.

Khi nhiều field đổi cùng lúc, hãy mở `/v2`. Cùng một logic nghiệp vụ, `/v1` chỉ thêm một hàm chuyển kết quả sang hình cũ. Đừng chép logic ra hai bản, và đừng redirect `/v1` sang `/v2`.

:::scene api-contract {"mode": "version", "case": "expand"}
Đi từng bước: app cũ và app mới cùng đọc một response.
:::

## Đo ai còn dùng, rồi mới hẹn ngày

"Đã báo trước sáu tháng" không nói gì về ai còn gọi. Trước khi tắt, hãy ghi lại cho mỗi request: **id của API key** (không bao giờ ghi key bí mật), phiên bản, và phiên bản app.

Đừng nhìn tỷ lệ. "v1 chỉ còn 5% lượt gọi" có thể là một đối tác lớn đang tạo toàn bộ đơn của họ. Hãy đếm theo từng key, kèm lần gọi cuối. Giữ số liệu đủ dài để thấy job chạy mỗi tháng một lần.

Với field, chỉ đo được một nửa. Field trong **request** thì server thấy ai gửi. Field trong **response** thì server không biết client có đọc hay không. Khi đó dựa vào phiên bản app, hoặc hỏi từng đối tác.

## Báo cho máy, tắt thử, rồi gọi cho người

Hai header chuẩn đi cùng mọi response của API cũ:

```text title="Header trên response của v1 (ngày ví dụ)"
Deprecation: @1767225600
Sunset: Tue, 30 Jun 2026 17:00:00 GMT
Link: <https://example.com/doi-sang-v2>; rel="deprecation"
```

`Deprecation` (RFC 9745) là giây Unix, sau dấu `@`. `Sunset` (RFC 8594) là ngày dạng HTTP. Cả hai chỉ là thông báo. Phần lớn client không đọc, nên bạn vẫn phải liên hệ.

**Brownout** là tắt thử có báo trước: trả `410 Gone` trong 10 phút, rồi mở lại. Người chưa đọc email sẽ thấy lỗi ngay, khi vẫn còn đường lùi. Lần sau kéo dài hơn. Sau mỗi lần, so danh sách key: ai gọi trong cửa sổ thì liên hệ trực tiếp. Ai **biến mất** sau đó cũng hỏi, vì job của họ có thể đã chết.

Điều kiện tắt là một con số, viết trước. Ví dụ: 14 ngày liền không còn key nào ngoài danh sách đã thỏa thuận.

## Đối tác đồng bộ mà vẫn sót đơn

Đối tác kéo đơn mỗi 5 phút bằng mốc `updated_at`. Bài phân trang đã sửa chuyện trang trôi và hòa thời điểm bằng keyset `(updated_at, id)`. Còn một lỗ nữa: **commit muộn**.

Trong PostgreSQL, `now()` trả giờ **bắt đầu** transaction. Dòng chỉ hiện ra khi commit.

| Lúc | Sự việc |
|---|---|
| 19:00:00 | Transaction A bắt đầu, sửa đơn 41 |
| 19:00:02 | Transaction B sửa đơn 42 và commit |
| 19:00:03 | Đối tác đọc, thấy 42, mốc thành 19:00:02 |
| 19:00:05 | A commit: đơn 41 mang `updated_at` 19:00:00 |

Đơn 41 nằm **sau lưng** mốc mãi mãi. Cách sửa gồm ba phần. Đầu mỗi lượt, **lùi mốc** lại một khoảng. Đối tác ghi đè theo `id`, nên nhận lại không sao. Khoảng lùi phải dài hơn transaction ghi lâu nhất, vì vậy phải đặt trần cho nó, ví dụ `transaction_timeout` từ PostgreSQL 17.

Cách chắc hơn là **change feed**: một bảng ghi từng thay đổi, đánh số tăng dần. Cẩn thận: sequence của database cũng cấp số trước khi commit. Số phải do **một** tiến trình gán, sau khi thay đổi đã commit.

Còn **xóa**: dòng bị `DELETE` không còn để trả về, nên đối tác giữ nó mãi. Hãy xóa mềm, hoặc ghi một bản ghi "đã xóa" (**tombstone**). Cuối cùng vẫn **đối soát** mỗi ngày: so số đơn và tổng tiền theo ngày, lệch thì kéo lại.

:::key
Đổi kiểu là **thêm** rồi mới **bớt**. Tắt API theo số đo từng key, không theo ngày hẹn. Mốc thời gian không phải thứ tự commit: lùi mốc, ghi đè theo id, và đối soát.
:::

# lam-theo

## Một lượt đồng bộ ở phía đối tác

:::walk go sync.go
func (s *Syncer) Run(ctx context.Context) error {
	since := s.store.Watermark().Add(-2 * time.Minute)
	cursor := ""
	newest := s.store.Watermark()
	for {
		page, err := s.api.Changes(ctx, since, cursor)
		if err != nil {
			return err
		}
		for _, b := range page.Items {
			if err := s.store.Upsert(ctx, b); err != nil {
				return err
			}
			if b.UpdatedAt.After(newest) {
				newest = b.UpdatedAt
			}
		}
		if page.NextCursor == "" {
			return s.store.SetWatermark(ctx, newest)
		}
		cursor = page.NextCursor
	}
}
---
2 | Lùi 2 phút so với mốc đã lưu. Con số này đến từ trần transaction của server cộng thời gian một lượt.
3 | `cursor` chỉ sống trong một lượt. Lượt mới bắt đầu lại từ mốc.
10-12 | `Upsert` theo `id`: chèn nếu chưa có, ghi đè nếu có. Đơn nhận lại không thành hai đơn. Đơn mang cờ xóa thì đánh dấu xóa.
18-19 | Chỉ lưu mốc khi **đã nhận hết** mọi trang. Lỗi giữa chừng thì lần sau đọc lại từ mốc cũ.
:::

:::parsons go
prompt: Xếp các bước tắt một API cũ theo thứ tự an toàn.
ghi lại key và phiên bản của mọi request vào v1
gắn header Deprecation và Sunset, gửi thông báo cho từng đối tác
chạy brownout ngắn đã báo trước
liên hệ những key còn gọi trong cửa sổ brownout
đợi đủ 14 ngày không còn key ngoài danh sách
trả 410 cho mọi request v1
xóa code của v1
:::

:::monsport .agents/skills/db-migration-safety/scripts/check-migration.mjs
MONSPORT chặn việc "đổi thẳng" ngay ở database. Script này đọc SQL của migration, và `pnpm check` chạy nó qua một test. Từ một mốc ngày trở đi, đổi tên hay xóa cột của bảng đã có bị đánh trượt với luật `expand-contract`:

```js
if (/^(RENAME COLUMN|RENAME TO|DROP COLUMN|RENAME \S+ TO)\b/i.test(action)) found.push('expand-contract');
```

Muốn bỏ qua phải ghi một dòng `-- migration-check: allow` kèm lý do. **Expand/contract** là tên gọi của cách "thêm rồi mới bớt" ở trên. Nhiều migration của MONSPORT ghi rõ ở đầu file là `Expand only`.

MONSPORT chưa có API đồng bộ cho đối tác, và bảng `Booking` không có cột `updatedAt`. Nếu sau này cần đồng bộ, việc đầu tiên là thêm mốc hoặc change feed.
:::

:::pitfall Chỉ ghi vào cột mới ở bước chuyển
Ghi cột mới mà bỏ cột cũ thì bản server cũ, còn chạy giữa lúc deploy, đọc dữ liệu lỗi thời. Rollback cũng mất dữ liệu vừa ghi.
:::

:::pitfall Lấy `clock_timestamp()` và coi là xong
`clock_timestamp()` là giờ lúc câu lệnh chạy, gần commit hơn nhưng vẫn **trước** commit. Khe hở hẹp lại, không biến mất.
:::

## Khi nào không cần làm đủ

- Client duy nhất là web deploy cùng server: đổi trong hai lần deploy là đủ, không cần brownout.
- Thêm field response hay field request tùy chọn: không cần phiên bản mới.
- Đối tác đồng bộ một file đầy đủ mỗi đêm, vài trăm dòng: gửi toàn bộ rồi so, đơn giản hơn cursor.

Cái giá của làm đúng là thời gian sống chung: hai cột, hai field, một hàm chuyển, và một người phải theo số đo tới cuối.
