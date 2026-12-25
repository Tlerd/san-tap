package exercise

import "testing"

func TestNext(t *testing.T) {
	cases := []struct {
		name, current string
		msgs          []string
		want, hint    string
	}{
		{"chỉ sửa lỗi", "1.4.2", []string{"fix: sai gio", "fix(price): lam tron"}, "1.4.3", "hai fix vẫn chỉ tăng một lần"},
		{"tính năng mới đặt PATCH về 0", "1.4.2", []string{"fix: a", "feat(booking): dat theo tuan", "fix: b"}, "1.5.0", "lấy mức cao nhất, không cộng từng commit"},
		{"MINOR qua 9 thành 10", "1.9.3", []string{"feat: x"}, "1.10.0", "đổi sang số rồi cộng, đừng xử lý từng ký tự"},
		{"dấu chấm than phá vỡ dù là refactor", "1.9.2", []string{"refactor!: doi ten field"}, "2.0.0", "! ngay trước dấu hai chấm là phá vỡ"},
		{"footer BREAKING CHANGE", "0.3.1", []string{"fix: doi dinh dang gio\n\nBREAKING CHANGE: startAt gio la UTC", "feat: y"}, "1.0.0", "đọc cả các dòng sau dòng đầu"},
		{"nhắc tới BREAKING CHANGE giữa câu thì không tính", "2.0.0", []string{"docs: huong dan\n\nGiai thich khi nao ghi BREAKING CHANGE: trong commit."}, "2.0.0", "footer phải đứng đầu dòng"},
		{"loại lạ và commit không theo quy ước", "3.1.4", []string{"chore: cap nhat", "feature: khong dung tien to", "sua lung tung"}, "3.1.4", "chỉ đúng feat và fix mới tăng"},
		{"không có commit", "3.1.4", nil, "3.1.4", "giữ nguyên"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := Next(c.current, c.msgs)
			if err != nil || got != c.want {
				t.Errorf("Next(%s, %q): muốn %s, nhận %q, lỗi %v. %s", c.current, c.msgs, c.want, got, err, c.hint)
			}
		})
	}
	t.Run("số phiên bản sai dạng thì báo lỗi", func(t *testing.T) {
		for _, bad := range []string{"", "1.2", "1.2.3.4", "v1.2.3", "1.x.0"} {
			if got, err := Next(bad, []string{"fix: a"}); err == nil {
				t.Errorf("Next(%q): muốn lỗi, nhận %q", bad, got)
			}
		}
	})
}
