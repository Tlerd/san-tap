# doan

## Sửa một chữ, chờ bốn phút

Bạn sửa một chữ trong thông báo "Đặt sân thành công" rồi build lại. Log chạy lại từ việc tải thư viện. Bốn phút trôi qua (số ví dụ). Trong khi đó một đồng đội đổi vài trăm dòng ở repo khác và build xong trong 30 giây.

Đây là Dockerfile của bạn:

```dockerfile title="Dockerfile"
FROM golang:1.27
WORKDIR /src
COPY . .
RUN go mod download
RUN go build -o /server ./cmd/api
CMD ["/server"]
```

**Dockerfile** là file liệt kê từng bước tạo ra image. **Image** là gói file đóng sẵn mà container khởi động từ đó.

:::predict
q: Bạn chỉ sửa một file `.go`. Vì sao bước `go mod download` chạy lại dù thư viện không đổi?
- Lệnh `RUN` không bao giờ được lưu cache
* Bước `COPY . .` ở trên đã đổi, nên mọi bước phía sau phải chạy lại
- Go xóa thư viện đã tải sau mỗi lần build
- Docker so ngày sửa file và thấy file mới hơn
why: Cache đi theo chuỗi. Một bước phải làm lại thì mọi bước sau nó cũng làm lại, kể cả khi lệnh của chúng không đổi.
:::

:::sim image-layers
Chọn "Mã nguồn" rồi bấm "Chạy". Bấm "Đảo hai dòng COPY" và chạy lại. Cuối cùng bật "Multi-stage" và so kích thước image.
:::

# hieu

## Image là chồng layer

Mỗi lệnh làm đổi file tạo ra một **layer** (lớp thay đổi file). Layer đã tạo thì không sửa được. Image là các layer chồng lên nhau, đúng kiểu overlayfs ở bài trước. Hai image chung nền thì chỉ lưu nền một lần.

Vì vậy xóa file ở bước sau **không** làm image nhỏ đi. Bước sau chỉ che file, còn layer cũ vẫn mang nó. Đó cũng là lý do `apt-get install` và việc dọn danh sách gói nằm trong **cùng một** `RUN`.

## Cache quyết định thế nào

Trước mỗi bước, trình build hỏi: đã có layer cho đúng bước này trên đúng nền này chưa?

- `COPY` và `ADD`: Docker tính mã kiểm tra từ các file được chép và thông tin của chúng. Riêng giờ sửa file (`mtime`) không được tính.
- `RUN`: chỉ so **chuỗi lệnh**. Nó không biết kho gói trên mạng đã đổi.
- Một bước trượt cache thì **mọi bước sau** chạy lại.

Luật thứ hai hay gây bất ngờ. `RUN apt-get update` đứng riêng có thể dùng kết quả từ nhiều tuần trước.

Từ ba luật này ra một quy tắc: **thứ ít đổi đặt trên, thứ hay đổi đặt dưới**. Danh sách thư viện (`go.mod`, `package.json`) đổi vài lần một tháng. Mã nguồn đổi mỗi giờ.

## Build context và .dockerignore

Lệnh `docker build .` gửi cả thư mục `.` cho trình build. Đó là **build context**. File `.dockerignore` liệt kê thứ không gửi: `node_modules`, `.git`, `.env`.

Bỏ sót `.env` thì một dòng `COPY . .` đưa mật khẩu vào layer. Ai tải được image đều đọc được.

## Multi-stage: xưởng và sân

Để build Go cần cả bộ công cụ hàng trăm MB. Để **chạy** chỉ cần một file binary. **Multi-stage** dùng nhiều dòng `FROM` trong một file. Mỗi `FROM` mở một giai đoạn mới, và chỉ giai đoạn cuối thành image.

`FROM golang:1.27 AS build` đặt tên cho giai đoạn. `COPY --from=build` lấy đúng file cần từ đó.

Với Go, đặt `CGO_ENABLED=0` để binary không cần thư viện C của hệ điều hành. Nhờ vậy nó chạy được trên nền tối giản.

**Distroless** là image nền chỉ có thứ cần để chạy app, không có shell hay trình cài gói. Bản `static-debian13` chỉ cỡ 2 MiB. Ít thứ bên trong thì ít lỗ hổng phải vá. Đổi lại bạn không `docker exec` vào gõ lệnh được.

:::scene delivery-pipeline {"mode": "dockerfile", "change": "code", "orderOptimized": false, "multiStage": false}
Bấm Chạy khi sửa một dòng `.go` để xem bao nhiêu tầng layer bị trượt cache, rồi tách `COPY go.mod` lên trước và bật multi-stage.
:::

## Ai chạy process: USER

Không khai báo gì thì nhiều image chạy process bằng root. Kẻ chiếm được app sẽ có root trong container, và dễ tìm đường ra hơn. Thêm `USER` với một tài khoản thường. Ghi id dạng số, ví dụ `65532`, để Kubernetes kiểm tra được.

## CMD, ENTRYPOINT và tín hiệu tắt

`ENTRYPOINT` là chương trình chính. `CMD` là lệnh hoặc tham số mặc định, có thể bị ghi đè khi `docker run`.

Có hai cách viết. **Exec form** `["/server"]` chạy thẳng chương trình. **Shell form** `/server` chạy `/bin/sh -c /server`. Khi đó shell là process chính và không chuyển `SIGTERM` (tín hiệu "xin hãy tắt") cho app. App bị giết đột ngột khi hết giờ, request đặt sân đang dở bị cắt.

`EXPOSE 8080` chỉ là ghi chú. Nó không mở cổng nào ra ngoài.

## Bí mật khi build

`ARG` và `ENV` còn lại trong image. Cần token để tải thư viện riêng thì dùng `RUN --mount=type=secret,id=...`. File bí mật chỉ tồn tại trong đúng bước đó. Mật khẩu lúc **chạy** thì không đưa vào image, hãy cấp khi khởi động container.

:::key
Layer bất biến và cache theo chuỗi. Đặt thứ ít đổi lên trên, chỉ giữ thứ cần chạy ở stage cuối, và không để bí mật vào bất kỳ layer nào.
:::

## Request đặt sân đang ở đâu

Ở bài này request chưa tới. Image quyết định **cái gì** sẽ xử lý nó: binary nào, user nào, có nhận được tín hiệu tắt hay không. Image càng nhỏ thì máy mới kéo về càng nhanh. Lúc cao điểm, điều đó rút ngắn thời gian request phải chờ bản mới bật lên.

# lam-theo

## Mô hình cache bằng Go

Đoạn này là bản đơn giản hóa để thấy vì sao cache theo chuỗi. Docker thật dùng nhiều thông tin hơn.

:::walk go cache.go
type Step struct {
	Instruction string
	Files       []byte // nội dung file mà COPY chép, rỗng với RUN
}

func Build(steps []Step, cache map[string]bool) (rebuilt []string) {
	parent := "base"
	for _, s := range steps {
		h := sha256.New()
		h.Write([]byte(parent))
		h.Write([]byte(s.Instruction))
		h.Write(s.Files)
		key := hex.EncodeToString(h.Sum(nil))
		if !cache[key] {
			rebuilt = append(rebuilt, s.Instruction)
			cache[key] = true
		}
		parent = key
	}
	return rebuilt
}
---
1-4 | Mỗi bước gồm câu lệnh và, với `COPY`, nội dung file.
8-13 | Khóa cache gộp **khóa của bước cha**, câu lệnh và nội dung file.
14-17 | Chưa thấy khóa này thì phải làm thật.
18 | Khóa này thành cha của bước sau. Cha đổi thì mọi con đổi khóa, đó là phản ứng dây chuyền.
:::

:::parsons dockerfile
prompt: Xếp các dòng để đổi mã nguồn không phải tải lại thư viện.
FROM golang:1.27
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o /server ./cmd/api
CMD ["/server"]
:::

## Áp dụng cho app Sân Tập

App bạn đang học cũng có Dockerfile ba giai đoạn. Một giai đoạn build web bằng Node, một build server bằng Go. Giai đoạn chạy vẫn là `golang:1.27-bookworm`. Lý do: bộ chấm phải biên dịch bài của bạn. Stage cuối nhỏ tới đâu là do app cần gì lúc **chạy**.

:::monsport Dockerfile
MONSPORT dùng hai giai đoạn:

```dockerfile
FROM node:26-slim AS build
WORKDIR /app
RUN npm install --global pnpm@12.3.4
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @monsport/web build \
```

`--frozen-lockfile` cài đúng phiên bản đã khóa. `COPY . .` đứng trước `pnpm install`, nên đổi một dòng code cũng cài lại thư viện. Đổi lại file ngắn, không phải liệt kê `package.json` của từng gói trong monorepo (một repo chứa nhiều gói).

Stage cuối chép **cả** `/app`, nên image chạy vẫn mang mã nguồn và mọi thư viện đã cài. Nó chạy migration lúc khởi động nên cần công cụ Prisma. File `.dockerignore` đã loại `.env` và `.git`.
:::

:::pitfall Xóa bí mật ở bước sau
`COPY key.json .` rồi `RUN rm key.json` vẫn để khóa nằm trong layer của bước `COPY`. Nếu đã lỡ đẩy image lên registry (kho chứa image), hãy đổi khóa, đừng chỉ build lại.
:::

:::pitfall Dùng tag latest
`FROM node:latest` hôm nay và tháng sau là hai image khác nhau. Ghim phiên bản, hoặc ghim cả `@sha256:...` khi cần giống từng byte. Nhớ cập nhật định kỳ để nhận bản vá.
:::

## Khi nào không cần tối ưu

- Image chỉ chạy một lần trên máy bạn để thử.
- Nền tảng tự build từ mã nguồn và bạn chưa thấy build chậm.
- Đang dò lỗi: tạm dùng nền có shell, xong thì đổi lại.
