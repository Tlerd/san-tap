# doan

## "Trên máy em chạy được mà"

Tối thứ sáu, bạn chép code đặt sân lên một máy chủ mới. App không chạy. Máy của bạn có Node 26, máy chủ có Node 20. Máy chủ còn đang chạy một app khác chiếm đúng cổng 8080.

Bạn muốn một thứ: gói app cùng mọi thứ nó cần, rồi chạy ở đâu cũng giống nhau. Lại không để app này ăn hết RAM của app kia. Thứ đó gọi là **container**.

:::predict
q: Bạn chạy một container chứa app đặt sân trên một máy Linux. Trên máy chủ, lệnh liệt kê process sẽ thấy gì?
- Một máy ảo nhỏ, còn process của app nằm ẩn bên trong nó
* Chính process của app, chạy trên kernel của máy chủ, chỉ bị giới hạn tầm nhìn
- Không thấy gì, vì container có kernel riêng tách khỏi máy chủ
- Một process của Docker chạy thay app và dịch từng lệnh máy
why: Container không phải máy ảo và cũng không dịch lệnh. App là một **process** thật của máy chủ. Kernel chỉ cho nó nhìn một phần thế giới.
:::

:::scene vm-vs-container
Mở tab "Thử thay đổi". Bấm "Thêm máy ảo" rồi "Thêm container" và so RAM. Sau đó tắt từng vách namespace và cgroup, đọc câu giải thích.
:::

# hieu

## Bắt đầu từ process

Bạn đã biết: khi chạy `node dist/main.js`, hệ điều hành tạo một **process**. Đó là chương trình đang chạy, có bộ nhớ và danh sách file đang mở riêng. **Kernel** là phần lõi của hệ điều hành. Nó chia CPU, RAM, đĩa và mạng cho các process.

Bình thường mọi process cùng nhìn một thế giới. Chúng thấy chung danh sách process, chung cổng mạng, chung cây thư mục. Container là process được kernel sắp lại ba thứ: **nhìn thấy gì**, **dùng được bao nhiêu**, và **thấy file nào**.

Ví như sân cầu lông trong một nhà thi đấu. Mỗi đội có lưới ngăn, giờ thuê và giỏ đồ riêng. Cả nhà thi đấu vẫn chung một mái, một nguồn điện. Ví dụ này sai ở một chỗ: lưới không chặn được tiếng ồn, còn kernel chặn khá chặt. Nhưng mái sập thì mọi đội cùng chịu, giống hệt kernel hỏng.

## Namespace: nhìn thấy gì

**Namespace** là một "góc nhìn" riêng về một loại tài nguyên. Linux có nhiều loại.

| Namespace | Process bên trong có riêng |
|---|---|
| PID | cách đánh số process, app thường là số 1 |
| Network | card mạng, địa chỉ IP, cổng |
| Mount | cây thư mục đã gắn |
| UTS | tên máy (hostname) |
| IPC | hàng đợi tin nhắn giữa các process |
| User | bảng id người dùng và nhóm |
| Cgroup, Time | góc nhìn về cgroup, đồng hồ |

Nhờ network namespace, hai container cùng nghe cổng 8080 mà không đụng nhau. Mỗi bên có cổng 8080 của riêng mình. Nhờ PID namespace, app không thấy process của container khác, nên không thể gửi tín hiệu tắt chúng.

## Cgroup: dùng được bao nhiêu

Namespace không giới hạn gì về lượng. Một app lặp vô hạn vẫn có thể ăn hết CPU. **Cgroup** (control group) là nhóm process mà kernel đếm và giới hạn tài nguyên. Phiên bản 2 ghi giới hạn thành file:

- `cpu.max`: ví dụ `50000 100000` nghĩa là mỗi chu kỳ 100 ms chỉ được dùng 50 ms CPU. Hết phần thì đứng chờ chu kỳ sau. Hiện tượng này gọi là **throttling**.
- `memory.max`: trần RAM. Chạm trần mà không thu hồi được thì **OOM killer** (bộ giết process khi hết bộ nhớ) chạy trong đúng nhóm đó.
- `pids.max`: trần số process và thread. Vượt trần thì tạo mới bị từ chối.

Nhớ sự khác nhau: thiếu CPU thì app **chậm**, thiếu RAM thì app **chết**.

## Overlayfs: thấy file nào

Container cần một cây thư mục đủ thư viện và app. Chép cả cây cho mỗi container thì tốn đĩa và chậm. **Overlayfs** chồng nhiều thư mục thành một cây nhìn thấy được.

- **Lower**: các lớp chỉ đọc. Đó chính là các layer của **image** (gói file đóng sẵn để tạo container).
- **Upper**: lớp ghi được, riêng cho một container.

Đọc file thì kernel lấy bản ở lớp cao nhất đang có. Sửa một file nằm ở lower thì kernel chép cả file lên upper trước, gọi là **copy-up**. Xóa file của lower thì không xóa thật. Kernel đặt một dấu **whiteout** ở upper để che nó đi.

Hệ quả rất thực tế. Mười container từ một image dùng chung các lớp dưới. Xóa container là xóa upper, nên file app ghi vào đó **mất theo**. Dữ liệu booking không được nằm ở đây.

## Container và máy ảo

**Máy ảo** có phần cứng giả do **hypervisor** (phần mềm chia một máy thật thành nhiều máy) dựng ra. Mỗi máy ảo chạy kernel riêng.

| | Máy ảo | Container |
|---|---|---|
| Kernel | mỗi máy một cái | dùng chung của máy chủ |
| Khởi động | cả một hệ điều hành | chỉ một process |
| Ranh giới | phần cứng ảo, dày hơn | tính năng của kernel, mỏng hơn |

Hai thứ không loại nhau. Trên cloud, container của bạn thường chạy bên trong máy ảo.

## Windows và WSL2

Namespace và cgroup là tính năng của Linux. Vậy `docker run` trên Windows chạy ở đâu? Docker Desktop dùng **WSL 2** (Windows Subsystem for Linux), tức một kernel Linux thật trong máy ảo nhẹ. Container Linux của bạn là process trên kernel đó, không phải trên kernel Windows.

## OCI: vì sao image chạy được nhiều nơi

**OCI** (Open Container Initiative) chuẩn hóa ba thứ: định dạng image, cách phân phối image, và cách chạy. Vì vậy image build bằng Docker chạy được trên Kubernetes hay Cloud Run. Bên dưới, **containerd** quản lý image và **runc** gọi kernel để tạo namespace, cgroup rồi chạy process.

:::key
Container = một process của máy chủ + namespace (thấy gì) + cgroup (dùng bao nhiêu) + overlayfs (file nào). Không có kernel thứ hai.
:::

## Request đặt sân đang ở đâu

Gói tin tới card mạng của máy chủ. Kernel chuyển nó vào network namespace của container. Goroutine hay event loop của app đọc nó trong process đó. Nếu cgroup đã hết phần CPU của chu kỳ, request **đứng chờ** dù máy còn rảnh. Nếu app ghi log vào file trong container, file đó nằm ở lớp upper.

# lam-theo

## Tự tạo vách bằng Go

Đoạn này chỉ chạy trên Linux và cần quyền root. Nó cho thấy "tạo container" là vài cờ khi khởi động process. Docker làm thêm rất nhiều việc: mạng, overlayfs, cgroup, bảo mật.

:::walk go main_linux.go
package main

import (
	"os"
	"os/exec"
	"syscall"
)

func main() {
	cmd := exec.Command("/bin/sh")
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{
		Cloneflags: syscall.CLONE_NEWUTS |
			syscall.CLONE_NEWPID |
			syscall.CLONE_NEWNS |
			syscall.CLONE_NEWNET,
	}
	if err := cmd.Run(); err != nil {
		panic(err)
	}
}
---
9-10 | Chạy một shell như mọi process khác, nối bàn phím và màn hình vào nó.
11-12 | `Cloneflags` bảo kernel tạo namespace mới lúc sinh process. `NEWUTS`: tên máy riêng.
13-15 | PID, mount và network riêng. Shell này là process số 1, và mạng của nó chưa nối ra ngoài.
17-19 | Không có máy ảo nào được bật. `Run` chỉ đợi process kết thúc.
:::

Một chi tiết hay bẫy người mới: đã có PID namespace riêng mà `ps` vẫn thấy process cũ. `ps` đọc thư mục `/proc`. Phải gắn một `/proc` mới trong mount namespace thì góc nhìn mới đúng.

:::parsons go
prompt: Xếp các bước khi một runtime khởi động container đặt sân.
tải các layer của image về máy
chồng các layer thành lower, tạo một upper trống
tạo namespace và cgroup cho container
chạy process của app trong các vách đó
app mở cổng và nhận request đặt sân
:::

:::monsport Dockerfile
Image của MONSPORT kết thúc bằng một dòng quyết định process nào sống trong container:

```dockerfile
USER node
EXPOSE 8080
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"]
```

Container chạy `sh`, `sh` chạy migration, rồi `exec` **thay** `sh` bằng `node`. Nhờ vậy node là process chính và nhận được tín hiệu tắt. `USER node` để app không chạy bằng root.
:::

:::pitfall Lưu dữ liệu trong container
Ảnh sân người dùng tải lên được ghi vào `/app/uploads`. Deploy bản mới, container mới có upper trống, ảnh biến mất. Dữ liệu phải ra ngoài: volume, database hoặc kho lưu object.
:::

:::pitfall Coi container là hàng rào tuyệt đối
Mọi container chung một kernel. Lỗ hổng kernel hay quyền thừa (`--privileged`) có thể phá vách. Code lạ của người dùng cần cách ly mạnh hơn, ví dụ máy ảo hoặc sandbox như gVisor.
:::

## Khi nào chưa cần container

- Script chạy một lần trên máy bạn.
- Một app tĩnh mà nền tảng đã build giúp.
- Cần kernel khác hay Windows: hãy dùng máy ảo.
