package exercise

import (
	"net/http"
	"net/http/httptest"
)

// Secret là ghi chú chỉ chủ đơn số 1 được thấy.
const Secret = "GHI-CHU-CUA-AN"

// CheckOrderAccess bản đầu: chỉ thử khách lạ và chỉ nhìn mã trạng thái.
func CheckOrderAccess(h http.Handler) []string {
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/orders/1", nil))
	if rec.Code == http.StatusOK {
		return []string{"an-danh"}
	}
	return nil
}
