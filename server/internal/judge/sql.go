package judge

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

type sqlCheck struct {
	Schema string `json:"schema"`
	Cases  []struct {
		Name    string `json:"name"`
		Seed    string `json:"seed"`
		After   string `json:"after"`
		Ordered bool   `json:"ordered"`
	} `json:"cases"`
	Must    []string `json:"must"`
	MustNot []string `json:"mustNot"`
	Plan    string   `json:"plan"`
}

type table struct {
	columns []string
	rows    [][]string
}

var sqlComment = regexp.MustCompile(`(?s)--[^\n]*|/\*.*?\*/`)

const statementTimeout = 5 * time.Second

func (j *Judge) runSQL(ctx context.Context, req Request) (Result, error) {
	var check sqlCheck
	dec := json.NewDecoder(strings.NewReader(req.Check))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&check); err != nil {
		return Result{}, fmt.Errorf("check.json: %w", err)
	}
	if len(check.Cases) == 0 {
		return Result{}, fmt.Errorf("check.json: no cases")
	}
	res := Result{Passed: true}
	bare := sqlComment.ReplaceAllString(req.Code, " ")
	if strings.TrimSpace(strings.ReplaceAll(bare, ";", "")) == "" {
		res.Tests = []TestResult{{Name: "câu lệnh", Message: "Bạn chưa viết câu lệnh nào."}}
		return res, nil
	}

	planText := ""
	for _, c := range check.Cases {
		want, _, err := runCase(ctx, check.Schema, c.Seed, req.Solution, c.After, "")
		if err != nil {
			return Result{}, fmt.Errorf("case %q, solution.sql: %w", c.Name, err)
		}
		explain := ""
		if check.Plan != "" && planText == "" {
			explain = req.Code
			if c.After != "" {
				explain = c.After
			}
		}
		got, plan, err := runCase(ctx, check.Schema, c.Seed, req.Code, c.After, explain)
		planText += plan
		test := TestResult{Name: c.Name, Passed: true}
		switch {
		case err != nil && ctx.Err() != nil:
			return Result{}, ctx.Err()
		case err != nil && isTimeout(err):
			res.TimedOut = true
			test = TestResult{Name: c.Name, Message: "Câu lệnh chạy quá 5 giây nên đã bị dừng."}
		case err != nil && isSyntax(err):
			msg := "Lỗi cú pháp SQL: " + err.Error()
			return Result{CompileError: &msg, Output: msg}, nil
		case err != nil:
			test = TestResult{Name: c.Name, Message: "Lỗi SQL: " + err.Error()}
		case !sameRows(want, got, c.Ordered):
			order := ""
			if c.Ordered {
				order = " (đúng thứ tự)"
			}
			test = TestResult{Name: c.Name, Message: fmt.Sprintf("Kết quả chưa đúng.\nMong đợi%s:\n%s\nNhận được:\n%s", order, want, got)}
		}
		res.Tests = append(res.Tests, test)
		if res.TimedOut {
			break
		}
	}

	rule := func(pattern, name, message string, wantMatch bool, text string) error {
		re, err := regexp.Compile("(?i)" + pattern)
		if err != nil {
			return fmt.Errorf("check.json: bad regex %q: %w", pattern, err)
		}
		t := TestResult{Name: name, Passed: re.MatchString(text) == wantMatch}
		if !t.Passed {
			t.Message = message
		}
		res.Tests = append(res.Tests, t)
		return nil
	}
	for _, p := range check.Must {
		if err := rule(p, "cách viết: phải có "+p, "Câu lệnh cần có phần khớp với mẫu `"+p+"`.", true, bare); err != nil {
			return Result{}, err
		}
	}
	for _, p := range check.MustNot {
		if err := rule(p, "cách viết: không dùng "+p, "Câu lệnh không được có phần khớp với mẫu `"+p+"`.", false, bare); err != nil {
			return Result{}, err
		}
	}
	if check.Plan != "" {
		msg := "Kế hoạch chạy cần khớp với `" + check.Plan + "`. Kế hoạch hiện tại:\n" + planText
		if err := rule(check.Plan, "kế hoạch truy vấn", msg, true, planText); err != nil {
			return Result{}, err
		}
	}
	for _, t := range res.Tests {
		mark := "PASS"
		if !t.Passed {
			mark = "FAIL"
		}
		res.Output += mark + ": " + t.Name + "\n"
	}
	return res, nil
}

// runCase builds a fresh database, runs the statements and returns the rows of
// after (or of the statements themselves) plus the query plan of explain.
func runCase(ctx context.Context, schema, seed, statements, after, explain string) (table, string, error) {
	db, err := sql.Open("sqlite", ":memory:")
	if err != nil {
		return table{}, "", err
	}
	defer db.Close()
	db.SetMaxOpenConns(1) // mỗi kết nối :memory: là một database riêng
	for _, s := range []string{schema, seed} {
		if _, err := db.ExecContext(ctx, s); err != nil {
			return table{}, "", fmt.Errorf("schema or seed: %w", err)
		}
	}
	ctx, cancel := context.WithTimeout(ctx, statementTimeout)
	defer cancel()
	fail := func(err error) (table, string, error) {
		if ctx.Err() != nil {
			err = fmt.Errorf("%w: %w", ctx.Err(), err)
		}
		return table{}, "", err
	}
	var result table
	if after == "" {
		if result, err = query(ctx, db, statements); err != nil {
			return fail(err)
		}
	} else {
		if _, err = db.ExecContext(ctx, statements); err != nil {
			return fail(err)
		}
		if result, err = query(ctx, db, after); err != nil {
			return fail(err)
		}
	}
	plan := ""
	if explain != "" {
		p, err := query(ctx, db, "EXPLAIN QUERY PLAN "+explain)
		if err != nil {
			return fail(err)
		}
		for _, row := range p.rows {
			plan += row[len(row)-1] + "\n"
		}
	}
	return result, plan, nil
}

func query(ctx context.Context, db *sql.DB, statement string) (table, error) {
	rows, err := db.QueryContext(ctx, statement)
	if err != nil {
		return table{}, err
	}
	defer rows.Close()
	var t table
	if t.columns, err = rows.Columns(); err != nil {
		return t, err
	}
	for rows.Next() {
		values := make([]any, len(t.columns))
		targets := make([]any, len(t.columns))
		for i := range values {
			targets[i] = &values[i]
		}
		if err := rows.Scan(targets...); err != nil {
			return t, err
		}
		row := make([]string, len(values))
		for i, v := range values {
			row[i] = cell(v)
		}
		t.rows = append(t.rows, row)
		if len(t.rows) > 10000 {
			return t, fmt.Errorf("kết quả quá 10000 dòng")
		}
	}
	return t, rows.Err()
}

func cell(v any) string {
	switch x := v.(type) {
	case nil:
		return "NULL"
	case float64:
		return strconv.FormatFloat(x, 'g', 12, 64)
	case []byte:
		return string(x)
	case time.Time:
		return x.Format("2006-01-02 15:04:05")
	}
	return fmt.Sprint(v)
}

func sameRows(a, b table, ordered bool) bool {
	if len(a.columns) != len(b.columns) || len(a.rows) != len(b.rows) {
		return false
	}
	keys := func(t table) []string {
		out := make([]string, len(t.rows))
		for i, r := range t.rows {
			out[i] = strings.Join(r, "\x1f")
		}
		if !ordered {
			slices.Sort(out)
		}
		return out
	}
	return slices.Equal(keys(a), keys(b))
}

// String draws a small text table for failure messages.
func (t table) String() string {
	const shown = 15
	var b strings.Builder
	line := func(cells []string) { b.WriteString("| " + strings.Join(cells, " | ") + " |\n") }
	line(t.columns)
	for i, r := range t.rows {
		if i == shown {
			fmt.Fprintf(&b, "... còn %d dòng\n", len(t.rows)-shown)
			break
		}
		line(r)
	}
	fmt.Fprintf(&b, "(%d dòng)", len(t.rows))
	return b.String()
}

func isTimeout(err error) bool {
	return strings.Contains(err.Error(), context.DeadlineExceeded.Error())
}

func isSyntax(err error) bool {
	s := err.Error()
	return strings.Contains(s, "syntax error") || strings.Contains(s, "incomplete input") || strings.Contains(s, "unrecognized token")
}
