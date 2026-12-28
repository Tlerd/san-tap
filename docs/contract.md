# Sân Tập: build contract

Personal learning web app. A Vietnamese developer goes from OOP to MVC to senior system design, by predicting, simulating, coding, and recalling. One running example ties every lesson together: a sports-court booking app (the learner's own project MONSPORT, `../MON-Sport` (a clone next to this repo, or `MONSPORT_DIR`), read-only for us).

UI text and lesson text: Vietnamese. Code identifiers: English. Code comments inside lesson code samples: Vietnamese is fine.

## Layout and owners

| Path | What | Owner |
|---|---|---|
| `server/` | Go 1.27 module `santap`, stdlib `net/http`, `modernc.org/sqlite` | backend agent |
| `app/src/app/`, `app/src/screens/`, `app/src/lib/`, `app/src/components/` | Expo Router routes, screens, API client, block renderer, code editor | shell agent |
| `app/src/theme.tsx`, `app/src/ui/` | tokens and UI primitives | lead (ask before changing; adding an optional prop is fine) |
| `app/src/sims/` | 2D simulations | sims agents (one folder per group: `sims/a/` to `sims/d/`) |
| `app/src/scenes3d/` | three.js scenes | 3D agent |
| `content/paths.json` | role paths (backend, fullstack, security, systems): steps of lesson ids | lead |
| `content/tracks.json` | syllabus: order, titles, sims, scenes, outline | lead |
| `content/lessons/<id>/` | one lesson | content agents |

Edit only the paths you own. Other agents work in the same folder at the same time. Do not run `git`, do not install packages (ask the lead in your report if one is missing), do not start servers on ports 8088 or 8081 (the lead uses them; use 8090+ and stop what you start).

Go is at `/d/runenv/go/bin` (`export PATH=/d/runenv/go/bin:$PATH`). No gcc, so no `-race` and no cgo.

## Lesson folder

```
content/lessons/<id>/
  meta.json
  lesson.md
  quiz.json
  cards.json
  exercises/<exId>/exercise.json + starter.<ext> + solution.<ext> + check file
```

### meta.json

```json
{ "summary": "one sentence", "goals": ["Sau bài này bạn ..."], "sources": [{ "title": "...", "url": "https://...", "kind": "docs" }] }
```

`kind`: `docs` | `book` | `paper` | `200lab` | `monsport`. For `monsport`, `url` is the repo-relative path. `title`, `minutes`, `scenes`, `sims` come from `tracks.json`.

### lesson.md

Three stages, each opened by a line `# doan`, `# hieu`, `# lam-theo` (in this order, all required):

- `# doan` (guess and see): a concrete incident in the booking app, one `:::predict`, then the simulation or 3D scene.
- `# hieu` (understand): the mechanism, step by step. The longest stage.
- `# lam-theo` (follow): a worked Go example (`:::walk`), one `:::parsons`, how MONSPORT does it (`:::monsport`), pitfalls and "when NOT to use it".

Markdown subset: `##`, `###`, paragraphs, `-` lists, `1.` lists, tables, fenced code with a language (` ```go title="booking.go" `), `>` quote. Inline: `**bold**`, `*italic*`, `` `code` ``, `[text](url)`. No nested lists, no HTML, no images.

Directives (each `:::` on its own line):

```
:::predict
q: Hai người bấm "Đặt" cùng lúc. Chuyện gì xảy ra?
- Một người được, một người nhận lỗi
* Cả hai cùng được, sân bị đặt trùng
- Cả hai cùng lỗi
why: Markdown giải thích, hiện sau khi chọn.
:::
```
(`*` marks the right option, exactly one.)

```
:::sim double-booking {"lock": false}
:::
:::scene computer-anatomy {"focus": "ram"}
:::
```
(JSON props optional. The body, optional, is a one-line task: what to try and what to look for.)

```
:::walk go booking.go
<code>
---
1-4 | Giải thích cho dòng 1 tới 4.
6 | Giải thích dòng 6.
:::
```

```
:::parsons go
prompt: Xếp các dòng để ...
tx.Begin()
	kiểm tra trùng
tx.Commit()
:::
```
(Lines in the right order; the UI shuffles them. Leading tabs are kept and shown. 5 to 9 lines, only one valid order.)

```
:::monsport apps/api/src/modules/bookings/booking-sync.ts
Markdown: what this real file does and why. May hold a fenced code block of at most 25 lines from the file.
:::
:::pitfall Tiêu đề ngắn
Markdown.
:::
:::key
Markdown: the one thing to remember. At most 2 per lesson.
:::
```

### quiz.json

Array of 5 to 7 items. Retrieval, not recognition of wording: mostly apply/analyse questions with a small situation or number.

```json
[
  { "kind": "single", "q": "md", "options": ["md"], "answer": [1], "why": "md" },
  { "kind": "multi", "q": "md", "options": ["md"], "answer": [0, 2], "why": "md" },
  { "kind": "number", "q": "md", "number": 40, "tolerance": 2, "unit": "request", "why": "md" }
]
```

Vary the position of the right option.

### cards.json

4 to 6 items `{ "front": "md question", "back": "md short answer" }`. One fact or one "why" per card.

### exercises

`exId`: `1-<slug>`, `2-<slug>` in rising difficulty. `exercise.json`:

```json
{ "title": "…", "kind": "go", "file": "booking.go", "lang": "go", "level": 1,
  "prompt": "md: context, what to write, examples, constraints", "hints": ["small nudge", "bigger", "almost the code"] }
```

`level`: 1 fill the gap, 2 write the function, 3 design. `lang`: `go` `sql` `javascript` `typescript` `html` `css` `dockerfile` `yaml` `nginx` `ini` `hcl`. TypeScript: kind `js`, a `.mts` file (`node --check` reads `.ts` as CommonJS); Node strips the types and does not check them, so no `enum`, `namespace`, or parameter properties.

| kind | learner file saved as | check file | how it runs |
|---|---|---|---|
| `go` | `file` | `check_test.go`, `package exercise` | `go test`, stdlib only, `package exercise` |
| `file` | `file` (for example `Dockerfile`, `deployment.yaml`) | `check_test.go` | Go test that reads the file with `os.ReadFile(file)` and checks it line by line |
| `sql` | (in memory) | `check.json` | SQLite in memory |
| `js` | `file` (for example `reducer.mjs`) | `check.test.mjs`, imports `./<file>` | `node --test` |

`starter.*` and `solution.*` take the extension of `file` (`starter.go`, `starter.mjs`, `starter.sql`, `starter.txt` for kind `file`).

`check.json` for SQL:

```json
{ "schema": "CREATE TABLE ...;", "cases": [ { "name": "có hai sân", "seed": "INSERT ...;", "after": "SELECT ... (optional)", "ordered": true } ],
  "must": ["regex"], "mustNot": ["regex"], "plan": "regex on EXPLAIN QUERY PLAN (optional)" }
```

For each case the judge runs schema + seed + the learner's SQL, then compares the rows with those of `solution.sql`. With `after`, it compares the rows of `after` instead (for INSERT, UPDATE, DDL). `plan` with `after` runs EXPLAIN on `after`.

Rules for checks: the starter must compile and FAIL. The solution must PASS. Test names and failure messages are Vietnamese and say what was expected, for example `t.Errorf("Đặt 19:00-20:00 khi đã có 19:30-20:30: muốn ErrTaken, nhận %v", err)`. Use 3 or more subtests (`t.Run`). The run takes under 3 seconds: no long sleeps. A test must catch the classic wrong solution of the lesson.

Verify with the real judge (built by the backend agent; when it is not there yet, write other lessons first):

```
cd server && go run ./cmd/verify <lessonId> [<lessonId>...]
```

It checks the format of every file, that solutions pass, and that starters fail. Zero findings is the definition of done.

## Writing rules for lessons

Reader: knows some Java/TypeScript, builds MONSPORT with AI agents, wants to understand deeply and remember. Address the reader as "bạn".

- Start from a concrete incident with numbers, then the mechanism, then the action. Say when NOT to use the thing.
- Sentences of at most 25 words. One idea per sentence. Common words. Keep English technical terms, and explain each at first use in the lesson.
- Explain why before how. Use one analogy at most, from sport courts or daily life, and say where it breaks.
- Length of `lesson.md`: 1100 to 1700 words plus code. Detailed, no filler.
- Every number is labelled as an example, or has a source.
- 200Lab lessons are paid material licensed to the learner. Read them to learn which ideas matter and which mistakes are typical. Then write from your own understanding: own incident, own numbers, own wording, own code, in the court-booking setting. No copied sentence, table, or example. Credit each lesson you read in `sources` with its title and url.
- Primary docs in `sources` (go.dev, postgresql.org, kubernetes.io, docs.docker.com, RFC, sre.google...). Give a URL only when you are sure it exists.
- MONSPORT quotes must be real: open the file first.

## HTTP API (JSON, same origin; dev: app on 8081 calls `http://localhost:8088`)

Single local learner, no accounts. The server listens on 127.0.0.1 by default.

```
GET  /api/health                       {ok:true}
GET  /api/catalog                      {tracks:[Track], today:Today, paths:[Path]}
GET  /api/lessons/{id}                 Lesson
POST /api/lessons/{id}/stage           {stage, done} -> Progress
POST /api/lessons/{id}/quiz            {answers:[[1],[0,2],[40]]} -> {score, total, items:[{correct, answer, number?, why}], progress}
PUT  /api/lessons/{id}/note            {text} -> Progress
POST /api/lessons/{id}/exercises/{ex}/run       {code} -> RunResult
PUT  /api/lessons/{id}/exercises/{ex}/draft     {code} -> {ok:true}
GET  /api/lessons/{id}/exercises/{ex}/solution  {code} (409 {error} until passed or 2 attempts)
GET  /api/review                       {due:[Card], dueCount, nextDueAt?}
POST /api/review/{cardId}              {grade:1|2|3|4} -> {dueAt, intervalDays}
GET  /api/notes                        {notes:[{lessonId, title, text, updatedAt}]}
GET  /api/stats                        {streak, days:[{date, count}], lessonsDone, lessonsTotal, exercisesPassed, exercisesTotal, cardsTotal, dueCount}
GET  /api/search?q=                    {hits:[{lessonId, title, track, snippet}]}
```

Errors: `{error: "Vietnamese sentence that says what to do"}` with a fitting status.

```ts
type StageId = 'doan' | 'hieu' | 'lam-theo' | 'tu-code' | 'nho-lai' | 'giai-thich'
type Progress = { stages: Record<StageId, boolean>, quizBest: number|null /*0..1*/, exercisesPassed: number, exercisesTotal: number, status: 'new'|'learning'|'done', pct: number }
type LessonRef = { id, title, minutes, summary, available: boolean, scenes: string[], sims: string[], progress: Progress }
type Track = { id, title, level: 'Nền'|'Junior'|'Middle'|'Senior', summary, lessons: LessonRef[] }
type Path = { id, title, summary, steps: { title, outcome, lessons: string[] }[] } // lesson ids; the client joins them with tracks
type Today = { continueLesson: {id,title,trackTitle}|null, dueCount: number, streak: number, minutesToday: number }
type Lesson = LessonRef & { track:{id,title,level}, goals: string[], sources: Source[], stages: { id:'doan'|'hieu'|'lam-theo', blocks: Block[] }[], quiz: QuizItem[] /* no answer, no why, no number */, exercises: Exercise[], note: string, prev?: {id,title}, next?: {id,title} }
type Exercise = { id, title, kind, file, lang, level, prompt: Block[], hints: string[], starter: string, draft: string|null, attempts: number, passed: boolean, solutionUnlocked: boolean }
type RunResult = { passed: boolean, tests: { name: string, passed: boolean, message: string }[], compileError: string|null, output: string, timedOut: boolean, durationMs: number, progress: Progress, solutionUnlocked: boolean }
type Card = { id: string, lessonId: string, lessonTitle: string, trackTitle: string, front: string, back: string, reps: number }

type Block =
 | { type:'h2'|'h3', text } | { type:'p', text } | { type:'quote', text }
 | { type:'ul'|'ol', items: string[] } | { type:'table', header: string[], rows: string[][] }
 | { type:'code', lang, title?: string, text }
 | { type:'predict', q, options: { text: string, correct: boolean }[], why }
 | { type:'sim'|'scene', id, props: object, task: string }
 | { type:'walk', lang, title: string, text: string, steps: { from: number, to: number, text: string }[] }
 | { type:'parsons', lang, prompt, lines: string[] }
 | { type:'monsport', path, blocks: Block[] } | { type:'pitfall', title, blocks: Block[] } | { type:'key', blocks: Block[] }
```

Text fields hold inline markdown. The client renders it.

Progress rules: a lesson is `done` when `doan`, `hieu`, `lam-theo` are marked, every exercise passed, quizBest >= 0.8, and the note has 80 characters or more. `tu-code`, `nho-lai`, `giai-thich` are computed by the server. The first quiz submission enrolls the lesson's cards in spaced review.

## Front-end contracts

Theme and primitives: read `app/src/theme.tsx` and `app/src/ui/index.tsx` first, and use them for every control and text.

```ts
// app/src/sims/types.ts
export type SimDef = { id: string; title: string; hint: string; Component: React.ComponentType<{ props?: Record<string, unknown> }> }
// app/src/sims/index.ts (lead) merges the index.ts of each group folder, each exporting `SIMS: SimDef[]`
// app/src/scenes3d/index.ts (3D agent) exports SCENES: { id, title, hint }[] and
//   Scene3D: React.ComponentType<{ id: string; props?: Record<string, unknown>; height?: number; onNavigate?: (trackId: string) => void }>
//   index.web.ts(x) holds the real one, index.ts(x) a native fallback that lists the parts and steps as text
```

Quality floor for sims and scenes:
- It teaches one idea. The learner changes something (slider, switch, button), sees the consequence, and a one-line live caption in Vietnamese says what just happened and why.
- The learner drives it: Run, Pause, Step (one step), Reset. No endless autoplay. Respect reduced motion.
- State logic lives in a pure TypeScript function (`step(state, input)`), separate from the drawing.
- Works at 340 px wide. Keyboard reachable, visible focus. Colour is never the only signal.
- Clean up timers, listeners, and WebGL resources on unmount.

## Settled details (from the server)

- JSON files are strict: an unknown field is an error. `verify` also enforces that each sim and scene listed in `tracks.json` is embedded, 5 to 9 parsons lines and at most 2 `:::key` blocks. A walk range outside the code makes the lesson unavailable.
- `pct` is 0..100, `quizBest` is 0..1, quiz `score` counts right answers.
- Cards are due right after the first quiz. Grade 1 comes back in 10 minutes.
- `prev` and `next` skip unavailable lessons. `lessonsTotal` counts the whole syllabus, `exercisesTotal` only available lessons.
- Running code saves it as the draft. A compile error counts as an attempt.
- SQL comparison ignores column names. A syntax error is a `compileError`.
- Go test names show `_` as a space, so avoid names like `court_id` in `t.Run`.
