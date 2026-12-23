// Package httpapi turns HTTP requests into use case calls and serves the web app.
package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"santap/internal/learn"
	"santap/internal/progress"
	"santap/internal/srs"
)

// Service is what the handlers need from the application.
type Service interface {
	Catalog(ctx context.Context) (learn.Catalog, error)
	Lesson(ctx context.Context, id string) (learn.Lesson, error)
	SetStage(ctx context.Context, lessonID, stage string, done bool) (progress.Progress, error)
	SubmitQuiz(ctx context.Context, lessonID string, answers [][]float64) (learn.QuizResult, error)
	SaveNote(ctx context.Context, lessonID, text string) (progress.Progress, error)
	SaveDraft(ctx context.Context, lessonID, exID, code string) error
	Run(ctx context.Context, lessonID, exID, code string) (learn.RunResult, error)
	Solution(ctx context.Context, lessonID, exID string) (string, error)
	Review(ctx context.Context) (learn.Review, error)
	Grade(ctx context.Context, cardID string, grade srs.Grade) (learn.Graded, error)
	Notes(ctx context.Context) ([]learn.Note, error)
	Stats(ctx context.Context) (learn.Stats, error)
	Search(query string) []learn.Hit
}

type Config struct {
	WebDir         string
	AllowedOrigins []string // may call the API from another origin
	AllowedHosts   []string // accepted besides localhost, 127.0.0.1 and ::1
}

type api struct {
	service Service
	log     *slog.Logger
}

// New returns the whole handler: API, static files and the safety checks.
func New(service Service, cfg Config, log *slog.Logger) http.Handler {
	a := &api{service, log}
	mux := http.NewServeMux()

	a.handle(mux, "GET /api/health", func(*http.Request) (any, error) { return map[string]bool{"ok": true}, nil })
	a.handle(mux, "GET /api/catalog", func(r *http.Request) (any, error) { return service.Catalog(r.Context()) })
	a.handle(mux, "GET /api/lessons/{id}", func(r *http.Request) (any, error) {
		return service.Lesson(r.Context(), r.PathValue("id"))
	})
	a.handle(mux, "POST /api/lessons/{id}/stage", body(func(r *http.Request, in struct {
		Stage string `json:"stage"`
		Done  bool   `json:"done"`
	}) (any, error) {
		return service.SetStage(r.Context(), r.PathValue("id"), in.Stage, in.Done)
	}))
	a.handle(mux, "POST /api/lessons/{id}/quiz", body(func(r *http.Request, in struct {
		Answers [][]float64 `json:"answers"`
	}) (any, error) {
		return service.SubmitQuiz(r.Context(), r.PathValue("id"), in.Answers)
	}))
	type text struct {
		Text string `json:"text"`
	}
	a.handle(mux, "PUT /api/lessons/{id}/note", body(func(r *http.Request, in text) (any, error) {
		return service.SaveNote(r.Context(), r.PathValue("id"), in.Text)
	}))
	type code struct {
		Code string `json:"code"`
	}
	a.handle(mux, "POST /api/lessons/{id}/exercises/{ex}/run", body(func(r *http.Request, in code) (any, error) {
		return service.Run(r.Context(), r.PathValue("id"), r.PathValue("ex"), in.Code)
	}))
	a.handle(mux, "PUT /api/lessons/{id}/exercises/{ex}/draft", body(func(r *http.Request, in code) (any, error) {
		err := service.SaveDraft(r.Context(), r.PathValue("id"), r.PathValue("ex"), in.Code)
		return map[string]bool{"ok": true}, err
	}))
	a.handle(mux, "GET /api/lessons/{id}/exercises/{ex}/solution", func(r *http.Request) (any, error) {
		solution, err := service.Solution(r.Context(), r.PathValue("id"), r.PathValue("ex"))
		return code{solution}, err
	})
	a.handle(mux, "GET /api/review", func(r *http.Request) (any, error) { return service.Review(r.Context()) })
	a.handle(mux, "POST /api/review/{cardId}", body(func(r *http.Request, in struct {
		Grade int `json:"grade"`
	}) (any, error) {
		return service.Grade(r.Context(), r.PathValue("cardId"), srs.Grade(in.Grade))
	}))
	a.handle(mux, "GET /api/notes", func(r *http.Request) (any, error) {
		notes, err := service.Notes(r.Context())
		return map[string]any{"notes": notes}, err
	})
	a.handle(mux, "GET /api/stats", func(r *http.Request) (any, error) { return service.Stats(r.Context()) })
	a.handle(mux, "GET /api/search", func(r *http.Request) (any, error) {
		return map[string]any{"hits": service.Search(r.URL.Query().Get("q"))}, nil
	})

	unknown := func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, http.StatusNotFound, "Không có địa chỉ API này. Hãy kiểm tra lại đường dẫn và phương thức.")
	}
	mux.HandleFunc("/api/", unknown)
	mux.HandleFunc("/api", unknown)
	mux.Handle("/", static(cfg.WebDir))

	return a.recoverPanic(guard(cfg, mux))
}

type endpoint func(*http.Request) (any, error)

var errBadBody = errors.New("bad body")

// body decodes the JSON request body before the endpoint runs.
func body[T any](next func(*http.Request, T) (any, error)) endpoint {
	return func(r *http.Request) (any, error) {
		var in T
		dec := json.NewDecoder(r.Body)
		if err := dec.Decode(&in); err != nil {
			return nil, errors.Join(errBadBody, err)
		}
		if _, err := dec.Token(); err != io.EOF {
			return nil, errBadBody
		}
		return next(r, in)
	}
}

func (a *api) handle(mux *http.ServeMux, pattern string, next endpoint) {
	mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
		out, err := next(r)
		if err == nil {
			writeJSON(w, http.StatusOK, out)
			return
		}
		var tooBig *http.MaxBytesError
		var known *learn.Error
		switch {
		case errors.As(err, &tooBig):
			writeError(w, http.StatusRequestEntityTooLarge, "Dữ liệu gửi lên quá lớn. Hãy giữ dưới 256 KB.")
		case errors.Is(err, errBadBody):
			writeError(w, http.StatusBadRequest, "Dữ liệu gửi lên không đúng định dạng JSON. Hãy tải lại trang rồi thử lại.")
		case errors.As(err, &known):
			status := http.StatusBadRequest
			switch {
			case errors.Is(err, learn.ErrNotFound):
				status = http.StatusNotFound
			case errors.Is(err, learn.ErrLocked):
				status = http.StatusConflict
			}
			writeError(w, status, known.Message)
		case r.Context().Err() != nil:
			// The client is gone: nobody reads an answer.
		default:
			a.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
			writeError(w, http.StatusInternalServerError, "Máy chủ gặp lỗi. Hãy xem cửa sổ đang chạy máy chủ để biết lý do.")
		}
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	data, err := json.Marshal(v)
	if err != nil {
		status, data = http.StatusInternalServerError, []byte(`{"error":"Máy chủ không tạo được câu trả lời. Hãy xem log."}`)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write(data)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
