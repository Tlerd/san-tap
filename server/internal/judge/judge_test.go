package judge

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"
)

const goCheck = `package exercise

import "testing"

func TestAdd(t *testing.T) {
	t.Run("hai cộng ba", func(t *testing.T) {
		if got := Add(2, 3); got != 5 {
			t.Errorf("muốn 5, nhận %d", got)
		}
	})
	t.Run("số 0", func(t *testing.T) {
		if got := Add(0, 0); got != 0 {
			t.Errorf("muốn 0, nhận %d", got)
		}
	})
}
`

func run(t *testing.T, j *Judge, req Request) Result {
	t.Helper()
	res, err := j.Run(context.Background(), req)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("%+v", res)
	return res
}

func goReq(code string) Request {
	return Request{Kind: "go", File: "add.go", Code: code, Check: goCheck}
}

func TestGo(t *testing.T) {
	j := New(Config{RunTimeout: 3 * time.Second})
	const head = "package exercise\n\n"

	t.Run("pass", func(t *testing.T) {
		res := run(t, j, goReq(head+"func Add(a, b int) int { return a + b }"))
		if !res.Passed || len(res.Tests) != 2 || res.Tests[0].Name != "hai cộng ba" {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("fail", func(t *testing.T) {
		res := run(t, j, goReq(head+"func Add(a, b int) int { return 0 }"))
		if res.Passed || len(res.Tests) != 2 || res.Tests[0].Passed || res.Tests[0].Message != "muốn 5, nhận 0" || !res.Tests[1].Passed {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("compile error", func(t *testing.T) {
		res := run(t, j, goReq(head+"func Add(a, b int) int { return x }"))
		if res.Passed || res.CompileError == nil || !strings.HasPrefix(*res.CompileError, "add.go:3:") || strings.Contains(*res.CompileError, "santap-") {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("infinite loop", func(t *testing.T) {
		res := run(t, j, goReq(head+"func Add(a, b int) int { for {} }"))
		if res.Passed || !res.TimedOut || len(res.Tests) == 0 || !strings.Contains(res.Tests[0].Message, "Chạy quá") {
			t.Fatalf("%+v", res)
		}
	})
	for name, body := range map[string]string{
		"panic":           `panic("hỏng")`,
		"goroutine panic": "done := make(chan int)\n go func() { panic(\"hỏng\") }()\n <-done\n return 0",
		"exit 0":          "os.Exit(0)\n return 0",
	} {
		t.Run(name, func(t *testing.T) {
			code := head + "func Add(a, b int) int {\n" + body + "\n}"
			if name == "exit 0" {
				code = head + "import \"os\"\n\nfunc Add(a, b int) int {\n" + body + "\n}"
			}
			res := run(t, j, goReq(code))
			if res.Passed || len(res.Tests) == 0 {
				t.Fatalf("%+v", res)
			}
			if name != "exit 0" && !strings.Contains(res.Tests[0].Message, "panic: hỏng") {
				t.Fatalf("no readable panic: %+v", res)
			}
		})
	}
}

func TestFileKind(t *testing.T) {
	check := "package exercise\n\nimport (\n\"os\"\n\"strings\"\n\"testing\"\n)\n\nfunc TestFile(t *testing.T) {\n b, _ := os.ReadFile(\"Dockerfile\")\n if !strings.HasPrefix(string(b), \"FROM\") { t.Error(\"thiếu FROM\") }\n}\n"
	res := run(t, New(Config{}), Request{Kind: "file", File: "Dockerfile", Code: "FROM alpine\n", Check: check})
	if !res.Passed {
		t.Fatalf("%+v", res)
	}
}

func TestSQL(t *testing.T) {
	j := New(Config{})
	check := `{"schema":"CREATE TABLE c(id INTEGER, name TEXT);","cases":[{"name":"hai sân","seed":"INSERT INTO c VALUES (1,'A'),(2,'B');","ordered":true}],"must":["order\\s+by"],"mustNot":["select\\s+\\*"],"plan":"SCAN"}`
	req := func(code string) Request {
		return Request{Kind: "sql", Code: code, Check: check, Solution: "SELECT name FROM c ORDER BY id;"}
	}
	t.Run("pass", func(t *testing.T) {
		if res := run(t, j, req("select name from c order by id")); !res.Passed {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("mismatch shows tables", func(t *testing.T) {
		res := run(t, j, req("SELECT name FROM c ORDER BY id DESC"))
		if res.Passed || !strings.Contains(res.Tests[0].Message, "| B |") || !strings.Contains(res.Tests[0].Message, "Mong đợi") {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("syntax", func(t *testing.T) {
		if res := run(t, j, req("SELEC 1")); res.Passed || res.CompileError == nil {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("endless query", func(t *testing.T) {
		res := run(t, j, req("WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM r) SELECT count(*) FROM r"))
		if res.Passed || !res.TimedOut {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("insert with after", func(t *testing.T) {
		check := `{"schema":"CREATE TABLE c(id INTEGER);","cases":[{"name":"chèn","seed":"","after":"SELECT id FROM c"}]}`
		res := run(t, j, Request{Kind: "sql", Code: "INSERT INTO c VALUES (1); INSERT INTO c VALUES (2);", Solution: "INSERT INTO c VALUES (1),(2)", Check: check})
		if !res.Passed {
			t.Fatalf("%+v", res)
		}
	})
}

func TestExemplar(t *testing.T) {
	read := func(p string) string {
		b, err := os.ReadFile("../../../content/lessons/transaction/exercises/" + p)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	j := New(Config{})
	for _, variant := range []string{"solution", "starter"} {
		goRes := run(t, j, Request{Kind: "go", File: "booking.go", Code: read("1-dat-san-an-toan/" + variant + ".go"), Check: read("1-dat-san-an-toan/check_test.go")})
		sqlRes := run(t, j, Request{Kind: "sql", Code: read("2-chen-khi-trong/" + variant + ".sql"), Solution: read("2-chen-khi-trong/solution.sql"), Check: read("2-chen-khi-trong/check.json")})
		for _, r := range []Result{goRes, sqlRes} {
			if r.Passed != (variant == "solution") || r.CompileError != nil {
				t.Errorf("%s: %+v", variant, r)
			}
		}
	}
}

func TestJS(t *testing.T) {
	j := New(Config{RunTimeout: 3 * time.Second})
	check := "import { test, describe } from 'node:test'\nimport assert from 'node:assert'\nimport { add } from './a.mjs'\ndescribe('nhóm', () => {\n test('hai cộng ba', () => assert.strictEqual(add(2,3), 5, 'muốn 5'))\n test('số 0', () => assert.strictEqual(add(0,0), 0))\n})\n"
	req := func(code string) Request { return Request{Kind: "js", File: "a.mjs", Code: code, Check: check} }
	t.Run("pass", func(t *testing.T) {
		if res := run(t, j, req("export const add = (a, b) => a + b")); !res.Passed || len(res.Tests) != 2 {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("fail", func(t *testing.T) {
		res := run(t, j, req("export const add = () => 0"))
		if res.Passed || len(res.Tests) != 2 || res.Tests[0].Passed || !strings.Contains(res.Tests[0].Message, "muốn 5") {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("syntax", func(t *testing.T) {
		if res := run(t, j, req("export const add = (")); res.CompileError == nil {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("missing export", func(t *testing.T) {
		if res := run(t, j, req("export const sub = 1")); res.Passed || len(res.Tests) == 0 {
			t.Fatalf("%+v", res)
		}
	})
	t.Run("loop", func(t *testing.T) {
		if res := run(t, j, req("export const add = () => { for(;;){} }")); res.Passed || !res.TimedOut {
			t.Fatalf("%+v", res)
		}
	})
}
