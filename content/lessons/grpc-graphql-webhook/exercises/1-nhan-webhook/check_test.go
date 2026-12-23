package exercise

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"strconv"
	"testing"
	"time"
)

var clock = time.Unix(1_800_000_000, 0)
var key = []byte("whsec-test")

const body = `{"booking":42,"status":"paid"}`

func sign(secret []byte, id, ts, b string) string {
	m := hmac.New(sha256.New, secret)
	fmt.Fprintf(m, "%s.%s.%s", id, ts, b)
	return "v1," + base64.StdEncoding.EncodeToString(m.Sum(nil))
}

func at(offset time.Duration) string { return strconv.FormatInt(clock.Add(offset).Unix(), 10) }

func setup(fail *bool) (*Receiver, *int) {
	calls := 0
	r := NewReceiver(key, func() time.Time { return clock }, func([]byte) error {
		calls++
		if fail != nil && *fail {
			return errors.New("database lỗi")
		}
		return nil
	})
	return r, &calls
}

func send(r *Receiver, id string, offset time.Duration) int {
	ts := at(offset)
	return r.Handle(id, ts, sign(key, id, ts, body), []byte(body))
}

func TestReceiver(t *testing.T) {
	t.Run("request đúng được xử lý", func(t *testing.T) {
		r, calls := setup(nil)
		if got := send(r, "evt1", -time.Minute); got != 200 || *calls != 1 {
			t.Errorf("Muốn 200 và xử lý 1 lần, nhận %d, %d lần", got, *calls)
		}
	})
	t.Run("giả mạo hoặc sửa nội dung bị 401", func(t *testing.T) {
		r, calls := setup(nil)
		ts := at(0)
		tries := map[string]int{
			"ký bằng khóa khác": r.Handle("a", ts, sign([]byte("khac"), "a", ts, body), []byte(body)),
			"body bị sửa":       r.Handle("a", ts, sign(key, "a", ts, body), []byte(`{"booking":43,"status":"paid"}`)),
			"ID bị đổi":         r.Handle("b", ts, sign(key, "a", ts, body), []byte(body)),
			"timestamp bị đổi":  r.Handle("a", at(time.Second), sign(key, "a", ts, body), []byte(body)),
			"không có chữ ký":   r.Handle("a", ts, "", []byte(body)),
		}
		for name, got := range tries {
			if got != 401 {
				t.Errorf("Trường hợp %s: muốn 401, nhận %d", name, got)
			}
		}
		if *calls != 0 {
			t.Errorf("Không được xử lý request giả, đã gọi %d lần", *calls)
		}
		if got := send(r, "a", 0); got != 200 || *calls != 1 {
			t.Errorf("Request giả đã chiếm mất ID: request thật nhận %d, xử lý %d lần", got, *calls)
		}
	})
	t.Run("request cũ hoặc từ tương lai bị 401", func(t *testing.T) {
		r, calls := setup(nil)
		for _, off := range []time.Duration{-6 * time.Minute, 6 * time.Minute} {
			if got := send(r, "evt", off); got != 401 || *calls != 0 {
				t.Errorf("Lệch %v: muốn 401 và không xử lý, nhận %d, %d lần", off, got, *calls)
			}
		}
	})
	t.Run("một trong nhiều chữ ký đúng là đủ", func(t *testing.T) {
		r, _ := setup(nil)
		ts := at(0)
		header := sign([]byte("khoa-cu"), "k", ts, body) + " " + sign(key, "k", ts, body)
		if got := r.Handle("k", ts, header, []byte(body)); got != 200 {
			t.Errorf("Lúc đổi khóa header có hai chữ ký: muốn 200, nhận %d", got)
		}
	})
	t.Run("gửi lặp chỉ xử lý một lần", func(t *testing.T) {
		r, calls := setup(nil)
		send(r, "evt2", -time.Minute)
		if got := send(r, "evt2", 0); got != 200 || *calls != 1 {
			t.Errorf("Lần gửi lại muốn 200 và không xử lý thêm, nhận %d, tổng %d lần", got, *calls)
		}
	})
	t.Run("xử lý lỗi thì lần gửi lại phải được làm", func(t *testing.T) {
		fail := true
		r, calls := setup(&fail)
		if got := send(r, "evt3", 0); got != 500 {
			t.Fatalf("process lỗi: muốn 500, nhận %d", got)
		}
		fail = false
		if got := send(r, "evt3", 0); got != 200 || *calls != 2 {
			t.Errorf("Lần gửi lại muốn được xử lý, nhận %d, tổng %d lần. Đừng đánh dấu ID trước khi xong", got, *calls)
		}
	})
	t.Run("hai lần gửi chồng nhau chỉ xử lý một lần", func(t *testing.T) {
		var r *Receiver
		calls, second := 0, 0
		r = NewReceiver(key, func() time.Time { return clock }, func([]byte) error {
			calls++
			if calls == 1 {
				second = send(r, "evt4", 0) // bản sao tới khi bản đầu chưa xong
			}
			return nil
		})
		done := make(chan int, 1)
		go func() { done <- send(r, "evt4", 0) }()
		select {
		case first := <-done:
			if first != 200 || second != 409 || calls != 1 {
				t.Errorf("Muốn bản đầu 200, bản sao 409, xử lý 1 lần. Nhận %d, %d, %d lần", first, second, calls)
			}
		case <-time.After(time.Second):
			t.Error("Bị kẹt: đừng giữ mutex trong lúc chạy process")
		}
	})
}
