# doan

## App gọi database, rồi chờ mãi

Đây là hệ thống **giả định**. Bạn dời database sang subnet riêng cho an toàn. Deploy xong, app gọi database và treo 30 giây rồi báo timeout (số ví dụ).

Security group của database đã cho phép cổng 5432 từ app. Route table có đường nội bộ. Nhưng tuần trước, một người thêm **network ACL** cho subnet database, chỉ có một luật: cho vào cổng 5432.

:::predict
q: Vì sao app vẫn timeout?
- Security group của database không cho gói trả lời đi ra
* Network ACL không tự cho gói trả lời đi ra
- Subnet riêng không nhận kết nối từ subnet khác
- Database cần địa chỉ công khai để app gọi tới
why: Security group **nhớ** kết nối. Network ACL thì không: chiều trả lời phải được cho phép riêng.
:::

:::sim cidr-subnet
Kéo "public-a: bắt đầu quanh" vào dải của `private-a` và đọc cảnh báo chồng lấn. Rồi chỉnh "Độ dài prefix" tới 28 và đọc "Máy dùng được, AWS hoặc Azure".
:::

# hieu

## CIDR: cắt không gian địa chỉ

Một địa chỉ IPv4 có 32 bit. `10.0.16.0/20` nghĩa là 20 bit đầu cố định, còn 12 bit cho máy: 2^12 = 4096 địa chỉ. **CIDR** là cách viết đó. Tăng prefix 1 thì khối còn một nửa. Khối `/n` luôn bắt đầu ở bội số của cỡ khối.

Mạng nội bộ dùng ba dải riêng của RFC 1918: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`.

Mỗi cloud giữ lại vài địa chỉ trong mỗi subnet:

| Cloud | Giữ lại | Subnet nhỏ nhất |
|---|---|---|
| AWS | 5 (4 đầu, 1 cuối) | /28 |
| Azure | 5 (4 đầu, 1 cuối) | /29 |
| Google Cloud, dải chính | 4 (2 đầu, 2 cuối) | /29 |

Hai mạng muốn nối nhau thì **không được trùng dải**. Đổi dải sau này rất đau, nên chừa chỗ ngay từ đầu và đừng để mọi môi trường cùng `10.0.0.0/16`.

## VPC, subnet và route table

**VPC** (mạng riêng ảo) là mạng của bạn trong cloud. **Subnet** là một khúc của nó. **Route table** trả lời: gói đi tới địa chỉ này thì đưa cho ai.

Nhiều dòng cùng khớp thì dòng **cụ thể nhất** thắng, tức prefix dài nhất. Dòng `local` phủ cả VPC.

Ở AWS, subnet **public** là subnet có route ra **internet gateway**. Chữ public không nằm ở tên. Máy trong đó còn cần địa chỉ công khai mới được gọi từ ngoài. Tổ chức subnet và route ở Google Cloud và Azure khác, nên đọc tài liệu của cloud bạn dùng.

## NAT: đi ra mà không mở cửa vào

Máy trong subnet riêng vẫn cần tải bản vá và gọi API ngoài. **NAT gateway** đổi địa chỉ nguồn sang địa chỉ của nó. Bên ngoài trả lời được, nhưng không tự mở kết nối vào.

Để ý hai điều: NAT tính tiền, nên xem giá hiện hành. Nếu mọi zone đi qua một NAT ở một zone thì mất zone đó là mất đường ra.

## Security group và network ACL

Bảng so của AWS:

| | Security group | Network ACL |
|---|---|---|
| Gắn ở | từng máy | cả subnet |
| Loại luật | chỉ cho phép | cho phép và từ chối |
| Xét luật | xét hết | theo số, khớp đầu tiên thắng |
| Gói trả lời | tự cho qua (stateful) | phải cho phép riêng (stateless) |

Dùng security group làm chính, và cho phép theo **nhóm nguồn** ("từ nhóm app") thay vì theo IP. ACL là rào phụ, ví dụ chặn một dải xấu. Gói trả lời đi về **cổng tạm** của bên gọi, nên ACL phải mở cả dải cổng đó.

## Endpoint riêng và VPN

App gọi dịch vụ của cloud, ví dụ kho file, theo mặc định đi qua địa chỉ công khai. **Private endpoint** cho dịch vụ đó một đường dùng IP nội bộ, không cần NAT hay internet gateway. AWS có loại interface (PrivateLink) và loại gateway cho S3 và DynamoDB. Endpoint vẫn cần quyền IAM đi kèm.

**VPN** tạo đường hầm mã hóa qua internet giữa VPC và mạng văn phòng, hoặc máy của bạn. Vào được VPN chưa phải là được tin: vẫn kiểm đăng nhập và quyền.

## DNS và TTL

**Record** nối tên với câu trả lời: `A` ra IPv4, `AAAA` ra IPv6, `CNAME` trỏ sang tên khác. Một tên đã có `CNAME` thì không có record khác (RFC 1034). **TTL** là số giây nơi phân giải được giữ câu trả lời.

Đổi địa chỉ mà TTL là 86400 thì có người còn gọi chỗ cũ tới một ngày. Vì vậy hạ TTL **trước**, chờ hết TTL cũ, rồi mới đổi. Giữ chỗ cũ chạy thêm, vì có client giữ kết nối lâu hơn TTL.

:::scene cloud-datacenter
Mở tab "Thử thay đổi", chọn "Mất một zone", rồi so "Chỉ zone A" và "Rải 3 zone" khi bấm "Tắt zone A". Scene không mô hình VPC: khi nghĩ tới mạng, hãy chia subnet và NAT cho từng zone.
:::

:::key
Gói tin phải qua được **route** (có đường không), **ACL** (cả đi lẫn về) và **security group** (ai được vào). Tắc ở đâu thì kiểm theo thứ tự đó.
:::

# lam-theo

## Kiểm hai dải có chồng nhau

:::walk go cidr.go
func Check(vpc string, subnets []string) error {
	v := netip.MustParsePrefix(vpc)
	var seen []netip.Prefix
	for _, s := range subnets {
		p := netip.MustParsePrefix(s)
		if p != p.Masked() || p.Bits() < v.Bits() || !v.Contains(p.Addr()) {
			return fmt.Errorf("%s không nằm gọn trong %s", p, v)
		}
		for _, q := range seen {
			if p.Overlaps(q) {
				return fmt.Errorf("%s chồng lên %s", p, q)
			}
		}
		seen = append(seen, p)
	}
	return nil
}
---
6-8 | `Masked` xóa các bit máy. Khác bản gốc nghĩa là địa chỉ đầu khối viết sai.
9-13 | Thư viện `net/netip` có sẵn phép kiểm chồng lấn, đừng tự so chuỗi.
:::

Trong code thật, dùng `ParsePrefix` và trả lỗi. `MustParsePrefix` làm chương trình dừng khi chuỗi sai.

:::parsons bash
prompt: Xếp quy trình đổi một tên miền sang địa chỉ mới mà ít người bị ảnh hưởng.
hạ TTL của record xuống 60 giây
chờ hết thời gian TTL cũ
dựng nơi mới và kiểm thẳng bằng địa chỉ của nó
đổi record sang địa chỉ mới
theo dõi lượng truy cập nơi cũ giảm về gần không
tắt nơi cũ và nâng TTL trở lại
:::

:::monsport Dockerfile
Về mạng, image của MONSPORT chỉ khai một chuyện: app nghe ở cổng nào.

```dockerfile
# One image serves the API and the built web app. Cloud Run sets PORT.
EXPOSE 8080
```

`apps/api/src/main.ts` đọc `process.env.PORT`, nên nền tảng chọn cổng và code không ghi cứng địa chỉ. Repo không khai báo VPC, subnet hay firewall. Vì vậy phần còn lại của bài không có code MONSPORT để đối chiếu.
:::

:::pitfall Mở `0.0.0.0/0` cho hết timeout
`0.0.0.0/0` là mọi địa chỉ IPv4. Mở cổng database cho dải đó để thử rồi quên đóng. Cho phép theo security group của app.
:::

:::pitfall Thấy timeout là đổ cho code
Bị rào mạng thả gói thường hiện ra là **timeout**. "Connection refused" thường nghĩa là tới được máy nhưng không có gì nghe ở cổng đó.
:::

## Khi nào làm ít hơn

- App chạy trên nền tảng quản lý, gọi database quản lý theo cách nền tảng hỗ trợ: có thể chưa cần tự dựng VPC.
- Đội nhỏ: hai tầng subnet (public, private) trên hai hoặc ba zone là đủ. Đừng chia hàng chục subnet.
- Chỉ cần vài người vào quản trị: xem công cụ truy cập theo danh tính của cloud trước khi tự dựng VPN.
