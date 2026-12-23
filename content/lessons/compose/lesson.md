# doan

## Container chạy, mà app không thấy database

Bạn đã có image của API đặt sân. Bạn chạy một container Postgres, mở cổng `5432` ra máy. Sau đó chạy API với `DATABASE_URL` trỏ tới `localhost:5432`, đúng như khi chạy không có container.

API báo `connection refused`. Từ máy bạn, `psql` vào `localhost:5432` lại được ngay.

:::predict
q: Vì sao API trong container không nối được tới `localhost:5432`?
- Postgres chỉ nhận kết nối từ công cụ `psql`
- Cổng `5432` đã bị máy của bạn chiếm mất
* Trong container, `localhost` là chính container API, nơi không có Postgres
- Container không được phép mở kết nối TCP ra ngoài
why: Mỗi container có network namespace riêng, nên có `localhost` riêng. Muốn gọi container khác phải dùng tên của nó trên một mạng chung.
:::

:::scene vm-vs-container
Mở tab "Thử thay đổi". Xem lại các vách: bấm "Thêm container" để có API và database cạnh nhau. Bật vách namespace: mỗi bên có mạng riêng, nên `localhost` của bên này không phải của bên kia.
:::

# hieu

## Compose là gì

**Docker Compose** đọc file `compose.yaml` và tạo ra một nhóm container cùng mạng, volume và cấu hình. Mỗi mục dưới `services` là một loại container. Một lệnh `docker compose up -d --build` dựng tất cả. `docker compose down` gỡ xuống.

## Mạng bridge và tên dịch vụ

Mặc định Compose tạo một mạng **bridge** (một switch ảo trong máy) tên `<dự án>_default`. Mọi service được nối vào đó. Docker chạy DNS nội bộ, nên container gọi nhau bằng **tên service**.

API nối tới `db:5432`. IP của container có thể đổi khi nó được tạo lại, còn tên thì giữ nguyên. Vì vậy đừng ghi IP vào cấu hình, và hãy để app nối lại khi mất kết nối.

## Hai con số trong ports

`"127.0.0.1:8080:8080"` đọc từ trái sang phải:

1. Địa chỉ trên máy chủ được nghe.
2. Cổng trên máy chủ.
3. Cổng trong container.

Chỉ viết `"5432:5432"` thì cổng mở trên **mọi** card mạng. Ai cùng wifi quán cà phê cũng thử đăng nhập database của bạn được.

Giữa các service trong cùng mạng thì không cần `ports`. Database không cần mở ra ngoài để API gọi nó.

Cũng vì thế, app trong container phải nghe ở `0.0.0.0`. Nghe ở `127.0.0.1` thì chỉ chính container gọi được, ánh xạ cổng cũng vô ích.

## Dữ liệu: volume

Lớp upper của container mất khi container bị xóa. **Volume** là chỗ lưu do Docker quản lý, sống lâu hơn container. Bạn gắn nó vào một đường dẫn trong container.

Với image `postgres:18`, gắn vào `/var/lib/postgresql`. Từ bản 17 trở xuống, đường dẫn là `/var/lib/postgresql/data`. Gắn sai chỗ thì database vẫn chạy, nhưng dữ liệu không nằm trong volume bạn tưởng.

| Lệnh | Container | Volume có tên |
|---|---|---|
| `docker compose stop` | dừng, còn đó | còn |
| `docker compose down` | xóa | còn |
| `docker compose down -v` | xóa | **xóa** |

Volume không phải backup. Một câu `DELETE` sai vẫn xóa dữ liệu trong volume.

## Thứ tự khởi động: started chưa phải ready

`depends_on` mặc định chỉ đợi container database **bắt đầu**. Postgres cần thêm vài giây mới nhận kết nối. API nối sớm thì lỗi và thoát.

Cần hai thứ đi cùng:

- `healthcheck` trên `db`: một lệnh chạy định kỳ, ở đây là `pg_isready`.
- `depends_on` với `condition: service_healthy` trên `api`.

Trong file Compose, `$$` là một dấu `$` thật, để biến được đọc **trong container**. Một dấu `$` được Compose thay ngay khi đọc file.

Healthcheck chỉ giúp lúc khởi động. Database khởi động lại giữa đêm thì app vẫn phải tự nối lại.

## Cấu hình và bí mật

Cùng một image chạy ở máy bạn và ở production. Thứ khác nhau đi qua **biến môi trường**. `${DB_PASSWORD:?thiếu DB_PASSWORD}` lấy biến từ shell hoặc file `.env`, và báo lỗi nếu thiếu. Đưa `.env` vào `.gitignore` và `.dockerignore`.

Biến môi trường vẫn đọc được bằng `docker inspect`. Kín hơn là `secrets`: Compose gắn bí mật thành file dưới `/run/secrets/`. Image Postgres đọc được `POSTGRES_PASSWORD_FILE`.

:::key
Trong mạng Compose, gọi nhau bằng **tên service**. Thứ cần sống lâu hơn container phải nằm ở **volume**. `service_healthy` mới có nghĩa là sẵn sàng.
:::

## Dò lỗi khi có gì đó không chạy

Đi từ ngoài vào trong, mỗi lệnh trả lời một câu:

```bash
docker compose config                  # file sau khi thay biến trông ra sao?
docker compose ps                      # container nào chạy, healthy hay không?
docker compose logs -f api             # app đã nói gì trước khi chết?
docker compose exec db psql -U postgres booking   # dữ liệu có đó không?
```

`config` in ra cả giá trị đã thay, kể cả mật khẩu. Đừng dán kết quả đó vào chat hay ticket.

Sửa code thì chạy `docker compose up -d --build`. Thiếu `--build`, Compose có thể dùng lại image cũ và bạn tưởng bản sửa không có tác dụng.

Container `exited` ngay sau khi bật thường có lời giải thích ở dòng log cuối. Container `unhealthy` thì chạy thử chính lệnh healthcheck bằng `docker compose exec`.

## Request đặt sân đang ở đâu

Trình duyệt gửi tới `127.0.0.1:8080` trên máy bạn. Docker chuyển gói vào cổng `8080` của container `api`. API hỏi DNS nội bộ tên `db`, nhận một IP, mở kết nối qua bridge tới cổng `5432`. Postgres ghi booking xuống volume. Câu trả lời đi ngược đường đó.

# lam-theo

## App phải tự chờ database

Dù đã có healthcheck, app nên thử nối lại có giới hạn khi khởi động.

:::walk go db.go
func waitForDB(ctx context.Context, ping func(context.Context) error) error {
	delay := 200 * time.Millisecond
	for {
		err := ping(ctx)
		if err == nil {
			return nil
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("database chưa sẵn sàng: %w", err)
		case <-time.After(delay):
		}
		delay = min(delay*2, 5*time.Second)
	}
}
---
1 | `ping` được truyền vào, ví dụ `db.PingContext`, nên test được mà không cần database.
4-7 | Nối được thì xong ngay.
8-12 | Hết thời hạn của `ctx` thì bỏ cuộc và giữ lại lỗi thật. Chưa hết thì ngủ.
13 | Giãn dần thời gian chờ, tối đa 5 giây, để không dội database đang khởi động.
:::

:::parsons bash
prompt: Xếp các việc xảy ra khi bạn gõ docker compose up cho app và database.
tạo mạng mặc định và volume của dự án
khởi động container db
chạy pg_isready cho tới khi db healthy
khởi động container api
api hỏi DNS nội bộ để lấy IP của db
api mở kết nối tới cổng 5432
:::

## Compose của app Sân Tập

App này cũng có `compose.yaml`. Nó chỉ mở cổng cho `127.0.0.1`, vì bộ chấm chạy code bất kỳ. Nó còn đặt `read_only: true`, `cap_drop: [ALL]`, `mem_limit` và `pids_limit`. Đó chính là các vách và giới hạn ở bài đầu, viết thành vài dòng.

:::monsport .github/workflows/ci.yml
MONSPORT không có file Compose. Ý tưởng "chờ healthy" xuất hiện trong CI, nơi GitHub bật Postgres làm **service container**:

```yaml
services:
  postgres:
    image: postgres:18
    ports:
      - 55442:5432
    options: >-
      --health-cmd "pg_isready -U monsport -d monsport_test"
      --health-interval 5s
```

Cổng máy chạy CI là `55442`, cổng trong container là `5432`. Các bước test chỉ chạy sau khi database healthy. Mật khẩu ở đó là giá trị dùng một lần cho CI, không phải mật khẩu thật.
:::

:::pitfall down -v theo thói quen
`docker compose down -v` hay được chép từ mạng để "làm sạch". Nó xóa luôn volume database. Gõ lệnh này trên máy có dữ liệu cần giữ là mất hết.
:::

:::pitfall Tưởng mật khẩu mới có hiệu lực
`POSTGRES_PASSWORD` chỉ dùng khi volume còn trống, lúc database được khởi tạo. Đổi biến sau đó không đổi mật khẩu trong database. Phải đổi bằng SQL.
:::

## Khi nào không dùng Compose

- Production cần nhiều máy, tự thay container chết trên máy khác: dùng Kubernetes hoặc nền tảng quản lý.
- Database production: ưu tiên dịch vụ quản lý có backup và chuyển đổi dự phòng.
- Chỉ có một binary và SQLite: một lệnh `docker run` là đủ.
