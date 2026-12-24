package exercise

import (
	"bytes"
	"errors"
	"testing"
)

var errTimeout = errors.New("kho khóa timeout")

type mem struct {
	keys   map[string][]byte
	gone   map[string]bool
	broken map[string]bool
	puts   int
}

func newMem() *mem {
	return &mem{keys: map[string][]byte{}, gone: map[string]bool{}, broken: map[string]bool{}}
}

func (m *mem) Get(id string) ([]byte, error) {
	switch {
	case m.broken[id]:
		return nil, errTimeout
	case m.gone[id]:
		return nil, ErrForgotten
	case m.keys[id] == nil:
		return nil, ErrNoKey
	}
	return m.keys[id], nil
}

func (m *mem) Put(id string, key []byte) error {
	m.puts++
	m.keys[id] = bytes.Clone(key)
	return nil
}

func (m *mem) forget(id string) {
	delete(m.keys, id)
	m.gone[id] = true
}

func seal(t *testing.T, ks KeyStore, id, phone string) Event {
	t.Helper()
	b, err := Seal(ks, id, phone)
	if err != nil {
		t.Fatalf("Seal(%s): %v", id, err)
	}
	return Event{UserID: id, Sealed: b}
}

func TestVault(t *testing.T) {
	const phone = "0900000001"

	t.Run("bản mã không lộ số và mỗi lần một khác", func(t *testing.T) {
		m := newMem()
		a, b := seal(t, m, "u1", phone), seal(t, m, "u1", phone)
		if bytes.Contains(a.Sealed, []byte(phone)) {
			t.Error("Sự kiện vẫn chứa số điện thoại rõ chữ")
		}
		if bytes.Equal(a.Sealed, b.Sealed) {
			t.Error("Mã hóa hai lần ra giống hệt nhau: nonce phải ngẫu nhiên")
		}
		if m.puts != 1 || len(m.keys["u1"]) != 32 {
			t.Errorf("Muốn đúng một khóa 32 byte cho u1, nhận %d lần Put, khóa %d byte", m.puts, len(m.keys["u1"]))
		}
		got, err := Rebuild(m, []Event{a})
		if err != nil || got["u1"] != phone {
			t.Errorf("Rebuild: muốn %s, nhận %q (lỗi %v)", phone, got["u1"], err)
		}
	})

	t.Run("hủy khóa một người, người khác còn nguyên", func(t *testing.T) {
		m := newMem()
		events := []Event{seal(t, m, "u1", phone), seal(t, m, "u2", "0900000002")}
		if bytes.Equal(m.keys["u1"], m.keys["u2"]) {
			t.Error("Hai người dùng chung một khóa: không thể hủy riêng")
		}
		m.forget("u1")
		got, err := Rebuild(m, events)
		if err != nil || len(got) != 1 || got["u2"] != "0900000002" {
			t.Errorf("Muốn chỉ còn u2, nhận %v (lỗi %v)", got, err)
		}
	})

	t.Run("kho khóa lỗi thì không coi là đã xóa", func(t *testing.T) {
		m := newMem()
		events := []Event{seal(t, m, "u1", phone), seal(t, m, "u2", "0900000002")}
		m.broken["u1"] = true
		got, err := Rebuild(m, events)
		if !errors.Is(err, errTimeout) || got != nil {
			t.Errorf("Muốn lỗi timeout (bọc bằng %%w) và map nil, nhận %v, lỗi %v", got, err)
		}
		before := m.puts
		if _, err := Seal(m, "u1", phone); !errors.Is(err, errTimeout) || m.puts != before {
			t.Errorf("Seal khi kho lỗi: muốn trả lỗi và không ghi đè khóa, nhận lỗi %v, thêm %d lần Put", err, m.puts-before)
		}
	})

	t.Run("không tạo lại khóa cho người đã xóa", func(t *testing.T) {
		m := newMem()
		seal(t, m, "u1", phone)
		m.forget("u1")
		if _, err := Seal(m, "u1", phone); !errors.Is(err, ErrForgotten) || m.keys["u1"] != nil {
			t.Errorf("Muốn ErrForgotten và không có khóa mới, nhận lỗi %v", err)
		}
	})
}
