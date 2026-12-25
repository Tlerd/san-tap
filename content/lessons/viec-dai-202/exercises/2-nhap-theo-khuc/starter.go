package exercise

import (
	"errors"
	"io"
)

const ChunkSize = 500

var (
	ErrLostLease = errors.New("không còn là chủ job")
	ErrCancelled = errors.New("job đã bị hủy")
)

type Row struct{ Court, Hour int }

type Chunk struct {
	Owner    string
	From, To int
	Rows     []Row
	Failed   []int // số dòng lỗi
}

// Store giả lập database. Commit ghi trọn khúc trong một transaction
// và trả ErrLostLease nếu Owner không còn là chủ.
type Store interface {
	Checkpoint() int
	Commit(c Chunk) error
	CancelRequested() bool
}

// Import nhập file từ checkpoint.
func Import(store Store, owner string, file io.Reader) error {
	// TODO
	return nil
}
