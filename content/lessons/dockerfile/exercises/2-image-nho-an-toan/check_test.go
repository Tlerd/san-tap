package exercise

import (
	"encoding/json"
	"os"
	"regexp"
	"strings"
	"testing"
)

func TestDockerfile(t *testing.T) {
	s := parse(t)
	first, last := s[0], s[len(s)-1]
	two := len(s) >= 2
	t.Run("có stage build riêng và stage chạy tối giản", func(t *testing.T) {
		if !two {
			t.Fatal("Mới có một FROM, nên cả bộ công cụ Go nằm trong image. Thêm FROM thứ hai cho stage chạy.")
		}
		if first.name == "" {
			t.Error("Đặt tên stage build: FROM golang:1.27 AS build.")
		}
		if !strings.HasPrefix(last.base, "gcr.io/distroless/static") {
			t.Errorf("Stage chạy dùng %s. Đề yêu cầu gcr.io/distroless/static-debian13.", last.base)
		}
	})
	t.Run("cache còn nguyên", func(t *testing.T) { checkOrder(t, first) })
	t.Run("binary tĩnh", func(t *testing.T) {
		static := first.find("ENV", has("CGO_ENABLED=0")) >= 0 ||
			first.find("RUN", func(a string) bool { return strings.Contains(a, "CGO_ENABLED=0") && strings.Contains(a, "go build") }) >= 0
		if !static {
			t.Error("Thiếu CGO_ENABLED=0. Binary có thể cần thư viện C mà image static không có, và container báo lỗi ngay khi bật.")
		}
	})
	t.Run("stage chạy chỉ nhận binary", func(t *testing.T) {
		if !two {
			t.Fatal("Chưa có stage chạy.")
		}
		from := last.find("COPY", func(a string) bool { return strings.HasPrefix(a, "--from="+first.name+" ") || strings.HasPrefix(a, "--from=0 ") })
		if from < 0 {
			t.Error("Stage chạy phải lấy binary bằng COPY --from=build.")
		}
		for _, in := range last.steps {
			if in.cmd == "COPY" && !strings.HasPrefix(in.arg, "--from=") {
				t.Errorf("Dòng %d: stage chạy chép thẳng từ thư mục build. Mã nguồn không cần lúc chạy.", in.n)
			}
			if in.cmd == "COPY" && strings.Contains(in.arg, " /src ") {
				t.Errorf("Dòng %d: đang chép cả thư mục mã nguồn. Chỉ chép binary.", in.n)
			}
			if in.cmd == "RUN" {
				t.Errorf("Dòng %d: distroless không có shell nên RUN sẽ lỗi.", in.n)
			}
		}
	})
	t.Run("không chạy bằng root", func(t *testing.T) {
		user := ""
		for _, in := range last.steps {
			if in.cmd == "USER" {
				user = strings.Split(in.arg, ":")[0]
			}
		}
		if user != "65532" {
			t.Errorf("Stage cuối cần USER 65532, nhận %q. USER ở stage build không theo sang stage chạy.", user)
		}
	})
	t.Run("không có bí mật trong image", func(t *testing.T) {
		secret := regexp.MustCompile(`(?i)(password|passwd|secret|token|database_url|api_key)\s*[= ]`)
		for _, st := range s {
			for _, in := range st.steps {
				if (in.cmd == "ENV" || in.cmd == "ARG") && secret.MatchString(in.arg+" ") {
					t.Errorf("Dòng %d: %s chứa bí mật và còn lại trong image. Xóa dòng này và cấp biến lúc chạy.", in.n, in.cmd)
				}
				if (in.cmd == "COPY" || in.cmd == "ADD") && strings.Contains(in.arg, ".env") {
					t.Errorf("Dòng %d: chép file .env vào image là lộ bí mật.", in.n)
				}
			}
		}
	})
	t.Run("khai báo cổng và nhận tín hiệu", func(t *testing.T) {
		if last.find("EXPOSE", has("8080")) < 0 {
			t.Error("Thiếu EXPOSE 8080 ở stage cuối.")
		}
		i := last.find("ENTRYPOINT", nil)
		if i < 0 {
			i = last.find("CMD", nil)
		}
		if i < 0 || !execForm(last.steps[i].arg) {
			t.Error("ENTRYPOINT phải ở dạng exec, ví dụ [\"/server\"]. Distroless không có /bin/sh cho shell form.")
		}
	})
}

// ---- Bộ đọc Dockerfile: ghép dòng nối, bỏ comment, chia theo stage ----

type instr struct {
	n        int
	cmd, arg string
}

type stage struct {
	from  instr
	base  string
	name  string
	steps []instr
}

func parse(t *testing.T) []stage {
	t.Helper()
	b, err := os.ReadFile("Dockerfile")
	if err != nil {
		t.Fatal(err)
	}
	var all []instr
	buf, start := "", 0
	for i, line := range strings.Split(strings.ReplaceAll(string(b), "\r\n", "\n"), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		if buf == "" {
			start = i + 1
		}
		if strings.HasSuffix(line, "\\") {
			buf += strings.TrimSuffix(line, "\\") + " "
			continue
		}
		fields := strings.Fields(buf + line)
		buf = ""
		all = append(all, instr{start, strings.ToUpper(fields[0]), strings.Join(fields[1:], " ")})
	}
	var stages []stage
	for _, in := range all {
		if in.cmd == "FROM" {
			s := stage{from: in}
			var words []string
			for _, w := range strings.Fields(in.arg) {
				if !strings.HasPrefix(w, "--") {
					words = append(words, w)
				}
			}
			if len(words) > 0 {
				s.base = words[0]
			}
			if len(words) == 3 && strings.EqualFold(words[1], "AS") {
				s.name = words[2]
			}
			stages = append(stages, s)
			continue
		}
		if len(stages) == 0 {
			if in.cmd == "ARG" {
				continue
			}
			t.Fatalf("Dòng %d: trước FROM chỉ được có ARG, nhận %s", in.n, in.cmd)
		}
		stages[len(stages)-1].steps = append(stages[len(stages)-1].steps, in)
	}
	if len(stages) == 0 {
		t.Fatal("Chưa có dòng FROM nào. Dockerfile bắt đầu bằng FROM <image>.")
	}
	return stages
}

// find trả vị trí lệnh đầu tiên khớp, -1 nếu không có.
func (s stage) find(cmd string, match func(arg string) bool) int {
	for i, in := range s.steps {
		if in.cmd == cmd && (match == nil || match(in.arg)) {
			return i
		}
	}
	return -1
}

func has(part string) func(string) bool {
	return func(a string) bool { return strings.Contains(a, part) }
}

// copiesAll: COPY . <đích> từ thư mục build.
func copiesAll(a string) bool {
	f := strings.Fields(a)
	for len(f) > 0 && strings.HasPrefix(f[0], "--") {
		if strings.HasPrefix(f[0], "--from") {
			return false
		}
		f = f[1:]
	}
	return len(f) == 2 && (f[0] == "." || f[0] == "./")
}

func pinned(base string) bool {
	last := base[strings.LastIndex(base, "/")+1:]
	return strings.Contains(base, "@sha256:") || (strings.Contains(last, ":") && !strings.HasSuffix(last, ":latest"))
}

func execForm(a string) bool {
	var v []string
	return json.Unmarshal([]byte(a), &v) == nil && len(v) > 0
}

func checkOrder(t *testing.T, s stage) {
	t.Helper()
	mod := s.find("COPY", has("go.mod"))
	down := s.find("RUN", has("go mod download"))
	all := s.find("COPY", copiesAll)
	build := s.find("RUN", has("go build"))
	switch {
	case mod < 0:
		t.Error("Chưa chép riêng go.mod và go.sum. Cần một dòng COPY go.mod go.sum ./ để việc tải thư viện có cache riêng.")
	case !strings.Contains(s.steps[mod].arg, "go.sum"):
		t.Error("COPY go.mod còn thiếu go.sum. go.sum giữ mã kiểm tra của thư viện.")
	case down < 0:
		t.Error("Thiếu RUN go mod download ngay sau khi chép go.mod go.sum.")
	case all < 0:
		t.Error("Thiếu COPY . . để chép mã nguồn.")
	case build < 0:
		t.Error("Thiếu RUN go build.")
	case !(mod < down && down < all && all < build):
		t.Errorf("Sai thứ tự (dòng %d, %d, %d, %d). Cần: COPY go.mod go.sum, RUN go mod download, COPY . ., RUN go build. Nếu COPY . . đứng trước, đổi một dòng code cũng tải lại mọi thư viện.", s.steps[mod].n, s.steps[down].n, s.steps[all].n, s.steps[build].n)
	}
	if w := s.find("WORKDIR", nil); w < 0 || (mod >= 0 && w > mod) || (all >= 0 && w > all) {
		t.Error("Cần WORKDIR trước dòng COPY đầu tiên, để file không nằm lẫn ở thư mục gốc.")
	}
}
