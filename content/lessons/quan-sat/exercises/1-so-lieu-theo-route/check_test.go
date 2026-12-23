package exercise

import (
	"math"
	"testing"
)

const book = "POST /bookings"

func repeat(n int, e Entry) []Entry {
	out := make([]Entry, n)
	for i := range out {
		out[i] = e
	}
	return out
}

func sample() []Entry {
	log := repeat(900, Entry{"GET /courts", 200, 20})
	log = append(log, repeat(2, Entry{book, 201, 5000})...)
	log = append(log, repeat(78, Entry{book, 201, 100})...)
	log = append(log, repeat(10, Entry{book, 409, 50})...)
	return append(log, repeat(10, Entry{book, 503, 9000})...)
}

func TestSummarize(t *testing.T) {
	t.Run("lỗi tính trên đúng route", func(t *testing.T) {
		s := Summarize(sample(), book)
		if s.Total != 100 || s.Errors != 10 || math.Abs(s.ErrorRate-0.1) > 1e-9 {
			t.Errorf("muốn Total 100, Errors 10, ErrorRate 0.1; nhận %+v. Chia cho mọi route thì lỗi bị pha loãng còn khoảng 1%%, và 409 không phải lỗi.", s)
		}
	})
	t.Run("p99 chỉ của request không lỗi", func(t *testing.T) {
		if got := Summarize(sample(), book).P99; got != 5000 {
			t.Errorf("P99 = %d, muốn 5000. Trung bình giấu request chậm, còn request lỗi 503 phải đo riêng.", got)
		}
	})
	t.Run("một request chậm trong một trăm chưa chạm p99", func(t *testing.T) {
		log := append(repeat(99, Entry{book, 200, 100}), Entry{book, 200, 7000})
		if got := Summarize(log, book).P99; got != 100 {
			t.Errorf("P99 = %d, muốn 100: phần tử thứ 99 trong 100.", got)
		}
	})
	t.Run("không có dữ liệu hoặc toàn lỗi", func(t *testing.T) {
		if s := Summarize(sample(), "GET /none"); s != (Stats{}) {
			t.Errorf("route không có request: muốn toàn 0, nhận %+v", s)
		}
		s := Summarize(repeat(3, Entry{book, 500, 10}), book)
		if s.P99 != 0 || s.ErrorRate != 1 {
			t.Errorf("toàn lỗi: muốn P99 0 và ErrorRate 1, nhận %+v", s)
		}
	})
	t.Run("không xáo trộn log của người gọi", func(t *testing.T) {
		log := []Entry{{book, 200, 300}, {book, 200, 100}}
		if Summarize(log, book).P99 != 300 || log[0].Ms != 300 {
			t.Errorf("muốn P99 300 và log giữ nguyên thứ tự, nhận %v", log)
		}
	})
}
