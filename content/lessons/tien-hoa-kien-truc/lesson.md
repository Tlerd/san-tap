# doan

## Một diff 40 file, test đỏ, không ai biết vì sao

Đối tác giữ lịch sân muốn app hỏi giờ trống qua API của họ, thay vì đọc bảng của bạn. API có lúc không trả lời. Chủ sân quyết: khi đó vẫn nhận đơn, ghi "đang kiểm tra". Bạn bảo AI: "chuyển cả dự án sang hexagonal rồi làm luôn".

Diff đụng 40 file (số ví dụ). Truy vấn đổi, luật đổi, test viết lại bằng mock. Ba test đỏ. Lỗi do dời file, do luật mới, hay do adapter đối tác? Không tách được. Tệ hơn, test cũ từng chạy SQL thật đã biến mất.

:::predict
q: Cách chia việc nào giữ cho mỗi lần test đỏ chỉ có một nguyên nhân?
- Viết adapter đối tác trước, rồi sửa luật cho khớp nó
- Dời mọi thư mục một lần, sau đó sửa test cho xanh
* Đổi cấu trúc trước, rồi đổi hành vi, rồi mới đổi nguồn dữ liệu
- Đổi luật và nguồn cùng lúc, giữ cấu trúc cũ để sau
why: Bước cấu trúc tạo ra chỗ chen bản giả mà hành vi không đổi. Bước hành vi thêm nhánh "không biết" trước khi production có thể gặp nó. Bước cuối chỉ thay adapter.
:::

:::scene dependency-rings
Mở tab "Thử thay đổi". Bấm "Đổi database: Postgres thành RAM" và đọc bộ đếm. Bật "Vi phạm luật: Booking import thẳng database", bấm lại và so.
:::

# hieu

## Trước hết: test đặc tả

Code cũ hiếm khi có test đủ. **Characterization test** (test đặc tả) ghi lại hành vi **đang có**, không phải hành vi bạn mong. Gọi code cũ với nhiều đầu vào, chép kết quả vào test. Kết quả lạ cũng chép, kèm ghi chú, và sửa ở diff khác. Viết nó ở mức ngoài, ví dụ qua HTTP, thì cấu trúc bên trong đổi mà test không phải sửa.

## Ba bước tách một cổng

Ví dụ: đặt sân đang gọi thẳng truy vấn giờ trống.

1. **Cấu trúc.** Khai một interface nhỏ cạnh use case, truyền nó vào. Truy vấn cũ thành adapter. Dời chỗ lắp vào `main`. Test cũ chỉ thêm tham số và vẫn chạy SQL thật.
2. **Hành vi.** Kết quả có thêm "không biết". Thêm nhánh ghi "đang kiểm tra" và test bằng bản giả. Production vẫn đọc database.
3. **Nguồn.** Viết adapter đối tác và đổi vài dòng trong `main`. Không file luật nào mở ra.

Tổng số file sửa có thể **nhiều hơn** làm một lần. Cái được là mỗi diff nhỏ, đỏ thì biết ngay vì sao, và quay lại được.

## Nhiều cửa vào, một luật

Bài Hexagonal gọi web, CLI, job là adapter lái vào. Mỗi adapter chỉ làm bốn việc: đọc dữ liệu của kênh, dựng đầu vào, gọi use case, đổi kết quả thành đầu ra của kênh.

Phép phân loại: **mọi kênh** phải tuân theo thì là luật, đặt trong use case. "Đặt từ 1 tới 3 giờ" là luật. "Dòng CSV này không đọc được" là chuyện của kênh CSV. Nếu luật nằm trong HTTP handler, job nhập đơn điện thoại ban đêm sẽ nhận đơn 8 giờ mà không ai chặn.

Use case cũng không được nhận `http.ResponseWriter`. Trả về một kết quả là đủ khi bên gọi cần một lần. Chỉ khi một lời gọi phải đẩy nhiều kết quả, như tiến độ nhập từng dòng, mới cần interface đầu ra do use case khai.

## Gọi ra ngoài: dịch cả ý nghĩa

Adapter bị lái dịch hai thứ: hình dạng dữ liệu và **ý nghĩa**. Trình biên dịch kiểm được tên field, không kiểm được ý nghĩa. Lời gọi qua mạng có ít nhất ba kết quả: được, không được, và **không biết** (hết giờ chờ). Coi "không biết" là "không được" có thể từ chối khách oan, hoặc mất tiền đã trừ. Lỗi cấu hình như sai khóa thì phải nổi lên thành lỗi, đừng giấu vào "không biết".

Bản thay thế trong test có vài loại:

| Loại | Làm gì |
|---|---|
| Stub | Trả câu trả lời dựng sẵn |
| Fake | Bản chạy được nhưng đơn giản, ví dụ kho trong RAM |
| Mock | Ghi lại và kiểm tra được gọi thế nào |

Cả ba đều chứa **giả định của người viết**. Contract test bạn đã gặp giữ fake trung thực: chạy cùng bộ test trên adapter thật, ví dụ mỗi ngày hoặc khi nâng thư viện.

## Vertical slice và ranh giới từng phần

**Vertical slice** gói mỗi việc (đặt sân, hủy đơn) cùng code và kiểu dữ liệu riêng của nó. Hợp khi thay đổi đi theo tính năng. Bài Modular monolith đi sâu hơn.

Ranh giới đầy đủ (interface, kiểu riêng, package riêng) không phải lúc nào cũng đáng. **Ranh giới từng phần** chỉ xây đủ để chặn thay đổi bạn dự đoán:

| Mức | Gồm gì | Còn hở |
|---|---|---|
| Facade | Một file giữ mọi lời gọi thư viện | Use case vẫn kéo theo thư viện khi build |
| Interface một chiều | Bên gọi khai interface | Phía kia vẫn import ngược được |
| Đầy đủ | Hai chiều đều đảo, package riêng | Tốn công nhất |

Ghi ngay trong code chỗ còn hở và tín hiệu để nâng mức, ví dụ "có nhà cung cấp thứ hai".

## Ba tên, một luật

Hexagonal chỉ vẽ trong và ngoài. **Onion** của Palermo xếp thêm vòng bên trong, với domain ở tâm và interface repository thuộc lõi. Clean đặt tên riêng cho Entities và Use Cases. Chung một luật: import qua ranh giới chỉ hướng **vào trong**. Đừng tranh cãi tên. Đọc danh sách import.

:::key
Đổi cấu trúc, hành vi và công nghệ ở **ba diff khác nhau**. Chỉ xây cổng ở chỗ thay đổi đang ép.
:::

# lam-theo

## Sau bước cấu trúc

:::walk go booking/place.go
package booking

type SlotChecker interface {
	Free(court, hour int) (bool, error)
}

type Orders interface{ Add(o Order) error }

func Place(c SlotChecker, orders Orders, court, hour int) error {
	free, err := c.Free(court, hour)
	if err != nil {
		return err
	}
	if !free {
		return ErrTaken
	}
	return orders.Add(Order{court, hour, "PENDING"})
}
---
3-5 | Cổng mới, đúng hình của truy vấn cũ. Bước này chưa thêm "không biết".
7 | Lưu đơn cũng là một cổng nhỏ. Nếu chưa đau, có thể để nguyên.
10-13 | Lỗi của bộ kiểm tra được trả nguyên, như trước.
14-17 | Luật y hệt code cũ. Test đặc tả phải xanh mà không đổi kỳ vọng.
:::

## Để CI giữ mũi tên

Go đã cấm import vòng tròn, nhưng không cấm lõi import `net/http`. Một bước trong CI làm được:

```bash title="check-imports.sh"
deps=$(go list -deps ./internal/booking) || exit 1
if echo "$deps" | grep -E '^(net/http|database/sql)$|internal/postgres'; then
  echo "booking đang phụ thuộc ra ngoài"; exit 1
fi
```

Cố tình viết một import cấm để chắc bước này đỏ được. Đổi tên thư mục mà quên sửa luật thì nó xanh mãi. Dự án lớn hơn có thể dùng `depguard`.

:::parsons go
prompt: Xếp các việc khi chuyển giờ trống từ database sang API đối tác.
viết test đặc tả cho luật đặt sân hiện tại
khai SlotChecker và bọc truy vấn cũ thành adapter
chạy test, commit phần cấu trúc
thêm kết quả "không biết" và nhánh "đang kiểm tra"
viết adapter đối tác, dịch hết giờ chờ thành "không biết"
đổi một dòng lắp ráp trong main sang adapter mới
ghi lại phần cố ý chưa tách và tín hiệu để tách
:::

:::monsport apps/api/test/oracle-target.ts
MONSPORT có một helper để một bộ e2e test chạy được trên hai bản cài đặt của cùng API:

```ts
export function oracleHttp(app?: INestApplication) {
  return () => {
    if (ORACLE_BASE_URL) return request(ORACLE_BASE_URL);
    if (!app) throw new Error('oracleHttp requires an INestApplication when ORACLE_BASE_URL is unset');
    return request(app.getHttpServer());
  };
}
```

Không đặt `ORACLE_BASE_URL` thì test gọi app NestJS trong process. Đặt nó thì cùng request đi tới một server khác. `availability.e2e.test.ts` dùng helper này. Test ở mức HTTP đóng vai đặc tả: nó mô tả hành vi, không mô tả cấu trúc bên trong.
:::

:::pitfall Đổi test cũ sang mock ngay bước cấu trúc
Bạn mất bằng chứng rằng SQL vẫn đúng đúng lúc đang dời nó. Giữ test cũ chạy database thật cho tới khi adapter có test riêng.
:::

:::pitfall Bản giả chỉ có đường thành công
Fake không bao giờ trả "không biết" thì nhánh đó chưa từng chạy. Lần đầu nó chạy là trên production.
:::

## Biết chỗ dừng

- Thay đổi chỉ nằm trong một adapter: sửa tại chỗ, chưa cần cổng.
- CRUD ít luật giữ nguyên chia tầng. Hai phong cách trong một repo là bình thường.
- Interface chỉ chép lại chữ ký, DTO giống hệt đầu vào và luôn đổi cùng nhau: xóa.
- Ghi vào mô tả PR điều cố ý chưa làm, kèm tín hiệu sẽ làm.

Mục tiêu không phải "dự án đã hexagonal". Mục tiêu là thay đổi đang đau được rẻ đi.
