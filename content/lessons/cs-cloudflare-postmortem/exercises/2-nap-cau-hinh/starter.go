package exercise

import (
	"errors"
	"io"
	"strings"
)

var (
	ErrTooBig    = errors.New("file quá lớn")
	ErrTooMany   = errors.New("quá nhiều feature")
	ErrDuplicate = errors.New("feature bị trùng")
	ErrEmpty     = errors.New("file không có feature nào")
)

type Store struct {
	maxBytes    int
	maxFeatures int
	features    []string
}

func NewStore(maxBytes, maxFeatures int) *Store {
	return &Store{maxBytes: maxBytes, maxFeatures: maxFeatures}
}

func (s *Store) Features() []string { return s.features }

func (s *Store) Load(r io.Reader) error {
	// Đang tin file hoàn toàn: đọc hết, thay luôn bản cũ.
	data, err := io.ReadAll(r)
	if err != nil {
		return err
	}
	s.features = strings.Fields(string(data))
	return nil
}
