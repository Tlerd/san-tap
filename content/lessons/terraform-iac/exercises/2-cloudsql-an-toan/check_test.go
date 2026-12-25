package exercise

import (
	"fmt"
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

type block struct {
	typ    string
	labels []string
	attrs  map[string]string
	blocks []*block
}

var reTok = regexp.MustCompile(`(?s)/\*.*?\*/|(?:#|//)[^\n]*|"(?:\\.|[^"\\\n])*"|\n|[{}\[\]()=,:]|[^\s{}\[\]()=,:"#]+`)

// parse đọc đủ HCL cho bài này: khối, nhãn, thuộc tính.
func parse(src string) (*block, error) {
	var toks []string
	for _, t := range reTok.FindAllString(src, -1) {
		if !strings.HasPrefix(t, "#") && !strings.HasPrefix(t, "//") && !strings.HasPrefix(t, "/*") {
			toks = append(toks, t)
		}
	}
	i := 0
	var body func(b *block, nested bool) error
	body = func(b *block, nested bool) error {
		for i < len(toks) {
			t := toks[i]
			i++
			if t == "\n" || t == "," {
				continue
			}
			if t == "}" {
				if nested {
					return nil
				}
				return fmt.Errorf("thừa dấu }")
			}
			if i < len(toks) && toks[i] == "=" {
				i++
				depth, val := 0, []string{}
				for i < len(toks) {
					v := toks[i]
					if depth == 0 && (v == "\n" || v == "}" || v == ",") {
						break
					}
					switch v {
					case "{", "[", "(":
						depth++
					case "}", "]", ")":
						depth--
					}
					val = append(val, v)
					i++
				}
				if _, dup := b.attrs[t]; dup {
					return fmt.Errorf("thuộc tính %s viết hai lần", t)
				}
				b.attrs[t] = strings.Trim(strings.Join(val, " "), "\n ")
				continue
			}
			child := &block{typ: t, attrs: map[string]string{}}
			for i < len(toks) && toks[i] != "{" {
				if toks[i] == "\n" {
					return fmt.Errorf("sau %q cần dấu = hoặc {", t)
				}
				child.labels = append(child.labels, strings.Trim(toks[i], `"`))
				i++
			}
			if i >= len(toks) {
				return fmt.Errorf("khối %s thiếu {", t)
			}
			i++
			if err := body(child, true); err != nil {
				return err
			}
			b.blocks = append(b.blocks, child)
		}
		if nested {
			return fmt.Errorf("khối %s thiếu }", b.typ)
		}
		return nil
	}
	root := &block{attrs: map[string]string{}}
	return root, body(root, false)
}

func (b *block) find(typ string, labels ...string) *block {
	if b == nil {
		return nil
	}
next:
	for _, c := range b.blocks {
		if c.typ != typ || len(c.labels) < len(labels) {
			continue
		}
		for i, l := range labels {
			if c.labels[i] != l {
				continue next
			}
		}
		return c
	}
	return nil
}

func (b *block) get(k string) string {
	if b == nil {
		return ""
	}
	return b.attrs[k]
}

func TestMain_tf(t *testing.T) {
	src, err := os.ReadFile("main.tf")
	if err != nil {
		t.Fatal(err)
	}
	root, err := parse(string(src))
	if err != nil {
		t.Fatalf("Không đọc được HCL: %v", err)
	}
	tf := root.find("terraform")
	inst := root.find("resource", "google_sql_database_instance")
	user := root.find("resource", "google_sql_user")

	t.Run("ghim phiên bản và state từ xa", func(t *testing.T) {
		m := regexp.MustCompile(`(\d+)\.(\d+)`).FindStringSubmatch(tf.get("required_version"))
		ok := false
		if m != nil {
			major, _ := strconv.Atoi(m[1])
			minor, _ := strconv.Atoi(m[2])
			ok = major > 1 || major == 1 && minor >= 11
		}
		if !ok {
			t.Error("cần required_version từ 1.11: write-only argument có từ bản đó")
		}
		if !regexp.MustCompile(`version\s*=\s*"[^"]*\d`).MatchString(tf.find("required_providers").get("google")) {
			t.Error("provider google chưa có ràng buộc version, mỗi máy có thể tải một bản khác")
		}
		if tf.find("backend", "gcs").get("bucket") == "" {
			t.Error("thiếu backend gcs có bucket: state đang nằm trên một máy, không khóa chung")
		}
	})
	t.Run("database được bảo vệ hai lớp", func(t *testing.T) {
		if inst == nil {
			t.Fatal("không thấy resource google_sql_database_instance")
		}
		if d := inst.get("deletion_protection"); d != "true" && d != "" {
			t.Errorf("deletion_protection = %s, phải là true", d)
		}
		if inst.find("lifecycle").get("prevent_destroy") != "true" {
			t.Error("thiếu lifecycle { prevent_destroy = true } để plan từ chối sớm")
		}
	})
	t.Run("biến mật khẩu không lộ và không lưu", func(t *testing.T) {
		v := root.find("variable", "db_password")
		if v == nil {
			t.Fatal("thiếu variable \"db_password\"")
		}
		if v.get("default") != "" {
			t.Error("biến mật khẩu không được có default: mật khẩu sẽ nằm trong git")
		}
		if v.get("sensitive") != "true" || v.get("ephemeral") != "true" {
			t.Error("biến db_password cần sensitive = true và ephemeral = true")
		}
		if strings.Contains(string(src), "SanCauLong123") {
			t.Error("mật khẩu cũ vẫn còn trong file, kể cả trong ghi chú")
		}
	})
	t.Run("mật khẩu không vào state", func(t *testing.T) {
		if user == nil {
			t.Fatal("không thấy resource google_sql_user")
		}
		if user.get("password") != "" {
			t.Error("thuộc tính password được lưu nguyên văn trong state, sensitive không ngăn được")
		}
		pw := user.get("password_wo")
		if pw == "" || strings.HasPrefix(pw, `"`) {
			t.Error("cần password_wo lấy từ tham chiếu như var.db_password, không viết chuỗi trực tiếp")
		}
		if user.get("password_wo_version") == "" {
			t.Error("thiếu password_wo_version: không có nó, đổi mật khẩu sẽ không được áp dụng")
		}
	})
	t.Run("nhận bucket có sẵn bằng import", func(t *testing.T) {
		im := root.find("import")
		to := strings.ReplaceAll(im.get("to"), " ", "")
		if to != "google_storage_bucket.photos" || !strings.Contains(im.get("id"), "san-anh-demo") {
			t.Error("cần khối import có to = google_storage_bucket.photos và id của bucket, nếu không apply sẽ định tạo bucket trùng tên")
		}
		if root.find("resource", "google_storage_bucket", "photos") == nil {
			t.Error("import cần khối resource google_storage_bucket photos đi kèm")
		}
	})
}
