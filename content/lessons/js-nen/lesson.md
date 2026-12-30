# doan

## Xem sân rẻ nhất, cả danh sách đảo lộn

Trang một cụm sân hiện ba sân theo đúng thứ tự: Sân 1, Sân 2, Sân 3. Bạn thêm nút "Rẻ nhất". Khách bấm, ô gợi ý hiện đúng Sân 3. Nhưng danh sách phía trên cũng nhảy thành Sân 3, Sân 1, Sân 2. Giá là số ví dụ.

```js title="cheapest.mjs"
const courts = [
  { name: 'Sân 1', price: 90000 },
  { name: 'Sân 2', price: 120000 },
  { name: 'Sân 3', price: 80000 },
];

function cheapest(list) {
  return list.sort((a, b) => a.price - b.price)[0];
}

console.log(cheapest(courts).name);
console.log(courts[0].name);
```

:::predict
q: Dòng in cuối cùng, `courts[0].name`, cho ra gì?
- `Sân 1`, vì hàm chỉ nhận một bản sao của mảng
* `Sân 3`, vì `sort` đã sắp lại chính mảng `courts`
- `undefined`, vì `sort` làm rỗng mảng gốc
- Lỗi, vì `courts` khai báo bằng `const`
why: Biến `list` và `courts` cùng trỏ vào **một** mảng. `sort` sắp ngay tại chỗ rồi trả về chính mảng đó. `const` chỉ cấm gán lại tên `courts`, không cấm đổi nội dung.
:::

Callback trong JavaScript còn chạy rất lâu sau khi hàm bao ngoài đã xong. Xem thứ tự đó trước, rồi ta giải thích vì sao callback vẫn thấy được biến.

:::sim event-loop
Chọn "setTimeout và Promise". Bấm các nút "Đoán" theo thứ tự bạn nghĩ, rồi bấm "Bước". Mô phỏng chỉ cho thấy thứ tự chạy, không vẽ biến mà callback nhớ.
:::

# hieu

## Binding: tên trỏ vào giá trị

**Binding** là mối nối giữa một tên và một giá trị. `const` cấm nối tên sang giá trị khác. `let` cho phép. Cả hai chỉ sống trong khối `{ }` chứa chúng, gọi là **block scope**.

`var` cũ sống theo cả hàm. Vì vậy vòng `for (var i ...)` chỉ có **một** `i` chung. Với `for (let i ...)`, mỗi lượt lặp có một `i` riêng.

Đọc một biến `let` trước dòng khai báo thì lỗi `ReferenceError`. Đoạn từ đầu khối tới dòng đó gọi là **temporal dead zone** (vùng chết tạm thời).

Giá trị có hai loại. **Primitive** (số, chuỗi, boolean, `null`, `undefined`, `symbol`, `bigint`) không sửa được. **Object** (kể cả mảng, hàm) sửa được, và biến chỉ giữ đường dẫn tới nó. Gán hay truyền tham số là chép đường dẫn, không chép object.

## Closure: hàm mang theo phạm vi của nó

**Closure** là hàm cùng với các biến ở nơi nó được tạo ra. Hàm ngoài trả về xong, các biến ấy vẫn sống nếu còn hàm trong dùng tới.

```js
function counter() {
  let count = 0;                 // không ai bên ngoài chạm được
  return { add: () => ++count };
}
```

Closure nhớ **biến**, không nhớ giá trị lúc tạo. Đổi biến sau đó, hàm đọc thấy giá trị mới. Đây cũng là cách làm dữ liệu riêng tư không cần class.

## this: phụ thuộc cách gọi

Java gắn `this` với object. JavaScript quyết định `this` **lúc gọi**, với hàm thường:

| Cách gọi | `this` là |
|---|---|
| `court.label()` | `court` |
| `const f = court.label; f()` | `undefined` trong module và class |
| `f.call(other)` hoặc `f.bind(other)` | `other` |
| `new Court()` | object mới |

**Arrow function** `() => {}` không có `this` riêng. Nó dùng `this` của nơi nó được viết. Vì vậy `setTimeout(court.label, 0)` mất `this`, còn `setTimeout(() => court.label(), 0)` thì không.

:::scene event-loop {"scenario": "order"}
Đoán thứ tự in của bốn lệnh, rồi bấm “Chạy” và nhìn callback chờ ở hàng nào.
:::

## Prototype: chỗ tìm tiếp khi không thấy

Mỗi object có một liên kết ẩn tới **prototype**. Đọc `court.label` mà `court` không có, engine tìm ở prototype, rồi prototype của nó, tới `null`. `class` là cách viết gọn cho chuỗi này: method nằm một bản trên `Court.prototype`, mọi instance dùng chung. Đây là tra cứu lúc chạy, không phải bảng kế thừa cố định như Java.

## Module: file có phạm vi riêng

**ES module** (ESM) là file dùng `import` và `export`. Mỗi module có phạm vi riêng và tự chạy ở strict mode. Module chỉ được thực thi **một lần**, nên mọi nơi import dùng chung một bản. Binding được import là **live binding**: bên export đổi giá trị thì bên import thấy ngay, nhưng bên import không gán lại được.

Hệ quả: một biến `let cache = ...` ở đầu module là biến toàn cục của cả app. Test chạy chung tiến trình cũng thấy nó.

## So sánh

`===` so kiểu và giá trị, không ép kiểu. `==` ép kiểu theo nhiều luật khó nhớ, nên tránh. Với object, cả hai chỉ hỏi "có cùng một object không". Hai object giống hệt nhau về nội dung vẫn khác nhau.

`NaN === NaN` cho `false`. Dùng `Number.isNaN`. `Object.is` coi `NaN` bằng `NaN`; React dùng đúng phép này để biết state có đổi không.

## Bất biến: tạo mới đúng chỗ đã đổi

**Immutability** nghĩa là không sửa object cũ. Muốn đổi giá một sân, bạn tạo mảng sân mới và object sân mới. Những sân khác giữ **nguyên đường dẫn cũ**. Đó là **structural sharing**: so hai đường dẫn là biết nhánh nào đổi.

| Sửa tại chỗ | Trả bản mới |
|---|---|
| `sort`, `reverse`, `splice` | `toSorted`, `toReversed`, `toSpliced` |
| `push` | `[...list, x]` |
| `list[i] = x` | `list.with(i, x)` |

`map`, `filter` luôn trả mảng mới, nhưng object bên trong vẫn là object cũ. Spread `{ ...venue }` chỉ chép **một tầng**. `structuredClone` chép sâu, nên mọi nhánh đều thành mới và mất structural sharing.

## Tiền: đếm bằng số nguyên

Mọi `number` là số thực 64 bit. `0.1 + 0.2` cho `0.30000000000000004`, vì 0.1 không viết hết được trong hệ nhị phân. Với tiền Việt, giữ **số đồng nguyên**. Số nguyên chính xác tới `Number.MAX_SAFE_INTEGER`, khoảng 9 triệu tỷ.

Chia tiền vẫn phải quyết định phần dư. `100000 / 3` không nguyên. Một cách: mỗi người `33333`, một người trả thêm `1`. Làm tròn từng người rồi cộng lại có thể lệch tổng.

## Ngày giờ: mốc thời gian khác lịch treo tường

`Date` lưu một **mốc**: số mili giây từ 1970 theo UTC. Giờ và ngày bạn thấy còn tùy múi giờ.

- `new Date('2027-03-05')` là nửa đêm **UTC**.
- `new Date('2027-03-05T00:00')` là nửa đêm **giờ máy đang chạy**.
- `new Date(2027, 2, 5)` là ngày 5 tháng **3**, vì tháng đếm từ 0.

Gửi giữa các máy, hãy ghi rõ độ lệch, ví dụ `2027-03-05T19:00:00+07:00`. API mới `Temporal` tách hẳn mốc thời gian, ngày lịch và múi giờ. MDN ghi nó mới đạt Baseline năm 2026, nên hãy kiểm trình duyệt đích trước khi dùng.

:::key
Object được chia sẻ qua đường dẫn. Muốn đổi, hãy tạo mới **đúng nhánh đã đổi**. Tiền giữ số nguyên, giờ giữ kèm múi giờ.
:::

# lam-theo

## Một kho giữ chỗ dùng closure

:::walk javascript holds.mjs
export function createHolds(now, ttl) {
  const holds = new Map();

  function holder(slot) {
    const h = holds.get(slot);
    return h && h.until > now() ? h.user : null;
  }

  function hold(slot, user) {
    const current = holder(slot);
    if (current && current !== user) return false;
    holds.set(slot, { user, until: now() + ttl });
    return true;
  }

  return { hold, holder };
}
---
1 | `now` được đưa vào, nên test điều khiển được thời gian. `ttl` là số mili giây giữ chỗ.
2 | `holds` chỉ hàm bên trong chạm được. Không có cách nào sửa nó từ ngoài.
4-7 | Hết hạn thì coi như không ai giữ. Không cần hẹn giờ để xóa.
9-14 | Người khác đang giữ thì từ chối. Chính chủ gọi lại thì được gia hạn.
16 | Trả ra hai hàm. Chúng không dùng `this`, nên tách ra gọi riêng vẫn chạy.
:::

:::parsons javascript
prompt: Xếp các dòng để đổi giá một sân mà không sửa mảng cũ.
export function setPrice(courts, id, price) {
  return courts.map((court) =>
    court.id === id
      ? { ...court, price }
      : court,
  );
}
:::

## Trong MONSPORT

:::monsport packages/shared/src/booking-time.ts
MONSPORT tính giá theo từng nửa giờ bằng số nguyên:

```ts
export function bookingPrice(startAt: Date, endAt: Date, priceNormal: number, pricePeak: number): number {
  let hourlySum = 0;
  for (let t = startAt.getTime(); t < endAt.getTime(); t += SLOT) {
    const minute = minuteOfDayVN(new Date(t));
    hourlySum += minute >= PEAK_START && minute < PEAK_END ? pricePeak : priceNormal;
  }
  return Math.round(hourlySum / 2);
}
```

Giá là giá **một giờ**. Hàm cộng giá giờ của từng nửa giờ, rồi chia đôi **một lần** ở cuối. Nó chỉ làm tròn một lần. `minuteOfDayVN` cộng cố định 7 giờ vào mốc UTC, nên kết quả không phụ thuộc múi giờ của máy chủ. Cách này đúng vì Việt Nam hiện không đổi giờ theo mùa.
:::

:::pitfall Truyền method làm callback
`button.addEventListener('click', court.book)` mất `court`. Trong handler của DOM, `this` là phần tử được gắn sự kiện. Viết `() => court.book()` hoặc `court.book.bind(court)`.
:::

:::pitfall Sửa tham số được truyền vào
Hàm nhận mảng rồi `sort` hay `splice` sẽ đổi dữ liệu của người gọi. React so đường dẫn, nên còn bỏ qua cả việc vẽ lại.
:::

## Khi nào không cần bất biến

Mảng bạn vừa tạo trong chính hàm đó, chưa ai khác thấy, thì `push` thoải mái. Vòng lặp xử lý hàng trăm nghìn phần tử cũng vậy: chép lại mỗi bước tốn thời gian và bộ nhớ. Luật thực dụng: **đã chia sẻ thì không sửa**.
