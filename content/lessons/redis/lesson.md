# doan

## Chỗ đang giữ bỗng biến mất

Bạn thêm tính năng "giữ chỗ 10 phút". Khi khách bấm chọn giờ, app ghi một key vào Redis: `hold:court:3:19h`, hết hạn sau 10 phút. Cùng Redis đó đang làm cache trang lịch sân.

Tối thứ sáu, cache phình ra và Redis chạm trần bộ nhớ (`maxmemory`). Chính sách đang đặt là `allkeys-lru`. Hai khách cùng giữ được một khung giờ.

:::predict
q: Key giữ chỗ mới ghi 2 phút trước. Vì sao nó có thể đã mất?
- TTL của Redis chạy nhanh hơn khi server bận
* Bộ nhớ đầy, và Redis đuổi key này để lấy chỗ
- Lệnh ghi cache ghi đè lên key giữ chỗ
- Redis tự xóa mọi key có TTL khi đầy, theo thứ tự ghi
why: Có **hai** cách một key biến mất. Hết **TTL** là đúng hẹn. Bị **đuổi** (eviction) là vì thiếu chỗ, và có thể xảy ra trước hẹn. `allkeys-lru` cho phép đuổi mọi key, kể cả key bạn không coi là cache.
:::

:::sim lru-eviction
Ở "Cách đuổi key", chọn "LRU". Ở "Chuỗi mẫu", chọn "Key nóng rồi quét một lượt" và bấm "Bước" tới hết. Đổi sang "LFU", rồi chọn "Quét vòng tròn" và xem hit ratio. Thử thêm thanh "Cache chứa được". Sim đuổi đúng key tệ nhất, còn Redis chỉ lấy mẫu vài key.
:::

# hieu

## Một server cấu trúc dữ liệu

Bài cache đã dùng Redis để giữ bản sao của kết quả truy vấn. Redis làm được nhiều hơn: mỗi key trỏ tới một **cấu trúc dữ liệu**, và server có lệnh riêng cho cấu trúc đó.

| Kiểu | Hình dạng | Việc hợp trong app đặt sân |
|---|---|---|
| String | một giá trị, có thể là số | đếm lượt xem bằng `INCR` |
| Hash | các cặp field và giá trị | thông tin phiên đăng nhập, sửa từng field |
| Set | tập phần tử không trùng | ai đang xem trận này, `SADD` và `SISMEMBER` |
| Sorted set | phần tử kèm điểm số, luôn sắp xếp | sân được đặt nhiều nhất tuần |
| Stream | nhật ký chỉ ghi thêm | việc gửi tin nhắc có xác nhận |

Sorted set đáng nhớ nhất: thêm hay tìm hạng tốn `O(log n)`, lấy 10 đầu bảng tốn `O(log n + 10)`.

## Hết hạn: xóa lười và xóa chủ động

Bạn đặt TTL bằng `EXPIRE`, hoặc ngay trong `SET key v EX 600`. Redis bỏ key hết hạn theo hai cách:

- **Passive**: có người đọc tới key đã quá hạn thì xóa lúc đó.
- **Active**: định kỳ lấy mẫu ngẫu nhiên trong các key có TTL và xóa cái đã hết.

Vì vậy key quá hạn mà không ai đọc có thể còn chiếm bộ nhớ một lúc.

TTL chỉ mất khi key bị xóa hoặc bị **ghi đè**, ví dụ bằng `SET` thường. `INCR` hay `HSET` sửa giá trị thì TTL giữ nguyên. Nhiều lỗi nằm ở đây: `SET` lại phiên đăng nhập mà quên TTL là phiên sống mãi.

## Đuổi key khi đầy

`maxmemory` đặt trần bộ nhớ, `maxmemory-policy` chọn ai bị đuổi:

| Chính sách | Đuổi |
|---|---|
| `noeviction` | không ai, lệnh ghi thêm dữ liệu nhận lỗi |
| `allkeys-lru` | key lâu chưa dùng nhất, mọi key |
| `allkeys-lfu` | key ít được dùng nhất, mọi key |
| `volatile-lru`, `volatile-lfu` | như trên, nhưng chỉ key có TTL |
| `volatile-ttl` | key có TTL sắp hết hạn nhất |

Redis không giữ danh sách LRU chính xác. Nó **lấy mẫu** vài key và đuổi cái tệ nhất trong mẫu. Nhóm `volatile-*` cư xử như `noeviction` khi không key nào có TTL.

Dữ liệu không được phép mất thì đừng để chung với cache. Dùng instance riêng với `noeviction`, hoặc tốt hơn, để nó trong database. Key giữ chỗ có TTL, nên cả `volatile-lru` cũng có thể đuổi nó.

:::scene cache-layers {"mode": "redis"}
Ghi thêm key cache hai lần và đổi chính sách: xem key giữ chỗ còn hay mất.
:::

## Một luồng lệnh, và hệ quả của nó

Redis xử lý lệnh **gần như đơn luồng**: tại một thời điểm chỉ chạy một lệnh. Nhờ vậy mỗi lệnh là **nguyên tử**. Mười nghìn `INCR` đồng thời cho đúng mười nghìn.

Mặt trái: một lệnh chậm chặn tất cả. `KEYS hold:*` quét toàn bộ không gian key, chỉ nên dùng khi gỡ lỗi. Dùng `SCAN` để duyệt từng đợt. Tìm thủ phạm bằng `SLOWLOG`.

Đọc rồi ghi bằng hai lệnh thì **không** nguyên tử, vì client khác chen vào giữa. Cách sửa là một lệnh đã gộp sẵn (`SET ... NX`), `MULTI` kèm `WATCH`, hoặc một **script Lua**. Script chạy trọn vẹn, không lệnh nào xen ngang. Cũng vì thế script phải ngắn: cả server chờ nó.

## Dữ liệu có còn sau khi khởi động lại?

- **RDB**: chụp toàn bộ dữ liệu theo đợt. Gọn, khởi động nhanh, mất phần ghi sau lần chụp cuối.
- **AOF**: ghi nối mọi lệnh ghi. Với `appendfsync everysec`, sự cố có thể làm mất khoảng một giây.
- Cả hai cùng tắt: khởi động lại là trắng.

Ví dụ: chụp RDB mỗi 5 phút, nhận 200 lệnh ghi mỗi giây. Sập ngay trước lần chụp kế thì mất gần 300 × 200 = 60.000 lệnh ghi.

## Pub/sub và Stream

`PUBLISH` gửi tin cho người **đang nghe**. Tài liệu gọi đó là giao tin **at-most-once**: subscriber rớt mạng thì tin mất hẳn. Hợp cho "có trận mới, tải lại đi". Không hợp cho "gửi hóa đơn".

**Stream** giữ tin lại. **Consumer group** chia tin cho nhiều consumer. Tin đã phát mà chưa `XACK` nằm trong **pending list**. Consumer chết thì consumer khác nhận lại bằng `XAUTOCLAIM`. Nhờ vậy được at-least-once, nên xử lý phải chịu được tin lặp.

## Khóa bằng Redis: hữu ích, có giới hạn

`SET lock:court:7 <token> NX PX 5000` lấy khóa nếu chưa ai giữ, tự hết sau 5 giây. Khi nhả, phải **so token rồi mới xóa** trong một script. Nếu `DEL` thẳng, bạn có thể xóa khóa của người khác sau khi khóa mình đã hết hạn.

Khóa vẫn có thể hỏng. Process đứng lâu hơn TTL. Master sập trước khi chép khóa sang replica. Đồng hồ server nhảy. Tài liệu Redis khuyên dùng **fencing token** khi cần đúng tuyệt đối. Bài lease và đối soát dạy cách đó.

:::key
Mỗi thứ để trong Redis phải trả lời được: **mất nó thì sao?** Cache thì tính lại. Giữ chỗ, tiền và đơn hàng thì nguồn sự thật phải ở database.
:::

# lam-theo

## Đếm lượt xem và xếp hạng sân

:::walk go views.go
var countScript = redis.NewScript(`
local n = redis.call('INCR', KEYS[1])
if n == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return n`)

func (v *Views) Record(ctx context.Context, courtID, day string) (int64, error) {
	key := "views:" + day + ":" + courtID
	n, err := countScript.Run(ctx, v.rdb, []string{key}, 172800).Int64()
	if err != nil {
		return 0, err
	}
	err = v.rdb.ZIncrBy(ctx, "top:"+day, 1, courtID).Err()
	return n, err
}

func (v *Views) Top(ctx context.Context, day string) ([]redis.Z, error) {
	return v.rdb.ZRevRangeWithScores(ctx, "top:"+day, 0, 9).Result()
}
---
1-6 | `INCR` và `EXPIRE` phải đi cùng nhau. Tách thành hai lệnh mà chết ở giữa thì key không bao giờ hết hạn.
9-13 | `Run` gửi mã băm của script, chưa có thì gửi cả script. TTL 172800 giây là 2 ngày, số ví dụ.
14 | Sorted set giữ bảng xếp hạng. Lệnh này nằm ngoài script, nên hai số có thể lệch nhau chút khi lỗi giữa chừng.
18-20 | Lấy 10 sân điểm cao nhất, kèm điểm.
:::

Key `top:<day>` trong ví dụ chưa có TTL. Hãy tự thêm, nếu không mỗi ngày thêm một bảng ở lại mãi.

## Lấy và nhả khóa

:::parsons go
prompt: Xếp các bước để làm một việc dưới khóa Redis mà không xóa nhầm khóa người khác.
token := rand.Text()
ok := SET lock:court:7 token NX PX 5000
if !ok { return ErrBusy }
defer releaseIfMine("lock:court:7", token) // script so token rồi mới DEL
work(ctx) // ngắn hơn hạn 5 giây
:::

:::monsport apps/api/src/modules/matches/lobby-events.service.ts
MONSPORT **không dùng Redis**. Việc báo "trận vừa đổi" tới trình duyệt đi qua `LISTEN/NOTIFY` của PostgreSQL:

```ts
client.on('notification', (msg) => {
  if (msg.channel === 'lobby' && msg.payload) {
    this.events.next({ type: 'match', data: { id: msg.payload } });
  }
});
```

Đây cũng là kiểu báo tin cho người đang nghe, giống pub/sub. Đứt kết nối thì service tự nối lại, còn tin trong lúc đứt thì không phát lại. Vì tin chỉ mang id trận, nó là lời nhắc tải lại chứ không phải dữ liệu. Thêm Redis chỉ cho việc này là thêm một thứ phải vận hành.
:::

:::pitfall Một Redis cho mọi việc
Cache muốn đuổi key thoải mái. Hàng đợi và phiên đăng nhập thì không muốn mất. Hai yêu cầu đó cần hai cấu hình, tức là hai instance.
:::

:::pitfall Một key khổng lồ
Một hash hay set hàng triệu phần tử làm lệnh đọc cả key chậm, và chặn mọi client khác. Chia theo ngày hoặc theo sân.
:::

## Khi nào không cần Redis

- Một bản app, dữ liệu nhỏ: một map trong bộ nhớ là đủ.
- Đã có PostgreSQL và tải thấp: bảng đếm và `LISTEN/NOTIFY` làm được.
- Dữ liệu phải đúng và bền: đó là việc của database.

Thêm Redis là thêm một thành phần phải giám sát, sao lưu và xử lý khi nó chết.
