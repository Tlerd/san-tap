package httpapi

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"santap/internal/content"
	"santap/internal/judge"
	"santap/internal/learn"
	"santap/internal/store"
)

type fakeJudge struct{ pass bool }

func (f *fakeJudge) Run(context.Context, judge.Request) (judge.Result, error) {
	return judge.Result{Passed: f.pass, Tests: []judge.TestResult{}}, nil
}

type app struct {
	t       *testing.T
	handler http.Handler
	judge   *fakeJudge
	now     time.Time
}

const lesson = "/api/lessons/transaction"
const exercise = lesson + "/exercises/1-dat-san-an-toan"

// newApp wires the real content, store and service. Only the judge and the
// clock are fakes.
func newApp(t *testing.T, webDir string) *app {
	a := &app{t: t, judge: &fakeJudge{}, now: time.Date(2026, 3, 1, 9, 0, 0, 0, time.Local)}
	clock := func() time.Time { return a.now }
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	db, err := store.Open(context.Background(), filepath.Join(t.TempDir(), "data", "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	service := learn.NewService(content.NewLibrary("../../../content", clock, log), db, a.judge, clock)
	a.handler = New(service, Config{WebDir: webDir, AllowedOrigins: []string{"http://localhost:8081"}}, log)
	return a
}

func (a *app) send(method, target, body string, headers map[string]string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	r.Host = "localhost:8088"
	if method != "GET" {
		r.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		if k == "Host" {
			r.Host = v
		} else {
			r.Header.Set(k, v)
		}
	}
	w := httptest.NewRecorder()
	a.handler.ServeHTTP(w, r)
	return w
}

// call expects a status and decodes the JSON answer.
func (a *app) call(method, target, body string, status int) map[string]any {
	a.t.Helper()
	w := a.send(method, target, body, nil)
	if w.Code != status {
		a.t.Fatalf("%s %s: status %d, want %d: %s", method, target, w.Code, status, w.Body)
	}
	var out map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		a.t.Fatal(err)
	}
	return out
}

func TestGuard(t *testing.T) {
	a := newApp(t, "")
	note := lesson + "/note"
	cases := []struct {
		name, method, target string
		headers              map[string]string
		status               int
	}{
		{"localhost", "GET", "/api/health", nil, 200},
		{"ipv4", "GET", "/api/health", map[string]string{"Host": "127.0.0.1:8088"}, 200},
		{"ipv6", "GET", "/api/health", map[string]string{"Host": "[::1]:8088"}, 200},
		{"rebinding", "GET", "/api/health", map[string]string{"Host": "evil.example:8088"}, 403},
		{"rebinding page", "GET", "/", map[string]string{"Host": "localhost.evil.example"}, 403},
		{"no origin", "PUT", note, nil, 200},
		{"same origin", "PUT", note, map[string]string{"Origin": "http://localhost:8088"}, 200},
		{"dev origin", "PUT", note, map[string]string{"Origin": "http://localhost:8081"}, 200},
		{"other site", "PUT", note, map[string]string{"Origin": "http://evil.example"}, 403},
		{"other local port", "PUT", note, map[string]string{"Origin": "http://localhost:3000"}, 403},
		{"opaque origin", "PUT", note, map[string]string{"Origin": "null"}, 403},
		{"form post", "PUT", note, map[string]string{"Content-Type": "text/plain"}, 415},
		{"preflight", "OPTIONS", note, map[string]string{"Origin": "http://localhost:8081"}, 204},
		{"bad preflight", "OPTIONS", note, map[string]string{"Origin": "http://evil.example"}, 403},
	}
	for _, c := range cases {
		w := a.send(c.method, c.target, `{"text":"x"}`, c.headers)
		if w.Code != c.status {
			t.Errorf("%s: %d want %d %s", c.name, w.Code, c.status, w.Body)
		}
		cors := w.Header().Get("Access-Control-Allow-Origin")
		if want := c.headers["Origin"]; cors != "" && (cors != want || want != "http://localhost:8081") {
			t.Errorf("%s: CORS %q", c.name, cors)
		}
	}
	a.call("PUT", note, `{"text":"`+strings.Repeat("a", 300<<10)+`"}`, 413)
	a.call("PUT", note, `{`, 400)
}

func TestLessonFlow(t *testing.T) {
	a := newApp(t, "")
	a.call("GET", "/api/lessons/..%2F..%2Fserver", "", 404)
	a.call("GET", "/api/lessons/cpu-khong-co", "", 404)
	a.call("POST", lesson+"/exercises/nope/run", `{"code":"x"}`, 404)
	a.call("GET", "/api/nope", "", 404)

	raw := a.send("GET", lesson, "", nil).Body.String()
	for _, secret := range []string{`"answer"`, `"tolerance"`, "map[int]*sync.Mutex{}"} {
		if strings.Contains(raw, secret) {
			t.Errorf("lesson response leaks %s", secret)
		}
	}
	got := a.call("GET", lesson, "", 200)
	if got["available"] != true || got["note"] != "" || len(got["stages"].([]any)) != 3 {
		t.Fatalf("%v", got)
	}

	// The solution opens after two runs.
	a.call("GET", exercise+"/solution", "", 409)
	a.call("POST", exercise+"/run", `{"code":"a"}`, 200)
	a.call("GET", exercise+"/solution", "", 409)
	res := a.call("POST", exercise+"/run", `{"code":"b"}`, 200)
	if res["solutionUnlocked"] != true || res["progress"].(map[string]any)["status"] != "learning" {
		t.Fatalf("%v", res)
	}
	if code := a.call("GET", exercise+"/solution", "", 200)["code"].(string); !strings.Contains(code, "map[int]*sync.Mutex{}") {
		t.Fatal(code)
	}
	a.call("PUT", exercise+"/draft", `{"code":"draft"}`, 200)

	// Cards appear only after the first quiz.
	if due := a.call("GET", "/api/review", "", 200); due["dueCount"] != 0.0 {
		t.Fatalf("%v", due)
	}
	a.call("POST", lesson+"/quiz", `{"answers":[[1]]}`, 400)
	quiz := a.call("POST", lesson+"/quiz", `{"answers":[[2],[0],[610],[3,1,0],[3],[1]]}`, 200)
	if quiz["score"] != 6.0 || quiz["total"] != 6.0 || quiz["progress"].(map[string]any)["quizBest"] != 1.0 {
		t.Fatalf("%v", quiz)
	}
	worse := a.call("POST", lesson+"/quiz", `{"answers":[[],[],[],[],[],[]]}`, 200)
	if worse["score"] != 0.0 || worse["progress"].(map[string]any)["quizBest"] != 1.0 {
		t.Fatalf("best score must stay: %v", worse)
	}
	due := a.call("GET", "/api/review", "", 200)
	if due["dueCount"] != 6.0 {
		t.Fatalf("%v", due)
	}
	graded := a.call("POST", "/api/review/transaction:0", `{"grade":3}`, 200)
	if graded["intervalDays"] != 1.0 {
		t.Fatalf("%v", graded)
	}
	a.call("POST", "/api/review/transaction:1", `{"grade":9}`, 400)
	a.call("POST", "/api/review/transaction:99", `{"grade":3}`, 404)
	if due := a.call("GET", "/api/review", "", 200); due["dueCount"] != 5.0 || due["nextDueAt"] == nil {
		t.Fatalf("%v", due)
	}

	// Finish the lesson.
	a.judge.pass = true
	a.call("POST", exercise+"/run", `{"code":"ok"}`, 200)
	a.call("POST", lesson+"/exercises/2-chen-khi-trong/run", `{"code":"ok"}`, 200)
	for _, stage := range []string{"doan", "hieu", "lam-theo"} {
		a.call("POST", lesson+"/stage", `{"stage":"`+stage+`","done":true}`, 200)
	}
	a.call("POST", lesson+"/stage", `{"stage":"tu-code","done":true}`, 400)
	p := a.call("PUT", lesson+"/note", `{"text":"`+strings.Repeat("Khóa sân. ", 10)+`"}`, 200)
	if p["status"] != "done" || p["pct"] != 100.0 {
		t.Fatalf("%v", p)
	}

	stats := a.call("GET", "/api/stats", "", 200)
	if stats["streak"] != 1.0 || stats["lessonsDone"] != 1.0 || stats["exercisesPassed"] != 2.0 || stats["cardsTotal"] != 6.0 {
		t.Fatalf("%v", stats)
	}
	// Yesterday's work keeps the streak; two empty days break it.
	a.now = a.now.AddDate(0, 0, 1)
	if s := a.call("GET", "/api/stats", "", 200); s["streak"] != 1.0 {
		t.Fatalf("%v", s)
	}
	a.now = a.now.AddDate(0, 0, 1)
	if s := a.call("GET", "/api/stats", "", 200); s["streak"] != 0.0 {
		t.Fatalf("%v", s)
	}
	if n := a.call("GET", "/api/notes", "", 200)["notes"].([]any); len(n) != 1 {
		t.Fatal(n)
	}
	if h := a.call("GET", "/api/search?q=khoang+ho", "", 200)["hits"].([]any); len(h) == 0 {
		t.Fatal("search without accents found nothing")
	}
	catalog := a.call("GET", "/api/catalog", "", 200)
	if len(catalog["tracks"].([]any)) < 7 || catalog["today"] == nil {
		t.Fatal(catalog["today"])
	}
	if paths, ok := catalog["paths"].([]any); !ok || len(paths) == 0 {
		t.Fatalf("paths: %v", catalog["paths"])
	}
}

func TestMinutesToday(t *testing.T) {
	a := newApp(t, "")
	for _, wait := range []time.Duration{0, 3 * time.Minute, 30 * time.Minute, 4 * time.Minute} {
		a.now = a.now.Add(wait)
		a.call("PUT", lesson+"/note", `{"text":"x"}`, 200)
	}
	today := a.call("GET", "/api/catalog", "", 200)["today"].(map[string]any)
	if today["minutesToday"] != 9.0 { // 1 + 3 + 1 (nghỉ dài) + 4
		t.Fatalf("%v", today)
	}
}

func TestStatic(t *testing.T) {
	missing := newApp(t, filepath.Join(t.TempDir(), "no"))
	if w := missing.send("GET", "/", "", nil); w.Code != 200 || !strings.Contains(w.Body.String(), "npm run build") {
		t.Fatal(w.Code, w.Body)
	}

	dir := t.TempDir()
	for name, body := range map[string]string{"index.html": "<p>app</p>", "_expo/static/a-123.js": "1", "secret/../x.txt": "x"} {
		p := filepath.Join(dir, name)
		_ = os.MkdirAll(filepath.Dir(p), 0o700)
		if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	a := newApp(t, dir)
	check := func(path string, status int, body, cache string) {
		t.Helper()
		w := a.send("GET", path, "", nil)
		if w.Code != status || !strings.Contains(w.Body.String(), body) || !strings.Contains(w.Header().Get("Cache-Control"), cache) {
			t.Errorf("%s: %d %q %q", path, w.Code, w.Body, w.Header().Get("Cache-Control"))
		}
	}
	check("/", 200, "<p>app</p>", "no-cache")
	check("/bai/transaction", 200, "<p>app</p>", "no-cache")
	check("/_expo/static/a-123.js", 200, "1", "immutable")
	check("/_expo/static/gone.js", 404, "", "")
	check("/..%5C..%5Cgo.mod", 200, "<p>app</p>", "no-cache")
	check("/api/unknown", 404, "error", "")
}

func TestStaticModels(t *testing.T) {
	dir := t.TempDir()
	for name, body := range map[string]string{"index.html": "<p>app</p>", "models/board.glb": "glTF"} {
		p := filepath.Join(dir, name)
		_ = os.MkdirAll(filepath.Dir(p), 0o700)
		if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	a := newApp(t, dir)
	w := a.send("GET", "/models/board.glb", "", nil)
	if w.Code != 200 || w.Body.String() != "glTF" || w.Header().Get("Content-Type") != "model/gltf-binary" {
		t.Errorf("model: %d %q %q", w.Code, w.Body, w.Header().Get("Content-Type"))
	}
	// Thiếu file mô hình thì trả 404, không trả trang HTML của app.
	for _, path := range []string{"/models/gone.glb", "/models/gone", "/models/"} {
		if w := a.send("GET", path, "", nil); w.Code != 404 || strings.Contains(w.Body.String(), "<p>app</p>") {
			t.Errorf("%s: %d %q", path, w.Code, w.Body)
		}
	}
}
