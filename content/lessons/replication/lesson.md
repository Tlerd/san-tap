# doan

## "Em vừa đặt sân xong, sao lịch của em trống trơn?"

Đây là chuyện giả định, số là ví dụ. App đặt sân của bạn đã đông. Bạn thêm một **replica**: một bản sao của database, tự chép mọi thay đổi từ bản gốc, gọi là **primary**. Mọi lệnh đọc "lịch của tôi" được chuyển sang replica để primary đỡ việc.

Tuần đầu êm. Thứ sáu, một người chơi đặt sân 3 lúc 19:00 và thấy "Đặt thành công". App mở màn "Lịch của tôi". Danh sách trống. Người đó đặt lại, lần này nhận "Khung giờ này đã có người đặt". Người đặt chính là họ.

Không có lỗi nào trong log. Cả primary lẫn replica đều khỏe.

:::predict
q: Đơn đã commit trên primary. Vì sao màn "Lịch của tôi" không thấy nó?
- Replica đã xóa đơn vì trùng giờ
* Replica chưa áp dụng xong thay đổi mới nhất, nên trả dữ liệu cũ
- Primary quên ghi đơn xuống đĩa trước khi báo thành công
- Trình duyệt của người chơi luôn giữ bản cũ của mọi request
why: Đơn an toàn trên primary. Replica nhận thay đổi **sau** đó một lúc. Đọc trong khoảng đó là đọc quá khứ. Khoảng chậm này gọi là **replication lag**.
:::

Hãy tự tạo lại lỗi này.

:::sim replication-lag
Chọn "Replica bất kỳ", bấm "Ghi" rồi "Đọc" ngay. Sau đó đổi sang hai chính sách "Read-your-writes" và so sánh. Cuối cùng thử "Primary chết" với Async rồi với Sync.
:::

# hieu

## Replica chép bằng cách nào

Trước khi sửa dữ liệu thật, PostgreSQL ghi mô tả thay đổi vào **WAL** (write-ahead log, nhật ký ghi trước). Replica nhận đúng dòng nhật ký đó và làm lại. Cách này gọi là **WAL shipping**.

Mỗi vị trí trong WAL có một số tăng dần gọi là **LSN** (log sequence number). So hai LSN là biết ai đi xa hơn.

Một thay đổi đi qua bốn chặng:

1. Primary ghi WAL xuống đĩa của nó và commit.
2. Replica **nhận** WAL (write).
3. Replica **ghi bền** xuống đĩa (flush).
4. Replica **áp dụng** vào bảng (replay).

Người đọc trên replica chỉ thấy những gì đã replay. View `pg_stat_replication` cho ba con số `write_lag`, `flush_lag`, `replay_lag`, ứng với ba chặng sau.

:::scene replication-log {"mode": "lag"}
Ở "Thử thay đổi", bấm "Ghi một đơn" rồi "Đọc lịch của tôi" ngay, sau đó bật "Read-your-writes" và thử lại.
:::

## Đọc ba con số để tìm chỗ tắc

| Thấy gì | Nghi phạm |
|---|---|
| `write_lag` thấp, `replay_lag` leo cao | Ghi quá nhanh so với tốc độ replay |
| `write_lag` cao theo cả `replay_lag` | Mạng giữa hai máy chậm hoặc nghẽn |
| Replay đứng yên, replica đang chạy báo cáo dài | Query dài trên replica chặn replay |

Trường hợp đầu hay gặp nhất: một job đêm cộng điểm thưởng bằng **một** câu `UPDATE` hàng triệu dòng. WAL đổ ra rất nhanh. Replay chạy tuần tự nên không theo kịp. Đơn đặt sân mới phải xếp hàng sau đống WAL đó.

Thêm replica thứ hai không giúp: nó phải replay đúng đống WAL ấy. Cách sửa là làm WAL đến chậm hơn. Chia job thành lô nhỏ, mỗi lô lưu vị trí đã làm **trong cùng transaction**, rồi nghỉ. Job chạy lâu hơn, đổi lại lag thấp.

## Async và sync: đổi độ trễ lấy an toàn

- **Async** (mặc định): primary báo "xong" ngay sau khi ghi WAL của nó. Nhanh. Nếu primary chết, các commit chưa kịp gửi đi bị mất.
- **Sync**: primary đợi replica xác nhận rồi mới báo "xong". Chậm hơn một vòng mạng.

Sync có nhiều mức, và đây là chỗ hay hiểu sai. Mức `synchronous_commit = on` chỉ đợi replica **ghi bền** WAL. Replica chưa chắc đã replay, nên đọc vẫn có thể cũ. Mức `remote_apply` mới đợi replay xong. Trong sim, "Sync với replica 1" mô phỏng mức `remote_apply`.

Giá phải trả: replica sync duy nhất mà chết thì lệnh ghi đứng chờ.

## Ba lời hứa khi đọc

**Đọc cũ** (stale read) là đọc được trạng thái đã bị thay. Không phải lúc nào cũng sai. Cần biết bạn hứa gì với người dùng.

- **Read-your-writes**: bạn luôn thấy điều chính mình vừa ghi.
- **Monotonic reads**: đã thấy bản mới thì không bao giờ thấy lại bản cũ hơn.
- **Linearizable**: ghi xong rồi thì *mọi người*, kể cả máy khác, đều thấy.

LSN thực hiện hai lời hứa đầu khá rẻ. Sau khi ghi, server trả LSN hiện tại của primary cho client, ví dụ trong một cookie. Lần đọc sau, server chỉ chọn replica đã replay tới LSN đó. Không có replica nào đủ mới thì đọc primary.

Với monotonic reads, client còn nhớ LSN của replica **vừa đọc**, dù mình không ghi gì. Lần sau không đọc nơi nào lùi hơn.

## Khi read-your-writes không đủ

Chủ sân gỡ quyền một nhân viên. Nhân viên đó đang cầm điện thoại khác. Phiên của họ không mang LSN mà chủ sân vừa ghi. Nếu việc kiểm tra quyền đọc replica, người bị gỡ vẫn vào được vài giây.

Đây là việc cần linearizable. Hãy đọc **primary** và **fail closed** (không chắc thì từ chối): primary không trả lời thì trả lỗi 503, đừng chuyển sang replica "cho đỡ lỗi". Áp cho: thu hồi phiên, khóa tài khoản, gỡ quyền.

:::key
Chọn lời hứa theo **từng tính năng**, không theo cả database. Trang giới thiệu sân đọc replica được. Kiểm tra quyền thì không.
:::

## Replica không phải backup

Bạn lỡ chạy `DELETE FROM booking` không có `WHERE`. Lệnh đó vào WAL, và replica làm theo sau vài mili giây. Replica chép cả lỗi.

**Backup** là ảnh chụp để quay về quá khứ. Thêm kho lưu WAL, bạn có **PITR** (point-in-time recovery): khôi phục tới đúng phút trước câu `DELETE`.

Hai con số để hỏi chủ sân:

- **RPO** (recovery point objective): được phép mất tối đa bao nhiêu dữ liệu, tính bằng thời gian.
- **RTO** (recovery time objective): được phép ngừng tối đa bao lâu.

Backup chỉ tính là có khi bạn đã **khôi phục thử**. Buổi diễn tập cũng cho bạn RTO thật.

# lam-theo

## Một phiên biết mình đã thấy tới đâu

:::walk go router.go
type Session struct{ seen uint64 }

func (s *Session) Wrote(lsn uint64) {
	s.seen = max(s.seen, lsn)
}

func (s *Session) Pick(primary *Node, replicas []*Node) *Node {
	for _, r := range replicas {
		if r.Healthy && r.LSN >= s.seen {
			s.seen = r.LSN
			return r
		}
	}
	if primary.Healthy {
		s.seen = max(s.seen, primary.LSN)
		return primary
	}
	return nil
}
---
1 | `seen` là LSN xa nhất phiên này từng ghi **hoặc** từng đọc.
3-5 | Sau khi ghi, nâng mốc. Dùng `max` để một câu trả lời đến muộn không kéo mốc xuống.
7-10 | Chỉ nhận replica khỏe và đã replay đủ xa. `>=` vì bằng mốc là đã thấy.
9 | Nâng mốc theo replica vừa đọc. Đây là phần giữ monotonic reads.
13-17 | Không replica nào đủ mới thì về primary. Cả primary hỏng thì trả `nil`: thà báo lỗi còn hơn trả quá khứ.
:::

:::parsons go
prompt: Xếp các bước thành một lô backfill an toàn, chạy lại được.
cursor := store.Cursor(runDate)
for {
	for lag() > maxLag { sleep() }
	ids := store.NextIDs(cursor, batch)
	if len(ids) == 0 { return nil }
	last := ids[len(ids)-1]
	if err := store.Commit(runDate, pointsFor(ids), last); err != nil { return err }
	cursor = last
}
:::

:::monsport apps/api/src/modules/auth/session.guard.ts
Mỗi request có đăng nhập, `SessionGuard` đọc lại dòng user để xem phiên còn hiệu lực không:

```ts
const revoked = !!user?.sessionsValidFrom && session!.issuedAt < user.sessionsValidFrom;
if (!user || user.lockedAt || user.deletedAt || revoked) throw new UnauthorizedException('Bạn cần đăng nhập');
```

Đây đúng là loại đọc phải luôn mới. Nếu sau này app có replica, câu đọc này thuộc nhóm ở lại primary.
:::

:::pitfall Đo lag chỉ bằng giây
Khi không còn gì để ghi, cột lag về `NULL`, không phải 0. Còn khi replica mất kết nối, dòng của nó biến mất khỏi view. Cảnh báo theo giây sẽ im lặng đúng lúc tệ nhất. Hãy đo cả **số byte WAL chưa replay**, và cảnh báo khi thiếu dòng của một replica.
:::

:::pitfall "Dính một replica" không phải read-your-writes
Cho mỗi người luôn đọc một replica giữ được monotonic reads khi replica đó còn sống. Nó không giúp bạn thấy điều vừa ghi vào primary. Replica đó chết thì lời hứa cũng mất.
:::

## Khi nào không cần replica

- Một máy còn dư sức. Đo trước: CPU, đĩa, số kết nối.
- Đọc chậm vì thiếu index. Sửa query rẻ hơn thêm máy.
- Vấn đề là **ghi** quá nhiều. Replica không giảm một lệnh ghi nào.

Nếu mục tiêu chỉ là sẵn sàng khi hỏng máy, dịch vụ database quản lý thường có chế độ dự phòng. Máy dự phòng đó không nhất thiết cho đọc. Hãy đọc tài liệu gói bạn thuê.
