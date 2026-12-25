# doan

## Chạy được trên laptop, chết sau khi đóng cửa sổ

Bạn chép app đặt sân lên một server thuê (một máy Linux có IP công khai). Bạn đăng nhập, gõ `./santap`, thử trên điện thoại, chạy tốt. Đóng cửa sổ, đi ngủ. Sáng ra trang chết.

Sửa vội: chạy bằng `root`, mở mọi cổng, dùng HTTP. Ba tuần sau máy khởi động lại vì cập nhật, app không tự lên (số ví dụ).

:::predict
q: App đang chạy trong phiên SSH của bạn. Vì sao đóng cửa sổ thì nó thường chết?
- Server thấy không còn ai dùng nên tắt app để tiết kiệm
* App là process con của phiên đó và nhận signal khi phiên đóng
- Cổng 8080 tự đóng sau mười phút không có request
why: Phiên đóng thì các process gắn với nó thường nhận `SIGHUP` và dừng. App phục vụ khách phải do một trình quản lý dịch vụ chạy, không phải do phiên gõ lệnh của bạn.
:::

Trước hết, nhớ lại đường đi của một request tới server của bạn.

:::scene request-journey
Mở tab "Thử thay đổi". Chọn "Nơi đặt server" là "Mỹ", bấm "Gửi request" rồi "Gửi request kế tiếp". Tắt "Keep-alive: giữ kết nối cho request sau" và làm lại. Cảnh này không vẽ Nginx riêng: hãy đặt nó ở chỗ TLS kết thúc, trước app.
:::

# hieu

## Đường vào: SSH và tường lửa

**SSH** là cách gõ lệnh trên máy xa qua đường mã hóa. Dùng **cặp khóa** thay mật khẩu: khóa riêng nằm trên máy bạn, khóa công khai nằm trên server. Trong Git Bash:

```bash title="Tạo khóa và gửi khóa công khai (IP ví dụ)"
ssh-keygen -t ed25519
ssh-copy-id deploy@203.0.113.10
ssh deploy@203.0.113.10
```

Đặt **passphrase** (mật khẩu cho khóa) khi được hỏi. Không bao giờ gửi khóa riêng cho ai. Khi đăng nhập bằng khóa đã chạy, đặt `PasswordAuthentication no` trong cấu hình `sshd`, vì mặc định là `yes`. **Giữ phiên cũ mở** và thử một phiên mới trước. Sai thì bạn còn đường sửa.

**Tường lửa** chặn các cổng bạn không định mở. Trên Ubuntu dùng `ufw`:

```bash title="Thứ tự quan trọng"
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
sudo ufw status verbose
```

Bật tường lửa khi chưa cho phép cổng 22 có thể cắt chính đường SSH của bạn. Cổng của app (8080) và database **không** mở ra ngoài. App chỉ nghe `127.0.0.1`, tức chỉ máy đó gọi được.

## systemd: người giữ app sống

**systemd** là trình quản lý dịch vụ của đa số bản Linux. Bạn mô tả app trong một **unit file**, đặt ở `/etc/systemd/system/santap.service`:

```ini title="santap.service"
[Unit]
Description=Santap API
After=network.target

[Service]
User=santap
ExecStart=/opt/santap/server
EnvironmentFile=/etc/santap/env
Restart=on-failure
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

- `User`: chạy bằng người dùng riêng, không phải `root` (mặc định của dịch vụ hệ thống). App bị chiếm thì kẻ xâm nhập chỉ có quyền của `santap`.
- `ExecStart`: viết đường dẫn tuyệt đối cho chắc. Không qua shell, không `nohup`, không `&`.
- `EnvironmentFile`: mật khẩu nằm trong file riêng, mỗi dòng `TÊN=giá trị`, `chmod 600`.
- `Restart=on-failure`: app thoát lỗi thì chạy lại. `systemctl stop` thì không.
- `WantedBy` cùng lệnh `enable` làm app tự chạy khi máy khởi động.

```bash title="Bật và xem log"
sudo systemctl daemon-reload
sudo systemctl enable --now santap
systemctl status santap
journalctl -u santap -f
```

**journal** là kho log của systemd. Mọi thứ app in ra stdout và stderr vào đó. `journalctl -u santap --since today` xem log hôm nay. Khi dừng dịch vụ, systemd gửi `SIGTERM` trước, quá hạn mới dùng `SIGKILL`.

## Nginx: cửa trước

**Forward proxy** đứng phía người dùng: trình duyệt trong công ty đi ra Internet qua nó. **Reverse proxy** đứng phía server: khách tưởng đang nói với trang web, thật ra đang nói với proxy, proxy chuyển vào app. Nginx làm reverse proxy, lo ba việc:

1. **Kết thúc TLS**: giải mã HTTPS ở cửa, chuyển vào app bằng HTTP trong cùng máy.
2. **Phục vụ file tĩnh** (HTML, JS, ảnh) trực tiếp từ đĩa. `try_files $uri /index.html` trả `index.html` khi đường dẫn không phải file, để app một trang tự định tuyến.
3. **Chuyển tiếp** `/api/` vào app bằng `proxy_pass`.

Mặc định khi chuyển tiếp, header `Host` thành tên của địa chỉ trong `proxy_pass`, không phải tên miền khách gõ. Vì thế phải đặt `proxy_set_header Host $host`. Khối `location` có `proxy_set_header` riêng thì **không thừa hưởng** các dòng đặt ở ngoài.

`proxy_pass http://127.0.0.1:8080;` giữ nguyên đường dẫn. Thêm dấu `/` ở cuối trong `location /api/` thì Nginx **thay** phần `/api/` bằng `/`, và app nhận đường dẫn thiếu.

**WebSocket** là kết nối hai chiều mở lâu, dùng cho cập nhật trực tiếp. Nginx không tự chuyển header xin nâng cấp:

```nginx title="Đoạn cho WebSocket"
location /ws {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 1h;
}
```

Dòng `proxy_http_version 1.1` bắt buộc với bản Nginx trước 1.29.7. Mặc định, kết nối im quá 60 giây bị đóng.

## HTTPS với Let's Encrypt

**Chứng chỉ** chứng minh server đúng là chủ tên miền. **Let's Encrypt** cấp miễn phí và tự động. Công cụ **certbot** xin và gắn vào Nginx:

```bash title="Xin chứng chỉ (tên miền ví dụ)"
sudo certbot --nginx -d san.example.com
sudo certbot renew --dry-run
```

Kiểu xác minh HTTP cần cổng **80** mở và tên miền đã trỏ về server. Chứng chỉ mặc định sống 90 ngày (tháng 12/2026). Lịch đã công bố: 64 ngày từ 10/2/2027, 45 ngày từ 16/2/2028. Vì vậy gia hạn phải tự động. Chạy `--dry-run` để chắc nó hoạt động.

## X-Forwarded-For: tin ai

Sau proxy, app chỉ thấy IP của Nginx. Nginx ghi IP khách vào header `X-Forwarded-For`. `$proxy_add_x_forwarded_for` **nối thêm** IP nó thấy vào cuối giá trị khách đã gửi. Khách có thể tự viết phần đầu. Nên app chỉ tin mục **do proxy của mình thêm**, tức đọc từ bên phải, và chỉ khi kết nối tới đúng từ proxy đó.

:::key
App chạy bằng người dùng thường dưới systemd, chỉ nghe trong máy. Ra ngoài chỉ có 22, 80, 443. Header từ khách là lời khai, không phải bằng chứng.
:::

# lam-theo

## Lấy IP khách cho đúng

:::walk go client.go
func ClientIP(remoteAddr, xff string) string {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		return remoteAddr
	}
	if host != "127.0.0.1" || xff == "" {
		return host
	}
	parts := strings.Split(xff, ",")
	return strings.TrimSpace(parts[len(parts)-1])
}
---
2-5 | `remoteAddr` dạng `ip:cổng`. Tách lấy IP của bên đang nối tới.
6-8 | Không phải Nginx trên cùng máy gọi thì bỏ qua header, vì ai cũng viết được.
9-10 | Lấy mục **cuối**: do Nginx thêm. Mục đầu có thể do khách bịa.
:::

Hàm này đúng cho **một** proxy trên cùng máy. Thêm một lớp nữa phía trước thì phải đổi số bước lùi. Nginx có module `realip` làm việc tương tự, với danh sách địa chỉ được tin.

## Đưa bản mới lên

:::parsons bash
prompt: Xếp các lệnh đưa bản mới từ laptop lên server, rồi theo dõi log.
GOOS=linux GOARCH=amd64 go build -o santap .
scp santap deploy@203.0.113.10:/tmp/santap
ssh deploy@203.0.113.10
sudo install -m 755 /tmp/santap /opt/santap/server
sudo systemctl restart santap
journalctl -u santap -f
:::

Hai lệnh đầu chạy được trong Git Bash, và Go build sẵn file cho Linux. Phần còn lại cần Linux thật trên server. WSL đủ để tập `systemctl` và Nginx nếu systemd được bật, nhưng không có IP công khai để xin chứng chỉ.

:::monsport apps/api/src/setup-app.ts
MONSPORT không có file Nginx hay unit systemd: nó chạy trong container trên Cloud Run, nền tảng lo TLS ở phía trước. Nhưng hai ý của bài vẫn có trong code:

```ts
app.getHttpAdapter().getInstance().set('trust proxy', 1);
app.enableShutdownHooks();
```

Dòng đầu bảo Express tin đúng **một** lớp proxy khi đọc `X-Forwarded-For`. Con số phải khớp đường đi thật: request tới được app qua ít lớp hơn thì khách tự viết được IP. Dòng sau để app nhận signal dừng và dọn dẹp trước khi thoát.
:::

:::pitfall Sửa cấu hình Nginx rồi khởi động lại ngay
Cấu hình sai thì Nginx không lên, cả trang chết. Chạy `sudo nginx -t` để kiểm tra, rồi `sudo systemctl reload nginx`.
:::

:::pitfall Mở cổng database "cho tiện"
Database ra Internet là mời người ta đoán mật khẩu cả ngày. Cần xem dữ liệu từ xa thì dùng đường hầm SSH: `ssh -L 5432:127.0.0.1:5432 deploy@server`.
:::

## Khi nào không cần tự làm

Dùng nền tảng quản lý (như Cloud Run) thì TLS, khởi động lại và log có sẵn, đổi lại bạn theo luật của nền tảng. Một người làm một app nhỏ thường nên chọn nó. Tự quản server khi bạn cần quyền kiểm soát hay chi phí cố định, và chấp nhận tự cập nhật bảo mật.
