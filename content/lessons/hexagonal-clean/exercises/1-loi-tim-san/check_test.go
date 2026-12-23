package exercise

import (
	"errors"
	"testing"
)

type fakeIndex struct {
	courts []Court
	err    error
}

func (f fakeIndex) ByName(string) ([]Court, error) { return f.courts, f.err }

var raw = fakeIndex{courts: []Court{
	{"Đông", 4.1, true},
	{"Mái sửa", 5.0, false},
	{"Nam", 4.8, true},
	{"Cát", 4.5, true},
	{"Bắc", 4.5, true},
	{"Tây", 3.9, true},
}}

func TestSearch(t *testing.T) {
	t.Run("lõi lọc, xếp và cắt còn 3", func(t *testing.T) {
		got, err := SearchCourts(raw, "a")
		if err != nil {
			t.Fatalf("Không mong lỗi: %v", err)
		}
		var names []string
		for _, c := range got {
			names = append(names, c.Name)
		}
		if len(names) != 3 || names[0] != "Nam" || names[1] != "Bắc" || names[2] != "Cát" {
			t.Errorf("Muốn [Nam Bắc Cát] (sân đóng bị loại, cùng 4.5 thì theo tên), nhận %v", names)
		}
	})

	t.Run("chatbot dùng đúng luật của lõi", func(t *testing.T) {
		if got := BotReply(raw, "a"); got != "Nam, Bắc, Cát" {
			t.Errorf("Muốn %q, nhận %q. BotReply phải đi qua SearchCourts", "Nam, Bắc, Cát", got)
		}
	})

	t.Run("không còn sân nào mở", func(t *testing.T) {
		closed := fakeIndex{courts: []Court{{"Mái sửa", 5.0, false}}}
		if got := BotReply(closed, "a"); got != "Không có sân phù hợp" {
			t.Errorf("Muốn %q, nhận %q", "Không có sân phù hợp", got)
		}
	})

	t.Run("lỗi của port không biến thành danh sách rỗng", func(t *testing.T) {
		down := fakeIndex{err: errors.New("mất kết nối")}
		if _, err := SearchCourts(down, "a"); !errors.Is(err, down.err) {
			t.Errorf("Muốn lỗi của port, nhận %v", err)
		}
		if got := BotReply(down, "a"); got != "Hệ thống đang bận" {
			t.Errorf("Muốn %q, nhận %q", "Hệ thống đang bận", got)
		}
	})
}
