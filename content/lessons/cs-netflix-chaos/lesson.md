# doan

## Trang đặt sân chết vì một thứ không ai coi là quan trọng

Đây là một bản app đặt sân giả định, không phải MONSPORT. Trang chi tiết sân gọi thêm dịch vụ "sân tương tự gần bạn". Ai cũng coi nó là đồ trang trí.

Tối thứ bảy, máy chạy dịch vụ gợi ý khởi động lại. Nó không trả lỗi ngay mà treo. Code đặt sân chờ nó 30 giây rồi mới vẽ trang (số ví dụ). Trong 20 phút, không ai đặt được sân.

Trên giấy, nhóm đã nói: "gợi ý hỏng thì ẩn đi". Chưa ai từng tắt thử nó.

:::predict
q: Cách nào phát hiện lỗ hổng này **trước** tối thứ bảy chắc chắn nhất?
- Đọc lại code trang chi tiết sân thêm một lượt khi review
- Thêm unit test cho hàm xếp hạng sân gợi ý
* Chủ động làm dịch vụ gợi ý treo trong một thí nghiệm có kiểm soát, rồi đo tỉ lệ đặt sân thành công
- Tăng gấp đôi số máy chạy dịch vụ gợi ý để nó khó chết hơn
why: Review và unit test kiểm tra điều bạn đã nghĩ tới. Thí nghiệm kiểm tra hệ thống **thật sự** làm gì khi một phần hỏng. Thêm máy chỉ làm sự cố hiếm hơn, không trả lời được câu "nếu nó vẫn hỏng thì sao".
:::

Trước hết, hãy xem một dependency chậm lan ra thế nào.

:::sim circuit-breaker
Kéo "Dependency: độ trễ (timeout 3s)" lên 6000ms và bấm "Chạy". So dòng "Xem lịch sân" ở hai khung "Có breaker" và "Không breaker". Đó chính là giả thuyết mà một thí nghiệm chaos sẽ đem ra thử.
:::

# hieu

## Netflix đã làm gì

Netflix công bố **Chaos Monkey**, một công cụ tắt ngẫu nhiên máy ảo và container **đang chạy production**. README của dự án nói lý do: kỹ sư gặp hỏng thường xuyên hơn thì có động lực xây service chịu được hỏng.

Ý chính là đổi thời điểm. Máy nào rồi cũng chết. Để nó chết ngẫu nhiên, bạn gặp lỗi lúc 2 giờ sáng. Tự tay tắt nó trong giờ làm, cả nhóm đang ngồi đó và sửa được ngay.

File cấu hình của bản Chaos Monkey hiện tại cho thấy họ thận trọng cỡ nào:

| Cấu hình | Mặc định | Ý nghĩa |
|---|---|---|
| `start_hour`, `end_hour` | 9 và 15 | Chỉ tắt máy trong giờ làm, theo múi giờ cấu hình |
| `schedule_enabled` | `false` | Chưa bật thì không tự lên lịch. Khi bật, lịch tạo vào ngày trong tuần |
| `leashed` | `true` | Chỉ giả lập và ghi log, chưa tắt thật |

Bạn phải chủ động mở hai khóa thì công cụ mới phá thật. Công cụ này gắn với **Spinnaker**, nền tảng deploy của Netflix: muốn dùng thì app phải được quản lý bằng Spinnaker.

Tắt máy chỉ là một kiểu hỏng. Bộ **Simian Army** cũ (mã nguồn đã lưu trữ từ 3/2021) còn chặn mạng, đốt CPU, làm đầy đĩa, chặn DNS hay thêm độ trễ. Bài học còn lại: **hỏng không chỉ là chết hẳn**. Chậm thường khó chịu hơn, như bạn vừa thấy trong mô phỏng.

## Từ con khỉ tới phương pháp

Phá ngẫu nhiên mà không đo gì thì chỉ là phá. Trang *Principles of Chaos Engineering* định nghĩa đây là việc **thí nghiệm** trên hệ thống để tin được rằng nó chịu nổi điều kiện hỗn loạn trên production. Thí nghiệm có bốn bước.

1. Định nghĩa **steady state** (trạng thái ổn định): một số đo đầu ra cho biết hệ thống đang bình thường. Ví dụ: tỉ lệ đặt sân thành công.
2. Đặt giả thuyết: số đo đó giữ nguyên ở cả **nhóm đối chứng** (control, không bị gì) lẫn **nhóm thí nghiệm** (experiment, bị tiêm lỗi).
3. Đưa vào biến cố giống đời thật: máy chết, đĩa hỏng, mạng đứt.
4. Tìm cách **bác bỏ** giả thuyết bằng chênh lệch giữa hai nhóm.

Chú ý bước 1. Số đo là thứ người dùng cảm được, không phải CPU hay số goroutine. CPU tăng mà khách vẫn đặt được sân thì hệ thống vẫn ổn.

Chú ý bước 4. Cần nhóm đối chứng vì số đo tự dao động. Tối thứ sáu tỉ lệ thành công có thể giảm do sân hết chỗ. So với "hôm qua" bạn sẽ kết luận sai. So hai nhóm cùng một lúc thì cả hai chịu cùng điều kiện.

## Năm nguyên tắc nâng cao

| Nguyên tắc | Làm gì trong app đặt sân |
|---|---|
| Giả thuyết dựa trên steady state | Đo "đặt sân thành công", không đo nội bộ |
| Biến cố giống đời thật | Cổng thanh toán treo, database chuyển máy chính |
| Chạy trên production | Vì chỉ ở đó mới có traffic và cấu hình thật |
| Tự động, chạy liên tục | Hệ thống đổi mỗi lần deploy, kết quả cũ hết hạn |
| Thu nhỏ **blast radius** | Chỉ 1% người dùng, có nút tắt ngay |

**Blast radius** là phạm vi bị ảnh hưởng nếu thí nghiệm ra kết quả xấu. Đây là chỗ khác nhau giữa kỹ thuật và liều lĩnh. Bạn chưa biết hệ thống có chịu được không, nên phải giả định là không.

Ví dụ: 10.000 lượt đặt mỗi giờ, thí nghiệm trên 1% trong 10 phút. Nhóm thí nghiệm có khoảng 10.000 × 1% × 10/60 ≈ 17 lượt. Tệ nhất là 17 lượt hỏng, rồi bạn tắt. Đổi lại, 17 mẫu là quá ít để thấy chênh lệch nhỏ. Muốn kết luận chắc hơn thì tăng dần, không nhảy thẳng lên 100%.

Vì thế một kết quả không chỉ có "đạt" và "trượt". Còn hai kết cục nữa. **Chưa đủ dữ liệu**: chưa được phép kết luận. **Dừng ngay**: hỏng đủ nhiều thì tắt, không chờ đủ mẫu.

## Thử lại cũng là một biến cố

Một thí nghiệm hay: cho server lỗi 5 giây rồi xem client cư xử ra sao. Giả thuyết "hết lỗi thì tải về bình thường ngay" rất dễ sai.

:::sim retry-storm
Chọn "Ngay lập tức", "Số lần thử tối đa" là 10, bấm "Chạy" và ghi lại "Hồi phục sau sự cố". Đổi sang "Lũy thừa + jitter", bật "Retry budget: retry tối đa 10% số request mới", rồi so hai lần.
:::

Đây là mô phỏng, chưa phải chaos engineering: bạn biết trước mô hình bên trong. Hệ thống thật có những đường phụ thuộc mà không sơ đồ nào ghi.

## Game day: bắt đầu bằng tay

Bạn chưa cần công cụ. **Game day** là buổi hẹn trước, cả nhóm cố ý gây một lỗi và cùng xem.

1. Viết giả thuyết lên giấy trước. Ví dụ: "Tắt dịch vụ gợi ý thì đặt sân vẫn thành công như thường".
2. Chốt điều kiện dừng và người có quyền bấm dừng.
3. Gây lỗi trên staging trước, rồi mới nghĩ tới production.
4. Ghi điều bất ngờ thành việc cần làm, có người nhận.

Cách xử lý khi sự cố thật xảy ra đã có ở bài Ứng phó sự cố (`ung-pho-su-co`). Cách ngắt một dependency chậm ở bài Circuit breaker.

:::key
Chaos engineering là **thí nghiệm**, không phải phá. Có số đo bình thường, giả thuyết, nhóm đối chứng, phạm vi nhỏ và nút dừng.
:::

# lam-theo

## Một lớp tiêm lỗi trong Go

Cách rẻ nhất để bắt đầu: bọc lời gọi tới dependency bằng một lớp có thể cố ý trả lỗi.

:::walk go chaos.go
type Suggester func(ctx context.Context, courtID int) ([]int, error)

var ErrInjected = errors.New("chaos: lỗi cố ý")

type Chaos struct {
	Enabled      func() bool
	InExperiment func(ctx context.Context) bool
	Roll         func() float64
	Rate         float64
}

func (c Chaos) Wrap(next Suggester) Suggester {
	return func(ctx context.Context, courtID int) ([]int, error) {
		if !c.Enabled() || !c.InExperiment(ctx) {
			return next(ctx, courtID)
		}
		if c.Roll() < c.Rate {
			return nil, ErrInjected
		}
		return next(ctx, courtID)
	}
}
---
1 | Dependency được viết thành một kiểu hàm, nên bọc nó không cần sửa code gọi.
3 | Lỗi riêng, để log phân biệt lỗi cố ý với lỗi thật.
5-10 | `Enabled` là công tắc dừng, hỏi lại **mỗi lần gọi**. `InExperiment` giữ blast radius nhỏ. `Roll` được truyền vào để test chạy lại y hệt.
14-16 | Đang tắt hoặc không thuộc nhóm thí nghiệm: đi thẳng, không đụng gì.
17-19 | Tiêm lỗi **trước** khi gọi thật, nên không có tác dụng phụ nào đã xảy ra.
:::

Lớp này chỉ tiêm lỗi trả về ngay. Để giả lập chậm, thay dòng trả lỗi bằng một lần chờ có tôn trọng `ctx`. Phải thử cả hai kiểu.

:::parsons go
prompt: Xếp các bước của một thí nghiệm chaos.
đo steady state khi chưa làm gì
viết giả thuyết và điều kiện dừng
chia nhóm đối chứng và nhóm thí nghiệm nhỏ
bật tiêm lỗi cho nhóm thí nghiệm
so số đo của hai nhóm
tắt tiêm lỗi và ghi việc cần làm
:::

:::monsport apps/api/src/modules/bookings/booking-sync.test.ts
Tôi tìm trong code và không thấy công cụ chaos nào trong MONSPORT. Cái có là **tiêm lỗi trong test**: transaction giả ném đúng mã lỗi của database.

```ts
const transaction = vi.fn().mockRejectedValueOnce({ code: '40P01' }).mockRejectedValueOnce({ code: '23P01' });
const result = await run(transaction).catch((error: unknown) => error);
expect(result).toBeInstanceOf(ConflictException);
expect((result as ConflictException).message).toBe(TAKEN);
expect(transaction).toHaveBeenCalledTimes(2);
```

Kịch bản: lần đầu deadlock (`40P01`), chạy lại thì khung giờ đã có người (`23P01`). Đợi đời thật tạo ra đúng thứ tự này thì rất lâu. Đây là bước đầu tiên nên làm, trước mọi công cụ.
:::

:::pitfall Phá trên production khi chưa nhìn thấy gì
Không có số đo thì không biết thí nghiệm đang gây hại. Không rollback được thì không dừng được. Làm `quan-sat` trước, chaos sau.
:::

:::pitfall Công tắc dừng nằm trong chính thứ đang phá
Nếu cờ bật tắt đọc từ database, và thí nghiệm là làm database chậm, bạn có thể không tắt được. Đặt công tắc ở chỗ không phụ thuộc thứ đang thử, và cho thí nghiệm tự hết hạn.
:::

## Đánh đổi, và khi nào đừng làm theo

Cái được là biết điểm yếu vào giờ bạn chọn. Cái mất là một phần người dùng thật có thể bị lỗi, cộng công xây công cụ và theo dõi.

Tắt ngẫu nhiên một máy chỉ là thí nghiệm có ích khi service được thiết kế để chạy trên nhiều máy. **Đừng chép** khi:

- App của bạn chỉ có một máy và một database. Tắt nó thì chắc chắn chết, không cần thí nghiệm để biết.
- Chưa có giám sát, cảnh báo và cách rollback.
- Nhóm quá nhỏ, không ai rảnh để sửa điều tìm được.
- Lỗi đã biết mà chưa sửa. Sửa trước đã.

Với một app nhỏ, hãy làm ba việc: tiêm lỗi trong test, một buổi game day trên staging mỗi quý, và một lần tập khôi phục từ bản sao lưu.
