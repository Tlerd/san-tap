# doan

## Một người đăng, một triệu người phải thấy

App ghép trận thêm **bảng tin**: theo dõi người chơi và chủ sân, thấy bài của họ. Bản đầu gọn: khi mở app, lấy bài mới nhất của mọi người bạn theo dõi. Chạy tốt với vài trăm người dùng.

Đội đổi sang **ghi sẵn**: mỗi bài mới được chép vào feed của từng người theo dõi, đọc chỉ còn một truy vấn. Rồi một vận động viên nổi tiếng với một triệu người theo dõi vào app.

:::predict
q: Người đó đăng một bài. Chuyện gì xảy ra với cách ghi sẵn?
- Người theo dõi mở feed chậm hơn vì phải hỏi thêm tài khoản đó
- Database từ chối, vì một bài không được thuộc nhiều feed cùng lúc
* Một bài sinh ra một triệu lần ghi, và hàng đợi phía sau bị ùn
- Không đổi gì, vì ghi luôn rẻ hơn đọc trong database
why: Ghi sẵn trả giá theo **số người theo dõi** ở mỗi bài. Một tài khoản lớn biến một thao tác thành một triệu, và bài của người khác phải xếp hàng sau.
:::

:::sim fanout-feed {}
Ở "Ghi sẵn (on write)", kéo "Người theo dõi của tài khoản" lên 1.000.000 và đọc "Người cuối thấy bài sau". Đổi "Cách phát bài" sang "Gom khi đọc (on read)", rồi "Lai" và kéo "Ngưỡng coi là tài khoản lớn". Sim không tính cache, xếp hạng và người không mở app.
:::

# hieu

## Đếm trước khi chọn

Giả sử 1 triệu người dùng hằng ngày, mỗi người đăng 1 bài, mở feed 10 lần, theo dõi 200 người. Trung bình mỗi người cũng có 200 người theo dõi.

| | Ghi sẵn (fan-out on write) | Gom khi đọc (on read) |
|---|---|---|
| Lúc đăng | 200 triệu dòng/ngày, khoảng 2.300/s | 1 triệu dòng/ngày, khoảng 12/s |
| Lúc đọc | 10 triệu lượt, khoảng 116/s, mỗi lượt một feed | 116/s, mỗi lượt gom từ 200 nguồn |

Đây là trung bình. Giờ cao điểm cao hơn nhiều, và người theo dõi phân bố rất lệch.

Ghi sẵn tốn chỗ. Giữ 800 mục mới nhất mỗi người là 800 triệu mục. Ví dụ 50 byte một mục thì khoảng 40 GB, chưa tính index. Feed ghi sẵn chỉ cần lưu **id bài**, không lưu nội dung.

## Cách lai

Bài báo Feeding Frenzy (Yahoo, 2010) xét từng cặp **người đăng và người xem**. Người xem mở feed thường hơn người kia đăng thì ghi sẵn có lợi. Ngược lại thì gom khi đọc. Bài chứng minh rằng quyết định cục bộ theo từng cặp như vậy tối thiểu được tổng chi phí trong mô hình của họ.

Thực hành thường thô hơn: tài khoản có quá nhiều người theo dõi thì không ghi sẵn. Thêm một phía nữa: người lâu không mở app thì đừng ghi sẵn cho họ, khi họ quay lại mới dựng feed.

Cái bẫy của ngưỡng: tài khoản **đổi nhóm**. Bài đã ghi sẵn lúc còn nhỏ sẽ bị gom thêm lần nữa, thành trùng. Tệ hơn, bài đăng lúc đang lớn chưa từng được ghi sẵn. Khi tài khoản tụt xuống nhỏ, nếu chỉ gom tài khoản **đang** lớn thì bài đó biến mất. Sửa: lưu trên **từng bài** nó đã được ghi sẵn hay chưa.

## Phát bài không đồng bộ

Đừng ghi một triệu dòng trong request đăng bài. Ghi bài và một mục outbox trong cùng transaction, rồi worker phát theo lô. Worker có thể chạy lại một lô, nên feed cần ràng buộc duy nhất `(user_id, post_id)`. Riêng feed của **chính người đăng** nên ghi ngay: họ phải thấy bài của mình.

## Xếp hạng và cursor

Feed theo thời gian dùng keyset (bài phân trang). Khi xếp theo **điểm**, điểm đổi giữa hai trang: bài vừa được thích nhiều nhảy lên trang đã đọc, bài khác tụt xuống và hiện lại.

Cách thường dùng: lúc mở feed, lấy vài trăm ứng viên, xếp hạng một lần, **lưu danh sách id** có hạn. Cursor là mã của danh sách đó và vị trí. Trang sau đọc tiếp đúng danh sách. Kéo làm mới thì xếp lại. Danh sách hết hạn thì báo client bắt đầu lại.

## Xóa, bỏ theo dõi, chặn

Đi xóa một triệu bản sao thì chậm. Feed chỉ giữ id, và **lúc đọc** mới lấy nội dung, lọc bài đã xóa, người đã bỏ theo dõi, người bị chặn. Việc dọn chạy sau. Quyền riêng tư phải đúng ngay lúc đọc, không chờ worker.

## Bộ đếm lượt thích

`UPDATE post SET likes = likes + 1` đúng, nhưng một bài nóng làm mọi lượt thích xếp hàng trên cùng một dòng. Hai việc tách nhau:

- **Sự thật**: bảng `(user_id, post_id)` duy nhất. Bấm hai lần vẫn một lượt.
- **Con số để hiện**: gộp nhiều lượt rồi cộng một lần, hoặc chia thành nhiều dòng đếm và cộng khi đọc. Con số trễ vài giây là chấp nhận được.

Lệch thì đếm lại từ bảng sự thật.

## Cache

Đọc nhiều và lặp: cache nội dung bài nóng và trang đầu của feed. Bài nóng hết hạn cùng lúc dễ gây dồn về database, dùng cách gộp yêu cầu ở bài cache.

:::key
Ghi sẵn trả tiền theo người theo dõi, gom khi đọc trả tiền theo người đang xem. Hệ thống thật **chọn theo từng nhóm**, và lọc quyền lúc đọc.
:::

# lam-theo

:::walk go feed.go
func (s *Service) Publish(ctx context.Context, p Post) error {
	return s.db.Tx(ctx, func(tx Tx) error {
		p.Pushed = tx.FollowerCount(p.AuthorID) < s.bigAccount
		if err := tx.InsertPost(p); err != nil {
			return err
		}
		if err := tx.InsertFeed(p.AuthorID, p.ID); err != nil {
			return err
		}
		if !p.Pushed {
			return nil
		}
		return tx.InsertOutbox(FanOut{PostID: p.ID, AuthorID: p.AuthorID})
	})
}
---
3 | Quyết định được **ghi vào bài**, không tính lại lúc đọc.
7-9 | Người đăng thấy ngay bài của mình.
13 | Bài và việc phát cùng commit hoặc cùng mất. Worker đọc outbox, ghi theo lô, chạy lại được.
:::

:::parsons go
prompt: Xếp các bước đọc một trang feed lai.
ids := s.feed.Pushed(userID, cursor, limit)
ids = append(ids, s.posts.Unpushed(s.follows.Of(userID), cursor, limit)...)
ids = sortNewestFirstAndDedupe(ids)
posts := s.posts.Hydrate(ids)
posts = visibleTo(userID, posts)
return page(posts, limit), nil
:::

:::monsport apps/api/src/modules/notifications/notifications.service.ts
MONSPORT chưa có bảng tin. Thứ gần nhất là **thông báo**, và nó ghi sẵn: `createNotification(tx, ...)` tạo một dòng cho **mỗi người nhận**, ngay trong transaction của việc gây ra nó. Đọc là một truy vấn theo một người:

```ts
this.prisma.notification.findMany({
  where: { userId },
  // include ...
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  take: LIST_LIMIT,
}),
this.prisma.notification.count({ where: { userId, readAt: null } }),
```

`id` đứng sau `createdAt` để thứ tự ổn định. Số chưa đọc được **đếm lại** mỗi lần, có index `(userId, readAt)`, nên không lệch được. Với số người nhận nhỏ như một trận hay một đơn đặt, cách này đủ và đơn giản hơn hàng đợi nhiều.
:::

:::pitfall Lọc sau khi cắt trang
Lấy đúng 20 id rồi mới bỏ bài đã xóa sẽ trả trang thiếu, có khi rỗng, và client tưởng đã hết. Lấy dư, hoặc lấy tiếp cho đủ.
:::

:::pitfall Cursor chỉ là thời gian
Nhiều bài cùng một mốc thời gian thì sót hoặc lặp. Cursor cần thêm id.
:::

## Khi nào chưa cần

Vài nghìn người dùng, mỗi người theo dõi vài trăm tài khoản: một truy vấn có index `(author_id, id)` gom khi đọc là đủ. Đo trước. Ghi sẵn thêm worker, độ trễ, dữ liệu trùng và việc dựng lại.
