package exercise

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
)

func TestSearch(t *testing.T) {
	t.Run("chuỗi người dùng không nằm trong câu SQL", func(t *testing.T) {
		q := "x' OR '1'='1"
		sql, args, err := SearchQuery(q, "price", "asc")
		if err != nil {
			t.Fatalf("Tên có dấu nháy vẫn hợp lệ, muốn nil, nhận %v", err)
		}
		if strings.Contains(sql, "OR '1'") || strings.Count(sql, "?") != 1 {
			t.Errorf("Muốn đúng một tham số ? và không dán dữ liệu vào SQL, nhận %q", sql)
		}
		if len(args) != 1 || args[0] != "%"+q+"%" {
			t.Errorf("Tham số muốn %q, nhận %v", "%"+q+"%", args)
		}
	})
	t.Run("phần trăm và gạch dưới được tìm đúng nghĩa đen", func(t *testing.T) {
		sql, args, err := SearchQuery(`50%_a\b`, "name", "desc")
		if err != nil || len(args) != 1 {
			t.Fatalf("Muốn một tham số, nhận %v, %v", args, err)
		}
		if want := `%50\%\_a\\b%`; args[0] != want {
			t.Errorf("Muốn tham số %s, nhận %v. Nhớ thoát cả dấu gạch chéo ngược.", want, args[0])
		}
		up := strings.ToUpper(strings.TrimSpace(sql))
		if !strings.Contains(up, `ESCAPE '\'`) || !strings.HasSuffix(up, "ORDER BY NAME DESC") {
			t.Errorf("Muốn có ESCAPE và kết thúc bằng ORDER BY name DESC, nhận %q", sql)
		}
	})
	t.Run("cột và chiều lạ bị từ chối", func(t *testing.T) {
		for _, c := range [][2]string{{"price; DROP TABLE court", "asc"}, {"owner_phone", "asc"}, {"price", "asc, name"}, {"", ""}} {
			if _, _, err := SearchQuery("a", c[0], c[1]); !errors.Is(err, ErrInput) {
				t.Errorf("sort=%q dir=%q: muốn ErrInput, nhận %v", c[0], c[1], err)
			}
		}
	})
}

func TestThumb(t *testing.T) {
	ctx := context.Background()
	t.Run("mỗi tham số đi riêng và không qua shell", func(t *testing.T) {
		cmd, err := ThumbCmd(ctx, "800", "san-3.jpg", "san-3.small.jpg")
		if err != nil {
			t.Fatalf("Đầu vào đúng, muốn nil, nhận %v", err)
		}
		want := []string{"thumbtool", "--width", "800", "--", "san-3.jpg", "san-3.small.jpg"}
		if !slices.Equal(cmd.Args, want) {
			t.Errorf("Muốn %q, nhận %q", want, cmd.Args)
		}
	})
	t.Run("tên giống tùy chọn hoặc có ký tự lạ bị từ chối", func(t *testing.T) {
		for _, bad := range []string{"--output=x.jpg", "-a.png", "a.jpg; echo b.jpg", "../a.jpg", "a.sh", "", "a.jpg\nb.jpg"} {
			if _, err := ThumbCmd(ctx, "800", bad, "b.jpg"); !errors.Is(err, ErrInput) {
				t.Errorf("src=%q: muốn ErrInput, nhận %v", bad, err)
			}
			if _, err := ThumbCmd(ctx, "800", "a.jpg", bad); !errors.Is(err, ErrInput) {
				t.Errorf("dst=%q: muốn ErrInput, nhận %v", bad, err)
			}
		}
	})
	t.Run("chiều rộng ngoài khoảng bị từ chối", func(t *testing.T) {
		for _, w := range []string{"0", "2001", "-5", "800px", "1 -x", ""} {
			if _, err := ThumbCmd(ctx, w, "a.jpg", "b.jpg"); !errors.Is(err, ErrInput) {
				t.Errorf("width=%q: muốn ErrInput, nhận %v", w, err)
			}
		}
	})
}
