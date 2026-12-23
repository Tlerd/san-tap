# doan

## Thêm "sân bảo trì", sửa bốn nơi, sót một

Chủ sân cần khóa sân 2 để thay lưới. Bạn thêm bảng `maintenance`. Nhưng "sân này có trống không?" đang được trả lời ở bốn chỗ: đặt sân, xem giờ trống, ghép trận, chatbot. Cả bốn đọc thẳng bảng `booking`. Bạn sửa ba chỗ. Chỗ thứ tư vẫn mời khách ghép trận trên sân đang tháo lưới.

```go title="matching/open.go"
rows, err := db.Query(`SELECT 1 FROM booking
	WHERE court_id = ? AND start_at < ? AND end_at > ?`, id, end, start)
```

:::predict
q: Code đã chia thư mục `booking`, `court`, `matching`. Vì sao thư mục không cứu được bạn?
- Vì Go không cho đặt tên thư mục theo nghiệp vụ
- Vì thư mục làm chương trình build chậm và bỏ sót file
- Vì ba thư mục là quá ít so với bốn chỗ cần sửa
* Vì module nào cũng đọc được bảng và ruột của module khác
why: Thư mục chỉ là nơi để file. Nếu không có gì **ngăn** `matching` đọc dữ liệu của `booking`, luật "trống hay không" bị chép ở khắp nơi.
:::

:::scene dependency-rings
Mở tab "Thử thay đổi". Bật "Vi phạm luật" rồi đổi database: một mũi tên sai kéo theo bao nhiêu khối? Một đường tắt giữa hai module cũng lan y như vậy.
:::

# hieu

## Chia theo năng lực, không chỉ theo tầng

Chia theo **tầng** cho ra `controllers/`, `services/`, `repositories/`. Thêm một tính năng phải chạm cả ba. Chia theo **năng lực nghiệp vụ** cho ra `booking/`, `court/`, `matching/`. Phần lớn thay đổi nằm trong một thư mục.

**Modular monolith** là một ứng dụng triển khai **một lần**, chia thành các module như thế, với ranh giới được công cụ kiểm tra. Module giống các sân trong một cụm: chung bãi xe và cổng, nhưng bóng sân này không lăn sang sân kia. Chỗ ví dụ này gãy: module vẫn phải hỏi nhau, qua cửa quy định.

## Cửa hẹp đặt theo câu hỏi

Mỗi module có một **public API**, phần duy nhất bên ngoài được gọi. Hãy đặt nó theo câu hỏi của bên gọi:

- Tốt: `IsFree(courtID, from, to) (bool, error)`.
- Rò rỉ: `ListBookingRows(courtID) ([]BookingRow, error)`.

Cửa thứ hai qua được mọi công cụ kiểm tra import, nhưng bên gọi vẫn tự tính trùng giờ từ các dòng. Thêm bảo trì là phải sửa mọi bên gọi. Kiểu trả về phải là của module, không phải dòng database.

Kèm theo là **quyền sở hữu dữ liệu**: mỗi bảng có đúng một module được ghi và đọc trực tiếp. Module khác hỏi chủ.

## Để công cụ canh cửa

Quy ước "đừng import ruột của nhau" sẽ bị phá vào một tối gấp deadline. Hãy để máy chặn:

- Go có thư mục `internal/`: package trong `court/internal/` chỉ code nằm dưới `court/` mới import được. Trình biên dịch từ chối phần còn lại.
- TypeScript dùng công cụ như `dependency-cruiser`, chạy trong CI.

Thêm hai luật hay gặp. Không có **vòng tròn** giữa các module, vì khi đó chúng thực chất là một. Phần `shared` không được import module nào, nếu không mọi thứ lại dính nhau qua nó.

Công cụ chỉ thấy `import`. Nó không thấy một câu SQL đọc bảng của người khác.

## Vertical slice

**Vertical slice** đi xa hơn: mỗi use case là một lát, chứa đủ từ request tới SQL của nó, ví dụ `booking/cancel.go`. Hai lát ít dùng chung, nên sửa hủy đơn không động tới đặt đơn. Đổi lại, có thể lặp code. Luật dùng chung thật sự thì kéo xuống lõi của module.

## Khi chia tầng là thừa

Màn hình quản lý tiện ích (wifi, bãi xe) có một bảng và một luật: tên không rỗng. Viết đủ controller, service, repository, mapper và interface thì thêm nút "xóa" phải sửa bốn file. Ba trong số đó chỉ chuyển `id` xuống dưới.

Hỏi mỗi mảnh: hôm nay nó làm việc gì? Không làm gì thì gộp. Một handler gọi `validateAmenity` rồi chạy SQL là **Transaction Script**, một lựa chọn có tên, không phải lười. Vẫn phải giữ: mỗi luật ở một chỗ, mỗi bảng được ghi từ một chỗ.

Tín hiệu để thêm tầng lại:

- Cùng luật xuất hiện ở kênh thứ hai, ví dụ job ban đêm.
- Luật trải qua nhiều bảng.
- Muốn test luật mà phải dựng database.

## Monolith trước, microservice sau nếu cần

Ranh giới module là một lời gọi hàm. Ranh giới service thêm mạng, timeout, lỗi một phần và triển khai riêng. Fowler khuyên bắt đầu bằng monolith, vì lúc đầu ta chưa biết ranh giới đúng nằm đâu. Ranh giới sai trong một repo sửa rẻ hơn nhiều so với giữa hai service.

:::key
Module là một **cửa hẹp được máy canh**, đặt theo câu hỏi nghiệp vụ. Tầng nào không làm việc gì thì bỏ.
:::

# lam-theo

## Cửa của module court

:::walk go court/court.go
package court

import "time"

type Slot struct{ From, To time.Time }

type Service struct {
	bookings    bookingReader
	maintenance maintenanceReader
}

func (s *Service) IsFree(courtID int, slot Slot) (bool, error) {
	busy, err := s.bookings.overlaps(courtID, slot)
	if err != nil || busy {
		return false, err
	}
	closed, err := s.maintenance.overlaps(courtID, slot)
	if err != nil {
		return false, err
	}
	return !closed, nil
}
---
5 | `Slot` là kiểu của module. Bên gọi không thấy cột hay dòng database.
7-10 | Hai điều `court` cần người khác trả lời. Field viết thường, nên package khác không chạm được.
12 | Đây là toàn bộ cửa vào: một câu hỏi.
13-16 | Trùng booking thì bận. Lỗi đọc được trả ra, không đoán là trống.
17-21 | Bảo trì được thêm **ở đây**. Bốn bên gọi không sửa dòng nào.
:::

`bookingReader` là một interface nhỏ do `court` khai báo. Module `booking` cài đặt nó, và `main` lắp vào. Nhờ vậy `court` không đọc bảng `booking` và không import `booking`. Mỗi bảng vẫn có một chủ, và không sinh vòng tròn khi `booking` cần hỏi `court`.

:::parsons go
prompt: Xếp các bước tách một module ra khỏi code đang đọc lẫn nhau.
liệt kê mọi chỗ bên ngoài đang đọc bảng hay struct của module
viết mỗi nhu cầu thành một câu hỏi nghiệp vụ
cài đặt các câu hỏi đó trong module chủ
chuyển từng chỗ gọi sang câu hỏi mới
chuyển phần ruột không còn ai dùng vào internal/
bật luật trong CI để không ai mở lại đường tắt
:::

:::monsport .dependency-cruiser.cjs
MONSPORT ghi luật import vào một file, mỗi luật có lời giải thích sai gì và sửa thế nào:

```js
name: 'tournaments-imports-booking',
severity: 'error',
// ...
from: { path: '^apps/api/src/modules/tournaments/' },
to: { path: '^apps/api/src/modules/(bookings|payments)/' },
```

Còn có luật: feature web không import feature khác, và `no-circular`. File cũng ghi một bẫy: công cụ đọc không được phiên bản TypeScript quá mới sẽ thấy 0 module và cho **mọi thứ** qua. `harness/boundaries.test.mjs` tồn tại để bắt chuyện đó.

Ranh giới chưa phủ hết. Giữa các module API còn đường tắt: `availability.service.ts` import `overlapWhere` từ ruột của `bookings`, và `booking-sync.ts` ghi thẳng bảng `Match`.
:::

:::pitfall Luật chưa bao giờ đỏ
Luật import viết sai đường dẫn sẽ luôn xanh. Hãy cố tình viết một import cấm trong test và xem công cụ có báo không.
:::

:::pitfall Module "common" phình to
Thứ gì không biết để đâu đều vào `common`, rồi `common` cần biết booking. Phần dùng chung chỉ nên chứa thứ không có nghiệp vụ, như xử lý tiền và ngày.
:::

## Khi nào không cần

App nhỏ, một người làm, một mảng nghiệp vụ: chia thư mục theo tính năng là đủ. Bắt đầu canh ranh giới khi một thay đổi nghiệp vụ cứ lan sang module khác.
