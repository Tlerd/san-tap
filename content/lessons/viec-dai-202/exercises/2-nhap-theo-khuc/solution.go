package exercise

import (
	"encoding/csv"
	"errors"
	"io"
	"strconv"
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
	r := csv.NewReader(file)
	r.FieldsPerRecord = -1
	start := store.Checkpoint()
	c := Chunk{Owner: owner, From: start, To: start}
	flush := func() error {
		if err := store.Commit(c); err != nil {
			return err
		}
		c = Chunk{Owner: owner, From: c.To, To: c.To}
		if store.CancelRequested() {
			return ErrCancelled
		}
		return nil
	}
	for n := 1; ; n++ {
		rec, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return err
		}
		if n <= start {
			continue
		}
		row, ok := parse(rec)
		if ok {
			c.Rows = append(c.Rows, row)
		} else {
			c.Failed = append(c.Failed, n)
		}
		c.To = n
		if c.To-c.From == ChunkSize {
			if err := flush(); err != nil {
				return err
			}
		}
	}
	if c.To > c.From {
		return flush()
	}
	return nil
}

func parse(rec []string) (Row, bool) {
	if len(rec) != 2 {
		return Row{}, false
	}
	court, err1 := strconv.Atoi(rec[0])
	hour, err2 := strconv.Atoi(rec[1])
	return Row{court, hour}, err1 == nil && err2 == nil
}
