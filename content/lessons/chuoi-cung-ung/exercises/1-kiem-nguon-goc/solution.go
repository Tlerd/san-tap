package exercise

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
)

var (
	ErrSignature = errors.New("chữ ký không hợp lệ")
	ErrDigest    = errors.New("provenance không mô tả artifact này")
	ErrPolicy    = errors.New("nguồn gốc không được phép")
)

type Provenance struct {
	Digest  string `json:"digest"`
	Builder string `json:"builder"`
	Repo    string `json:"repo"`
	Ref     string `json:"ref"`
}

type Envelope struct {
	Payload []byte
	Sig     []byte
}

type Policy struct {
	Key                ed25519.PublicKey
	Builder, Repo, Ref string
}

func Verify(artifact []byte, env Envelope, p Policy) error {
	if len(p.Key) != ed25519.PublicKeySize || !ed25519.Verify(p.Key, env.Payload, env.Sig) {
		return ErrSignature
	}
	var pv Provenance
	if err := json.Unmarshal(env.Payload, &pv); err != nil {
		return ErrDigest
	}
	sum := sha256.Sum256(artifact)
	if pv.Digest != hex.EncodeToString(sum[:]) {
		return ErrDigest
	}
	if pv.Builder != p.Builder || pv.Repo != p.Repo || pv.Ref != p.Ref {
		return ErrPolicy
	}
	return nil
}
