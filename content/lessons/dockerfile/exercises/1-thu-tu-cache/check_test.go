package exercise

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
)

func TestDockerfile(t *testing.T) {
	s := parse(t)
	last := s[len(s)-1]
	t.Run("image nền ghim phiên bản", func(t *testing.T) {
		for _, st := range s {
			if !pinned(st.base) {
				t.Errorf("Dòng %d: FROM %s không ghim phiên bản. Viết rõ, ví dụ golang:1.27, để hôm nay và tháng sau build giống nhau.", st.from.n, st.base)
			}
		}
	})
	t.Run("thứ tự layer giữ được cache", func(t *testing.T) { checkOrder(t, s[0]) })
	t.Run("app nhận được tín hiệu tắt", func(t *testing.T) {
		i := last.find("ENTRYPOINT", nil)
		if i < 0 {
			i = last.find("CMD", nil)
		}
		if i < 0 {
			t.Fatal("Stage cuối chưa có CMD hay ENTRYPOINT.")
		}
		if !execForm(last.steps[i].arg) {
			t.Errorf("Dòng %d: đang là shell form. sh sẽ là process chính và không chuyển SIGTERM cho app. Viết dạng [\"/server\"].", last.steps[i].n)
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
