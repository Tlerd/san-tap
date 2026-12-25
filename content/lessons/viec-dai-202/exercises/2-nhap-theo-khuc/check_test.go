package exercise

import (
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"
	"testing"
)

var errCrash = errors.New("process chết")

type fake struct {
	mark        int
	rows        map[int]int // số giờ -> số lần ghi
	failed      []int
	commits     int
	crashAt     int // lần Commit thứ mấy thì chết, 0 là không
	lost        bool
	cancelAt    int
	read        *counter
	readAtFirst int
}

func newFake() *fake { return &fake{rows: map[int]int{}} }

func (f *fake) Checkpoint() int       { return f.mark }
func (f *fake) CancelRequested() bool { return f.cancelAt > 0 && f.commits >= f.cancelAt }

func (f *fake) Commit(c Chunk) error {
	f.commits++
	if f.commits == 1 && f.read != nil {
		f.readAtFirst = f.read.n
	}
	if f.lost {
		return ErrLostLease
	}
	if f.commits == f.crashAt {
		return errCrash
	}
	if c.From != f.mark || c.To <= c.From || c.To-c.From > ChunkSize {
		return fmt.Errorf("khúc %d tới %d không nối tiếp mốc %d hoặc quá %d dòng", c.From, c.To, f.mark, ChunkSize)
	}
	for _, r := range c.Rows {
		f.rows[r.Hour]++
	}
	f.failed = append(f.failed, c.Failed...)
	f.mark = c.To
	return nil
}

type counter struct {
	r io.Reader
	n int
}

func (c *counter) Read(p []byte) (int, error) {
	n, err := c.r.Read(p)
	c.n += n
	return n, err
}

// file: dòng i là "3,i", riêng dòng 7 và 900 bị hỏng.
func file(total int) string {
	var b strings.Builder
	for i := 1; i <= total; i++ {
		switch i {
		case 7:
			b.WriteString("3,tối\n")
		case 900:
			b.WriteString("3\n")
		default:
			fmt.Fprintf(&b, "3,%d\n", i)
		}
	}
	return b.String()
}

func once(f *fake, total int) string {
	for i := 1; i <= total; i++ {
		want := 1
		if i == 7 || i == 900 {
			want = 0
		}
		if f.rows[i] != want {
			return fmt.Sprintf("dòng %d được ghi %d lần, muốn %d", i, f.rows[i], want)
		}
	}
	return ""
}

func TestImport(t *testing.T) {
	t.Run("nhập hết và báo dòng lỗi", func(t *testing.T) {
		f := newFake()
		err := Import(f, "w1", strings.NewReader(file(1200)))
		if err != nil || f.commits != 3 || f.mark != 1200 {
			t.Fatalf("1200 dòng: muốn 3 khúc và mốc 1200, nhận %d khúc, mốc %d, lỗi %v", f.commits, f.mark, err)
		}
		if !slices.Equal(f.failed, []int{7, 900}) {
			t.Errorf("Dòng lỗi: muốn [7 900], nhận %v", f.failed)
		}
		if msg := once(f, 1200); msg != "" {
			t.Error(msg)
		}
	})
	t.Run("chết ở khúc thứ ba rồi chạy lại", func(t *testing.T) {
		f := newFake()
		f.crashAt = 3
		if err := Import(f, "w1", strings.NewReader(file(2000))); !errors.Is(err, errCrash) {
			t.Fatalf("Commit lỗi: muốn dừng và trả lỗi đó, nhận %v", err)
		}
		if f.commits != 3 {
			t.Fatalf("Sau khi Commit lỗi không được gọi tiếp, đã gọi %d lần", f.commits)
		}
		if err := Import(f, "w2", strings.NewReader(file(2000))); err != nil {
			t.Fatalf("Chạy lại từ mốc %d: nhận lỗi %v", f.mark, err)
		}
		if msg := once(f, 2000); msg != "" {
			t.Errorf("Sau khi chạy lại: %s", msg)
		}
	})
	t.Run("mất lease thì dừng ngay", func(t *testing.T) {
		f := newFake()
		f.lost = true
		if err := Import(f, "w1", strings.NewReader(file(2000))); !errors.Is(err, ErrLostLease) || f.commits != 1 {
			t.Errorf("Muốn ErrLostLease sau đúng 1 lần Commit, nhận %v sau %d lần", err, f.commits)
		}
	})
	t.Run("hủy ở ranh giới khúc", func(t *testing.T) {
		f := newFake()
		f.cancelAt = 2
		if err := Import(f, "w1", strings.NewReader(file(2000))); !errors.Is(err, ErrCancelled) || f.mark != 1000 {
			t.Errorf("Hủy sau khúc 2: muốn ErrCancelled và mốc 1000, nhận %v, mốc %d", err, f.mark)
		}
	})
	t.Run("đọc theo dòng, không nạp cả file", func(t *testing.T) {
		s := file(20000)
		f := newFake()
		f.read = &counter{r: strings.NewReader(s)}
		Import(f, "w1", f.read)
		if f.commits == 0 || f.readAtFirst > len(s)/2 {
			t.Errorf("Lúc commit khúc đầu đã đọc %d trên %d byte. Đừng dùng ReadAll.", f.readAtFirst, len(s))
		}
	})
}
