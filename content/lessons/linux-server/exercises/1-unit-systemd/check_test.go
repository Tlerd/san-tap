package exercise

import (
	"os"
	"slices"
	"strings"
	"testing"
)

// parse trả map "Mục.Khóa" -> mọi giá trị theo thứ tự. Gán rỗng xóa các giá trị trước, như systemd.
func parse(t *testing.T) map[string][]string {
	t.Helper()
	b, err := os.ReadFile("santap.service")
	if err != nil {
		t.Fatal(err)
	}
	out, section := map[string][]string{}, ""
	text := strings.ReplaceAll(strings.ReplaceAll(string(b), "\r\n", "\n"), "\\\n", " ")
	for _, line := range strings.Split(text, "\n") {
		line = strings.TrimSpace(line)
		if line == "" || line[0] == '#' || line[0] == ';' {
			continue
		}
		if line[0] == '[' {
			section = strings.Trim(line, "[]")
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key := section + "." + strings.TrimSpace(k)
		if v = strings.TrimSpace(v); v == "" {
			delete(out, key)
			continue
		}
		out[key] = append(out[key], v)
	}
	return out
}

func last(u map[string][]string, key string) string {
	if v := u[key]; len(v) > 0 {
		return v[len(v)-1]
	}
	return ""
}

func words(u map[string][]string, key string) []string {
	return strings.Fields(strings.Join(u[key], " "))
}

func TestUnit(t *testing.T) {
	u := parse(t)
	t.Run("đợi mạng rồi mới chạy", func(t *testing.T) {
		a := words(u, "Unit.After")
		if !slices.Contains(a, "network.target") && !slices.Contains(a, "network-online.target") {
			t.Error("[Unit] cần After=network.target")
		}
	})
	t.Run("không chạy bằng root", func(t *testing.T) {
		user := last(u, "Service.User")
		dynamic := slices.Contains([]string{"yes", "true", "1", "on"}, strings.ToLower(last(u, "Service.DynamicUser")))
		if user == "root" || user == "0" || (user == "" && !dynamic) {
			t.Error("Thiếu User= không phải root: dịch vụ hệ thống mặc định chạy bằng root")
		}
	})
	t.Run("ExecStart là đường dẫn tuyệt đối và không qua shell", func(t *testing.T) {
		cmds := u["Service.ExecStart"]
		if len(cmds) != 1 {
			t.Fatalf("Muốn đúng một ExecStart, có %d", len(cmds))
		}
		f := strings.Fields(cmds[0])
		if !strings.HasPrefix(f[0], "/") || strings.HasSuffix(f[0], "/sh") || strings.HasSuffix(f[0], "/bash") || strings.Contains(cmds[0], "nohup") || strings.HasSuffix(cmds[0], "&") {
			t.Errorf("ExecStart=%s: viết thẳng đường dẫn tuyệt đối tới app, systemd tự giữ nó chạy nền", cmds[0])
		}
	})
	t.Run("bí mật không nằm trong unit", func(t *testing.T) {
		for _, v := range u["Service.Environment"] {
			up := strings.ToUpper(v)
			for _, s := range []string{"PASSWORD", "SECRET", "TOKEN", "DATABASE_URL"} {
				if strings.Contains(up, s) {
					t.Errorf("Environment=%s: ai đọc được unit là đọc được bí mật. Dùng EnvironmentFile", v)
				}
			}
		}
		if f := strings.TrimPrefix(last(u, "Service.EnvironmentFile"), "-"); !strings.HasPrefix(f, "/") {
			t.Error("Cần EnvironmentFile= trỏ tới file bằng đường dẫn tuyệt đối")
		}
	})
	t.Run("tự chạy lại khi lỗi", func(t *testing.T) {
		if r := last(u, "Service.Restart"); r != "on-failure" && r != "always" && r != "on-abnormal" {
			t.Errorf("Restart=%q: app chết thì không ai chạy lại. Dùng on-failure", r)
		}
	})
	t.Run("không cho xin thêm quyền", func(t *testing.T) {
		if !slices.Contains([]string{"yes", "true", "1", "on"}, strings.ToLower(last(u, "Service.NoNewPrivileges"))) {
			t.Error("Thiếu NoNewPrivileges=true")
		}
	})
	t.Run("tự chạy khi máy khởi động", func(t *testing.T) {
		if !slices.Contains(words(u, "Install.WantedBy"), "multi-user.target") {
			t.Error("Thiếu [Install] với WantedBy=multi-user.target, nên systemctl enable không biết gắn vào đâu")
		}
	})
}
