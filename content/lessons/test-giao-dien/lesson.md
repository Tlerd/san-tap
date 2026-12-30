# doan

## Xanh trên máy, đỏ trên CI

Test "bấm Gửi thì hiện Chờ xác nhận" xanh cả tuần trên máy bạn. Trên CI, cứ vài lần lại đỏ một lần. Code không đổi. Mọi số trong bài là ví dụ.

```js
await page.getByRole('button', { name: 'Gửi yêu cầu' }).click();
await page.waitForTimeout(500);
expect(await page.getByText('Chờ xác nhận').isVisible()).toBe(true);
```

Máy bạn nhận phản hồi sau 120 ms. Máy CI đang chạy nhiều việc, có lúc mất 700 ms.

:::predict
q: Cách sửa nào làm test hết chập chờn mà không làm nó chậm đi?
- Tăng thời gian chờ lên 5000 ms cho chắc chắn
* Chờ tới khi chữ hiện ra, với một hạn tối đa
- Bật chạy lại ba lần cho mọi test trong dự án
- Xóa dòng chờ để test chạy ngay sau cú bấm
why: Chờ cố định luôn sai một trong hai phía: quá ngắn thì đỏ, quá dài thì phí. **Chờ theo trạng thái** đi tiếp ngay khi điều kiện đúng, và chỉ thất bại khi hết hạn. Chạy lại chỉ giấu lỗi.
:::

Gốc của chuyện là thứ tự việc trong vòng lặp sự kiện.

:::sim event-loop
Chọn "Tác vụ dài chặn cú click", đoán bằng các nút "Đoán", rồi bấm "Bước". Cú bấm phải đợi việc đang chạy xong. Mô phỏng không có test runner, DOM hay mạng: nó chỉ cho thấy bạn không đoán được một việc xong sau mấy mili giây.
:::

# hieu

## Chọn tầng test

| Tầng | Chạy gì | Được gì, mất gì |
|---|---|---|
| Kiểm tĩnh | type, lint | rất nhanh, không biết hành vi |
| Unit | một hàm | nhanh, chỉ rõ chỗ sai |
| Component, integration | vài component cùng nhau | gần cách dùng, không có trình duyệt đầy đủ |
| End-to-end (**E2E**) | trình duyệt, server, database | tin cậy nhất, chậm và khó gỡ nhất |

**Test pyramid** khuyên nhiều unit test, ít E2E. **Testing trophy** đặt phần lớn nhất ở tầng integration. Hai hình khác nhau ở trọng tâm, nhưng cùng một câu hỏi: test này cho bạn bao nhiêu **tin tưởng** so với giá của nó?

Đặt mỗi hành vi ở tầng thấp nhất còn bắt được lỗi. Phép tính giá giờ cao điểm: unit. Form gửi đúng body: component. Đặt sân rồi chủ sân thấy đơn: E2E.

## Tìm phần tử như người dùng

Testing Library có một nguyên tắc: test càng giống cách phần mềm được dùng thì càng đáng tin. Người dùng không thấy class CSS. Họ thấy một nút tên "Gửi yêu cầu".

Thứ tự ưu tiên khi tìm:

1. `getByRole` kèm tên. **Role** là vai trò mà trình đọc màn hình nghe được: button, link, dialog.
2. `getByLabelText` cho ô nhập.
3. `getByText` cho chữ thường.
4. `getByTestId` là đường cuối.

Được thêm một lợi ích: nút không tìm được theo role thường cũng khó dùng với người khiếm thị. Đổi class hay bọc thêm `div` thì test vẫn xanh.

Ba tiền tố quyết định cách chờ. `getBy` ném lỗi ngay nếu không có. `queryBy` trả `null`, dùng để khẳng định thứ **không** có. `findBy` trả promise, thử lại tới khi thấy, mặc định tối đa 1000 ms.

## Giả ở ranh giới

Component test không nên cần server thật. Nhưng giả ở đâu? Nếu bạn giả hàm `useBooking`, code gọi mạng không được chạy. Giả ở **ranh giới mạng** thì mọi thứ phía trên vẫn thật.

Cách đơn giản là thay `fetch`. **MSW** đi xa hơn: nó chặn request ở tầng mạng, nên code dùng thư viện gọi HTTP nào cũng được. Playwright có `page.route` để trả lời giả cho một URL. Dùng nó cho dịch vụ bên thứ ba bạn không kiểm soát.

Cái giá: câu trả lời giả có thể lệch server thật. Giữ vài E2E đi hết đường để bắt chỗ lệch.

## Chờ trạng thái, không chờ giờ

Playwright **tự chờ** trước khi thao tác: phần tử phải hiện, đứng yên, nhận được sự kiện và bật. Khẳng định như `await expect(locator).toBeVisible()` cũng thử lại tới hạn. Locator tìm lại phần tử mỗi lần dùng, nên render lại không làm nó cũ.

Với hẹn giờ trong code, dùng **đồng hồ giả**. `vi.useFakeTimers()` thay `setTimeout`, và `vi.advanceTimersByTime(3400)` tua 3,4 giây ngay lập tức. Nhớ trả đồng hồ thật bằng `vi.useRealTimers()`.

:::scene render-pipeline {"mode": "test"}
Để server trả sau 700ms và bấm “Chạy”, rồi bật chờ theo trạng thái.
:::

## Test chập chờn

**Flaky** là cùng một code mà lúc xanh lúc đỏ. Luôn có một thứ test không kiểm soát:

- thời gian: chờ cố định, múi giờ, "hôm nay";
- dữ liệu chung: test trước để lại đơn cho test sau;
- thứ tự: hai request về không theo thứ tự gửi;
- bên ngoài: mạng, dịch vụ của người khác.

Playwright gọi test đỏ lần đầu nhưng xanh khi chạy lại là "flaky". Retry giúp thấy nó, không chữa nó. Một bộ test hay đỏ giả sẽ bị mọi người bỏ qua, kể cả lúc nó đỏ thật.

## Test hình ảnh

`toHaveScreenshot()` chụp ảnh và so với ảnh chuẩn. Nó bắt được lỗi bố cục mà khẳng định bằng chữ không thấy. Nhưng ảnh khác nhau theo hệ điều hành, font và phần cứng. Tạo và so ảnh trong cùng một môi trường, thường là CI. Và đọc ảnh khác trước khi nhận ảnh mới.

:::key
Tìm theo thứ người dùng thấy. Giả ở ranh giới. Chờ điều kiện, có hạn.
:::

# lam-theo

## Hàm chờ tự viết

`findBy` và khẳng định của Playwright dựa trên cùng một ý: thử, ngủ một chút, thử lại, tới hạn thì báo lỗi cuối.

:::walk javascript wait.mjs
export async function waitFor(check, { timeout = 1000, interval = 50 } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await new Promise((done) => setTimeout(done, interval));
    }
  }
}
---
1 | `check` ném lỗi khi điều kiện chưa đúng.
2 | Hạn tính một lần, trước lần thử đầu.
4-5 | Đúng là trả về ngay, không chờ thêm.
7 | Hết hạn thì ném đúng lỗi của lần thử cuối, để biết vì sao.
8 | Chưa hết hạn thì nghỉ rồi thử lại.
:::

:::parsons javascript
prompt: Xếp các bước của một component test. Form tải danh sách sân ngay khi render. Chỉ đọc request sau khi giao diện báo xong.
const api = fakeApi({ status: 'PENDING' });
render(<BookingForm />);
await fillForm(screen);
fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));
expect(await screen.findByText('Chờ xác nhận')).toBeTruthy();
const [, request] = api.mock.calls.at(-1);
:::

## Trong MONSPORT

:::monsport apps/web/src/components/Toast.test.tsx
Test khóa đúng thời điểm thông báo biến mất, không chờ giây nào. `status` là phần tử tìm bằng `getByRole('status')`:

```ts
act(() => {
  vi.advanceTimersByTime(3399);
});
expect(status.querySelector('.toast')?.textContent).toBe('Sắp ra mắt');

act(() => {
  vi.advanceTimersByTime(1);
});
expect(status.querySelector('.toast')).toBeNull();
```

`BookingForm.test.tsx` thay `fetch` bằng `vi.stubGlobal`, điền form qua nhãn như "Ngày" và "Bắt đầu", rồi kiểm body đã gửi. Script E2E ở `.agents/skills/verify-flow/scripts/lib.mjs` dùng `playwright-core`: hàm `clickFor` bấm và chờ đúng response API do cú bấm gây ra. CI chạy script này trên web và mobile.
:::

:::pitfall Test chi tiết cài đặt
Khẳng định state nội bộ, tên hàm hay class CSS thì refactor đúng cũng làm đỏ. Khẳng định thứ người dùng thấy và request được gửi đi.
:::

:::pitfall Khẳng định vắng mặt quá sớm
`expect(queryByText('Lỗi')).toBeNull()` ngay sau cú bấm luôn xanh, vì chưa có gì kịp xảy ra. Chờ một dấu hiệu việc đã xong rồi mới khẳng định vắng mặt.
:::

## Khi nào không cần

Trang tĩnh không có logic không cần component test cho từng thẻ. Thử nghiệm sẽ bỏ trong tuần thì bấm tay là đủ. Test hình ảnh chỉ đáng cho vài màn hình mà bố cục là giá trị chính.
