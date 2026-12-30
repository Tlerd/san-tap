# doan

## Ghi chú "nhớ để lại 12 đôi giày" biến mất

Chuyện giả định, số là ví dụ. Một cụm sân ở ngoại thành hay mất mạng. Team đặt một máy chủ nhỏ tại sân, có database riêng, đồng bộ **hai chiều** với trung tâm. Luật đồng bộ: dòng nào có `updated_at` mới hơn thì thắng.

Chiều thứ bảy mạng đứt 2 giờ. Nhân viên tại sân thêm vào đơn 88: "để lại 12 đôi giày". Trong lúc đó, khách sửa số điện thoại trên đơn qua app, ghi ở trung tâm.

Mạng nối lại. Đơn 88 có số điện thoại mới. Ghi chú giày không còn. Không có lỗi nào trong log.

:::predict
q: Đồng hồ hai máy được chỉnh chính xác tuyệt đối. Ghi chú có còn mất không?
- Không, vì dòng sửa sau sẽ giữ đúng cả hai thay đổi
* Vẫn mất, vì cả dòng của một bên đè bên kia dù hai bên sửa hai cột
- Không, vì database tự nhận ra hai cột khác nhau và trộn lại
- Vẫn mất, nhưng chỉ khi hai lần sửa xảy ra trong cùng một giây
why: **Last-write-wins** (người ghi sau thắng) giữ nguyên một dòng và bỏ dòng kia. Đồng hồ đúng chỉ quyết định bỏ dòng nào. Nó không ngăn việc bỏ.
:::

Mọi lỗi trong bài này đều từ một điều: hai nơi sửa cùng một dữ liệu khi chưa thấy nhau. Đó là **xung đột** (conflict).

:::sim double-booking {"lock": false}
Bấm "Chạy mọi thứ tự xen kẽ" và so ba dòng. "FOR UPDATE" và "Ràng buộc loại trừ" cho trùng 0 vì hai bên ghi vào **một** database. Hãy nghĩ: hai database thì khóa nào nhìn thấy cả hai?
:::

# hieu

## Cách một: đừng để có xung đột

Một dòng chỉ có **một** nơi được ghi thì không thể xung đột. Đây là việc làm trước mọi thuật toán.

| Dữ liệu | Ai ghi | Cách đồng bộ |
|---|---|---|
| Giá sân, thông tin cụm | Trung tâm | Một chiều xuống sân |
| Check-in tại quầy | Sân, chỉ thêm dòng mới, id là UUID | Một chiều lên trung tâm |
| Trạng thái đơn | Nơi đang làm chủ đơn | Hai chiều, ghi có điều kiện |

Với loại thứ ba, mỗi đơn có cột `owner_site`:

```sql title="Chỉ chủ của dòng được sửa"
UPDATE booking SET status = 'no_show', version = version + 1
WHERE id = 88 AND owner_site = 'central';
```

Đơn đang thuộc sân thì câu này sửa 0 dòng. Job trung tâm phải dừng, không ghi đè. Muốn chuyển chủ, **chủ hiện tại** ghi `owner_site` mới. Chủ mới chỉ làm sau khi đã nhận được dòng đó. Giá phải trả: mạng đứt thì trung tâm không sửa được đơn của sân.

## Version vector: sửa này đã thấy sửa kia chưa

Khi hai nơi bắt buộc cùng ghi một dòng, giờ và số Lamport đều không đủ. **Version vector** giữ cho mỗi nơi một bộ đếm: `{sân: 3, trung tâm: 1}`. Nơi nào sửa thì tăng ô của mình.

So hai vector, ô thiếu coi là 0:

| A | B | Kết luận |
|---|---|---|
| {sân: 3, tt: 1} | {sân: 3, tt: 2} | A **trước** B: B đã thấy A, lấy B |
| {sân: 3, tt: 2} | {sân: 3, tt: 2} | Bằng nhau |
| {sân: 4, tt: 1} | {sân: 3, tt: 2} | **Đồng thời**: mỗi bên có điều bên kia chưa thấy |

Chỉ trường hợp cuối là xung đột thật. Vector phát hiện nó, không giải quyết nó. Bạn chọn: hai bên sửa hai cột khác nhau thì trộn, cùng một cột thì đưa người xem. Muốn biết cột nào đã đổi, phải giữ bản chung lần đồng bộ trước.

Trộn xong, vector mới lấy **số lớn nhất của từng ô**, rồi nơi trộn tăng ô của mình. Hệ Dynamo của Amazon dùng vector clock để nhận ra các nhánh như vậy.

:::scene replication-log {"mode": "multi"}
Ở "Thử thay đổi", sửa đơn ở cả hai nơi, nối mạng rồi đồng bộ, lần đầu không dùng version vector, lần sau có dùng.
:::

## Xóa cũng là một lần ghi

Sân hủy một món thuê kèm và xóa dòng. Lần đồng bộ sau, trung tâm vẫn còn dòng đó và thấy sân "thiếu". Nó chép trả lại. Món đã xóa sống lại.

Cách sửa là **tombstone** (bia mộ): không xóa ngay, mà ghi "đã xóa" kèm vector. Bản cũ thua vì nó đứng trước. Sửa và xóa đồng thời thì vẫn là xung đột.

Tombstone chỉ được dọn khi mọi nơi đã nhận. Apache Cassandra giữ chúng theo `gc_grace_seconds`, mặc định 10 ngày. Một node vắng lâu hơn mà không được sửa chữa có thể làm dữ liệu đã xóa hiện lại.

## CRDT: hội tụ không phải là giữ luật

**CRDT** (conflict-free replicated data type) là kiểu dữ liệu mà mỗi bản tự sửa, trộn theo thứ tự nào cũng ra cùng kết quả. Ví dụ **G-counter** (bộ đếm chỉ tăng): mỗi nơi chỉ tăng ô của mình. Trộn là lấy max từng ô. Giá trị là tổng các ô. Trộn lại nhiều lần không đếm đúp.

Giờ dùng nó cho mã giảm giá tối đa 100 lượt. Hai nơi đang cùng thấy 90, rồi mất liên lạc. Mỗi nơi nhận thêm 8. Mỗi nơi thấy 98, vẫn dưới trần. Nối lại: 90 + 8 + 8 = **106**.

Bộ đếm không sai một lượt nào. Lỗi là câu kiểm tra dùng tổng thiếu phần bên kia. Đồng bộ dày hơn chỉ làm mức vượt nhỏ đi.

## Escrow: chia hạn mức trước

Luật cần toàn cục thì chia nó thành phần cục bộ **trước** khi mất mạng. Còn 10 lượt thì mỗi nơi giữ 5. Mỗi nơi chỉ so với phần của mình. Cách này gọi là **escrow**.

Trần không bao giờ vượt. Đổi lại, nơi A hết phần sẽ từ chối, dù nơi B còn dư. Có thể chuyển hạn mức khi còn liên lạc: bên cho trừ trước, bên nhận cộng sau, đúng một lần. Lượt đang đi trên đường không thuộc ai.

Tồn kho cũng vậy. Mỗi kho là chủ số của mình. Đồng bộ gửi **số tuyệt đối** kèm version do chủ tăng. Nơi nhận chỉ áp dụng version cao hơn, nên tin lặp vô hại. Muốn nơi khác bán hộ, chủ kho cấp trước một phần và để riêng ra. Ví dụ kho sân có 10 vợt, cấp 3 cho bán online: online bán tối đa 3, quầy tối đa 7.

:::key
Theo thứ tự: một nơi ghi cho mỗi dòng. Không được thì phát hiện đồng thời bằng version vector. Luật có trần thì chia hạn mức, đừng trộn rồi mới đếm.
:::

# lam-theo

## So hai version vector

:::walk go vector.go
func Compare(a, b map[string]uint64) Order {
	aMore, bMore := false, false
	for site, n := range a {
		if n > b[site] {
			aMore = true
		}
	}
	for site, n := range b {
		if n > a[site] {
			bMore = true
		}
	}
	switch {
	case aMore && bMore:
		return Concurrent
	case aMore:
		return After
	case bMore:
		return Before
	}
	return Equal
}
---
2 | Hai cờ, không phải tổng. Tổng lớn hơn không nói được bên nào đã thấy bên nào.
3-7 | Ô mà `b` không có trả về 0 trong Go, đúng với luật ta cần.
8-12 | Phải duyệt cả `b`. Nếu chỉ duyệt `a`, ô chỉ `b` có bị bỏ sót.
14-15 | Mỗi bên có cái bên kia chưa thấy: xung đột thật.
16-20 | Chỉ một bên đi xa hơn thì lấy bên đó là an toàn.
:::

:::parsons go
prompt: Xếp các bước đồng bộ một dòng nhận từ nơi khác.
remote := nhận dòng kèm version vector
order := Compare(local.V, remote.V)
if order == Before { lưu remote; return }
if order != Concurrent { return }
merged, ok := trộn theo từng cột với bản chung lần trước
if !ok { xếp cả hai bản vào hàng chờ người xem; return }
lưu merged, vector lấy max từng ô rồi tăng ô của mình
:::

:::monsport apps/api/src/modules/database/prisma.service.ts
MONSPORT hiện chỉ có một nơi ghi: API nối tới **một** PostgreSQL qua một chuỗi `DATABASE_URL`. Web app cũng không giữ lệnh ghi để gửi sau. Service worker `apps/web/public/sw.js` chỉ hiện thông báo, không có `fetch` handler. Vì vậy app chưa cần version vector.

Trần số người của một trận được giữ tại nơi ghi đó. Trong `match-players.service.ts`, dòng trận bị khóa `FOR UPDATE` rồi mới kiểm tra:

```ts
if (current.joinedCount >= current.capacity || current.status === 'FULL') return { kind: 'match_full' };
```

Đây là cách rẻ nhất để giữ trần. Chỉ khi có hai nơi nhận người độc lập mới phải chia hạn mức.
:::

:::pitfall Coi "NTP rồi" là đủ cho last-write-wins
Giờ đúng vẫn bỏ một trong hai lần sửa đồng thời, và không báo. Chỉ dùng last-write-wins khi mất một lần sửa là vô hại.
:::

:::pitfall Bật đồng bộ hai chiều cho cả database
Mọi bảng thành có thể xung đột, kể cả bảng chẳng ai cần ghi ở hai nơi. Id tự tăng của hai bên còn đụng nhau. Chỉ đồng bộ đúng bảng cần, và dùng UUID.
:::

## Khi nào không cần

- Mọi nơi ghi luôn nối được tới một primary: dùng khóa và ràng buộc của database, rẻ và chắc hơn.
- Mất mạng hiếm và ngắn: chờ, hoặc nhận đơn ở trạng thái "chờ xác nhận".
- Dữ liệu chỉ thêm, không sửa: đồng bộ một chiều là đủ, không cần vector.
