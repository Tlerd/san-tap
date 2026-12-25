package exercise

import (
	"errors"
	"fmt"
	"testing"
)

type fake struct {
	calls [][]int
	err   error
}

func (f *fake) CourtsByID(ids []int) (map[int]string, error) {
	f.calls = append(f.calls, append([]int(nil), ids...))
	out := map[int]string{}
	for _, id := range ids {
		if id < 1000 {
			out[id] = fmt.Sprintf("Sân %d", id)
		}
	}
	return out, f.err
}

func TestSchedule(t *testing.T) {
	t.Run("60 đơn của 3 sân chỉ tốn một câu, id không lặp", func(t *testing.T) {
		var bs []Booking
		for i := range 60 {
			bs = append(bs, Booking{ID: i + 1, CourtID: i%3 + 1})
		}
		f := &fake{}
		rows, err := Schedule(f, bs)
		if err != nil || len(rows) != 60 {
			t.Fatalf("Muốn 60 dòng, không lỗi; nhận %d dòng, lỗi %v", len(rows), err)
		}
		if len(f.calls) != 1 {
			t.Fatalf("Muốn đúng 1 lần gọi CourtsByID, nhận %d. Gom id trước rồi mới hỏi.", len(f.calls))
		}
		if len(f.calls[0]) != 3 {
			t.Fatalf("Muốn 3 id không lặp, đã gửi %d id", len(f.calls[0]))
		}
	})

	t.Run("giữ đúng thứ tự đơn và đánh dấu sân không tìm thấy", func(t *testing.T) {
		rows, _ := Schedule(&fake{}, []Booking{{ID: 9, CourtID: 5}, {ID: 2, CourtID: 1001}, {ID: 7, CourtID: 1}})
		want := []Row{{9, "Sân 5"}, {2, "(không rõ)"}, {7, "Sân 1"}}
		if fmt.Sprint(rows) != fmt.Sprint(want) {
			t.Fatalf("Muốn %v, nhận %v", want, rows)
		}
	})

	t.Run("250 sân khác nhau chia thành 3 lô không quá 100", func(t *testing.T) {
		var bs []Booking
		for i := range 250 {
			bs = append(bs, Booking{ID: i + 1, CourtID: i + 1})
		}
		f := &fake{}
		rows, _ := Schedule(f, bs)
		if len(f.calls) != 3 {
			t.Fatalf("Muốn 3 lần gọi, nhận %d", len(f.calls))
		}
		for _, c := range f.calls {
			if len(c) > 100 {
				t.Fatalf("Một lô có %d id, tối đa 100", len(c))
			}
		}
		if len(rows) != 250 || rows[249].Court != "Sân 250" {
			t.Fatalf("Dòng cuối phải là Sân 250; nhận %d dòng", len(rows))
		}
	})

	t.Run("không có đơn thì không hỏi database", func(t *testing.T) {
		f := &fake{}
		rows, err := Schedule(f, nil)
		if len(f.calls) != 0 || len(rows) != 0 || err != nil {
			t.Fatalf("Muốn 0 lần gọi, 0 dòng; nhận %d lần gọi, %d dòng, lỗi %v", len(f.calls), len(rows), err)
		}
	})

	t.Run("lỗi database được trả về", func(t *testing.T) {
		boom := errors.New("mất kết nối")
		if _, err := Schedule(&fake{err: boom}, []Booking{{1, 1}}); !errors.Is(err, boom) {
			t.Fatalf("Muốn trả lỗi của CourtsByID, nhận %v", err)
		}
	})
}
