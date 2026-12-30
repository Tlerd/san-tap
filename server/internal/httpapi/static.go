package httpapi

import (
	"bytes"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path"
	"strings"
)

const notBuilt = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sân Tập: chưa build giao diện</title>
<body style="font-family: system-ui, sans-serif; max-width: 34rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.6">
<h1>Máy chủ đã chạy, giao diện chưa được build</h1>
<p>Mở một cửa sổ terminal khác, rồi chạy:</p>
<pre>cd app
npm install
npm run build</pre>
<p>Sau đó tải lại trang này. Lệnh build tạo thư mục <code>app/dist</code>.</p>
<p>Khi đang sửa giao diện, chạy <code>npm run web</code> và mở <a href="http://localhost:8081">http://localhost:8081</a>.</p>
</body></html>`

// static serves the built web app. Unknown paths get index.html, so that the
// router of the app can handle them.
func static(dir string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			writeError(w, http.StatusMethodNotAllowed, "Địa chỉ này chỉ để xem trang.")
			return
		}
		files := os.DirFS(dir)
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		candidates := []string{name, name + ".html", path.Join(name, "index.html"), "index.html"}
		// A missing asset is an error, not a page of the app.
		if isAsset(name) {
			candidates = candidates[:1]
		}
		for _, c := range candidates {
			if c != "" && serveFile(w, r, files, c) {
				return
			}
		}
		if isAsset(name) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
		_, _ = io.WriteString(w, notBuilt)
	})
}

// isAsset reports paths that only ever name files: bundles and 3D models.
func isAsset(name string) bool {
	for _, dir := range []string{"_expo", "models"} {
		if name == dir || strings.HasPrefix(name, dir+"/") {
			return true
		}
	}
	return false
}

// Windows lấy MIME từ registry, có máy trả sai hoặc không biết loại file.
var mimeTypes = map[string]string{
	".js":  "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".glb": "model/gltf-binary",
}

func serveFile(w http.ResponseWriter, r *http.Request, files fs.FS, name string) bool {
	f, err := files.Open(name)
	if err != nil {
		return false
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		return false
	}
	seeker, ok := f.(io.ReadSeeker)
	if !ok {
		data, err := io.ReadAll(f)
		if err != nil {
			return false
		}
		seeker = bytes.NewReader(data)
	}
	switch {
	case strings.HasPrefix(name, "_expo/"):
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable") // tên file có hash
	case strings.HasSuffix(name, ".html"):
		w.Header().Set("Cache-Control", "no-cache")
	}
	if t := mimeTypes[path.Ext(name)]; t != "" {
		w.Header().Set("Content-Type", t)
	}
	http.ServeContent(w, r, name, info.ModTime(), seeker)
	return true
}
