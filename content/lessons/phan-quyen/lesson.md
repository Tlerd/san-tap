# doan

## Nhân viên quầy tự hoàn tiền cho bạn mình

Đây là một app đặt sân **giả định**. Chủ sân thêm nhân viên trực quầy. API kiểm vai: `staff`, `owner`, `admin` được vào khu quản lý. Nhân viên cần xem lịch và xác nhận đơn.

Cuối tháng, chủ sân thấy hụt tiền. Một nhân viên đã bấm "hoàn tiền" cho 12 đơn, mỗi đơn 200.000 đồng, tức 2.400.000 đồng (số ví dụ). Cùng lúc, đơn của cụm sân khác cũng lọt vào màn hình của người này.

Giao diện không có nút hoàn tiền cho nhân viên. Người này gọi thẳng API.

:::predict
q: API đã kiểm người gọi là `staff` rồi mới cho vào. Thiếu gì?
- Thiếu nút hoàn tiền bị ẩn kỹ hơn trên giao diện
* Thiếu kiểm hành động này, trên đối tượng này, của cụm sân nào
- Thiếu kiểm mật khẩu lại cho mọi request của nhân viên
- Thiếu vai mới chi tiết hơn là đủ, không cần xét đơn
why: "Được vào khu quản lý" không phải "được làm mọi thứ trong đó". Mỗi request phải trả lời ba câu: **ai**, **làm gì**, **trên đối tượng nào**. Ẩn nút chỉ giúp người dùng tử tế.
:::

:::sim access-matrix
Chọn "Bình: chủ sân sân A", "Đơn 2: của Hà, sân B" và "Hủy". So ba cột kết quả. Rồi bấm "Thêm mọi ô của người này" và xem hai chỉ số "Code chỉ xét vai" và "Code quên thuộc tính đơn" đổi ra sao. Sim từ chối mặc định và không mô hình quyền theo trường hay RLS.
:::

# hieu

## Xác thực và phân quyền

**Authentication** (xác thực) hỏi bạn là ai. **Authorization** (phân quyền) hỏi bạn được làm gì. OWASP A01:2025 xếp **Broken Access Control** đầu bảng.

Hai luật nền:

- **Từ chối mặc định.** Không có luật cho phép thì không được. Vai mới hay hành động mới không tự được gì.
- **Kiểm ở server, mỗi request.** Gom vào một chỗ rồi dùng lại, đừng rải `if` khắp handler.

## Ba kiểu mô hình

| Mô hình | Quyết định dựa vào | Luật mẫu ở app đặt sân |
|---|---|---|
| **RBAC** (theo vai) | vai của người gọi | nhân viên được xác nhận đơn |
| **ABAC** (theo thuộc tính) | thuộc tính người, đối tượng, ngữ cảnh | chỉ hủy đơn chưa chơi |
| **ReBAC** (theo quan hệ) | quan hệ giữa người và đối tượng | nhân viên **của cụm chứa sân này** |

RBAC đơn giản và dễ rà. Nó hụt khi luật phụ thuộc đối tượng nào. Số vai cũng phình: `staff_san_a`, `staff_san_b`... ABAC (NIST SP 800-162) xét thuộc tính. ReBAC đi theo đường quan hệ: người → cụm sân → sân → đơn. Hệ **Zanzibar** của Google là ví dụ lớn về lưu quan hệ để phân quyền.

OWASP khuyên ưu tiên ABAC và ReBAC khi cần mịn. Thực tế thường trộn: vai cho phép **loại** hành động, quan hệ và thuộc tính giới hạn **đối tượng**.

## Ba mức phải kiểm

1. **Object**: người này được đụng **đơn này** không. Hỏng mức này là IDOR, bài đăng nhập đã nói.
2. **Function**: được gọi **chức năng** này không, ví dụ `POST /refund`. Đoán được đường dẫn không được đủ để gọi.
3. **Property**: được đọc hay ghi **trường** này không. Nhân viên xem đơn nhưng không xem doanh thu. Khách sửa ghi chú nhưng không sửa `price` hay `status`.

OWASP ASVS 5.0 chương V8 yêu cầu đúng ba mức này (8.2.1 đến 8.2.3). Lỗi mức trường hay đến từ việc trả nguyên object hay gán thẳng body vào model. Hãy liệt kê trường được phép ở cả hai chiều.

:::scene auth-flow {"mode":"role","who":"other","act":"view"}
Đổi người gọi và việc muốn làm, rồi bật kiểm đầy đủ và xem các ô đỏ biến mất.
:::

## Nhiều chủ sân trong một database

Mỗi chủ sân là một **tenant** (khách thuê): dữ liệu chung bảng nhưng phải tách nhau. Cách cơ bản là mọi truy vấn lọc theo chủ, lấy từ phiên, không từ client.

PostgreSQL có lớp chặn thêm: **Row-Level Security** (RLS).

```sql title="Database tự lọc theo chủ sân"
ALTER TABLE booking ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking FORCE ROW LEVEL SECURITY;

CREATE POLICY by_owner ON booking
  USING (owner_id = NULLIF(current_setting('app.owner_id', true), '')::bigint);

-- trong mỗi transaction của request
SELECT set_config('app.owner_id', '7', true);
```

Những điểm dễ sai:

- Bật RLS mà chưa có policy thì **không thấy dòng nào**.
- Chủ bảng mặc định **bỏ qua** RLS, trừ khi `FORCE`. Superuser và role `BYPASSRLS` luôn bỏ qua.
- `true` cuối `set_config` giữ giá trị **trong transaction**. Với pool kết nối, đặt ở mức phiên sẽ rò sang request sau.
- `USING` lọc dòng đọc, `WITH CHECK` kiểm dòng ghi. Thiếu `WITH CHECK` thì `USING` được dùng luôn.
- Ràng buộc khóa ngoại và unique **không** đi qua RLS, nên lỗi của chúng có thể tiết lộ một chút.

RLS là lớp sau, không thay kiểm trong app.

## Test ma trận

Quyền là bảng: **người** × **đối tượng** × **hành động**. Test chỉ các ô "được" không bắt được lỗi mở quá rộng. Phải có ô **phải từ chối**: chủ sân khác, nhân viên đòi hoàn tiền, đơn đã chơi.

Giống sổ chìa khóa ở sân: ghi ai mở cửa nào, và thử xem chìa của người khác có mở không. Chỗ ví von gãy: chìa sai thì kẹt ổ, còn API sai quyền vẫn trả `200` và không ai hay.

:::key
Từ chối mặc định. Mỗi request hỏi: ai, làm gì, trên đối tượng nào, trường nào. Mọi ô "cấm" đáng có một test.
:::

# lam-theo

## Một hàm quyết định duy nhất

:::walk go policy.go
func Can(u User, action string, b Booking) bool {
	if !roleAllows[u.Role][action] {
		return false
	}
	switch u.Role {
	case "customer":
		return b.CustomerID == u.ID && (action == "view" || !b.Played)
	case "staff":
		return b.VenueID == u.VenueID && (action == "view" || !b.Played)
	case "owner":
		return b.OwnerID == u.ID
	}
	return false
}
---
2-4 | Vai không có hành động thì dừng. Vai lạ có map rỗng nên bị từ chối.
6-7 | Quan hệ "đơn của chính mình", thêm thuộc tính "chưa chơi".
8-9 | Quan hệ "nhân viên của cụm này".
10-11 | Chủ sân chỉ trong cụm của mình.
13 | Trường hợp không kể tên rơi xuống đây: **từ chối**.
:::

:::parsons go
prompt: Xếp các bước xử lý một request xem đơn.
u, ok := sessions.User(r)
if !ok { return 401 }
b, err := repo.Find(r.PathValue("id"))
if err != nil || !Can(u, "view", b) { return 404 }
view := project(b, visibleFields(u.Role))
return writeJSON(w, view)
:::

:::monsport apps/api/src/modules/bookings/staff-access.e2e.test.ts
MONSPORT có bộ test riêng cho vai nhân viên, và nhiều ô là ô **phải từ chối**. Tên test nói rõ luật:

```ts
it('AC-7: staff confirms and rejects booking of their venue, gets 403 for booking of another venue', async () => {
it('AC-9: staff gets 403 for cancel, mark paid, venue edit, court edit, financials, and staff management', async () => {
```

Phạm vi theo cụm được suy từ user của phiên bằng `venueScope`, đã xem ở bài mô hình mối đe dọa.
:::

:::pitfall Lọc trong bộ nhớ sau khi đã lấy hết
Lấy mọi đơn rồi lọc trong code dễ quên một nhánh, và phân trang sai. Đưa điều kiện vào câu truy vấn.
:::

:::pitfall Cache bỏ qua người hỏi
Khóa cache chỉ có id đơn thì câu trả lời của chủ sân A đi sang người khác. Khóa cache phải gồm phạm vi quyền.
:::

## Khi nào không cần phức tạp

Ba vai và hai luật thì một hàm như trên là đủ. Đừng dựng policy engine hay đồ thị quan hệ trước khi có người cần chia sẻ từng tài nguyên. RLS đáng làm khi nhiều đường truy vấn cùng đụng dữ liệu nhiều tenant. Nó cũng làm việc gỡ lỗi khó hơn.
