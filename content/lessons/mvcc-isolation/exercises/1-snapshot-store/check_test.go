package exercise

import (
	"errors"
	"runtime"
	"sync"
	"testing"
)

func seed(t *testing.T, db *DB, key string, v int) {
	t.Helper()
	tx := db.Begin()
	tx.Set(key, v)
	if err := tx.Commit(); err != nil {
		t.Fatalf("Ghi dữ liệu ban đầu phải được, nhận: %v", err)
	}
}

func get(tx *Tx, key string) int {
	v, _ := tx.Get(key)
	return v
}

func TestStore(t *testing.T) {
	t.Run("chưa commit thì chỉ mình mình thấy", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "slots", 5)
		a, b := db.Begin(), db.Begin()
		a.Set("slots", 4)
		if v := get(a, "slots"); v != 4 {
			t.Errorf("A phải thấy giá trị mình vừa ghi là 4, nhận %d", v)
		}
		if v := get(b, "slots"); v != 5 {
			t.Errorf("Dirty read: B thấy %d khi A chưa commit, muốn 5", v)
		}
	})

	t.Run("đọc lại vẫn thấy bản cũ dù người khác đã commit", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "slots", 5)
		a := db.Begin()
		seed(t, db, "slots", 4)
		if v := get(a, "slots"); v != 5 {
			t.Errorf("Snapshot chụp lúc Begin: A muốn thấy 5, nhận %d", v)
		}
		if v := get(db.Begin(), "slots"); v != 4 {
			t.Errorf("Transaction mở sau commit muốn thấy 4, nhận %d", v)
		}
	})

	t.Run("người mở trước nhưng commit sau snapshot vẫn vô hình", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "price", 99)
		writer := db.Begin()
		reader := db.Begin()
		writer.Set("price", 149)
		if err := writer.Commit(); err != nil {
			t.Fatalf("writer commit phải được, nhận %v", err)
		}
		if v := get(reader, "price"); v != 99 {
			t.Errorf("Điều quyết định là lúc commit, không phải lúc mở. Muốn 99, nhận %d", v)
		}
	})

	t.Run("key tạo sau snapshot không hiện ra", func(t *testing.T) {
		db := NewDB()
		a := db.Begin()
		seed(t, db, "new", 1)
		if _, ok := a.Get("new"); ok {
			t.Error("Phantom: A thấy một key được tạo sau khi A bắt đầu")
		}
	})

	t.Run("lost update bị chặn và không ghi dở", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "slots", 5)
		a, b := db.Begin(), db.Begin()
		a.Set("slots", get(a, "slots")-1)
		b.Set("slots", get(b, "slots")-1)
		b.Set("note", 7)
		if err := a.Commit(); err != nil {
			t.Fatalf("Người commit trước phải được, nhận %v", err)
		}
		if err := b.Commit(); !errors.Is(err, ErrConflict) {
			t.Fatalf("Người commit sau ghi đè dòng đã đổi: muốn ErrConflict, nhận %v", err)
		}
		c := db.Begin()
		if _, ok := c.Get("note"); ok || get(c, "slots") != 4 {
			t.Errorf("Transaction bị hủy không được ghi gì: slots=%d, note có=%v", get(c, "slots"), ok)
		}
	})

	t.Run("ghi hai key khác nhau thì cả hai commit được", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "lan", 1)
		seed(t, db, "minh", 1)
		a, b := db.Begin(), db.Begin()
		a.Set("lan", 0)
		b.Set("minh", 0)
		if a.Commit() != nil || b.Commit() != nil {
			t.Error("Repeatable Read không báo xung đột khi hai bên ghi hai key khác nhau (đó là write skew)")
		}
	})

	t.Run("Update chạy lại fn khi có xung đột", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "n", 10)
		calls := 0
		err := db.Update(func(tx *Tx) error {
			calls++
			v := get(tx, "n")
			if calls == 1 {
				seed(t, db, "n", 20)
			}
			tx.Set("n", v+1)
			return nil
		})
		if err != nil || calls != 2 || get(db.Begin(), "n") != 21 {
			t.Errorf("Muốn chạy 2 lần và n=21, nhận %d lần, n=%d, err=%v", calls, get(db.Begin(), "n"), err)
		}
	})

	t.Run("lỗi nghiệp vụ không chạy lại và không ghi", func(t *testing.T) {
		db := NewDB()
		full := errors.New("hết chỗ")
		calls := 0
		err := db.Update(func(tx *Tx) error {
			calls++
			tx.Set("n", 1)
			return full
		})
		if _, ok := db.Begin().Get("n"); !errors.Is(err, full) || calls != 1 || ok {
			t.Errorf("Muốn trả đúng lỗi sau 1 lần và không ghi, nhận err=%v, %d lần, đã ghi=%v", err, calls, ok)
		}
	})

	t.Run("cộng đồng thời không mất lượt nào", func(t *testing.T) {
		db := NewDB()
		seed(t, db, "n", 0)
		var wg sync.WaitGroup
		for range 8 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for range 25 {
					_ = db.Update(func(tx *Tx) error {
						v := get(tx, "n")
						runtime.Gosched()
						tx.Set("n", v+1)
						return nil
					})
				}
			}()
		}
		wg.Wait()
		if v := get(db.Begin(), "n"); v != 200 {
			t.Errorf("8 goroutine cộng 25 lần: muốn 200, nhận %d", v)
		}
	})
}
