# doan

## Đúng quy trình, sai bản sao

Chuyện giả định, số là ví dụ. Primary của app đặt sân chết lúc 21:00. Bạn có hai replica async. Quy trình ghi sẵn: "promote replica-a trước, nếu không được thì replica-b".

Công cụ chạy xong, không báo lỗi. Sáng hôm sau, nhiều khách có tin "đặt thành công" mà không có đơn.

Lúc primary chết, số đo cuối cùng là thế này. Mỗi giây app commit khoảng 300 giao dịch.

| Máy | Trễ so với primary | Ước tính giao dịch chưa nhận |
|---|---|---|
| replica-a | 1,8 giây | 300 × 1,8 = 540 |
| replica-b | 0,1 giây | 300 × 0,1 = 30 |

:::predict
q: Bạn sửa quy trình thành "promote replica-b trước". Lần sau có ổn không?
- Ổn, vì replica-b luôn nhanh hơn replica-a trên cùng một cấu hình
* Không chắc, vì replica nào trễ hơn thay đổi theo từng thời điểm
- Ổn, vì replica đứng đầu danh sách được primary gửi dữ liệu trước
- Không, vì replica async không bao giờ được phép promote lên primary
why: Một query báo cáo dài, mạng chậm hay một lần restart đều làm thứ hạng đổi. Thứ tự viết sẵn là ảnh chụp của một ngày. Phải **hỏi từng máy** ngay lúc failover.
:::

Bài replication đã nói về async, sync và RPO. Bài bầu leader đã nói ai được làm leader. Bài này lo phần việc **sau đó**: chọn bản nào, chặn ai, đón máy cũ, sửa dữ liệu.

# hieu

## Sync một máy: ghi treo theo máy đó

Sau một lần mất dữ liệu, team hay bật sync với một replica. Rồi một tối replica đó restart để vá hệ điều hành. Mọi `COMMIT` trên primary **đứng chờ**, dù primary hoàn toàn khỏe.

Cách sửa là chờ **một trong hai**:

```ini title="postgresql.conf trên primary"
synchronous_standby_names = 'ANY 1 (replica_a, replica_b)'
```

Một máy restart thì máy kia vẫn trả lời. Cả hai cùng mất thì ghi vẫn treo. Với dữ liệu mất được, chẳng hạn nhật ký xem trang, hãy chạy `SET LOCAL synchronous_commit = local` trong transaction đó. Nó chỉ chờ đĩa của primary.

Cẩn thận với transaction đang chờ. Nó đã nằm trong WAL của primary. App hết kiên nhẫn **không** có nghĩa là nó đã rollback. Nếu primary restart, transaction đó được tính là đã commit. Trước khi thử lại, hãy tra theo idempotency key.

Và `ANY 1` đổi luật failover. Một commit đã báo "xong" chắc chắn có ở **ít nhất một** trong hai máy, không nhất thiết ở cả hai.

## Chọn bản sao: hỏi đã nhận tới đâu

Chạy trên từng replica còn liên lạc được:

```sql title="Vị trí WAL của một standby"
SELECT pg_last_wal_receive_lsn(), pg_last_wal_replay_lsn();
```

Hàm đầu cho vị trí WAL đã nhận và ghi xuống đĩa. Hàm sau cho vị trí đã áp dụng vào bảng. Hãy chọn máy **nhận** xa nhất. Phần đã nhận mà chưa replay không mất, chỉ cần chờ replay xong rồi mới promote.

Đừng chọn theo số giây trễ. Primary đã chết thì không còn báo cáo gì, và số giây đo lần cuối có thể đã cũ.

Luật thứ hai: biết lúc nào **không tự làm**. Lấy vị trí cuối của primary mà hệ giám sát còn nhớ, trừ đi vị trí của ứng viên tốt nhất. `pg_wal_lsn_diff` cho kết quả theo byte. Vượt ngưỡng thì gọi người. Con số đó chỉ là ước tính: giám sát lấy mẫu, nên mất thật có thể nhiều hơn.

:::scene replication-log {"mode": "failover"}
Ở "Thử thay đổi", cho primary chết, promote từng replica và so số giao dịch mất, rồi bật máy cũ khi chưa chặn nó.
:::

## Chặn máy cũ: mọi đường ghi

Primary "chết" có thể chỉ đang đứng hoặc bị cắt mạng. Trước khi promote, phải chắc nó **không nhận ghi được nữa**. Đường chắc nhất là tắt máy (STONITH).

Đổi DNS **không phải** fencing. Kết nối đang mở vẫn mở. Chương trình chỉ tra DNS lúc khởi động vẫn giữ IP cũ. Máy cũ bật lại là chúng quay về ghi vào đó.

Hãy liệt kê mọi đường ghi: API, cron, worker, job migrate, script, cửa sổ SQL của admin. Khóa tài khoản đăng nhập không đóng phiên đang mở. Phải tắt máy, hoặc đóng phiên bằng `pg_terminate_backend` sau khi chặn đăng nhập mới.

Ở bài lease, fencing token làm **nơi lưu** từ chối chủ cũ. Nhưng primary cũ là một nơi lưu khác, chưa hề thấy số mới. Vì vậy phải chặn chính nó.

:::sim lease-fencing
Coi Worker 1 là kẻ ghi cũ. Để "TTL của lease (ví dụ)" 10s, "Worker 1 dừng vì GC" 20s, bấm "Bước" tới hết khi tắt rồi bật "Storage kiểm tra fencing token". Sau đó giữ bật, đặt GC 8s: vì sao bản ghi muộn vẫn lọt?
:::

Ở lần cuối, storage chưa thấy token 34 nên nhận token 33. Hàng rào chỉ có sau khi chủ mới đã ghi.

## Đón máy cũ về làm replica

Máy cũ sửa xong. Nó có thể còn giữ vài đơn chưa kịp gửi đi. Lịch sử WAL của nó đã **rẽ nhánh** khỏi primary mới. Làm theo thứ tự:

1. Để nó không bật lên như primary, và không app nào nối tới được.
2. Sao chép thư mục dữ liệu. Mở bản sao ở chỗ cách ly, xuất các đơn chỉ máy cũ có.
3. Chạy `pg_rewind` để đưa máy cũ về cùng lịch sử với primary mới.
4. Bật nó ở chế độ **standby**, kiểm tra vai trò và độ trễ.

`pg_rewind` chỉ chép phần khác nhau, nên nhanh hơn chép lại cả database. Nó **bỏ** các ghi riêng của máy cũ, vì vậy bước 2 đi trước. Nó cần `wal_log_hints` hoặc data checksums, `full_page_writes`, và WAL từ điểm rẽ. Kiểm tra các điều này **trước** khi có sự cố.

Các đơn xuất ra phải được đối chiếu với cổng thanh toán, rồi ghi lại bằng id mới. Hai máy có thể đã cấp cùng một số sequence cho hai đơn khác nhau.

## Ghi sai: đừng tua cả database

Một script giảm giá lọc nhầm cụm sân và chia 10 giá của 40 khung giờ. Lỗi được phát hiện sau nửa giờ. Trong nửa giờ đó có 86 đơn mới. Replica đã chép lỗi.

Khôi phục cả database về trước script sẽ xóa luôn 86 đơn đó. Nhân giá lên 10 thì đè cả những khung giờ chủ sân đã tự sửa. Cách làm:

1. Khôi phục base backup và WAL lên **một máy khác**, đặt `recovery_target_time` ngay trước script. Primary vẫn phục vụ.
2. Lấy giá cũ của đúng các dòng bị script chạm.
3. Sửa trên database thật, **chỉ** dòng vẫn mang giá sai và chưa ai sửa từ đó.
4. Đưa các dòng còn lại cho người xem.

Nếu chủ sân đã sửa tay 3 khung, máy sửa 37 và người xem 3. Bước 1 cần chuỗi WAL lưu trữ **liên tục** từ base backup. Thiếu một file thì không tua qua được chỗ đó.

:::key
Failover: chặn máy cũ trước, rồi chọn theo vị trí đã nhận. Sửa dữ liệu: chỉ đụng dòng đang sai, lấy giá trị đúng từ một bản khôi phục bên cạnh.
:::

# lam-theo

## Chọn ứng viên

:::walk go pick.go
func pick(rs []Replica, lastPrimary, maxLoss uint64) (Replica, error) {
	var best Replica
	found := false
	for _, r := range rs {
		if !r.Reachable {
			continue
		}
		if !found || r.Received > best.Received ||
			(r.Received == best.Received && r.Replayed > best.Replayed) {
			best, found = r, true
		}
	}
	if !found {
		return Replica{}, ErrNoCandidate
	}
	if lastPrimary > best.Received && lastPrimary-best.Received > maxLoss {
		return best, ErrNeedHuman
	}
	return best, nil
}
---
4-7 | Chỉ xét máy hỏi được. Thứ tự trong danh sách không có ý nghĩa gì.
8-11 | So vị trí **đã nhận**. Bằng nhau thì chọn máy replay xa hơn, vì nó mở sớm hơn.
16 | So `>` trước khi trừ. Số giám sát có thể cũ hơn replica, và phép trừ `uint64` âm sẽ thành số khổng lồ.
17 | Vẫn trả ứng viên để người trực biết. Nhưng không tự promote.
:::

:::parsons go
prompt: Xếp các bước thành một lần failover.
tắt primary cũ và xác nhận nó đã tắt
hỏi vị trí WAL của từng replica còn sống
chọn máy nhận xa nhất, so với ngưỡng mất dữ liệu
chờ máy đó replay hết phần đã nhận
promote máy đó
trỏ router hoặc app sang primary mới
:::

## Diễn tập và bấm giờ

Một lần diễn tập trên staging đo bốn khúc. Ví dụ: phát hiện 20 giây, quyết định 90, promote 10, app nối lại 30. Tổng 150 giây, và khúc dài nhất là con người chưa có số để quyết.

Đưa primary về máy cũ chỉ khi có lý do cụ thể. Đó là một **switchover** có kế hoạch: đóng mọi đường ghi, tắt sạch primary hiện tại, chờ máy đích nhận và replay hết, rồi promote.

:::monsport apps/api/src/modules/bookings/owner-bookings.service.ts
Danh sách "đường ghi" thường dài hơn bạn tưởng. Ở MONSPORT, hàm `forOwner` đọc danh sách đơn của chủ sân, nhưng trước đó nó **ghi**: chuyển đơn quá hạn sang hết hạn.

```ts
const expireAll = () => expireBookings(this.prisma, Prisma.sql`"courtId" IN (${courts})`, this.clock.now());
await retryOnDeadlock(expireAll, BUSY);
```

Ngoài ra, `apps/api/src/modules/matches/lobby-events.service.ts` giữ một kết nối riêng để `LISTEN`, nằm ngoài pool. `Dockerfile` chạy `prisma migrate deploy` mỗi khi container khởi động. Một bản kiểm kê cho failover phải tính cả ba: lệnh đọc có ghi, kết nối sống lâu, và migrate.
:::

:::pitfall Bật lại máy cũ "cho về bình thường"
Nó khởi động như primary, và những client còn giữ địa chỉ cũ ghi tiếp vào đó. Mặc định của máy vừa sửa phải là **không nhận ghi**.
:::

:::pitfall Coi ngưỡng là mức mất tối đa
Ngưỡng so với một con số đo trước đó. Muốn không mất commit đã báo xong, cần sync, và phải hỏi được đủ máy có thể giữ commit ấy.
:::

## Khi nào không cần

- Dùng database quản lý: nhiều việc ở trên nhà cung cấp làm. Bạn vẫn phải biết RPO họ hứa, app nối lại ra sao, và tự sửa ghi sai.
- Một replica duy nhất: không có gì để chọn, nhưng vẫn phải chặn máy cũ.
- Ngừng một giờ vẫn chấp nhận được: khôi phục tay theo tài liệu đã tập có thể đủ.
