package exercise

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"testing"
)

var (
	priv     = ed25519.NewKeyFromSeed(make([]byte, ed25519.SeedSize))
	artifact = []byte("booking-api ban 42")
)

func policy() Policy {
	return Policy{Key: priv.Public().(ed25519.PublicKey), Builder: "ci-hosted", Repo: "example/booking", Ref: "refs/heads/main"}
}

func good() Provenance {
	s := sha256.Sum256(artifact)
	return Provenance{Digest: hex.EncodeToString(s[:]), Builder: "ci-hosted", Repo: "example/booking", Ref: "refs/heads/main"}
}

func sealed(p Provenance) Envelope {
	b, _ := json.Marshal(p)
	return Envelope{Payload: b, Sig: ed25519.Sign(priv, b)}
}

func want(t *testing.T, got, w error, why string) {
	t.Helper()
	if !errors.Is(got, w) {
		t.Errorf("%s: muốn %v, nhận %v", why, w, got)
	}
}

func TestVerify(t *testing.T) {
	t.Run("bản build đúng được nhận", func(t *testing.T) {
		if err := Verify(artifact, sealed(good()), policy()); err != nil {
			t.Errorf("Artifact và provenance đều đúng, muốn nil, nhận %v", err)
		}
	})
	t.Run("payload bị sửa hoặc khóa lạ", func(t *testing.T) {
		env := sealed(good())
		env.Payload = append([]byte(" "), env.Payload...)
		want(t, Verify(artifact, env, policy()), ErrSignature, "Payload đổi sau khi ký")
		p := policy()
		p.Key = ed25519.NewKeyFromSeed(append(make([]byte, 31), 1)).Public().(ed25519.PublicKey)
		want(t, Verify(artifact, sealed(good()), p), ErrSignature, "Khóa tin cậy khác khóa đã ký")
		p.Key = nil
		want(t, Verify(artifact, sealed(good()), p), ErrSignature, "Chưa cấu hình khóa tin cậy thì không được nhận gì")
	})
	t.Run("artifact bị tráo", func(t *testing.T) {
		want(t, Verify([]byte("booking-api ban 42 co them ma"), sealed(good()), policy()), ErrDigest,
			"Chữ ký thật nhưng artifact khác. Chữ ký không tự gắn với file, bạn phải so mã băm")
		b := []byte("khong phai json")
		want(t, Verify(artifact, Envelope{Payload: b, Sig: ed25519.Sign(priv, b)}, policy()), ErrDigest, "Payload không đọc được")
	})
	t.Run("build trên máy cá nhân", func(t *testing.T) {
		p := good()
		p.Builder = "laptop"
		want(t, Verify(artifact, sealed(p), policy()), ErrPolicy, "Builder không được phép, dù chữ ký đúng")
	})
	t.Run("nhánh chưa duyệt hoặc repo khác", func(t *testing.T) {
		p := good()
		p.Ref = "refs/heads/main-thu-nghiem"
		want(t, Verify(artifact, sealed(p), policy()), ErrPolicy, "Nhánh chỉ có tiền tố giống main")
		p = good()
		p.Repo = "nguoi-la/example/booking"
		want(t, Verify(artifact, sealed(p), policy()), ErrPolicy, "Repo khác chứa tên repo của bạn")
	})
}
