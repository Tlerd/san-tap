package exercise

import "errors"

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
	return &Store{disk: d, booked: map[string]string{}}, nil
}

// Book đặt một khung giờ.
func (s *Store) Book(slot, customer string) error {
	if _, ok := s.booked[slot]; ok {
		return ErrTaken
	}
	s.booked[slot] = customer
	return s.disk.Append(slot + "|" + customer + "\n")
}

// Owner cho biết ai đang giữ khung giờ.
func (s *Store) Owner(slot string) (string, bool) {
	c, ok := s.booked[slot]
	return c, ok
}
