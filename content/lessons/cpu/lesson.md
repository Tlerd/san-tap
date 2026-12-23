# doan

## Tối thứ sáu, đăng nhập chậm dần

Ví dụ: server đặt sân có 1 nhân CPU. Mỗi lần đăng nhập, nó mất 50 mili giây (ms) để kiểm tra mật khẩu. Lúc 19:00, có 100 người đăng nhập cùng một giây. Người cuối hàng chờ gần 5 giây. Cả trang đặt sân cũng đơ theo.

Sếp hỏi: "Thêm CPU là xong chứ gì?" Muốn trả lời, bạn phải biết CPU thực sự làm gì với code của bạn.

:::predict
q: Một request chỉ gửi một câu hỏi tới database rồi chờ 95 ms, còn CPU tính chỉ 5 ms. Đổi máy 1 nhân thành máy 4 nhân thì một request đơn lẻ nhanh lên bao nhiêu?
- Khoảng 4 lần
- Khoảng 2 lần
* Gần như không đổi
why: Một request đơn lẻ chủ yếu **đứng chờ** database. Nhân không tính gì trong lúc đó, nên thêm nhân không rút ngắn được thời gian chờ.
:::

Giờ hãy xem một con chip bên trong.

:::scene computer-anatomy
Mở tab "Thử thay đổi". Bật "Mở nắp CPU để thấy nhân và cache". Chọn "Tính toán", đổi 1 nhân sang 4 nhân và nhìn số. Sau đó chọn "Chờ database" và làm lại. Con số trong cảnh là số ví dụ của mô hình.
:::

# hieu

## Bốn chặng từ chữ tới điện

Hãy hình dung một trọng tài nhận một tờ lệnh viết sẵn. Ông ấy đọc một dòng, làm đúng việc đó, rồi đọc dòng kế. Ông ấy không hiểu "trận đấu", chỉ làm từng dòng rất nhỏ và rất nhanh. CPU giống vậy. Phép so sánh hỏng ở chỗ: trọng tài biết tự suy luận khi tờ lệnh vô lý, còn CPU thì không bao giờ.

| Chặng | Cái gì xảy ra | Ví dụ với nút "Đặt sân" |
|---|---|---|
| Mã nguồn | Chữ trong file `.go` | Hàm `Book` bạn viết |
| Biên dịch | Compiler đổi chữ thành lệnh máy, ghi ra file | `go build` tạo file chạy được |
| Nạp | Hệ điều hành đọc file vào RAM và bắt đầu chạy | Server khởi động |
| Thực thi | Nhân CPU chạy từng lệnh | Request tới, lệnh của `Book` chạy |

### Compiler: người dịch làm trước

**Compiler** (trình biên dịch) dịch cả chương trình **trước khi** chạy. Kết quả là **lệnh máy**: các con số mã hóa những phép rất nhỏ. Ví dụ: cộng hai số, so sánh, đọc bộ nhớ, nhảy sang lệnh khác.

Mỗi loại chip có bộ lệnh riêng. Máy `amd64` (chip Intel, AMD) và `arm64` (chip điện thoại, Apple) không hiểu lệnh của nhau. Vì thế Go có biến `GOOS` và `GOARCH` để chọn đích khi build. Bạn có thể xem lệnh máy bằng `go build -gcflags=-S`.

Dạng chữ dễ đọc của lệnh máy gọi là **assembly**. Một dòng Go thường thành nhiều lệnh.

### Hệ điều hành nạp chương trình

File chạy nằm trên ổ đĩa. CPU không chạy lệnh trực tiếp trên đĩa. **Hệ điều hành** (OS, ví dụ Linux hay Windows) tạo một **process**, tức một chương trình đang chạy. Nó đưa nội dung file vào RAM, rồi trỏ CPU vào lệnh đầu tiên. Trên Linux, lời gọi hệ thống làm việc này tên là `execve`. **Lời gọi hệ thống** (system call) là cách chương trình nhờ OS làm giúp.

Với chương trình Go, lệnh đầu tiên là phần khởi động của Go runtime, rồi mới tới hàm `main` của bạn. **Runtime** là phần code đi kèm chương trình, lo cấp bộ nhớ, dọn rác và xếp lịch goroutine.

### Vòng lấy, giải mã, thực hiện

Một **nhân** (core) lặp đi lặp lại ba việc:

1. **Fetch** (lấy lệnh): đọc lệnh ở địa chỉ mà **con trỏ lệnh** (program counter, viết tắt PC) đang chỉ.
2. **Decode** (giải mã): hiểu lệnh đó là cộng, đọc bộ nhớ hay nhảy.
3. **Execute** (thực hiện): làm việc đó, rồi ghi kết quả.

Nơi giữ số đang tính ngay trong nhân gọi là **thanh ghi** (register). Sau mỗi lệnh, PC tự tăng để trỏ tới lệnh kế. Riêng lệnh **nhảy** thì ghi thẳng địa chỉ mới vào PC. `if` và `for` trong Go thành lệnh so sánh và lệnh nhảy có điều kiện.

### Xung nhịp và đoán nhánh

**Xung nhịp** (clock) là tiếng gõ nhịp đều đặn để các mạch trong chip làm việc ăn khớp. Chip 3 GHz có 3 tỷ nhịp mỗi giây, nên một nhịp dài khoảng 0,33 nano giây (ns). Một ns là một phần tỷ giây.

Một nhịp không bằng một lệnh. Nhân chia mỗi lệnh thành nhiều công đoạn và làm chồng lên nhau, gọi là **pipeline**. Trọng tài đang làm dòng này đã liếc sẵn dòng sau.

Gặp `if`, nhân chưa biết kết quả nhưng không muốn ngồi chờ. Nó **đoán nhánh** (branch prediction) rồi chạy tiếp. Đoán sai thì bỏ phần đã làm và làm lại. Theo bảng số cỡ độ lớn (khoảng 2012), một lần đoán sai tốn cỡ 5 ns. Bạn hiếm khi cần tối ưu chuyện này trong app đặt sân.

## Nhiều nhân, và hai loại chậm

Chip hiện nay có nhiều nhân. Mỗi nhân chạy một dòng lệnh riêng, cùng lúc. Một số chip cho một nhân chạy hai dòng lệnh xen nhau, gọi là siêu phân luồng (hyper-threading). Hai nhân "ảo" đó không mạnh bằng hai nhân thật.

Go mặc định cho code Go chạy song song trên số nhân mà máy có, qua thông số `GOMAXPROCS`. Từ Go 1.25, trên Linux nó còn tính cả giới hạn CPU của container.

Thêm nhân chỉ giúp khi **có nhiều việc độc lập cùng lúc**. Một vòng `for` chạy trong một goroutine không tự chia ra 4 nhân.

| Loại việc | Đang làm gì | Ví dụ đặt sân | Cách tăng tốc |
|---|---|---|---|
| **CPU-bound** (nặng tính toán) | Nhân bận liên tục | Băm mật khẩu, nén ảnh sân | Thêm nhân, sửa thuật toán, giảm việc |
| **IO-bound** (chờ vào ra) | Nhân rảnh, chờ đĩa hay mạng | Hỏi database, gọi cổng gửi SMS | Bớt số lần chờ, chờ song song |

Quay lại buổi tối thứ sáu. 100 lần đăng nhập, mỗi lần 50 ms tính thuần, là 5 giây việc cho một nhân. Với 4 nhân chạy song song, còn khoảng 1,25 giây. Còn request chỉ chờ database thì thêm nhân không cứu được.

## Máy biên dịch trước và máy thông dịch

**Interpreter** (trình thông dịch) đọc chương trình và làm từng bước ngay lúc chạy, không tạo trước file lệnh máy. JavaScript trên server thường chạy bằng bộ máy có **JIT**: thông dịch trước, rồi biên dịch đoạn chạy nhiều ngay lúc chạy. App React Native dùng bộ máy Hermes, có thể biên dịch sẵn JavaScript thành bytecode lúc build. **Bytecode** là lệnh cho một máy ảo bên trong, chưa phải lệnh máy của chip.

## Theo một lượt đặt sân qua CPU

Khi khách bấm "Đặt sân", nhân CPU của server làm những việc này:

1. Chạy lệnh đọc request từ bộ đệm mạng.
2. Chạy lệnh đổi chuỗi JSON thành các giá trị: mã sân, giờ bắt đầu, giờ kết thúc.
3. So sánh giờ và nhảy sang nhánh báo lỗi nếu giờ sai.
4. Gửi câu SQL, rồi **rời đi làm việc khác** trong lúc chờ.
5. Có trả lời thì quay lại, tạo JSON kết quả và gửi.

Bốn việc trên CPU thường rất ngắn. Việc số 4 chiếm phần lớn đồng hồ, nhưng gần như không tốn CPU.

:::key
CPU chỉ chạy những lệnh rất nhỏ, lần lượt trên từng nhân. Trước khi "thêm CPU", hãy hỏi: request đang **tính** hay đang **chờ**?
:::

# lam-theo

## Xem một vòng lặp thành lệnh

Đoạn dưới cộng tiền của nhiều lượt đặt. Hãy đọc nó như CPU sẽ làm.

:::walk go total.go
package main

import "fmt"

func total(prices []int) int {
	sum := 0
	for i := 0; i < len(prices); i++ {
		sum += prices[i]
	}
	return sum
}

func main() {
	fmt.Println(total([]int{120, 200, 200}))
}
---
5 | `prices` trong hàm là một tiêu đề nhỏ: địa chỉ của mảng, độ dài, và sức chứa.
6 | Một thanh ghi hoặc ô trên stack giữ `sum`, bắt đầu bằng 0.
7 | Ba việc: đặt `i`, **so sánh** với độ dài, và **nhảy** ra khỏi vòng khi hết.
8 | Mỗi lượt: đọc `prices[i]` từ bộ nhớ, rồi cộng. Đọc bộ nhớ thường lâu hơn phép cộng rất nhiều.
10 | Đặt kết quả vào nơi quy ước, rồi nhảy về chỗ đã gọi hàm.
14 | In ra 520.
:::

Hàm này là CPU-bound: nó không chờ ai. Với 3 phần tử, nó nhanh tới mức bạn không đo được bằng mắt.

:::parsons go
prompt: Xếp các bước thành đường đi của một chương trình Go từ file tới kết quả.
viết hàm Book trong file booking.go
go build dịch toàn bộ thành lệnh máy và ghi ra file
hệ điều hành nạp file vào RAM, tạo process
runtime Go khởi động rồi gọi main
nhân CPU lấy, giải mã, thực hiện từng lệnh
:::

:::monsport apps/api/src/modules/auth/passwords.ts
MONSPORT băm mật khẩu bằng **argon2**, qua thư viện `@node-rs/argon2`:

```ts
hash(password: string): Promise<string> {
  return hash(password);
}

verify(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
```

**Băm** (hash) là đổi mật khẩu thành chuỗi không đảo ngược được. Argon2 cố ý tốn CPU và bộ nhớ, để kẻ trộm database khó thử hàng loạt mật khẩu. Ở bản 2.2.2 của thư viện, mặc định là 19 MiB bộ nhớ và 2 lượt. Hàm trả `Promise`, nên việc nặng chạy ngoài luồng JavaScript chính. Luồng chính vẫn nhận request khác, nhưng nhân CPU vẫn phải làm việc băm đó.
:::

:::pitfall Thêm goroutine để làm việc nặng CPU nhanh hơn
1000 goroutine băm mật khẩu trên 4 nhân vẫn chỉ có 4 việc chạy cùng lúc. Phần còn lại xếp hàng. Muốn nhanh hơn, phải thêm nhân hoặc bớt việc.
:::

:::pitfall Giảm độ khó băm mật khẩu cho server đỡ tải
Làm vậy giúp kẻ tấn công nhiều hơn giúp bạn. Hãy giới hạn số lần đăng nhập sai, giữ phiên đăng nhập lâu hơn, hoặc thêm máy.
:::

## Khi nào không cần nghĩ tới CPU

App đặt sân thường chờ database nhiều hơn tính toán. Đừng tối ưu vòng lặp hay đoán nhánh trước khi **đo** thấy CPU bận. Công cụ đo có sẵn của Go là `go test -bench` và `pprof`.
