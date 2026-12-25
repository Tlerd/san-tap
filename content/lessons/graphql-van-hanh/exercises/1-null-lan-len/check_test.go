package exercise

import (
	"encoding/json"
	"testing"
)

func booking(payNonNull bool, pay Field) Field {
	pay.Name, pay.NonNull = "payment", payNonNull
	return Field{NonNull: true, Fields: []Field{{Name: "id", NonNull: true, Value: 1}, pay}}
}

func query(listNonNull bool, items ...Field) []Field {
	return []Field{{Name: "myBookings", NonNull: listNonNull, Items: items}}
}

func check(t *testing.T, q []Field, wantData string, paths ...string) {
	t.Helper()
	data, errs := Execute(q)
	got, _ := json.Marshal(data)
	if string(got) != wantData {
		t.Errorf("data: muốn %s, nhận %s", wantData, got)
	}
	if len(errs) != len(paths) {
		t.Fatalf("muốn %d lỗi tại %v, nhận %v", len(paths), paths, errs)
	}
	for i, p := range paths {
		if errs[i].Path != p {
			t.Errorf("path lỗi: muốn %s, nhận %s", p, errs[i].Path)
		}
	}
}

func TestExecute(t *testing.T) {
	ok := Field{Value: "PAID"}
	t.Run("field nullable lỗi thì chỉ nó null", func(t *testing.T) {
		check(t, query(true, booking(false, Field{Err: "timeout"})), `{"myBookings":[{"id":1,"payment":null}]}`, "myBookings.0.payment")
	})
	t.Run("một đơn thiếu payment bắt buộc làm trắng cả màn hình", func(t *testing.T) {
		check(t, query(true, booking(true, ok), booking(true, Field{})), `null`, "myBookings.1.payment")
	})
	t.Run("null dừng ở danh sách được phép null", func(t *testing.T) {
		check(t, query(false, booking(true, Field{Err: "timeout"})), `{"myBookings":null}`, "myBookings.0.payment")
	})
	t.Run("phần tử nullable giữ cho danh sách còn sống", func(t *testing.T) {
		bad := booking(true, Field{Err: "timeout"})
		bad.NonNull = false
		check(t, query(true, bad, booking(true, ok)), `{"myBookings":[null,{"id":1,"payment":"PAID"}]}`, "myBookings.0.payment")
	})
	t.Run("null hợp lệ của field nullable không phải lỗi", func(t *testing.T) {
		check(t, query(true, booking(false, Field{})), `{"myBookings":[{"id":1,"payment":null}]}`)
	})
}
