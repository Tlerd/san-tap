# doan

## Compiler xanh, hóa đơn ra mười một chữ số

Màn hình thu tiền cộng tiền sân với tiền thuê vợt. Một hôm khách thấy tổng là `16000020000đ` thay vì `180000đ`. `tsc` không báo gì. Số trong bài là ví dụ.

```ts title="total.ts"
type Booking = { priceTotal: number };

const booking = (await (await fetch('/api/bookings/1')).json()) as Booking;
const total = booking.priceTotal + 20000;
```

Một bản server mới đã trả `"priceTotal": "160000"`, có dấu ngoặc kép.

:::predict
q: Vì sao compiler không chặn được lỗi này?
- Vì `number` trong TypeScript nhận cả chuỗi chữ số
- Vì `tsc` chỉ kiểm file test, không kiểm file giao diện
* Vì type bị xóa trước khi chạy, và `as` chỉ là lời khẳng định của bạn
- Vì `fetch` chạy trước khi compiler đọc tới file này
why: Compiler kiểm **code**, không kiểm **dữ liệu** tới lúc chạy. `as Booking` bảo nó tin bạn. Lúc chạy không còn type nào, nên `"160000" + 20000` nối chuỗi thành `"16000020000"`.
:::

Type cũng không đổi thứ tự chạy của code. Xem lại chuyện đó để tách hai thứ: cái compiler kiểm và cái engine làm.

:::sim event-loop
Chọn "Thứ tự của await" và bấm "Bước". Mô phỏng chạy JavaScript thuần: thêm type vào đoạn code này không đổi một bước nào. Nó không mô phỏng việc kiểm type.
:::

# hieu

## TypeScript là hai việc tách rời

**Kiểm type** (type checking) đọc code và báo mâu thuẫn. **Xóa type** (type erasure) bỏ chú thích, còn lại JavaScript. Công cụ build và Node có thể xóa mà không kiểm.

Node chạy thẳng file `.ts` bằng cách xóa type. Nó không đọc `tsconfig.json` và không kiểm gì. Cú pháp sinh ra code lúc chạy, như `enum` hay parameter properties, cần biến đổi nên cách này không nhận. Muốn bắt lỗi type, chạy `tsc --noEmit` trong CI.

Từ TypeScript 6.0, `strict` bật mặc định. Trong đó `strictNullChecks` buộc bạn xử lý `null` trước khi dùng.

:::scene event-loop {"scenario": "await"}
Bấm “Chạy”: xóa type không đổi thứ tự nào ở đây, vì stack và hàng đợi chỉ thấy JavaScript.
:::

## Structural typing: giống hình là được

Java hỏi tên: class có khai báo `implements` không. TypeScript hỏi **hình dạng**: đủ field đúng type thì khớp.

```ts
type Named = { name: string };
const court = { name: 'Sân 1', price: 90000 };
const n: Named = court;            // được: thừa field không sao
```

Hệ quả: `type CourtId = string` và `type UserId = string` là **một** type. Muốn tách, thêm một dấu riêng, gọi là **brand**: `string & { readonly __brand: 'CourtId' }`.

Ngoại lệ: object literal viết thẳng vào chỗ nhận bị kiểm **thừa field**, để bắt lỗi gõ sai tên.

## Union và narrowing

**Union** `string | null` nghĩa là một trong các type. Trước khi dùng phần riêng, bạn **thu hẹp** (narrowing) bằng code thật: `typeof`, `===`, `in`, `Array.isArray`, `instanceof`. Compiler đọc các nhánh `if` và biết trong mỗi nhánh còn type nào.

## Discriminated union: trạng thái không nói dối

Nhiều cờ rời nhau cho phép trạng thái vô nghĩa:

```ts
type Bad = { paid: boolean; cancelled: boolean; paidAt?: string; reason?: string };
```

**Discriminated union** cho mỗi trạng thái một field nhãn chung và đúng những field của nó:

```ts
type Booking =
  | { status: 'pending'; deadline: number }
  | { status: 'confirmed'; confirmedAt: number }
  | { status: 'cancelled'; reason: string };
```

`switch (b.status)` thu hẹp từng nhánh. Để compiler báo khi thêm trạng thái mới, nhánh `default` gán vào type `never` (không có giá trị nào). Thêm `'no_show'` mà quên xử lý thì dòng đó lỗi.

## Generic: giữ liên hệ giữa đầu vào và đầu ra

```ts
function first<T>(list: T[]): T | undefined {
  return list[0];
}
```

`T` là tham số type, suy ra từ lời gọi. Đưa `Court[]` thì nhận `Court | undefined`. Dùng `any` thì liên hệ đó mất. `<T extends { id: string }>` là ràng buộc: `T` phải có `id`.

## unknown và any

Cả hai đều nhận mọi giá trị. `any` **tắt** kiểm: gọi gì cũng được, và nó lan sang biến khác. `unknown` **đòi** bạn thu hẹp trước khi dùng. `response.json()` trả `Promise<any>`, nên lỗi ở đầu bài không ai chặn. Ghi `const data: unknown = await res.json()`.

`as` không đổi dữ liệu. `satisfies` kiểm một giá trị khớp type mà vẫn giữ type hẹp đã suy ra.

## Kiểm ở biên

**Biên** là nơi dữ liệu từ ngoài vào: response, body request, `localStorage`, biến môi trường, tham số URL. Ở đó phải kiểm **bằng code chạy thật**, gọi là parse: nhận `unknown`, trả type đã biết hoặc lỗi.

Thư viện như **Zod** cho viết schema một lần, rồi suy ra type từ nó bằng `z.infer`. Type và phép kiểm không lệch nhau được. `parse` ném lỗi, còn `safeParse` trả `{ success, data | error }`.

:::key
Type là lời hứa về **code**, bị xóa lúc chạy. Dữ liệu từ ngoài vào phải được **parse** ở biên. Bên trong biên thì tin type.
:::

# lam-theo

## Parse một response giá

:::walk typescript parsePrice.ts
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function parsePrice(input: unknown): Result<{ priceTotal: number }> {
  if (typeof input !== 'object' || input === null || !('priceTotal' in input)) {
    return { ok: false, error: 'thiếu priceTotal' };
  }
  const { priceTotal } = input;
  if (typeof priceTotal !== 'number' || !Number.isInteger(priceTotal) || priceTotal < 0) {
    return { ok: false, error: 'priceTotal phải là số nguyên không âm' };
  }
  return { ok: true, value: { priceTotal } };
}
---
1 | Kết quả là discriminated union theo `ok`. Người gọi buộc phải xét trước khi lấy `value`.
3 | Vào là `unknown`, không phải `any`.
4-6 | `typeof null` là `'object'`, nên phải loại `null` riêng.
8 | Kiểm cả kiểu lẫn luật. `NaN` là `number` nhưng không phải số nguyên.
11 | Trả object mới chỉ có field đã kiểm. Field lạ không lọt vào.
:::

:::parsons typescript
prompt: Xếp switch có kiểm tra đủ trạng thái.
function label(b: Booking): string {
  switch (b.status) {
    case 'pending': return 'Chờ xác nhận';
    case 'confirmed': return 'Đã xác nhận';
    case 'cancelled': return b.reason;
    default: return b satisfies never;
  }
}
:::

## Trong MONSPORT

:::monsport packages/shared/src/booking.ts
MONSPORT khai báo schema Zod một lần, type suy ra từ đó:

```ts
export const BookingStatus = z.enum(['PENDING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED']);
export type BookingStatus = z.infer<typeof BookingStatus>;

export const CreateBookingRequest = z.object({
  courtId: z.uuid(),
  startAt: Instant,
  endAt: Instant,
});
export type CreateBookingRequest = z.infer<typeof CreateBookingRequest>;
```

Phía server, `bookings.controller.ts` nhận `body: unknown`, gọi `CreateBookingRequest.safeParse(body)` và trả lỗi 400 khi sai. Phía client, hàm `api<T>` ép `body as T`. Vài nơi kiểm thêm bằng schema, như màn thống kê của admin. Server và client dùng chung package nên type khớp lúc viết code. Bản client cũ gặp server mới thì không có gì bảo đảm.
:::

:::pitfall Dập lỗi bằng `any` hoặc `!`
`value!` bảo compiler "không null đâu". Nó không kiểm gì lúc chạy. Mỗi `any`, `as`, `!` là một chỗ bạn tự chịu. Giữ chúng ít và có lý do.
:::

:::pitfall Import type như giá trị khi chạy bằng Node
Node chỉ xóa chú thích. Import một type mà không ghi `type` sẽ thành import thật và lỗi lúc chạy. Viết `import type { Booking } from './booking.ts'`.
:::

## Khi nào đừng cầu kỳ

Script chạy một lần không cần brand hay generic lồng nhau. Type khó đọc hơn code thì bớt lại. Dữ liệu do chính hàm bên trên vừa tạo cũng không cần parse lại.
