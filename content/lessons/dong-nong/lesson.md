# doan

## 12:00, mở bán 600 suất giờ vàng

Chuyện giả định, số là ví dụ. App đặt sân mở bán 600 suất chơi giá rẻ lúc 12:00. Mỗi giây có khoảng 300 lượt bấm "Mua". Kho suất là **một dòng** trong bảng `promo`.

```go title="buy_v1.go"
tx.Exec(`UPDATE promo SET remaining = remaining - 1
	WHERE id = 7 AND remaining > 0`)
fee := pricing.Quote(userID) // gọi dịch vụ khác, khoảng 45 ms
tx.Exec(`INSERT INTO promo_order (user_id, fee) VALUES ($1, $2)`, userID, fee)
tx.Commit()
```

Lúc 12:00, phần lớn request quá hạn. Cả trang xem sân, vốn không dính gì tới khuyến mãi, cũng chậm. CPU của database chỉ khoảng 20%. Không ai mua lố, vì câu `UPDATE` đã có điều kiện.

:::predict
q: Thay đổi nào giúp bán được nhiều suất hơn mỗi giây?
- Đổi database sang máy có gấp đôi số CPU
- Tăng số instance API từ 4 lên 16 bản
* Gọi tính phí trước transaction, trừ kho ở cuối
- Thêm một read replica để chia bớt phần đọc
why: Các request đang **chờ khóa** của một dòng, không chờ CPU. Thêm máy hay thêm instance chỉ thêm người đứng xếp hàng. Cái giới hạn là thời gian mỗi người giữ khóa, hiện khoảng 50 ms.
:::

:::sim double-booking {"lock": true}
Chọn "FOR UPDATE". Bấm "Bước" của An hai lần, rồi "Bước" của Bình hai lần: nút của Bình đổi thành "Đang chờ". Cho An chạy tiếp và đếm số bước Bình phải đợi.
:::

Trong sim, Bình không chờ câu khóa của An chạy xong. Bình chờ tới khi An **commit**, tức là qua mọi việc An làm sau khi khóa.

# hieu

## Đo trước khi sửa

Câu "database quá tải" gộp nhiều bệnh khác nhau. Trước khi đổi gì, hãy trả lời hai câu.

**Ghi đổ vào đâu?** Bảng `pg_stat_user_tables` có cột `n_tup_ins` và `n_tup_upd`, đếm dòng được chèn và sửa theo từng bảng. Một bảng nhỏ bị sửa liên tục là ứng viên dòng nóng.

**Request đang làm gì khi chậm?** `pg_stat_activity` cho biết mỗi kết nối đang chờ gì. `wait_event_type = 'Lock'` nghĩa là đang chờ khóa. Với khóa dòng, bạn hay thấy `wait_event` là `transactionid`, tức chờ transaction khác kết thúc.

| Dấu hiệu | CPU database | Nhiều kết nối chờ `Lock` | Nên làm |
|---|---|---|---|
| Dòng nóng | Thấp | Có | Sửa cách ghi dòng đó |
| Thiếu sức máy | Gần đầy | Ít | Index, máy to hơn, chia tải |

## Khóa dòng biến song song thành xếp hàng

`UPDATE` khóa dòng nó sửa, và PostgreSQL chỉ nhả khóa khi transaction kết thúc. `SELECT` thường không bị chặn. Người muốn **sửa** cùng dòng thì phải chờ.

Vì vậy, với một dòng:

**số lượt ghi tối đa mỗi giây = 1 / thời gian giữ khóa**

Thời gian giữ khóa tính từ câu `UPDATE` tới khi commit xong. Nó gồm mọi thứ nằm giữa: query khác, vòng đi về giữa app và database, và lời gọi dịch vụ ngoài. Trong `buy_v1`, khoảng 50 ms, nên trần là 1 / 0,05 = 20 đơn mỗi giây.

Khách tới 300 lượt mỗi giây, nên mỗi giây dư ra 280 lượt phải chờ. Mỗi lượt chờ giữ một kết nối trong **pool** (nhóm kết nối database mà app dùng chung). Giả sử pool có 40 kết nối: chưa đầy một giây là hết. Từ đó trang xem sân cũng phải chờ, dù nó không đụng dòng `promo`.

:::scene replication-log {"mode": "hot"}
Ở "Thử thay đổi", rút thời gian giữ khóa rồi mới chia 4 ngăn, và xem lúc nào hết người phải chờ.
:::

## Lượt xem không được ở chung dòng với dữ liệu

Trang cụm sân hiện "đã xem 1,2 triệu lượt". Cách viết đầu tiên là `UPDATE venue SET views = views + 1` mỗi lần mở trang. Cụm sân nổi tiếng có 2000 lượt xem mỗi giây, số ví dụ. Chủ sân sửa giá hay giờ mở cửa giờ phải xếp hàng chung với người xem.

Lượt xem khác hàng tồn: trễ vài giây không hại ai. Vậy đừng ghi nó vào dòng `venue`. Có hai cách.

- **Chèn thêm** (append): mỗi lượt xem là một `INSERT` vào bảng `view_event`. Các lượt chèn không tranh nhau một dòng. Một job định kỳ cộng dồn vào bảng `venue_stat` rồi xóa các dòng đã cộng.
- **Gom trong bộ nhớ** (batch): mỗi instance đếm trong một `map`, vài giây mới ghi một lần.

Tính thử cách gom: 4 instance, mỗi instance nhận 500 lượt mỗi giây, ghi 5 giây một lần. Dòng tổng chỉ còn 4 / 5 = 0,8 lượt `UPDATE` mỗi giây, mỗi lượt cộng 2500. Giá phải trả: instance chết đột ngột thì mất tối đa 2500 lượt đang giữ.

Job cộng dồn có một bẫy. Lượt xem mới vẫn tới **trong lúc** job chạy. Nếu job cộng rồi xóa cả bảng, nó xóa luôn những lượt chưa kịp cộng. Job phải xóa **đúng những dòng đã cộng**. Trong PostgreSQL, một câu làm được cả hai:

```sql title="Xóa và cộng trong một câu"
WITH done AS (DELETE FROM view_event RETURNING venue_id)
INSERT INTO venue_stat (venue_id, views)
SELECT venue_id, COUNT(*) FROM done GROUP BY venue_id
ON CONFLICT (venue_id) DO UPDATE SET views = venue_stat.views + EXCLUDED.views;
```

## Hàng tồn có hạn: rút ngắn khóa trước

Suất giờ vàng không gom được. Bán suất thứ 601 là bán thứ không có. Điều kiện `remaining > 0` phải nằm trong chính câu ghi, như bài sổ cái tiền đã dạy.

Việc đầu tiên không phải chia kho, mà là **giữ khóa ngắn lại**:

1. Tính phí **trước** khi mở transaction.
2. Trong transaction, chèn đơn trước.
3. Trừ kho là câu **cuối cùng** trước `COMMIT`.
4. Câu trừ sửa 0 dòng thì rollback, đơn vừa chèn biến mất theo.

Giả sử đoạn từ `UPDATE` tới commit còn 5 ms. Trần thành 200 đơn mỗi giây, gấp 10 lần. Vẫn chưa đủ cho 300 lượt bấm.

## Chia kho thành nhiều ngăn

Thay một dòng 600 suất bằng 4 dòng, mỗi dòng 150 suất. Mỗi dòng gọi là một **bucket** (ngăn kho). Request chọn ngẫu nhiên một ngăn. Bốn ngăn là bốn hàng đợi riêng, trần lý thuyết thành 4 × 200 = 800 đơn mỗi giây.

Đó là trần của **khóa**, không phải của database. CPU, đĩa và số kết nối vẫn có giới hạn riêng. Phải đo lại dưới tải thật.

Ngăn được chọn có thể đã hết trong khi ngăn khác còn. Vì vậy câu trừ sửa 0 dòng thì thử ngăn kế tiếp. Chỉ báo "hết suất" sau khi **mọi ngăn** đều từ chối. Bỏ bước này, cuối đợt khách bị báo hết oan dù kho còn hàng.

Cách kết luận này đúng khi kho chỉ giảm trong đợt bán. Nếu khách hủy và suất được trả lại, một lượt có thể vừa lướt qua ngăn thì ngăn đó có lại. Khách bấm lại là được, nhưng hãy biết điều đó.

Cái giá của chia ngăn: những suất cuối phải thử nhiều dòng, và muốn biết còn bao nhiêu phải `SUM` cả bốn.

## Đọc gần đúng hay đọc chính xác

Không phải con số nào cũng cần đúng tới từng đơn vị.

| Con số | Cần đúng tới đâu | Lấy từ đâu |
|---|---|---|
| "Còn khoảng 40 suất" trên banner | Gần đúng | Cache, làm mới vài giây một lần |
| Số lượt xem | Gần đúng | `venue_stat`, chấp nhận trễ |
| Suất này có bán được không | Chính xác | Số dòng mà câu trừ sửa được |
| Đối soát cuối đợt | Chính xác | Đếm đơn, so với kho đã trừ |

Số hiển thị chỉ là gợi ý. Quyết định bán luôn nằm ở câu ghi.

Nếu khách tới nhiều hơn cả database chịu nổi, đừng để tất cả vào. Chặn bớt ngay ở cửa, như bài rate limit.

:::key
Một dòng chỉ ghi được lần lượt: trần là **1 / thời gian giữ khóa**. Đo chờ khóa trước, rồi rút ngắn khóa, rồi mới chia dòng.
:::

# lam-theo

## Mua một suất trong Go

:::walk go buy.go
func (s *Shop) Buy(ctx context.Context, userID int) error {
	fee, err := s.pricing.Quote(ctx, userID)
	if err != nil {
		return err
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `INSERT INTO promo_order (user_id, fee)
		VALUES ($1, $2)`, userID, fee); err != nil {
		return err
	}
	start := rand.IntN(buckets)
	for i := range buckets {
		res, err := tx.ExecContext(ctx, `UPDATE promo_bucket
			SET remaining = remaining - 1
			WHERE bucket = $1 AND remaining > 0`, (start+i)%buckets)
		if err != nil {
			return err
		}
		if n, err := res.RowsAffected(); err != nil {
			return err
		} else if n == 1 {
			return tx.Commit()
		}
	}
	return ErrSoldOut
}
---
2-5 | Lời gọi chậm nằm ngoài transaction, lúc chưa khóa gì.
11-14 | Chèn đơn không tranh khóa với người khác, nên làm trước.
15 | Điểm bắt đầu ngẫu nhiên để tải trải ra các ngăn.
16-19 | Thử lần lượt mọi ngăn, mỗi ngăn một lần. `remaining > 0` chặn bán lố.
25-26 | Trừ được thì commit ngay. Khóa chỉ sống trong đoạn ngắn này.
29 | Mọi ngăn đều trống. `defer tx.Rollback()` bỏ đơn đã chèn.
:::

:::parsons go
prompt: Xếp các bước sao cho gọi dịch vụ ngoài lúc chưa giữ gì, khóa ngắn nhất và không báo hết oan.
fee := tính phí qua dịch vụ ngoài
tx := mở transaction, defer tx.Rollback()
chèn đơn hàng kèm fee
for i := range buckets {
	if trừ được ngăn (start+i)%buckets { return tx.Commit() }
}
return ErrSoldOut
:::

:::monsport apps/api/src/modules/matches/match-players.service.ts
MONSPORT có một loại "hàng tồn có hạn": chỗ trong một trận ghép kèo. Dòng `Match` giữ `joinedCount` và `capacity`. Người vào trận khóa dòng sân rồi dòng trận (`lockMatchForPlayer`), sau đó mới xét còn chỗ không:

```ts
if (current.joinedCount >= current.capacity || current.status === 'FULL') return { kind: 'match_full' };
```

Vì đã giữ khóa, con số đọc được không thể cũ. Người vào trận ở sân khác không phải chờ. Trong đoạn đó chỉ có việc với database, kể cả dòng thông báo cho chủ trận ở nhánh chờ duyệt.

Danh sách giờ trống thì đọc **không khóa** (`availability.service.ts`): nó chỉ để hiển thị. Lúc đặt thật, database mới quyết, như bài transaction. Tìm trong code không thấy bộ đếm lượt xem nào. Tải cỡ đợt mở bán ở trên là giả định của bài, không phải của MONSPORT.
:::

:::pitfall Gom kho trong bộ nhớ như gom lượt xem
Gom ghi chấp nhận trễ và mất một ít. Kho và số dư ví thì không. Mỗi instance giữ một bản kho riêng là công thức bán lố.
:::

:::pitfall Chia ngăn khi khóa còn dài
Khóa 50 ms chia 4 ngăn chỉ lên 80 đơn mỗi giây. Đưa lời gọi ngoài ra khỏi transaction được 200, không thêm dòng nào.
:::

## Khi nào không cần

- Tải thấp hơn nhiều so với trần: 2 đơn mỗi giây, khóa 5 ms, thì một dòng là đủ.
- CPU gần đầy mà ít kết nối chờ khóa: đó không phải dòng nóng.
- Lượt ghi trải trên nhiều dòng khác nhau, ví dụ mỗi người sửa hồ sơ của mình.

Sharding cũng không cứu được một dòng nóng. Một dòng luôn nằm trên đúng một shard.
