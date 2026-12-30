# doan

## Đặt xong mà lịch vẫn trống

Khách mở trang sân, xem giờ trống, chuyển sang trang "Của tôi", rồi quay lại. Lần nào trang sân cũng quay vòng 2 giây, dù dữ liệu vừa tải 5 giây trước (số ví dụ).

Bạn thêm một biến cache đơn giản: tải một lần, giữ mãi trong bộ nhớ.

```js title="cache_v1.mjs"
const cache = new Map();

async function getSlots(key) {
  if (!cache.has(key)) cache.set(key, await fetchSlots(key));
  return cache.get(key);
}
```

Trang hiện ngay. Nhưng khách đặt 19:00, quay lại, và 19:00 vẫn hiện là trống.

:::predict
q: Cache trên còn một lỗi nữa. Hai component cùng gọi `getSlots('san3')` ở cùng một thời điểm, khi cache đang rỗng. Chuyện gì xảy ra?
- Component thứ hai đợi component đầu vì `await` khóa biến `cache` lại
* Cả hai đều thấy chưa có gì, nên mạng nhận hai request giống hệt nhau
- Lời gọi thứ hai ném lỗi vì `Map` đang được ghi dở
- Chỉ có một request, vì trình duyệt tự gộp các lời gọi trùng nhau
why: `cache.set` chỉ chạy **sau** khi `await` xong. Trong lúc đó `cache.has` vẫn trả `false`. JavaScript không khóa gì cả. Muốn gộp, phải lưu **promise** đang chạy, không chỉ kết quả.
:::

Mấu chốt là thứ tự: code sau `await` chạy muộn hơn code gọi hàm.

:::sim event-loop
Ở "Đoạn code", chọn "Thứ tự của await". Đoán thứ tự in, rồi bấm "Bước". Mô phỏng không có mạng hay cache, chỉ cho thấy phần sau `await` phải xếp hàng chờ.
:::

# hieu

## Hai loại state

Bài giao diện React Native đã cho một màn hình bốn trạng thái và cách bỏ response cũ. Bài này đi tiếp: nhiều màn hình cùng dùng một dữ liệu, rồi có người ghi vào nó.

| | State của giao diện | Dữ liệu server |
|---|---|---|
| Ví dụ | tab đang mở, ô đang gõ | giờ trống, danh sách trận |
| Ai là chủ | trình duyệt của bạn | database ở server |
| Có thể cũ không | không | luôn có thể |

Cái bạn giữ trong trình duyệt chỉ là **bản sao** của dữ liệu server. Bản sao có tuổi. Người khác sửa bản gốc mà bạn không hay. Vì vậy câu hỏi không phải "lưu ở đâu", mà là "cũ tới mức nào thì chấp nhận được".

## Khóa của một bản sao

Mỗi bản sao cần một **khóa** nói đủ nó là câu trả lời cho câu hỏi nào: `slots?court=3&date=2026-12-26`. Thiếu `date` trong khóa thì thứ bảy đọc trúng dữ liệu thứ sáu.

## Stale-while-revalidate

**Stale** nghĩa là đã quá hạn tươi. **Revalidate** là hỏi lại server. Cách làm: còn tươi thì dùng luôn. Đã cũ thì **vẫn hiện ngay bản cũ**, đồng thời tải lại ngầm và thay khi có.

Tên này đến từ header `Cache-Control: stale-while-revalidate` trong RFC 5861, dành cho cache HTTP. Thư viện như TanStack Query áp cùng ý vào giao diện. Mặc định của nó coi dữ liệu cũ ngay (`staleTime` bằng 0). Nó tải lại khi component mới gắn vào, khi cửa sổ được focus lại, hoặc khi mạng trở lại.

Bản cũ đủ tốt để **xem**. Nó không đủ tốt để **quyết định**. Server vẫn phải kiểm trùng lúc đặt, như bài transaction đã làm.

## Gộp request trùng

**Dedupe** là: khi đã có request đang bay cho một khóa, người hỏi sau nhận lại chính promise đó. Cần một `Map` từ khóa tới promise, và xóa mục khi xong.

## Làm mất hiệu lực sau khi ghi

Đặt sân xong, bạn biết chắc bản sao giờ trống đã sai. **Invalidation** là đánh dấu nó cũ, rồi tải lại. Đừng xóa trắng: màn hình sẽ nhấp nháy, và nếu tải lại lỗi thì khách không còn gì để xem.

Có một bẫy về thời gian. Xét ba mốc:

1. Request A đọc giờ trống được gửi.
2. Bạn đặt sân xong và đánh dấu khóa là cũ.
3. Response A về, mang dữ liệu **trước** khi đặt.

Nếu cache tin response A là mới, 19:00 lại hiện trống. Cách chữa: mỗi khóa giữ một **số thế hệ**. Invalidation tăng số. Response của thế hệ cũ thì bỏ.

:::scene render-pipeline {"mode": "data"}
Bấm “Chạy” để thấy response A về trễ, rồi bật số thế hệ và chạy lại.
:::

## Lạc quan khi có nhiều lệnh đang chờ

Khách thả tim ba sân liên tiếp. Cách "chụp danh sách cũ rồi gán lại khi lỗi" hỏng ở đây. Lệnh một lỗi, bạn gán lại ảnh chụp trước lệnh một, và xóa luôn tim của lệnh hai, ba.

Cách đúng: giữ hai thứ tách nhau.

- `confirmed`: điều server đã xác nhận.
- `pending`: danh sách lệnh đang chờ, theo thứ tự.

Màn hình hiện `confirmed` rồi áp lần lượt các lệnh trong `pending`. Lệnh bị từ chối chỉ cần rút khỏi danh sách. Không có ảnh chụp nào để gán đè.

## Form và lỗi

Kiểm ở trình duyệt giúp khách sửa sớm. HTML có sẵn `required`, `type="email"`, `pattern`. Nhưng ai cũng gửi được request không qua form, nên server phải kiểm lại.

Lỗi có ba loại, mỗi loại một chỗ hiển thị:

| Lỗi | Ví dụ | Hiện ở đâu |
|---|---|---|
| một ô sai | số điện thoại thiếu số | cạnh ô đó, giữ nguyên chữ đã gõ |
| cả lệnh bị từ chối | giờ vừa có người đặt | đầu form, kèm việc làm tiếp |
| không biết kết quả | mất mạng giữa chừng | "đang kiểm tra", rồi hỏi server |

Loại thứ ba không được tự gửi lại lệnh ghi một cách mù quáng. Bài timeout và idempotency đã giải thích vì sao.

Tải dữ liệu lỗi mà đã có bản cũ thì **giữ bản cũ** và báo nhẹ. Chỉ hiện màn hình lỗi toàn trang khi không có gì để xem.

## URL cũng là state

Ngày đang chọn, môn, bộ lọc: đặt chúng lên URL, ví dụ `/san/3?date=2026-12-26`. Khách tải lại trang không mất, nút Back chạy đúng, và gửi link cho bạn bè được. Đọc bằng `URLSearchParams`, rồi **kiểm tra** giá trị, vì ai cũng sửa được URL.

Đừng đặt lên URL: mật khẩu, mã OTP, token. URL nằm trong lịch sử trình duyệt và log server. Chữ đang gõ dở cũng chưa cần.

:::key
Dữ liệu server trong giao diện là **bản sao có tuổi**. Đặt khóa đủ, gộp request, làm cũ sau khi ghi, và bỏ response thuộc thế hệ cũ.
:::

# lam-theo

## Một ô cache cho mỗi khóa

Ví dụ viết bằng Go để bạn thấy ý tưởng không phụ thuộc trình duyệt. Bài tập làm cùng việc bằng JavaScript.

:::walk go cache.go
type entry struct {
	data  []string
	at    time.Time
	stale bool
	gen   int
}

func (c *Cache) Invalidate(key string) {
	e := c.entries[key]
	e.gen++
	e.stale = true
}

func (c *Cache) Fresh(key string) bool {
	e := c.entries[key]
	return e.data != nil && !e.stale && c.now().Sub(e.at) < c.ttl
}

func (c *Cache) Store(key string, gen int, data []string) {
	e := c.entries[key]
	if gen != e.gen {
		return
	}
	e.data, e.at, e.stale = data, c.now(), false
}
---
1-6 | Một mục giữ dữ liệu, lúc tải, cờ đã cũ và số thế hệ.
8-12 | Ghi xong thì tăng thế hệ và đánh dấu cũ. Dữ liệu vẫn còn để hiện.
14-17 | Tươi khi có dữ liệu, chưa bị đánh dấu và chưa quá `ttl`. Đồng hồ được tiêm vào để test.
19-25 | Người tải nhớ `gen` lúc bắt đầu. Nếu trong lúc chờ có invalidation, kết quả bị bỏ.
:::

Đoạn này bỏ qua khóa đồng thời để gọn. Trong Go thật, `Map` dùng chung cần mutex.

:::parsons js
prompt: Xếp hàm gộp request cho một khóa.
function load(key) {
  if (inFlight.has(key)) return inFlight.get(key);
  const promise = fetcher(key).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}
:::

## MONSPORT làm gì

:::monsport apps/mobile/src/features/lobby/useLobbyMatches.ts
Danh sách trận được tải lại khi có tín hiệu đổi từ server. Nếu đang có một lượt tải, hàm `reload` không gửi thêm, chỉ ghi nhớ rằng cần tải lại:

```ts
const reload = useCallback(() => {
  if (inFlight.current) {
    pending.current = true;
    return;
  }
  fetchRef.current();
}, []);
```

Xong lượt hiện tại, nó tải **đúng một** lượt nữa. Mười tín hiệu dồn dập trong một lượt chỉ sinh thêm một lượt. Đây khác dedupe: tín hiệu mới đến nghĩa là response đang bay có thể đã cũ, nên phải hỏi lại một lần.

App này không dùng thư viện cache truy vấn. Mỗi hook tự giữ state và tự bỏ response cũ.
:::

:::pitfall Chép dữ liệu server vào state khác
Bạn chép `slots` từ cache vào `useState` để "sửa cho tiện". Từ đó có hai bản, và bản chép không bao giờ được làm mới. Hãy đọc thẳng từ cache và tính phần hiển thị ngay khi vẽ.
:::

:::pitfall Lạc quan rồi quên tải lại
Server nhận lệnh nhưng có thể đổi thêm thứ bạn không đoán được, như giá hay thứ tự chờ. Sau khi server trả lời, dùng dữ liệu nó trả về, hoặc đánh dấu khóa là cũ.
:::

## Khi nào không cần cache

Một trang, một lần tải, không ghi gì: `fetch` trong effect là đủ. Cần cache khi nhiều nơi dùng chung dữ liệu, khi người dùng đi qua lại, hoặc khi ghi xong phải làm mới chỗ khác. Lúc đó hãy dùng thư viện có sẵn. Bạn viết tay ở bài tập để hiểu nó làm gì, không phải để thay nó.
