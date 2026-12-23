package exercise

import (
	"errors"
	"sync"
	"testing"
	"time"
)

func view(db *DB) (status string, unsent, points int) {
	_ = db.Tx(func(tx *Tx) error {
		status, unsent, points = tx.Status(42), len(tx.Unsent()), tx.Points(7)
		return nil
	})
	return
}

func recorder(got *[]string) func(Msg) error {
	return func(m Msg) error { *got = append(*got, m.ID); return nil }
}

func within(t *testing.T, f func()) {
	t.Helper()
	done := make(chan struct{})
	go func() { f(); close(done) }()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Bị kẹt: đừng gọi publish hoặc db.Tx bên trong một db.Tx khác")
	}
}

func TestOutbox(t *testing.T) {
	t.Run("xác nhận tạo đúng một tin chờ gửi", func(t *testing.T) {
		db := NewDB()
		for range 2 {
			if err := Confirm(db, 42, 7); err != nil {
				t.Fatal(err)
			}
		}
		if status, unsent, _ := view(db); status != "confirmed" || unsent != 1 {
			t.Errorf("Xác nhận hai lần: muốn confirmed và 1 tin, nhận %q và %d tin", status, unsent)
		}
	})
	t.Run("ghi outbox hỏng thì đơn cũng không đổi", func(t *testing.T) {
		db := NewDB()
		db.Fail["outbox"] = true
		err := Confirm(db, 42, 7)
		if status, _, _ := view(db); !errors.Is(err, ErrCrash) || status == "confirmed" {
			t.Errorf("Muốn lỗi và đơn chưa đổi, nhận status %q, lỗi %v. Hai việc phải chung transaction", status, err)
		}
	})
	t.Run("relay gửi rồi không gửi lại", func(t *testing.T) {
		db := NewDB()
		_ = Confirm(db, 42, 7)
		var got []string
		within(t, func() { _ = Relay(db, recorder(&got)); _ = Relay(db, recorder(&got)) })
		if len(got) != 1 {
			t.Errorf("Muốn gửi đúng 1 lần, gửi %d lần", len(got))
		}
	})
	t.Run("publish lỗi thì tin vẫn chờ", func(t *testing.T) {
		db := NewDB()
		_ = Confirm(db, 42, 7)
		var err error
		within(t, func() { err = Relay(db, func(Msg) error { return ErrCrash }) })
		if _, unsent, _ := view(db); err == nil || unsent != 1 {
			t.Errorf("Muốn Relay trả lỗi và tin còn chờ, nhận lỗi %v, %d tin chờ. Đánh dấu sau khi gửi", err, unsent)
		}
	})
	t.Run("chết trước khi đánh dấu thì gửi lại cùng ID", func(t *testing.T) {
		db := NewDB()
		_ = Confirm(db, 42, 7)
		var got []string
		db.Fail["marksent"] = true
		within(t, func() { _ = Relay(db, recorder(&got)) })
		db.Fail["marksent"] = false
		within(t, func() { _ = Relay(db, recorder(&got)) })
		if len(got) != 2 || got[0] != got[1] {
			t.Errorf("Muốn gửi 2 lần cùng một ID, nhận %v", got)
		}
	})
	t.Run("message giao lại chỉ cộng một lần", func(t *testing.T) {
		db := NewDB()
		var wg sync.WaitGroup
		for range 20 {
			wg.Add(1)
			go func() { defer wg.Done(); _ = Consume(db, Msg{ID: "e1", Customer: 7}) }()
		}
		wg.Wait()
		_ = Consume(db, Msg{ID: "e2", Customer: 7})
		if _, _, points := view(db); points != 20 {
			t.Errorf("Hai sự kiện, một cái giao 20 lần: muốn 20 điểm, nhận %d", points)
		}
	})
	for _, op := range []string{"points", "inbox"} {
		t.Run("consumer hỏng lúc ghi "+op+" thì lần giao lại làm đúng", func(t *testing.T) {
			db := NewDB()
			db.Fail[op] = true
			if err := Consume(db, Msg{ID: "e1", Customer: 7}); err == nil {
				t.Error("Ghi hỏng thì phải trả lỗi để không ack")
			}
			db.Fail[op] = false
			_ = Consume(db, Msg{ID: "e1", Customer: 7})
			if _, _, points := view(db); points != 10 {
				t.Errorf("Muốn đúng 10 điểm, nhận %d. Inbox và điểm phải cùng commit", points)
			}
		})
	}
}
