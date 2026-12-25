package exercise

import "testing"

var (
	lan   = User{"lan", []string{"dev"}}
	minh  = User{"minh", []string{"khac", "dev"}}
	khach = User{"khach", []string{"khach"}}
	root  = User{"root", []string{"root"}}
)

func dir(mode uint32) Node  { return Node{mode, "lan", "dev", true} }
func file(mode uint32) Node { return Node{mode, "lan", "dev", false} }

func TestCan(t *testing.T) {
	cases := []struct {
		name string
		u    User
		path []Node
		want uint32
		ok   bool
		hint string
	}{
		{"chủ đọc file 640", lan, []Node{dir(0o755), file(0o640)}, Read, true, "bit r của chủ đang bật"},
		{"nhóm không được ghi file 640", minh, []Node{dir(0o755), file(0o640)}, Write, false, "nhóm chỉ có r"},
		{"thuộc nhóm thứ hai vẫn tính", minh, []Node{dir(0o755), file(0o640)}, Read, true, "xét mọi nhóm của người dùng"},
		{"người khác không đọc được file 640", khach, []Node{dir(0o755), file(0o640)}, Read, false, "others không có bit nào"},
		{"chủ bị tắt quyền không mượn của others", lan, []Node{file(0o044)}, Read, false, "chỉ xét đúng một nhóm bit"},
		{"nhóm bị tắt quyền không mượn của others", minh, []Node{file(0o604)}, Read, false, "chỉ xét đúng một nhóm bit"},
		{"thiếu x trên thư mục cha", khach, []Node{dir(0o755), dir(0o750), file(0o644)}, Read, false, "phải đi qua được mọi thư mục"},
		{"thư mục chỉ cho đi qua vẫn mở được file", khach, []Node{dir(0o711), file(0o644)}, Read, true, "thư mục cha chỉ cần x, không cần r"},
		{"liệt kê thư mục đích cần r", khach, []Node{dir(0o755), dir(0o711)}, Read, false, "phần tử cuối xét đúng quyền được hỏi"},
		{"root đọc file 000", root, []Node{dir(0o000), file(0o000)}, Read, true, "root bỏ qua bit đọc"},
		{"root không chạy file không có x", root, []Node{file(0o644)}, Exec, false, "cần ít nhất một bit x"},
		{"root chạy file có một bit x", root, []Node{file(0o700)}, Exec, true, "một bit x bất kỳ là đủ"},
		{"path rỗng", lan, nil, Read, false, "không có gì để mở"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Can(c.u, c.path, c.want); got != c.ok {
				t.Errorf("muốn %v, nhận %v: %s", c.ok, got, c.hint)
			}
		})
	}
}
