# doan

## "Viết lại từ đầu, ba tháng xong"

Chuyện giả định, mọi số là ví dụ. Module tính giá của app đặt sân là một hàm 400 dòng. Giờ vàng, ngày lễ, giảm giá hội viên chồng lên nhau bằng `if`. Không có test. Mỗi lần sửa mất hai ngày và hay sinh lỗi.

Một người đề xuất viết lại cả backend trong ba tháng, rồi đổi sang bản mới trong một đêm.

:::predict
q: Rủi ro lớn nhất của kế hoạch viết lại rồi đổi một đêm là gì?
- Ngôn ngữ mới có thể chạy chậm hơn ngôn ngữ cũ trên cùng máy
- Đội phải học thêm thư viện nên tuần đầu làm việc chậm hơn
* Ba tháng không có phản hồi thật, và luật ẩn trong code cũ bị mất
- Code mới dài hơn code cũ nên về sau khó bảo trì hơn
why: Code cũ chứa hàng chục quyết định không ai ghi lại. Viết lại từ trí nhớ sẽ làm rơi một số. Bạn chỉ biết cái nào rơi khi khách gặp, tất cả cùng lúc, và đường quay lại đã đóng.
:::

Cải tạo từng phần cần một **đường nối** để chen bản mới vào. Xem một đường nối đổi được gì.

:::sim dependency-ripple
Chọn file "repo.go" với "Kiểu thay đổi" là "Thay bản cài đặt" và đếm file phải sửa. Bật "Đặt interface giữa service và repo" rồi đếm lại.
:::

# hieu

## Trước hết: biết nó đang làm gì

Bài Tiến hóa kiến trúc đã dạy **test đặc tả**: ghi lại hành vi đang có, kể cả chỗ kỳ lạ. Với hàm tính giá, gọi nó với vài trăm tổ hợp giờ, ngày, hạng hội viên, rồi lưu kết quả làm chuẩn.

Để gọi được, bạn cần **seam** (đường nối). Michael Feathers định nghĩa: chỗ đổi được hành vi mà không sửa code tại chỗ đó. Ví dụ hàm đang gọi thẳng `time.Now()`. Truyền đồng hồ vào làm tham số, và test chọn được giờ. Đó là một seam.

## Hai cách thay dần

**Strangler fig**: đặt một lớp định tuyến trước hệ cũ. Chuyển từng đường dẫn sang hệ mới, hệ cũ co lại dần. Tên lấy từ loài đa bóp cổ, mọc quanh cây chủ. Dùng khi có biên rõ từ **bên ngoài**, như URL.

**Branch by abstraction**: khi phần cần thay nằm sâu bên trong, không tách được bằng URL.

1. Đặt một interface trước phần cũ.
2. Chuyển từng bên gọi sang interface.
3. Viết bản mới sau cùng interface đó.
4. Chuyển dần, rồi xóa bản cũ.

Cả hai đều phát hành được sau mỗi bước, trên nhánh chính.

## Chạy bóng: so trước khi tin

**Shadow traffic** (chạy bóng) gửi bản sao của request thật vào hệ mới. Người dùng vẫn nhận câu trả lời của hệ cũ. Bạn so hai kết quả và ghi chỗ lệch.

Ba luật:

- Lỗi hoặc chậm ở bản bóng không được ảnh hưởng người dùng.
- **Không** chạy bóng lệnh ghi vào cùng dữ liệu. Nó đặt sân hai lần, gửi SMS hai lần.
- Bỏ qua khác biệt vô hại, như thời điểm tạo, trước khi so.

nginx có `mirror` làm việc này và bỏ câu trả lời của bản sao.

## Cờ tính năng cũng có vòng đời

**Feature flag** (cờ tính năng) là công tắc đổi hành vi mà không cần phát hành lại. Pete Hodgson chia bốn loại: phát hành, thử nghiệm, vận hành, phân quyền. Cờ chuyển đổi là cờ phát hành, nên sống ngắn.

Vòng đời nên viết sẵn khi tạo cờ:

1. Tắt. Ghi chủ cờ và **hạn gỡ**.
2. Bật cho 1%, rồi 10%, rồi 50%.
3. Bật 100%, đợi đủ một chu kỳ nghiệp vụ.
4. Xóa cờ **và** nhánh code cũ.

Người dùng đã vào nhóm 10% phải còn ở đó khi lên 50%. Nếu chọn ngẫu nhiên mỗi request, khách thấy giá nhảy qua nhảy lại. Mỗi cờ còn nằm lại là một nhánh phải test.

## Sổ nợ kỹ thuật

**Nợ kỹ thuật** là phần công sẽ phải trả thêm vì cách làm hiện tại. Đừng tranh cãi "code xấu". Ghi hai số: **lãi** (giờ mất mỗi tháng) và **gốc** (giờ để sửa). Thời gian hoàn vốn = gốc / lãi.

| Món nợ (số ví dụ) | Lãi/tháng | Gốc | Hoàn vốn |
|---|---|---|---|
| Hàm tính giá không test | 12 giờ | 40 giờ | 3,3 tháng |
| Xuất báo cáo phải chạy tay | 1 giờ | 30 giờ | 30 tháng |
| Script deploy hai bước | 4 giờ | 8 giờ | 2 tháng |

Lãi phải lấy từ việc thật: số ticket, giờ sửa lỗi. Sổ này cũng ghi rủi ro không quy ra giờ, như một thư viện hết được vá.

## Quyết định: viết lại, thay dần, hay để yên

Giả sử backend có 960 giờ công để viết lại, và bản mới tiết kiệm 20 giờ mỗi tháng.

| Phương án | Công | Bắt đầu thu lợi | Hoàn vốn |
|---|---|---|---|
| Viết lại, đổi một đêm | 960 giờ | sau khi xong toàn bộ | 48 tháng sau ngày đổi |
| Thay dần toàn bộ | 960 + 15% = 1.104 giờ | từ module đầu | khoảng 55 tháng tính theo công |
| Chỉ sửa hàm giá | 40 giờ | sau 1 tuần | 3,3 tháng |

15% là phí chạy hai hệ song song, giả định. **Chọn dòng ba**: nó giải 12 trong 20 giờ lãi với khoảng 4% công.

Cái giá của viết lại bị bỏ: phần code cũ còn lại vẫn khó chịu, và 8 giờ lãi vẫn trả mỗi tháng. Nếu sau này buộc phải đổi nền tảng vì lý do khác, chọn thay dần. Nó đắt hơn 144 giờ, nhưng quay lại được sau từng bước.

:::key
Ghi hành vi trước, tạo đường nối, chuyển từng phần sau cờ có hạn. Trả món nợ có lãi cao, để yên món lãi thấp.
:::

## Khi nào không viết lại, khi nào có thể

Không viết lại khi lý do là "code xấu", không ai biết hết luật, hoặc không thể ngừng ra tính năng.

Viết lại có thể hợp khi phần đó nhỏ, hành vi ghi được trọn bằng test, và nền cũ không còn được hỗ trợ.

# lam-theo

## Định tuyến từng đường dẫn

:::walk go strangler.go
func Route(migrated []string, old, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for _, prefix := range migrated {
			if r.URL.Path == prefix || strings.HasPrefix(r.URL.Path, prefix+"/") {
				next.ServeHTTP(w, r)
				return
			}
		}
		old.ServeHTTP(w, r)
	})
}
---
3-4 | So cả dấu `/`, để `/api/courts` không nuốt `/api/courts-admin`.
5-6 | Đường đã chuyển đi hệ mới.
9 | Mặc định là hệ cũ. Danh sách rỗng nghĩa là quay lại hoàn toàn.
:::

:::parsons go
prompt: Xếp các bước thay hàm tính giá mà luôn quay lại được.
viết test đặc tả cho hàm cũ
đặt interface Pricer và cho bên gọi dùng nó
viết bản mới qua cùng bộ test đặc tả
chạy bóng và ghi mọi chỗ lệch
bật cờ cho 1% rồi tăng dần
xóa cờ và bản cũ
:::

:::monsport apps/api/src/rust-proxy.ts
MONSPORT đang thí điểm chuyển backend từ NestJS sang Rust theo kiểu strangler (ADR 0011). NestJS vẫn đứng trước và chuyển tiếp những tiền tố được liệt kê:

```ts
export function matchesRoute(routes: readonly string[], path: string): boolean {
  return routes.some((route) => path === route || path.startsWith(`${route}/`));
}
```

Danh sách đến từ biến môi trường `RUST_ROUTES`. Theo ADR, để rỗng thì mọi request quay về NestJS. ADR cũng ghi phương án viết lại trong một nhánh và lý do loại: nhiều tuần không phát hành, một thay đổi quá lớn để review.
:::

:::pitfall Chạy bóng lệnh ghi
Bản mới dùng chung database hoặc cổng SMS thì "chỉ thử" vẫn gây hậu quả thật.
:::

:::pitfall Thay dần mà không bao giờ xong
Hai hệ cùng sống là chi phí lớn nhất. Đặt ngày xóa, và đếm số đường còn lại mỗi tuần.
:::

## Khi nào không cần cải tạo

Code xấu nhưng không ai phải sửa thì lãi gần bằng 0. Để yên, ghi vào sổ, và xem lại khi có việc chạm tới nó.
