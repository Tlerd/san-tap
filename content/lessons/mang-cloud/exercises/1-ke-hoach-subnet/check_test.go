package exercise

import "testing"

func next(t *testing.T, used []string, bits int, want string) {
	t.Helper()
	got, err := Next("10.0.0.0/16", used, bits)
	if err != nil || got != want {
		t.Errorf("Next(/%d) khi đã dùng %v: muốn %s, nhận %q (%v)", bits, used, want, got, err)
	}
}

func TestSubnet(t *testing.T) {
	t.Run("đếm địa chỉ theo từng cloud", func(t *testing.T) {
		for _, c := range []struct {
			prefix, cloud string
			want          int
		}{{"10.0.0.0/24", "aws", 251}, {"10.0.0.0/24", "azure", 251}, {"10.0.0.0/24", "gcp", 252}, {"10.0.0.0/28", "aws", 11}, {"10.0.0.0/29", "gcp", 4}} {
			got, err := Usable(c.prefix, c.cloud)
			if err != nil || got != c.want {
				t.Errorf("Usable(%s, %s) muốn %d, nhận %d (%v)", c.prefix, c.cloud, c.want, got, err)
			}
		}
	})
	t.Run("đầu vào sai thì lỗi", func(t *testing.T) {
		for _, c := range [][2]string{{"10.0.0.0/29", "aws"}, {"10.0.0.0/30", "gcp"}, {"10.0.0.0/24", "khac"}, {"mười", "aws"}} {
			if got, err := Usable(c[0], c[1]); err == nil {
				t.Errorf("Usable(%s, %s) phải lỗi, nhận %d", c[0], c[1], got)
			}
		}
	})
	t.Run("khối đầu tiên còn trống", func(t *testing.T) {
		next(t, nil, 20, "10.0.0.0/20")
		next(t, []string{"10.0.0.0/20", "10.0.32.0/20"}, 20, "10.0.16.0/20")
	})
	t.Run("khác cỡ vẫn không chồng", func(t *testing.T) {
		next(t, []string{"10.0.0.0/24"}, 20, "10.0.16.0/20")
		next(t, []string{"10.0.0.0/20"}, 24, "10.0.16.0/24")
		next(t, []string{"10.0.0.0/24", "10.0.1.128/25"}, 25, "10.0.1.0/25")
	})
	t.Run("hết chỗ hoặc xin quá lớn", func(t *testing.T) {
		if got, err := Next("10.0.0.0/24", []string{"10.0.0.0/25", "10.0.0.128/25"}, 26); err == nil {
			t.Errorf("VPC đầy phải lỗi, nhận %q", got)
		}
		if got, err := Next("10.0.0.0/24", nil, 20); err == nil {
			t.Errorf("Xin /20 trong VPC /24 phải lỗi, nhận %q", got)
		}
	})
}
