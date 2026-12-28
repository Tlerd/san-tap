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
	data, err := io.ReadAll(io.LimitReader(r, int64(s.maxBytes)+1))
	if err != nil {
		return err
	}
	if len(data) > s.maxBytes {
		return ErrTooBig
	}
	var next []string
	seen := map[string]bool{}
	for _, line := range strings.Split(string(data), "\n") {
		name := strings.TrimSpace(line)
		if name == "" {
			continue
		}
		if seen[name] {
			return ErrDuplicate
		}
		seen[name] = true
		next = append(next, name)
	}
	if len(next) == 0 {
		return ErrEmpty
	}
	if len(next) > s.maxFeatures {
		return ErrTooMany
	}
	s.features = next
	return nil
}
