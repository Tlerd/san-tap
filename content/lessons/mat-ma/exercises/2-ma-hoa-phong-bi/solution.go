package exercise

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
)

type Envelope struct {
	WrappedKey []byte // data key đã mã hóa bằng master key
	Data       []byte // dữ liệu đã mã hóa bằng data key
}

func gcm(key []byte) (cipher.AEAD, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCMWithRandomNonce(block)
}

func seal(key, plain []byte, recordID string) ([]byte, error) {
	g, err := gcm(key)
	if err != nil {
		return nil, err
	}
	return g.Seal(nil, nil, plain, []byte(recordID)), nil
}

func open(key, sealed []byte, recordID string) ([]byte, error) {
	g, err := gcm(key)
	if err != nil {
		return nil, err
	}
	return g.Open(nil, nil, sealed, []byte(recordID))
}

func Seal(master []byte, recordID string, plain []byte) (Envelope, error) {
	dek := make([]byte, 32)
	rand.Read(dek)
	data, err := seal(dek, plain, recordID)
	if err != nil {
		return Envelope{}, err
	}
	wrapped, err := seal(master, dek, recordID)
	if err != nil {
		return Envelope{}, err
	}
	return Envelope{WrappedKey: wrapped, Data: data}, nil
}

func Open(master []byte, recordID string, env Envelope) ([]byte, error) {
	dek, err := open(master, env.WrappedKey, recordID)
	if err != nil {
		return nil, err
	}
	return open(dek, env.Data, recordID)
}

func Rewrap(oldMaster, newMaster []byte, recordID string, env Envelope) (Envelope, error) {
	dek, err := open(oldMaster, env.WrappedKey, recordID)
	if err != nil {
		return Envelope{}, err
	}
	wrapped, err := seal(newMaster, dek, recordID)
	if err != nil {
		return Envelope{}, err
	}
	return Envelope{WrappedKey: wrapped, Data: env.Data}, nil
}
