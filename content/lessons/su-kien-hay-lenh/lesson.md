# doan

## Đã có hàng đợi mà vẫn dính nhau

Chuyện giả định, số là ví dụ. Sau khi xác nhận đơn, service đặt sân gửi ba message vào ba hàng đợi: `sms-send`, `loyalty-add` và `stats-record`.

Đội tin nhắn đổi tên hàng đợi của họ thành `sms-send-v2`. Họ sửa service của mình và deploy. Service đặt sân không ai sửa. Nó vẫn ghi vào `sms-send` trong 2 giờ. Mỗi giờ có 40 đơn được xác nhận.

:::predict
q: Không service nào báo lỗi. Hai giờ đó kết thúc ra sao?
- Service đặt sân lỗi ngay, vì hàng đợi cũ không còn ai đọc
- Hàng đợi tự chuyển 80 message sang hàng đợi tên mới
- Không mất gì, vì có hàng đợi nên hai đội không còn phụ thuộc nhau
* 80 khách không có tin, vì bên gửi vẫn phải biết đích đến của từng bên nhận
why: Ghi vào một hàng đợi không ai đọc vẫn thành công. 2 giờ × 40 đơn = 80 message nằm im. Hàng đợi tách **thời điểm** xử lý, không tách **hiểu biết**: bên gửi vẫn biết ai nhận và họ cần gì.
:::

Hàng đợi là đường ống. Thứ quyết định độ dính là **nội dung** bạn bỏ vào ống. Trước khi đi tiếp, hãy xem một chuyện hẹp hơn: một sự kiện báo điều chưa xảy ra.

:::sim outbox-crash
Chọn "Gửi rồi ghi DB", để điểm sập "Giữa hai bước", bấm "Bước" tới hết và đọc ô "Kết quả": hệ thống đã báo một sự việc không có thật. Sau đó chọn "Outbox + relay", "Sau publish, trước đánh dấu". Chạy hai lần, tắt rồi bật "Consumer có inbox để bỏ message trùng".
:::

Sim này cho thấy hai luật của sự kiện. Chỉ báo việc **đã commit**. Mỗi sự kiện cần một ID ổn định để bên nhận nhận ra bản lặp. Bài outbox đã dạy cách làm, bài này bàn **nội dung** của tin.

# hieu

## Lệnh và sự kiện

**Lệnh** (command) bảo một bên cụ thể làm một việc: "gửi SMS cho khách này". **Sự kiện** (event) kể một việc đã xảy ra: "đơn 42 đã được xác nhận". Bên nào quan tâm thì tự quyết phải làm gì.

| Câu hỏi | Lệnh | Sự kiện |
|---|---|---|
| Tên dạng gì | mệnh lệnh: `SendSms` | quá khứ: `BookingConfirmed` |
| Có mấy bên nhận | đúng một | không, một hoặc nhiều |
| Ai quyết định hành động | bên gửi | bên nhận |
| Thêm một việc mới | sửa bên gửi | thêm bên đăng ký nghe |

Đổi tên không đủ. `SmsRequested` hay một trường `send_sms: true` vẫn là lệnh đội lốt. Hãy hỏi hai câu:

1. Nếu không còn ai nghe, câu trong tin có còn đúng không?
2. Bỏ một bên nghe, code bên gửi có phải sửa không?

Sự kiện thật trả lời "có" cho câu một và "không" cho câu hai.

Cái giá: không ai nhìn một chỗ mà thấy được cả luồng. Nếu bạn **mong** một bên phải làm, và cần biết kết quả, đó là lệnh. Đừng giấu nó trong một sự kiện.

:::scene message-queue {"mode": "log", "groups": 2}
Bật rồi tắt group báo cáo, xem producer có phải đổi gì không.
:::

## Khi nào gọi trực tiếp tốt hơn

Gọi trực tiếp khi người dùng cần câu trả lời ngay, hoặc việc chính không được thành công nếu bước này hỏng. "Sân còn trống không" và "giữ tiền cọc" thuộc loại này. Một bên gửi và một bên nhận, deploy cùng nhau, cũng chưa cần broker.

Ngược lại, hãy nhìn các việc phụ. Giả sử request xác nhận đơn gọi nối tiếp 4 service, mỗi service thành công 99,5% và độc lập. Xác suất cả bốn thành công là 0,995 × 0,995 × 0,995 × 0,995 ≈ 98%. Cứ 100 lượt thì khoảng 2 lượt lỗi vì việc phụ. Đuôi chậm thì bài "Đuôi chậm" đã phân tích.

Quy tắc ngắn: giữ trong request những gì khách phải chờ. Phần còn lại, phát một sự kiện.

## Sự kiện mang theo gì

| Kiểu | Ví dụ dữ liệu | Được | Mất |
|---|---|---|---|
| Chỉ ID | `booking_id` | nhỏ, không lộ dữ liệu, luôn đọc bản mới | mỗi bên nghe phải gọi lại nguồn |
| Ảnh chụp trạng thái | sân, giờ chơi, giá, version | bên nghe tự đủ, phát lại đúng lúc đó | to hơn, hợp đồng rộng hơn |
| Chỉ phần thay đổi | `price: +20000` | gọn | mất hoặc lặp một tin là sai luôn |

Hai cái giá của "chỉ ID" hay bị bỏ qua.

**Thứ nhất**, tải gọi lại. Phát lại 30.000 sự kiện cho 3 bên nghe là 90.000 lời gọi về nguồn. Nguồn chịu 50 lời mỗi giây cho việc này thì mất 1.800 giây, tức 30 phút.

**Thứ hai**, sai thời điểm. Đơn xác nhận thứ Hai với giá 200.000đ. Thứ Tư chủ sân đổi giá thành 240.000đ. Phát lại rồi gọi lại nguồn, báo cáo thứ Hai có thể lấy giá thứ Tư mà không ai biết.

Với ảnh chụp, chỉ đưa trường mà bên nghe cần. Số điện thoại nằm trong sự kiện sẽ được chép sang mọi bên và mọi bản lưu. Rất khó xóa.

"Chỉ ID" vẫn hợp khi có một hai bên nghe, ít sự kiện, và bên nghe **muốn** trạng thái mới nhất.

## Phong bì của sự kiện

Phần bọc ngoài dữ liệu gọi là **envelope** (phong bì). CloudEvents là một chuẩn mô tả nó, bắt buộc `id`, `source`, `specversion`, `type`, còn `time` là tùy chọn. Hai trường lần vết dưới đây bạn thêm ngoài phần bắt buộc đó.

| Trường | Trả lời câu gì | Cách đặt |
|---|---|---|
| `event_id` | tin này đã xử lý chưa | mới cho mỗi sự kiện, giữ nguyên khi gửi lại |
| `type` | chuyện gì | quá khứ, ổn định |
| `time` | xảy ra lúc nào | lúc việc xảy ra, không phải lúc relay gửi |
| `correlation_id` | thuộc chuỗi nào | **chép** từ sự kiện cha |
| `causation_id` | ai sinh ra nó | bằng `event_id` của cha |
| `depth` | cách gốc mấy bước | cha cộng 1 |

Sự kiện gốc, do người dùng hay job gây ra, không có `causation_id` và có `depth` 0. `correlation_id` gom cả cây. `causation_id` cho biết cành nào mọc từ đâu.

## Vòng lặp sự kiện

Giả sử service giá nghe `SlotChanged` rồi phát `PriceChanged`. Service khuyến mãi nghe `PriceChanged` rồi sửa 2 khung giờ, tức phát 2 `SlotChanged`. Mỗi service đọc riêng đều hợp lý. Ghép lại, mỗi vòng nhân đôi.

Với `causation_id`, bạn lần ngược từ một tin bất kỳ về gốc và thấy cặp `SlotChanged`, `PriceChanged` lặp lại. Sau đó làm hai việc:

- **Chặn tạm**: hàm phát chung từ chối khi `depth` quá 10, ghi log và đếm.
- **Sửa gốc**: thêm `reason` vào dữ liệu. Service giá bỏ qua thay đổi do khuyến mãi gây ra.

Chỉ chặn độ sâu thì vẫn đắt. Từ độ sâu 0 tới 10 có 63 `SlotChanged` và 31 `PriceChanged`, tổng 94. Sửa luật thì còn 4: một thay đổi, một giá, hai khung giờ. Lớp chặn cũng mất tác dụng nếu chuỗi đi qua hệ ngoài làm rơi phong bì.

:::key
Lệnh gọi tên bên nhận. Sự kiện kể một sự thật đã commit. Mỗi sự kiện mang đủ dữ liệu bên nghe cần, cùng dấu vết cha của nó.
:::

# lam-theo

## Giữ gì trong request

:::walk go confirm.go
func (s *Service) Confirm(ctx context.Context, bookingID, requestID string) error {
	return s.db.InTx(ctx, func(tx Tx) error {
		b, err := tx.ConfirmIfPending(bookingID)
		if err != nil {
			return err
		}

		data, err := json.Marshal(BookingConfirmed{
			BookingID: b.ID, CourtID: b.CourtID,
			StartAt: b.StartAt, PriceVND: b.PriceVND, Version: b.Version,
		})
		if err != nil {
			return err
		}

		return tx.AddOutbox(Event{
			ID: s.newID(), Type: "BookingConfirmed", CorrelationID: requestID,
			Time: b.ConfirmedAt, Data: data,
		})
	})
}
---
3-6 | Việc khách phải chờ. Đơn không còn chờ thì dừng, và không sự kiện nào được phát.
8-11 | Ảnh chụp lúc xác nhận. Không có tên hay số điện thoại.
16-19 | Sự kiện vào outbox **cùng transaction**. Không có dòng nào gọi SMS, điểm thưởng hay thống kê.
:::

## Lần ngược về gốc

:::parsons go
prompt: Xếp các dòng của hàm trả về đường đi từ sự kiện gốc tới sự kiện đang xét.
func Trace(byID map[string]Event, id string) []Event {
	var path []Event
	for e, ok := byID[id]; ok; e, ok = byID[e.CausationID] {
		path = append(path, e)
	}
	slices.Reverse(path)
	return path
}
:::

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
Tín hiệu sảnh ghép trận của MONSPORT thuộc kiểu "chỉ ID":

```ts
client.on('notification', (msg) => {
  if (msg.channel === 'lobby' && msg.payload) {
    this.events.next({ type: 'match', data: { id: msg.payload } });
  }
});
```

Tin không nói đội đã đủ người hay chưa. Web nhận tín hiệu rồi tải lại danh sách trận từ API, nên luôn thấy trạng thái hiện tại. Đây đúng là trường hợp "bên nghe muốn bản mới nhất".

Còn thông báo cho người dùng được tạo bằng lời gọi trực tiếp `createNotification(tx, ...)`, trong cùng transaction với đơn. Một app, một database, nên lời gọi trực tiếp là đủ cho việc này. Code hiện không có trường `correlation_id` hay `causation_id`.
:::

:::pitfall Một sự kiện cắt đo cho một bên nghe
Thêm `is_first_booking` chỉ vì đội CRM cần là kéo luật của CRM vào bên gửi. CRM tự đếm từ các sự kiện nó nhận.
:::

:::pitfall Chép nguyên phong bì khi chuyển tiếp
Con mang `causation_id` của cha thay vì `event_id` của cha. Cây mất một tầng, `depth` không tăng, lớp chặn không bao giờ kích hoạt.
:::

## Khi nào không cần

Một service, một database, việc phụ ít: gọi hàm hoặc một bảng job là đủ. Chuỗi một bước do một đội sở hữu thì chưa cần `causation_id`. Sự kiện đem lại độ trễ, tin trùng và một hợp đồng phải giữ. Hãy đòi một lý do cụ thể trước khi trả giá đó.
