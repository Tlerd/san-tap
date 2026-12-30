# doan

## Không tài khoản nào bị thử quá một lần

Đây là một app đặt sân **giả định**. Nó khóa tài khoản sau 5 lần sai, và chặn một IP gửi quá 20 lần đăng nhập mỗi giờ (số ví dụ).

Sáng thứ hai, log có 40.000 lần đăng nhập trong một đêm, từ 8.000 IP. Mỗi số điện thoại chỉ bị thử **một** lần. Mỗi IP gửi trung bình 5 lần. Không tài khoản nào bị khóa, không IP nào bị chặn.

Vậy mà 200 tài khoản đăng nhập thành công từ nơi lạ. Đó là 0,5% của 40.000.

:::predict
q: Kẻ tấn công lấy đâu ra mật khẩu đúng chỉ sau một lần thử?
- Họ dò mọi mật khẩu có thể rất nhanh trước đó
- Họ đọc được bảng mật khẩu đã băm của app này
* Họ dùng cặp số và mật khẩu bị lộ từ một dịch vụ khác, vì người dùng đặt lại
- Họ đoán mật khẩu phổ biến nhất cho tất cả tài khoản cùng một lúc
why: Đây là **credential stuffing**: thử cặp đăng nhập đã lộ ở nơi khác. Mỗi tài khoản chỉ cần một lần, nên khóa theo tài khoản vô dụng.
:::

:::sim token-bucket
Đặt "Burst: sức chứa của bucket" là 5, "Tốc độ nạp (ví dụ)" là 1, rồi bấm "Gửi 10" và "Bắn ở mép cửa sổ". Sim chỉ có **một** bộ đếm: nó không mô phỏng khóa theo tài khoản hay theo IP. Hãy hỏi: 8.000 IP là bao nhiêu bộ đếm?
:::

# hieu

## Ba kiểu tấn công, ba khóa đếm khác nhau

| Kiểu | Cách làm | Đếm theo tài khoản bắt được? |
|---|---|---|
| Brute force | nhiều mật khẩu, một tài khoản | có |
| Password spraying | một mật khẩu phổ biến, nhiều tài khoản | không |
| Credential stuffing | cặp đã lộ, mỗi cặp một lần | không |

Nên đếm ở **nhiều** khóa: theo tài khoản, theo IP, và theo **toàn hệ** (tỉ lệ sai trong 5 phút). Đột biến ở số toàn hệ là tín hiệu rõ nhất cho stuffing.

Tránh khóa tài khoản cứng: kẻ xấu cố tình nhập sai để khóa người khác. Tốt hơn là làm chậm dần, đòi thêm một bước khi có dấu hiệu lạ, và cảnh báo.

NIST SP 800-63B-4 đặt trần: không quá **100** lần sai liên tiếp trên một authenticator, rồi vô hiệu nó. Đó là trần trên, bạn được đặt thấp hơn.

## Mật khẩu: lời khuyên đã đổi

**NIST SP 800-63B-4** (bản hiện hành, tháng 8/2025) nói:

- Mật khẩu là yếu tố **duy nhất** thì tối thiểu **15** ký tự. Đi cùng yếu tố khác thì tối thiểu 8.
- Cho phép ít nhất 64 ký tự. Cho dán và cho trình quản lý mật khẩu điền.
- **Không** bắt chữ hoa, số, ký tự đặc biệt.
- **Không** bắt đổi định kỳ. Chỉ bắt đổi khi có dấu hiệu lộ.
- **So với danh sách chặn**: mật khẩu phổ biến hoặc đã lộ.

Lý do: quy tắc phức tạp đẩy người ta tới `Matkhau@123`. Độ dài và danh sách chặn đỡ hơn nhiều.

## Yếu tố thứ hai: TOTP

**MFA** (xác thực nhiều yếu tố) đòi thêm một thứ ngoài mật khẩu. OWASP gọi nó là phòng thủ tốt nhất trước tấn công vào mật khẩu.

**TOTP** (mật khẩu một lần theo thời gian, RFC 6238) là con số trong ứng dụng authenticator. Server và điện thoại giữ chung một bí mật. Mã = HMAC của số bước thời gian, cắt còn vài chữ số. Bước mặc định 30 giây.

Hai luật khi kiểm:

- Cho lệch một bước, vì đồng hồ điện thoại không chính xác.
- **Mã đã dùng thì không nhận lại**, dù vẫn trong 30 giây.

Server phải giữ được bí mật để tính lại, nên mã hóa nó khi lưu. Điểm yếu lớn: trang giả xin mã rồi chuyển tiếp ngay. TOTP **không chống lừa đảo**. SMS còn yếu hơn: NIST xếp nó vào loại **bị hạn chế**.

## Passkey: khóa gắn với tên miền

**Passkey** là một cặp khóa theo chuẩn **WebAuthn**. Khóa riêng nằm trong điện thoại hay khóa bảo mật. Server chỉ giữ khóa công khai, nên lộ database không lộ thứ để đăng nhập.

Đăng nhập: server gửi một **challenge** (số ngẫu nhiên dùng một lần). Thiết bị ký, sau khi người dùng chạm vân tay hay nhập PIN.

Cái làm nó chống lừa đảo: khóa gắn với một **RP ID** (tên miền của dịch vụ). Trang `datsan-vn.example` giả không được trình duyệt cho dùng khóa của `datsan.example`. Người dùng không cần tự nhận ra trang giả. NIST yêu cầu ở mức AAL2 phải **cung cấp** ít nhất một lựa chọn chống lừa đảo.

Giống chìa chỉ vừa đúng một ổ. Chỗ ví von gãy: chìa thật có thể đánh thêm, còn passkey đồng bộ qua tài khoản đám mây thì bảo mật của tài khoản đó trở thành một phần của bạn.

:::scene auth-flow {"mode":"mfa","attack":"phish","factor":"totp"}
Chạy với mã TOTP, rồi đổi sang Passkey và xem trang giả bị chặn ở đâu.
:::

## Đừng để lộ ai có tài khoản

**Enumeration** (liệt kê tài khoản) là dò ra số nào đã đăng ký. Đăng nhập, đăng ký và quên mật khẩu đều có thể rò. Trả **cùng một câu**, cùng mã HTTP, và thời gian gần như nhau.

## Quên mật khẩu là một đường đăng nhập thứ hai

Đường khôi phục yếu làm mọi lớp ở trên vô nghĩa. Theo OWASP, token đặt lại phải:

- sinh bằng CSPRNG, đủ dài, gắn với một người;
- lưu dạng **hash**, dùng **một lần**, có **hạn**;
- không dựng link từ header `Host` do client gửi;
- đổi xong thì **bỏ mọi phiên** đang mở, và báo cho người dùng.

Câu hỏi bí mật như "tên con vật đầu tiên" không được là cách duy nhất. Đổi số điện thoại hay email vừa xong thì đừng tin ngay.

## Session fixation

Kẻ gian **gán trước** một mã phiên cho nạn nhân, chờ họ đăng nhập, rồi dùng chính mã đó. Cách chặn: **cấp mã mới** sau khi đăng nhập và sau mỗi lần đổi quyền. Không nhận mã phiên do server chưa phát.

:::key
Đếm ở nhiều khóa, chặn mật khẩu đã lộ, ưu tiên yếu tố chống lừa đảo. Đường khôi phục tài khoản phải chặt ngang đường đăng nhập.
:::

# lam-theo

## Server kiểm một passkey thế nào

Đây là phần lõi, rút gọn từ quy trình WebAuthn. Bản thật nên dùng thư viện đã kiểm.

:::walk go passkey.go
func verifyAssertion(cred Credential, a Assertion, challenge string) error {
	var cd struct{ Type, Challenge, Origin string }
	if err := json.Unmarshal(a.ClientDataJSON, &cd); err != nil {
		return ErrDenied
	}
	if cd.Type != "webauthn.get" || cd.Challenge != challenge || cd.Origin != "https://datsan.example" {
		return ErrDenied
	}
	want := sha256.Sum256([]byte("datsan.example"))
	if len(a.AuthData) < 37 || !bytes.Equal(a.AuthData[:32], want[:]) {
		return ErrDenied
	}
	if a.AuthData[32]&0x01 == 0 {
		return ErrDenied
	}
	clientHash := sha256.Sum256(a.ClientDataJSON)
	signed := sha256.Sum256(append(slices.Clone(a.AuthData), clientHash[:]...))
	if !ecdsa.VerifyASN1(cred.PublicKey, signed[:], a.Signature) {
		return ErrDenied
	}
	return nil
}
---
2-5 | Trình duyệt, không phải trang web, ghi `origin` vào dữ liệu này.
6-8 | Đúng loại thao tác, đúng challenge đã phát, đúng origin. Challenge chỉ dùng một lần.
9-12 | `rpIdHash` phải là hash của RP ID bạn mong đợi.
13-15 | Cờ UP: người dùng đã có mặt. Đòi xác minh người dùng thì kiểm thêm cờ UV.
16-20 | Chữ ký phủ `authData` nối với hash của `clientDataJSON`, kiểm bằng khóa công khai đã lưu.
:::

:::parsons go
prompt: Xếp các bước đăng nhập chống dò, sao cho không lộ tài khoản.
if !limiter.Allow(phone, ip) { trả 429 và return }
user, found := users.ByPhone(phone)
stored := pick(found, user.Hash, dummyHash)
ok := Verify(stored, password) && found
if !ok { trả 401 cùng một câu và return }
token := sessions.Rotate(oldCookie, user.ID)
setCookie(w, token)
:::

:::monsport apps/api/src/modules/auth/auth.controller.ts
Đường đăng nhập của MONSPORT kiểm giới hạn trước khi đụng tới mật khẩu. Số không tồn tại vẫn phải băm so với một hash giả. Câu lỗi chung cho cả hai trường hợp:

```ts
const user = await this.prisma.user.findUnique({ where: { phone: input.data.phone } });
const passwordOk = (await this.passwords.verify(user?.passwordHash ?? (await NO_USER_HASH), input.data.password)) && !!user?.passwordHash;
if (!user || user.deletedAt || !passwordOk)
  throw new UnauthorizedException('Sai số điện thoại hoặc mật khẩu');
```

`packages/shared/src/common-passwords.ts` từ chối mật khẩu phổ biến, mật khẩu chứa chính số điện thoại, và chuỗi lặp một ký tự. Đây là dạng danh sách chặn mà NIST yêu cầu, viết nhỏ.
:::

:::pitfall CAPTCHA là đủ
CAPTCHA làm bot chậm, không chặn hẳn, và gây khó cho người dùng. Dùng nó khi có dấu hiệu lạ, không dùng làm lớp duy nhất.
:::

:::pitfall Ép MFA rồi bỏ quên khôi phục
Mất điện thoại là chuyện thường. Cấp **mã dự phòng** dùng một lần lúc bật MFA, và có quy trình hỗ trợ xác minh danh tính.
:::

## Khi nào không làm thêm

App chỉ xem lịch công khai, không có tài khoản, thì không cần lớp nào ở trên. Đừng tự viết server OTP hay WebAuthn nếu dịch vụ đăng nhập có sẵn đáp ứng. Với tài khoản chủ sân, tiền nằm sau một mật khẩu, nên đó là chỗ đáng đầu tư trước.
