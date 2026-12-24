package exercise

import (
	"errors"
	"testing"
)

type row struct {
	Claim
	active bool
}

type names map[string]*row

func (n names) Reserve(c Claim) bool {
	if n[c.Slug] != nil {
		return false
	}
	n[c.Slug] = &row{Claim: c}
	return true
}

func (n names) Activate(slug, token string) bool {
	r := n[slug]
	if r == nil || r.Token != token {
		return false
	}
	r.active = true
	return true
}

func (n names) Release(slug, token string) {
	if r := n[slug]; r != nil && r.Token == token && !r.active {
		delete(n, slug)
	}
}

func (n names) Expired(before int64) (out []Claim) {
	for _, r := range n {
		if !r.active && r.At < before {
			out = append(out, r.Claim)
		}
	}
	return out
}

type venues struct {
	rows      map[int]string
	before    func() // chạy xen vào trước khi ghi
	err       error
	writeThen bool // ghi xong rồi mới báo lỗi
}

func (v *venues) Create(id int, slug string) error {
	if b := v.before; b != nil {
		v.before = nil
		b()
	}
	if v.err == nil || v.writeThen {
		v.rows[id] = slug
	}
	return v.err
}

func (v *venues) Exists(id int) bool { _, ok := v.rows[id]; return ok }
func (v *venues) Delete(id int)      { delete(v.rows, id) }

func setup() (names, *venues) { return names{}, &venues{rows: map[int]string{}} }

var (
	first  = Claim{Slug: "thong-nhat", Token: "a", VenueID: 1, At: 100}
	second = Claim{Slug: "thong-nhat", Token: "b", VenueID: 2, At: 2000}
)

func TestSlug(t *testing.T) {
	t.Run("đăng ký thành công thì tên active", func(t *testing.T) {
		n, v := setup()
		if err := Register(n, v, first); err != nil || n["thong-nhat"] == nil || !n["thong-nhat"].active || !v.Exists(1) {
			t.Errorf("Muốn nil, tên active, cụm 1 tồn tại. Nhận lỗi %v", err)
		}
	})

	t.Run("tên đã dùng thì không tạo cụm thứ hai", func(t *testing.T) {
		n, v := setup()
		_ = Register(n, v, first)
		if err := Register(n, v, second); !errors.Is(err, ErrTaken) || v.Exists(2) {
			t.Errorf("Muốn ErrTaken và không có cụm 2. Nhận %v, cụm 2 tồn tại: %v", err, v.Exists(2))
		}
	})

	t.Run("lỗi trước khi ghi thì chỗ được giữ tới hết hạn", func(t *testing.T) {
		n, v := setup()
		v.err = errors.New("shard lỗi")
		if err := Register(n, v, first); !errors.Is(err, v.err) || n["thong-nhat"] == nil {
			t.Fatalf("Muốn trả lỗi của Create và còn chỗ giữ, nhận %v", err)
		}
		Sweep(n, v, 150, 900)
		if n["thong-nhat"] == nil {
			t.Fatal("Chỗ giữ mới 50 giây, ttl 900: chưa được nhả")
		}
		Sweep(n, v, 1500, 900)
		if n["thong-nhat"] != nil {
			t.Error("Quá hạn và cụm không tồn tại: muốn nhả chỗ")
		}
	})

	t.Run("ghi xong nhưng báo lỗi thì job kích hoạt hộ", func(t *testing.T) {
		n, v := setup()
		v.err, v.writeThen = errors.New("timeout"), true
		_ = Register(n, v, first)
		Sweep(n, v, 1500, 900)
		if r := n["thong-nhat"]; r == nil || !r.active {
			t.Error("Cụm 1 đã tồn tại: muốn tên được kích hoạt, không bị nhả. Lỗi timeout không chứng minh là chưa ghi")
		}
	})

	t.Run("tạo quá chậm, tên đã sang người khác", func(t *testing.T) {
		n, v := setup()
		v.before = func() {
			Sweep(n, v, 1500, 900)
			_ = Register(n, v, second)
		}
		err := Register(n, v, first)
		if !errors.Is(err, ErrExpired) || v.Exists(1) {
			t.Errorf("Muốn ErrExpired và cụm 1 bị xóa. Nhận %v, cụm 1 tồn tại: %v. Đọc kết quả của Activate", err, v.Exists(1))
		}
		if r := n["thong-nhat"]; r == nil || r.Token != "b" || !r.active || !v.Exists(2) {
			t.Error("Tên phải thuộc lần đăng ký thứ hai, và cụm 2 còn nguyên")
		}
	})
}
