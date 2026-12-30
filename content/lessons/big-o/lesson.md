# doan

## Trang thống kê chạy tốt, rồi một ngày treo

Trang quản trị đếm số lượt đặt của từng cụm sân. Code đi qua từng lượt đặt, rồi với mỗi lượt lại dò cả danh sách sân để biết sân đó thuộc cụm nào.

Lúc thử có 100 sân và 1.000 lượt: trang hiện ngay. Một năm sau có 2.000 sân và 500.000 lượt (số ví dụ). Trang quay mãi.

:::predict
q: Dữ liệu cũ là 100 sân và 1.000 lượt. Mới là 2.000 sân và 500.000 lượt. Trường hợp xấu nhất, số phép so sánh tăng khoảng bao nhiêu lần?
- Khoảng 20 lần, bằng mức tăng số sân
- Khoảng 500 lần, bằng mức tăng số lượt
* Khoảng 10.000 lần, vì hai mức tăng nhân với nhau
why: Số phép so sánh là `lượt × sân`. Cũ: 1.000 × 100 = 100.000. Mới: 500.000 × 2.000 = 1.000.000.000. Gấp 10.000 lần.
:::

Hãy xem năm cách làm chạy đua khi dữ liệu lớn dần.

:::sim big-o-race
Đặt "n: số phần tử" là 1.000 rồi 2.000, và xem dòng "Hai vòng lặp lồng, O(n²)" tăng mấy lần so với "Duyệt cả slice, O(n)". Sau đó kéo lên 1.000.000. Sim đo trường hợp xấu nhất và ước thời gian theo một tốc độ giả định.
:::

# hieu

## Big-O: hỏi "tăng thế nào", không hỏi "mấy giây"

Thời gian chạy phụ thuộc máy. Số **bước** tăng theo dữ liệu thì không. **Big-O** tả số bước tăng ra sao khi `n` (cỡ dữ liệu) lớn lên. Nó bỏ hằng số và phần nhỏ: `3n + 20` là `O(n)`.

| Ký hiệu | Gấp đôi n thì | Ví dụ ở app đặt sân |
|---|---|---|
| `O(1)` | không đổi | tra sân theo ID trong map |
| `O(log n)` | thêm một bước | tìm giờ trong danh sách đã sắp |
| `O(n)` | gấp đôi | dò cả danh sách sân |
| `O(n log n)` | hơn gấp đôi một chút | sắp xếp lượt đặt theo giờ |
| `O(n²)` | gấp bốn | so từng cặp lượt đặt |

Khi có hai cỡ dữ liệu, viết cả hai: trang thống kê ở trên là `O(lượt × sân)`.

Big-O thường nói về **trường hợp xấu nhất**. Dò danh sách may thì trúng phần tử đầu, xui thì đi hết.

## Slice và map

Trong một **slice** (danh sách), muốn tìm theo ID phải so từng phần tử: `O(n)`. **Map** là bảng tra khóa ra giá trị, tìm trung bình `O(1)`.

Bên trong, map là **bảng băm** (hash table). Hàm băm đổi khóa thành một con số. Con số đó chỉ ngay tới nhóm ô cần xem, không phải xem cả bảng. Từ Go 1.24, mỗi nhóm có 8 ô. Mỗi ô kèm một byte chứa vài bit của mã băm, để loại nhanh ô không khớp mà chưa cần so cả khóa.

"Trung bình" vì hai khóa có thể rơi cùng chỗ, khi đó phải xem thêm. Bảng đầy quá thì map lớn lên và xếp lại.

Đổi lại: map tốn bộ nhớ hơn slice, và thứ tự duyệt không cố định. Cách dùng hay gặp nhất: **lập chỉ mục một lần**, rồi tra nhiều lần. Lập mất `O(sân)`, tra mọi lượt mất `O(lượt)`. Tổng `502.000` bước thay vì `1.000.000.000`.

:::scene data-structures {"kind":"array"}
Bấm Chạy để dò mảng, rồi đổi sang Bảng băm: nhìn số chỗ phải xem khi n là 1 triệu.
:::

## Binary search

Nếu danh sách **đã sắp**, hãy xem phần tử giữa. Lớn hơn thứ cần tìm thì bỏ nửa sau, nhỏ hơn thì bỏ nửa trước. Mỗi bước còn một nửa. Một triệu phần tử cần tối đa 20 bước, vì `2^20` là khoảng một triệu.

Go có sẵn `slices.BinarySearch`. Danh sách chưa sắp thì kết quả sai mà không báo lỗi.

## Sắp xếp

Sắp xếp so sánh tốt tốn `O(n log n)`. `slices.Sort` làm việc đó. Sắp một lần rồi tìm nhiều lần thì đáng. Sắp chỉ để tìm **một** lần thì không: dò thẳng `O(n)` rẻ hơn.

## append: đắt đôi lúc, rẻ tính trung bình

`append` vào slice còn chỗ là `O(1)`. Hết chỗ thì Go cấp mảng lớn hơn và **chép mọi phần tử** sang: `O(n)`. Vì mảng mới lớn hơn theo tỷ lệ chứ không thêm một ô, việc chép thưa dần. Cộng lại, `n` lần append tốn `O(n)`, chia ra mỗi lần là `O(1)`. Gọi đó là chi phí **amortized** (chia đều).

Biết trước cỡ thì xin chỗ luôn: `make([]int, 0, n)`.

## Bộ nhớ cũng có Big-O

Map chỉ mục tốn thêm `O(sân)` bộ nhớ để mua thời gian. Nạp 500.000 lượt vào RAM chỉ để đếm là `O(n)` bộ nhớ. Thường tốt hơn là để database đếm và trả vài dòng.

## Khi hằng số thắng

Big-O bỏ hằng số, nhưng đồng hồ thì không. Với vài chục phần tử nằm liền nhau trong bộ nhớ, dò slice có thể nhanh hơn tra map. Bài RAM và cache đã nói vì sao. Đừng đoán: đo bằng `go test -bench`.

:::key
Tìm vòng lặp nằm trong vòng lặp, kể cả `slices.Contains` bên trong `for`. Khi cả hai cỡ cùng lớn, đó là chỗ treo.
:::

# lam-theo

## Một việc, hai cách

Có ai đặt trùng mã giao dịch không?

:::walk go dup.go
func DupSlow(codes []string) bool {
	for i := 0; i < len(codes); i++ {
		for j := i + 1; j < len(codes); j++ {
			if codes[i] == codes[j] {
				return true
			}
		}
	}
	return false
}

func DupFast(codes []string) bool {
	seen := make(map[string]bool, len(codes))
	for _, c := range codes {
		if seen[c] {
			return true
		}
		seen[c] = true
	}
	return false
}
---
2-3 | Hai vòng lồng: mỗi cặp một lần, `n(n-1)/2` phép so. Với 100.000 mã là gần 5 tỷ.
13 | Map làm "tập đã thấy". Số thứ hai của `make` là chỗ xin sẵn.
14-18 | Một lượt: hỏi map rồi ghi vào. 100.000 mã là 100.000 lượt.
:::

## Cách thứ ba: sắp rồi nhìn hàng xóm

:::parsons go
prompt: Xếp các dòng của hàm tìm số trùng bằng cách sắp một bản sao.
func HasDup(a []int) bool {
	b := slices.Clone(a)
	slices.Sort(b)
	for i := 1; i < len(b); i++ {
		if b[i] == b[i-1] { return true }
	}
	return false
}
:::

Cách này `O(n log n)`, giữa hai cách trên. Nó chép danh sách trước, để không xáo dữ liệu của người gọi.

:::monsport apps/api/src/modules/admin/stats.service.ts
Trang thống kê của MONSPORT cần cộng số lượt theo cụm sân. Nó lập map sân sang cụm **một lần**, rồi đi qua các dòng một lượt:

```ts
const venueOfCourt = new Map(courts.map((c) => [c.id, c.venueId]));
const sumByVenue = (rows: { courtId: string; _count: { _all: number } }[]) => {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const venueId = venueOfCourt.get(row.courtId);
    if (venueId) totals.set(venueId, (totals.get(venueId) ?? 0) + row._count._all);
  }
  return totals;
};
```

`rows` đã được database đếm theo từng sân, nên app không phải nạp từng lượt đặt.
:::

:::pitfall Gọi database trong vòng lặp
Một vòng 500 lượt, mỗi lượt một câu SQL 2 ms, là một giây chỉ để chờ (số ví dụ). Hỏi một lần cho cả lô.
:::

:::pitfall Sắp lại danh sách ở mỗi lần tìm
Sắp `O(n log n)` rồi tìm `O(log n)` trong mỗi request là chậm hơn dò thẳng. Sắp một lần, giữ lại, hoặc dùng map.
:::

## Khi nào không cần tối ưu

Danh sách luôn nhỏ, ví dụ 7 ngày trong tuần, thì viết kiểu dễ đọc nhất. Đường chạy một lần mỗi đêm và mất 2 giây cũng vậy. Tối ưu khi đo thấy chậm, hoặc khi `n` do người dùng quyết định và có thể lớn.
