package exercise

import (
	"testing"
	"time"
)

const s = time.Second

func check(t *testing.T, cc, vary string, auth bool, want Policy, why string) {
	t.Helper()
	if got := Decide(cc, vary, auth); got != want {
		t.Errorf("Cache-Control %q, Vary %q, Authorization %v: muốn %+v, nhận %+v. %s", cc, vary, auth, want, got, why)
	}
}

func TestDecide(t *testing.T) {
	t.Run("file có hash được giữ một năm", func(t *testing.T) {
		check(t, "public, max-age=31536000, immutable", "", false, Policy{Store: true, TTL: 31536000 * s}, "")
		check(t, "Public,Max-Age=60", "Accept-Encoding", false, Policy{Store: true, TTL: 60 * s}, "Tên chỉ thị không phân biệt hoa thường")
	})

	t.Run("dữ liệu riêng không bao giờ được giữ", func(t *testing.T) {
		check(t, "private, max-age=30", "", false, Policy{}, "private cấm cache chung, dù có max-age")
		check(t, "max-age=30, no-store", "", false, Policy{}, "no-store cấm lưu")
		check(t, "public, max-age=30", "*", false, Policy{}, "Vary: * nghĩa là không request nào khớp")
		check(t, "", "", false, Policy{}, "Không có hạn thì bài này không lưu")
	})

	t.Run("request có Authorization cần được phép rõ ràng", func(t *testing.T) {
		check(t, "max-age=60", "", true, Policy{}, "Đây là cách một response đã đăng nhập bị phát cho người lạ")
		check(t, "public, max-age=60", "", true, Policy{Store: true, TTL: 60 * s}, "public cho phép")
		check(t, "max-age=60, must-revalidate", "", true, Policy{Store: true, TTL: 60 * s}, "must-revalidate cho phép")
		check(t, "s-maxage=60", "", true, Policy{Store: true, TTL: 60 * s}, "s-maxage cho phép")
	})

	t.Run("s-maxage thắng max-age ở cache chung", func(t *testing.T) {
		check(t, "max-age=0, s-maxage=300", "", false, Policy{Store: true, TTL: 300 * s}, "")
		check(t, "s-maxage=10, max-age=600", "", false, Policy{Store: true, TTL: 10 * s}, "Thứ tự viết không quan trọng")
	})

	t.Run("no-cache được lưu nhưng phải hỏi lại ngay", func(t *testing.T) {
		check(t, "no-cache, max-age=600, stale-while-revalidate=30", "", false, Policy{Store: true}, "no-cache khác no-store")
	})

	t.Run("bản cũ chỉ được dùng khi không có lệnh bắt hỏi lại", func(t *testing.T) {
		check(t, "max-age=60, stale-while-revalidate=30", "", false, Policy{Store: true, TTL: 60 * s, Stale: 30 * s}, "")
		check(t, "s-maxage=60, stale-while-revalidate=30", "", false, Policy{Store: true, TTL: 60 * s}, "s-maxage bắt cache chung hỏi lại")
		check(t, "max-age=60, must-revalidate, stale-while-revalidate=30", "", false, Policy{Store: true, TTL: 60 * s}, "must-revalidate cấm dùng bản cũ")
		check(t, "max-age=60, proxy-revalidate, stale-while-revalidate=30", "", false, Policy{Store: true, TTL: 60 * s}, "proxy-revalidate cấm cache chung dùng bản cũ")
	})
}
