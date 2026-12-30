# doan

## Đăng nhập thành người khác bằng token thật

Đây là một app đặt sân **giả định**. App mobile có nút "Đăng nhập bằng Google". Nó lấy được một **access token** của Google, gửi lên server. Server gọi Google hỏi "token này của ai", nhận email, rồi mở phiên cho người đó.

Người dùng tên Lan từng đăng nhập một game nhỏ cũng bằng Google. Game đó giữ lại access token của Lan. Người làm game gửi token ấy lên API đặt sân.

Google trả lời đúng: token này của Lan. Server mở phiên của Lan.

:::predict
q: Token là thật, Google trả lời thật. Server sai ở đâu?
- Sai vì không kiểm token còn hạn hay không trước khi hỏi
- Sai vì dùng HTTPS của Google mà không tự mã hóa thêm
- Sai vì không lưu access token để so lần đăng nhập sau
* Sai vì không hỏi token này được cấp **cho ai**, mà token lại cấp cho game
why: Access token cho phép **gọi API thay người dùng**. Nó không nói "người này đang đăng nhập vào app của bạn". Ai cầm token cũng dùng được. Đăng nhập cần thứ được cấp đích danh cho app: **ID token**, có `aud` là mã app của bạn.
:::

:::sim oauth-flow
Chọn "Lấy cắp code", tắt "PKCE" và bấm "Bước" tới cuối. Bật lại PKCE và làm lại. Rồi thử "Đổi redirect_uri" khi tắt "redirect_uri khớp chính xác". Sim không mô phỏng ID token hay nonce.
:::

# hieu

## OAuth giải quyết chuyện gì

Trước OAuth, muốn một app đọc lịch của bạn thì phải đưa nó mật khẩu. **OAuth 2** (RFC 6749) cho app một **token** có giới hạn, không cần mật khẩu. Bốn vai:

| Vai | Trong ví dụ |
|---|---|
| Resource owner | Lan, chủ dữ liệu |
| Client | app đặt sân, xin quyền |
| Authorization server | Google, hỏi Lan và phát token |
| Resource server | API giữ dữ liệu, nhận token |

**Scope** là phạm vi xin, ví dụ `openid email profile`. Xin ít nhất có thể.

**OpenID Connect** (OIDC) là lớp **đăng nhập** đặt trên OAuth. Nó thêm ID token, và thêm scope `openid`. OAuth nói app được làm gì. OIDC nói ai vừa đăng nhập.

## Authorization code với PKCE

Đây là luồng RFC 9700 khuyên dùng.

1. Client tạo `state` ngẫu nhiên, `code_verifier` ngẫu nhiên và `code_challenge` từ verifier.
2. Trình duyệt sang authorization server với `client_id`, `redirect_uri`, `scope`, `state`, challenge.
3. Người dùng đăng nhập, đồng ý. Server trả trình duyệt về `redirect_uri` kèm **code** dùng một lần.
4. Client kiểm `state`, rồi gửi code và `code_verifier` thẳng tới token endpoint.
5. Server băm verifier, so với challenge đã nhớ, rồi mới phát token.

Vì sao phải đổi code lấy token, không trả token luôn? Code đi qua URL nên dễ lọt vào lịch sử và log. Code một mình vô dụng nếu còn cần verifier.

**PKCE** (RFC 7636) dùng S256: `challenge = base64url(SHA256(verifier))`. Verifier dài 43 đến 128 ký tự. Kẻ lấy được code không có verifier. RFC 9700 yêu cầu PKCE cho client công khai và khuyên cho mọi client.

## Ba chốt chặn khác

**`redirect_uri` khớp chính xác.** Authorization server phải so **từng ký tự** với địa chỉ đã đăng ký. So tiền tố hay wildcard cho phép gửi code tới máy kẻ gian. Ngoại lệ duy nhất trong RFC 9700 là cổng `localhost` của app native.

**`state` chống CSRF.** Nó buộc callback vào đúng trình duyệt đã bắt đầu. Thiếu nó, kẻ gian gài được code của họ cho bạn, và bạn đăng nhập vào tài khoản của họ. PKCE cũng chặn được điều này, nếu chắc server ép PKCE.

**`nonce` chống phát lại ID token.** Client gửi một số ngẫu nhiên. ID token phải chứa đúng số đó.

Hai luồng cũ không nên dùng: **implicit** (trả token ngay trên URL) và **password grant** (app cầm mật khẩu). RFC 9700 cấm luồng sau.

## ID token và access token

| | ID token | Access token |
|---|---|---|
| Để làm gì | cho client biết ai đăng nhập | gọi API |
| Người đọc | client | resource server |
| `aud` | `client_id` của bạn | API đích |
| Dạng | luôn là JWT | có thể là chuỗi mờ |

Đừng dùng ID token làm vé gọi API của người khác. Đừng dùng access token để đăng nhập.

Kiểm ID token theo OIDC Core:

1. Chữ ký đúng, thuật toán đúng cái bạn mong. Nhận trực tiếp từ token endpoint qua TLS thì TLS được phép thay việc kiểm chữ ký.
2. `iss` khớp **chính xác** issuer của provider.
3. `aud` chứa `client_id` của bạn, không có audience lạ.
4. `exp` còn hạn.
5. `nonce` khớp cái bạn đã gửi.

Resource server cũng phải từ chối access token không cấp cho nó.

:::scene auth-flow {"mode":"oauth","attack":"aud"}
Chạy khi chốt chặn tắt, rồi bật lên. Sau đó thử tình huống "Chép code".
:::

## Liên kết tài khoản: chỗ dễ mất tài khoản nhất

OIDC Core nói: chỉ cặp **`iss` + `sub`** là định danh ổn định. `sub` không bao giờ cấp lại trong một issuer. Email thì **đổi được**, có thể được cấp lại cho người khác, và có thể chưa được xác minh.

Vì vậy đừng tự gộp tài khoản chỉ vì email giống nhau. Gặp email trùng với tài khoản có mật khẩu: bắt đăng nhập mật khẩu trước, rồi mới liên kết. Giống hai thẻ hội viên cùng tên: trùng tên chưa nói là cùng người. Chỗ ví von gãy: tên trùng là tình cờ, còn email trùng có thể do cố tình.

## SSO và SAML, nói ngắn

**SSO** (đăng nhập một lần) cho người dùng đăng nhập ở một nơi rồi vào nhiều app. OIDC làm được. **SAML 2.0** là chuẩn cũ hơn, dùng XML: identity provider phát **assertion**, service provider tin nó. Doanh nghiệp còn dùng nhiều. Gặp SAML, dùng thư viện đã kiểm, vì kiểm chữ ký XML rất dễ sai.

:::key
Đăng nhập dùng **ID token** đã kiểm `iss`, `aud`, `exp`, `nonce`. Định danh người là `iss` + `sub`, không phải email.
:::

# lam-theo

## Bắt đầu và kết thúc luồng trong Go

:::walk go oidc.go
func (h *Handler) Start(w http.ResponseWriter, r *http.Request) {
	verifier, state, nonce := rand.Text()+rand.Text(), rand.Text(), rand.Text()
	sum := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(sum[:])
	h.flows.Save(w, Flow{Verifier: verifier, State: state, Nonce: nonce})

	q := url.Values{
		"response_type":         {"code"},
		"client_id":             {h.clientID},
		"redirect_uri":          {h.redirectURI},
		"scope":                 {"openid email"},
		"state":                 {state},
		"nonce":                 {nonce},
		"code_challenge":        {challenge},
		"code_challenge_method": {"S256"},
	}
	http.Redirect(w, r, h.authURL+"?"+q.Encode(), http.StatusSeeOther)
}
---
2 | Hai chuỗi `rand.Text()` cho 52 ký tự, nằm trong khoảng 43 đến 128.
3-4 | Đây là S256: băm rồi base64url không đệm.
5 | Ba giá trị gắn với **trình duyệt này**, ví dụ trong cookie có ký, sống ngắn.
7-16 | Verifier **không** đi theo URL. Chỉ challenge đi.
17 | `q.Encode()` lo việc mã hóa tham số.
:::

Ở callback: so `state` với giá trị đã lưu, đổi code bằng verifier, kiểm ID token với `nonce` đã lưu. Sai bước nào thì dừng.

:::parsons go
prompt: Xếp các bước ở callback của đăng nhập OIDC.
flow := flows.Load(r)
if r.FormValue("state") != flow.State { return ErrState }
tokens := exchange(r.FormValue("code"), flow.Verifier)
claims := verifyIDToken(tokens.IDToken, flow.Nonce)
user := accounts.ByIssuerSub(claims.Issuer, claims.Sub)
startSession(w, user)
:::

:::monsport apps/api/src/modules/auth/google-auth.service.ts
MONSPORT dùng thư viện `openid-client`, không tự viết kiểm token. `buildFlow` sinh `state`, `nonce`, verifier rồi giữ chúng trong cookie ký, có hạn:

```ts
const url = client.buildAuthorizationUrl(oidcConfig, {
  redirect_uri: this.googleConfig.redirectUri,
  scope: 'openid email profile',
  code_challenge: codeChallenge,
  code_challenge_method: 'S256',
  state,
  nonce,
});
```

Ở callback, nó đổi code với `pkceCodeVerifier`, `expectedState`, `expectedNonce` và `idTokenExpected: true`. Người dùng được tìm theo `googleSub`, không theo email. Email chỉ được giữ khi `email_verified`. Muốn liên kết Google vào tài khoản có sẵn thì `linkStart` đòi mật khẩu trước.
:::

:::pitfall Tin email là danh tính
Tự gộp theo email cho phép ai tạo được tài khoản IdP mang email đó vào được tài khoản của người khác.
:::

:::pitfall Nhận `redirect_uri` từ query mà không so
Đó là open redirector cộng với rò code. So chính xác ở authorization server, và cố định trong client.
:::

## Khi nào không cần

App một khối với một database và người dùng của chính nó không cần tự làm authorization server. Phiên bằng cookie đủ. Cần đăng nhập bằng Google thì làm **client**, dùng thư viện. Chỉ dựng authorization server khi bên thứ ba cần gọi API của bạn, và khi đó dùng sản phẩm đã kiểm.
