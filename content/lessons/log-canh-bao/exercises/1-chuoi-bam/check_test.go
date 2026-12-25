package exercise

import (
	"errors"
	"slices"
	"testing"
)

var key = []byte("khoa-vi-du")

func sample() ([]Entry, string) {
	var log []Entry
	log = Append(key, log, "an", "huy booking 7")
	log = Append(key, log, "chi", "hoan tien 200000")
	log = Append(key, log, "an", "doi gia san 3")
	log = Append(key, log, "dung", "xuat danh sach khach")
	return log, log[len(log)-1].MAC
}

func caught(t *testing.T, log []Entry, head, why string) {
	t.Helper()
	if err := Verify(key, log, head); !errors.Is(err, ErrTampered) {
		t.Errorf("%s: muốn ErrTampered, nhận %v", why, err)
	}
}

func TestAudit(t *testing.T) {
	t.Run("log nguyên vẹn được chấp nhận", func(t *testing.T) {
		log, head := sample()
		if len(log) != 4 || log[0].Seq != 1 || log[3].Seq != 4 {
			t.Fatalf("Muốn 4 dòng, Seq từ 1 tới 4, nhận %+v", log)
		}
		if err := Verify(key, log, head); err != nil {
			t.Errorf("Log chưa ai đụng vào, muốn nil, nhận %v", err)
		}
		if err := Verify(key, nil, ""); err != nil {
			t.Errorf("Log rỗng với head rỗng muốn nil, nhận %v", err)
		}
	})
	t.Run("sửa nội dung bị lộ", func(t *testing.T) {
		log, head := sample()
		log[1].Action = "hoan tien 20000"
		caught(t, log, head, "Sửa số tiền")
		log, head = sample()
		log[0].Actor, log[0].Action = "anh", "uy booking 7"
		caught(t, log, head, "Dời ký tự từ Action sang Actor. Ghép thẳng hai chuỗi thì không phân biệt được")
		log, head = sample()
		if err := Verify([]byte("khoa-khac"), log, head); !errors.Is(err, ErrTampered) {
			t.Errorf("Kiểm bằng khóa khác muốn ErrTampered, nhận %v", err)
		}
	})
	t.Run("xóa dòng ở giữa bị lộ", func(t *testing.T) {
		log, head := sample()
		log = slices.Delete(log, 1, 2)
		caught(t, log, head, "Xóa dòng hoàn tiền")
		for i := range log {
			log[i].Seq = i + 1
		}
		caught(t, log, head, "Xóa rồi đánh số lại Seq. MAC phải gắn với dòng trước")
	})
	t.Run("đảo thứ tự bị lộ", func(t *testing.T) {
		log, head := sample()
		log[1], log[2] = log[2], log[1]
		log[1].Seq, log[2].Seq = 2, 3
		caught(t, log, head, "Đảo hai dòng")
	})
	t.Run("cắt đuôi bị lộ", func(t *testing.T) {
		log, head := sample()
		caught(t, log[:3], head, "Bỏ dòng cuối. Phần còn lại vẫn khớp chuỗi, phải so với head")
		caught(t, nil, head, "Xóa sạch log")
	})
}
