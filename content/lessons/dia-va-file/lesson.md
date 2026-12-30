# doan

## "Đặt thành công", rồi mất điện

Ví dụ: bạn tự viết kho đặt sân, lưu mỗi đơn vào một file. Lúc 18:59, khách An đặt sân 3. Code gọi hàm ghi file, không lỗi, rồi app hiện "Đặt thành công". Lúc 19:00, cả tòa nhà mất điện.

Máy bật lại. File không có đơn của An. Chủ sân bán sân 3 cho người khác.

:::predict
q: Hàm ghi file đã trả về không lỗi. Vì sao đơn vẫn mất?
- Ổ SSD xóa dữ liệu mới nhất khi mất điện
- Go chỉ ghi file khi chương trình thoát đúng cách
* Dữ liệu mới nằm trong RAM của hệ điều hành, chưa xuống ổ đĩa
why: Ghi thành công chỉ có nghĩa là hệ điều hành đã **nhận** dữ liệu. Nó giữ trong RAM để ghi xuống sau. RAM mất điện là quên.
:::

Đĩa chậm hơn RAM bao nhiêu mà hệ điều hành phải làm vậy? Xem lại thang độ trễ.

:::sim latency-ladder
Ghép một lần ghi đơn đặt sân: thêm vài lần RAM, rồi thêm một lần "Đọc ngẫu nhiên SSD" và một lần "Đĩa quay (seek)". Xem thanh nào lấn át. Số trong mô hình là số ví dụ.
:::

# hieu

## File, byte, và ổ đĩa

**File** là một dãy byte có tên, do hệ điều hành quản. Phần **file system** (hệ thống file) nhớ byte nào của file nằm ở đâu trên ổ, kích thước và tên.

Có hai loại ổ phổ biến:

- **HDD** (đĩa quay): đĩa từ quay, một đầu đọc di chuyển tới đúng chỗ. Việc di chuyển đó (**seek**) tốn cỡ 10 ms.
- **SSD**: chip nhớ, không có phần chuyển động. Đọc ngẫu nhiên 4 KB cỡ 150 µs trong bảng khoảng 2012. 1 µs là một phần triệu giây.

**Ghi tuần tự** là ghi nối tiếp nhau. **Ghi ngẫu nhiên** là ghi rải rác nhiều chỗ. Tuần tự nhanh hơn, rõ nhất trên HDD. Trên SSD vẫn có lợi, vì ít lệnh hơn và SSD quản lý theo khối lớn.

### Vì sao ổ làm việc theo khối

Ổ đĩa không đọc ghi từng byte. Nó làm việc theo **khối** vài KB. Đổi một chữ trong đơn đặt sân vẫn phải ghi cả khối chứa nó. File system và database cũng chia file thành các **trang** (page); PostgreSQL dùng trang 8 KB theo mặc định.

Bên trong SSD còn một điểm đáng biết. Nó không ghi đè tại chỗ được như sửa bút chì. Nó ghi bản mới sang chỗ trống, rồi dọn khối cũ sau. Vì vậy ghi rải rác nhiều làm SSD phải dọn nhiều.

## Ba nơi một byte có thể đang nằm

Hãy nghĩ tới lễ tân nhận đơn. Họ ghi nháp vào giấy trên quầy, cuối buổi mới chép vào sổ trong két. Giấy nháp mà cháy thì mất đơn. Phép so sánh hỏng ở chỗ: lễ tân biết mình chưa cất sổ. Còn chương trình, nếu không hỏi, thì không biết dữ liệu đã cất chưa.

| Chặng | Ai giữ | Process chết | Mất điện |
|---|---|---|---|
| 1. Biến trong app | RAM của process | mất | mất |
| 2. **Page cache** sau lệnh `write` | RAM của kernel | còn | mất |
| 3. Trên ổ sau `fsync` | SSD hoặc HDD | còn | còn |

**Page cache** là vùng RAM kernel dùng để giữ nội dung file. `write` chép dữ liệu vào đó rồi trả về ngay, nên rất nhanh. Kernel ghi xuống ổ sau. Tài liệu Linux nói rõ: `write` thành công không bảo đảm dữ liệu đã xuống đĩa.

**fsync** là lời yêu cầu: "đẩy dữ liệu của file này xuống ổ, xong mới trả về". Trong Go, đó là `f.Sync()`. Nó chậm, vì phải chờ phần cứng thật.

Hai chỗ hay quên:

- File **mới tạo** còn cần `fsync` cả thư mục chứa nó, để tên file cũng được lưu.
- Bản thân ổ đĩa có thể có bộ đệm riêng. Ổ tốt cho máy chủ bảo vệ bộ đệm đó khi mất điện.

Nếu `fsync` trả lỗi, bạn **không biết** dữ liệu đã xuống hay chưa. Đừng báo khách là thành công.

:::scene disk-storage
Tạo đơn, write rồi bấm Mất điện; làm lại, lần này fsync trước khi mất điện.
:::

## WAL: viết nhật ký trước, sửa sổ sau

Một đơn đặt sân có thể làm đổi nhiều chỗ: bảng booking, vài index, bảng thông báo. **Index** là cấu trúc phụ giúp tìm nhanh. Các chỗ đó nằm rải rác trên ổ. Nếu `fsync` từng chỗ ở mỗi đơn thì vừa chậm, vừa có thể mất điện giữa chừng, để lại một nửa.

PostgreSQL dùng **WAL** (write-ahead log, nhật ký ghi trước):

1. Ghi mô tả thay đổi vào **cuối** một file nhật ký.
2. Khi commit, `fsync` file nhật ký đó.
3. Trả lời "đã lưu".
4. Sửa các trang dữ liệu trong RAM, và ghi chúng xuống ổ sau, theo đợt gọi là **checkpoint**.

Vì sao nhanh hơn? Nhật ký được ghi tuần tự, chỉ cần đẩy một file. Vì sao an toàn? Mất điện sau bước 3 thì khi bật lại, database **đọc nhật ký và làm lại** những thay đổi chưa kịp vào file dữ liệu. Việc này gọi là **crash recovery** (khôi phục sau sự cố).

Mất điện giữa bước 1 thì sao? Cuối nhật ký có một bản ghi dở dang. Database nhận ra nó không trọn vẹn và bỏ qua. Đơn đó chưa được báo thành công, nên bỏ là đúng.

### Một đơn đặt sân, từng mốc thời gian

| Mốc | Việc | Mất điện ngay lúc này |
|---|---|---|
| 1 | Sửa trang booking trong RAM, soạn bản ghi WAL | Đơn mất, khách chưa được báo |
| 2 | Ghi bản ghi WAL vào page cache | Đơn mất, khách chưa được báo |
| 3 | `fsync` WAL xong | Đơn **còn** |
| 4 | Gửi "đặt thành công" | Đơn còn |
| 5 | Checkpoint ghi trang booking xuống ổ | Đơn còn, khỏi phải làm lại từ WAL |

Ranh giới hứa và không hứa nằm ở mốc 3. Mất điện giữa mốc 3 và 4 thì đơn còn nhưng khách không nhận được trả lời. Khách không biết kết quả, và app phải cho họ xem lại.

:::key
Chỉ báo "đã lưu" sau khi bản ghi đã `fsync`. `write` mới là gửi cho kernel, chưa phải là cất.
:::

## Bền tới đâu

`fsync` chống mất điện, không chống ổ cháy hay lệnh `DELETE` nhầm. Muốn chống những thứ đó cần **bản sao trên máy khác** và **backup**. Theo tài liệu deploy của MONSPORT, Cloud SQL giữ 7 bản backup hằng ngày.

# lam-theo

## Nối một dòng vào file cho bền

:::walk go append.go
func appendLine(path, line string) error {
	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer f.Close()

	if _, err := f.WriteString(line + "\n"); err != nil {
		return err
	}
	if err := f.Sync(); err != nil {
		return err
	}
	return f.Close()
}
---
2 | `O_APPEND` luôn ghi vào cuối file. `O_CREATE` tạo file nếu chưa có.
6 | Đóng file ở mọi lối ra, để không rò file descriptor.
8-10 | Lúc này dữ liệu mới vào page cache. Dấu `\n` đánh dấu bản ghi đã trọn.
11-13 | Chờ ổ đĩa. Chỉ qua được đây mới được báo khách.
14 | `Close` cũng có thể báo lỗi, nên trả lỗi đó ra.
:::

:::parsons go
prompt: Xếp các bước của một lần commit theo kiểu WAL.
kiểm tra khung giờ còn trống
ghi bản ghi thay đổi vào cuối nhật ký
fsync file nhật ký
cập nhật dữ liệu trong RAM
trả lời khách "đặt thành công"
ghi trang dữ liệu xuống ổ vào đợt checkpoint sau
:::

:::monsport scripts/db-local.mjs
Database **dev và test** trên máy lập trình được khởi động với các khóa an toàn tắt đi:

```js
const options = `-p ${PORT} -c listen_addresses=localhost -c fsync=off -c synchronous_commit=off -c full_page_writes=off`;
```

Lý do có thật: sau khi tắt ngang, Postgres phải đồng bộ khoảng 8.900 file, và trên Windows việc đó mất vài phút. Dữ liệu này dựng lại được bằng migrate và seed. Cái giá cũng có thật. Ghi chép của dự án kể một lần cụm dừng không sạch, sau đó không khởi động được vì file hỏng, phải tạo lại từ đầu. Cloud SQL, nơi giữ dữ liệu khách, giữ cấu hình an toàn riêng.
:::

:::pitfall Tắt fsync cho nhanh trên production
PostgreSQL cảnh báo `fsync=off` có thể làm hỏng dữ liệu không khôi phục được. Chỉ tắt khi mất cả database cũng không sao.
:::

:::pitfall Ghi đè thẳng lên file cũ
Mất điện giữa chừng để lại file nửa cũ nửa mới. Cách thường dùng: ghi ra file tạm, `fsync`, rồi đổi tên đè lên file cũ, và `fsync` thư mục.
:::

## Khi nào không cần fsync

File cache, file tạm, log gỡ lỗi mất vài dòng cũng được. Đừng `fsync` chúng, vì mỗi lần là một lần chờ ổ. Với dữ liệu khách, hãy dùng database thay vì tự viết định dạng file.
