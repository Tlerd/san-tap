package exercise

import (
	"maps"
	"testing"
	"time"
)

func rec(note string, deleted bool, minute int, v Vector) Record {
	return Record{Note: note, Deleted: deleted, V: v, UpdatedAt: time.Date(2026, 1, 2, 19, minute, 0, 0, time.UTC)}
}

func TestSync(t *testing.T) {
	t.Run("so sánh từng ô chứ không so tổng", func(t *testing.T) {
		cases := []struct {
			a, b Vector
			want Order
		}{
			{Vector{"san": 3, "tt": 1}, Vector{"san": 3, "tt": 2}, Before},
			{Vector{"san": 5}, Vector{"tt": 1}, Concurrent},
			{Vector{"san": 4, "tt": 1}, Vector{"san": 3, "tt": 2}, Concurrent},
			{Vector{"san": 1, "tt": 0}, Vector{"san": 1}, Equal},
			{Vector{"san": 1, "tt": 1}, Vector{"tt": 1}, After},
		}
		for _, c := range cases {
			if got := Compare(c.a, c.b); got != c.want {
				t.Errorf("Compare(%v, %v): muốn %d, nhận %d (Equal=0, Before=1, After=2, Concurrent=3)", c.a, c.b, c.want, got)
			}
		}
	})

	t.Run("bản đã thấy mình được lấy dù đồng hồ của nó chậm", func(t *testing.T) {
		got, human := Sync(rec("cũ", false, 30, Vector{"san": 1}), rec("mới", false, 5, Vector{"san": 1, "tt": 1}))
		if human || got.Note != "mới" {
			t.Errorf("remote đứng sau local: muốn ghi chú \"mới\", không cần người. Nhận %q, %v", got.Note, human)
		}
	})

	t.Run("hai sửa đồng thời không được đè nhau", func(t *testing.T) {
		got, human := Sync(rec("để lại 12 đôi giày", false, 1, Vector{"san": 1}), rec("", false, 50, Vector{"tt": 1}))
		if !human || got.Note != "để lại 12 đôi giày" {
			t.Errorf("Đồng thời và khác nội dung: muốn giữ local và needHuman. Nhận %q, %v", got.Note, human)
		}
	})

	t.Run("đồng thời mà giống nhau thì gộp vector, không sửa đầu vào", func(t *testing.T) {
		local := rec("x", false, 1, Vector{"san": 2, "tt": 1})
		got, human := Sync(local, rec("x", false, 2, Vector{"san": 1, "tt": 3}))
		if human || !maps.Equal(got.V, Vector{"san": 2, "tt": 3}) {
			t.Errorf("Muốn V = san 2, tt 3 và không cần người. Nhận %v, %v", got.V, human)
		}
		if !maps.Equal(local.V, Vector{"san": 2, "tt": 1}) {
			t.Errorf("Đầu vào bị sửa thành %v. Hãy sao chép map trước khi gộp", local.V)
		}
	})

	t.Run("bản cũ không làm dòng đã xóa sống lại", func(t *testing.T) {
		got, human := Sync(rec("", true, 1, Vector{"tt": 2}), rec("thuê vợt", false, 59, Vector{"tt": 1}))
		if human || !got.Deleted {
			t.Errorf("Tombstone đã thấy bản kia: muốn vẫn Deleted. Nhận %+v", got)
		}
	})

	t.Run("sửa và xóa đồng thời cần người quyết", func(t *testing.T) {
		got, human := Sync(rec("thuê 2 vợt", false, 1, Vector{"tt": 1, "san": 1}), rec("", true, 59, Vector{"tt": 2}))
		if !human || got.Deleted {
			t.Errorf("Muốn giữ local và needHuman, nhận %+v, %v", got, human)
		}
	})
}
