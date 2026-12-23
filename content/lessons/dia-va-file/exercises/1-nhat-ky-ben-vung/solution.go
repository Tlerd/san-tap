package exercise

import (
	"errors"
	"strings"
)

var ErrTaken = errors.New("khung giờ này đã có người đặt")

// Disk giả lập ổ đĩa.
type Disk interface {
	Read() string          // toàn bộ nội dung hiện có
	Append(s string) error // ghi vào cuối, mới ở page cache
	Sync() error           // đẩy xuống ổ, sau đó mới bền
	Truncate(n int) error  // chỉ giữ n byte đầu
}

type Store struct {
	disk   Disk
	booked map[string]string // slot -> customer
}

// Open dựng lại kho từ nhật ký trên đĩa.
func Open(d Disk) (*Store, error) {
	s := &Store{disk: d, booked: map[string]string{}}
	data := d.Read()
	end := strings.LastIndexByte(data, '\n') + 1
	if end < len(data) {
		if err := d.Truncate(end); err != nil {
			return nil, err
		}
	}
	for _, line := range strings.Split(data[:end], "\n") {
		if slot, customer, ok := strings.Cut(line, "|"); ok {
			s.booked[slot] = customer
		}
	}
	return s, nil
}

// Book đặt một khung giờ.
func (s *Store) Book(slot, customer string) error {
	if _, ok := s.booked[slot]; ok {
		return ErrTaken
	}
	if err := s.disk.Append(slot + "|" + customer + "\n"); err != nil {
		return err
	}
	if err := s.disk.Sync(); err != nil {
		return err
	}
	s.booked[slot] = customer
	return nil
}

// Owner cho biết ai đang giữ khung giờ.
func (s *Store) Owner(slot string) (string, bool) {
	c, ok := s.booked[slot]
	return c, ok
}
