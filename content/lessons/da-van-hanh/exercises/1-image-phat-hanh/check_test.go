package exercise

import (
	"encoding/json"
	"os"
	"regexp"
	"strings"
	"testing"
)

type inst struct{ op, args string }

func TestImage(t *testing.T) {
	b, err := os.ReadFile("Dockerfile")
	if err != nil {
		t.Fatal(err)
	}
	src := regexp.MustCompile(`(?m)^\s*#.*$`).ReplaceAllString(strings.ReplaceAll(string(b), "\r\n", "\n"), "")
	src = regexp.MustCompile(`\\[ \t]*\n`).ReplaceAllString(src, " ")
	var stages [][]inst
	for _, line := range strings.Split(src, "\n") {
		f := strings.Fields(line)
		if len(f) == 0 {
			continue
		}
		op := strings.ToUpper(f[0])
		if op == "FROM" {
			stages = append(stages, nil)
		}
		if len(stages) > 0 {
			stages[len(stages)-1] = append(stages[len(stages)-1], inst{op, strings.Join(f[1:], " ")})
		}
	}
	if len(stages) == 0 {
		t.Fatal("không thấy lệnh FROM")
	}
	last := stages[len(stages)-1]
	index := func(list []inst, match func(inst) bool) int {
		for i, in := range list {
			if match(in) {
				return i
			}
		}
		return -1
	}
	var build []inst
	for _, s := range stages[:len(stages)-1] {
		build = append(build, s...)
	}

	t.Run("nhiều stage, image nền có phiên bản", func(t *testing.T) {
		if len(stages) < 2 {
			t.Error("cần ít nhất hai stage, để bộ công cụ Go không đi theo lên production")
		}
		for _, s := range stages {
			img := strings.Fields(s[0].args)[0]
			if img != "scratch" && !strings.Contains(img, "distroless") && (!strings.Contains(img, ":") || strings.HasSuffix(img, ":latest")) {
				t.Errorf("image %q không có phiên bản rõ ràng", img)
			}
		}
		if base := strings.Fields(last[0].args)[0]; base != "scratch" && !strings.Contains(base, "distroless") {
			t.Errorf("stage cuối dùng %q, muốn distroless hoặc scratch", base)
		}
	})
	t.Run("cache thư viện", func(t *testing.T) {
		dl := index(build, func(i inst) bool { return i.op == "RUN" && strings.Contains(i.args, "go mod download") })
		all := index(build, func(i inst) bool { return i.op == "COPY" && strings.HasPrefix(i.args, ". ") })
		mod := index(build, func(i inst) bool { return i.op == "COPY" && strings.Contains(i.args, "go.mod") })
		if dl < 0 || mod < 0 || mod > dl || (all >= 0 && all < dl) {
			t.Error("thứ tự cần là: COPY go.mod go.sum, go mod download, rồi mới COPY . .")
		}
	})
	t.Run("hai binary tĩnh vào stage cuối", func(t *testing.T) {
		text := ""
		for _, i := range build {
			text += i.op + " " + i.args + "\n"
		}
		if !strings.Contains(text, "CGO_ENABLED=0") || !strings.Contains(text, "./cmd/api") || !strings.Contains(text, "./cmd/migrate") {
			t.Error("cần build ./cmd/api và ./cmd/migrate với CGO_ENABLED=0")
		}
		copied := ""
		for _, i := range last {
			if i.op == "COPY" {
				if !strings.Contains(i.args, "--from=") {
					t.Errorf("stage cuối chỉ lấy từ stage build, thấy COPY %s", i.args)
				}
				copied += i.args + "\n"
			}
		}
		dirCopy := regexp.MustCompile(`--from=\S+\s+/out/?\s`).MatchString(copied)
		if !dirCopy && (!strings.Contains(copied, "api") || !strings.Contains(copied, "migrate")) {
			t.Error("stage cuối phải nhận cả api và migrate")
		}
	})
	t.Run("user thường và khởi động đúng", func(t *testing.T) {
		u := index(last, func(i inst) bool { return i.op == "USER" })
		nonroot := strings.Contains(last[0].args, "nonroot")
		if u >= 0 {
			name := strings.Split(last[u].args, ":")[0]
			nonroot = name != "root" && name != "0"
		}
		if !nonroot {
			t.Error("stage cuối đang chạy bằng root, thêm USER 65532")
		}
		start := ""
		for _, i := range last {
			if i.op == "ENTRYPOINT" || i.op == "CMD" {
				var argv []string
				if json.Unmarshal([]byte(i.args), &argv) != nil {
					t.Errorf("%s %s: viết dạng mảng JSON để app là process chính và nhận SIGTERM", i.op, i.args)
				}
				start += i.args
			}
		}
		if !strings.Contains(start, "api") || strings.Contains(start, "migrate") {
			t.Error("lệnh khởi động chỉ chạy api. Migration là một lần chạy riêng")
		}
	})
	t.Run("truy được về commit", func(t *testing.T) {
		arg := index(last, func(i inst) bool { return i.op == "ARG" && strings.HasPrefix(i.args, "REVISION") })
		label := index(last, func(i inst) bool {
			return i.op == "LABEL" && strings.Contains(i.args, "org.opencontainers.image.revision") && strings.Contains(i.args, "REVISION")
		})
		if arg < 0 || label < arg {
			t.Fatal("stage cuối cần ARG REVISION rồi LABEL org.opencontainers.image.revision=$REVISION")
		}
		for _, i := range last[arg:] {
			if i.op == "COPY" {
				t.Error("COPY nằm sau ARG REVISION: mỗi commit sẽ phá cache của nó. Đặt ARG và LABEL sau các COPY")
			}
		}
	})
}
