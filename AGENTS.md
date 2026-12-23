# Sân Tập

Local learning web app: Go API + SQLite in `server/`, Expo React Native Web in `app/`, lessons as files in `content/`. One learner, no accounts. `docs/contract.md` is the spec for the content format, the HTTP API, and the sim and scene contracts.

## Commands

- `node scripts/start.mjs`: builds the web app when it is missing, then serves everything on http://localhost:8080. `--build` forces a new web build.
- `node scripts/check.mjs`: Go vet and tests, content verify, app type-check and tests. Work is done when it passes. Name parts to run only them: `node scripts/check.mjs server content app`.
- `cd server && go run ./cmd/verify <lessonId>`: checks one lesson and runs its exercises.
- `cd app && npm run web`: dev server on port 8081; it calls the API on 8080.

Go lives in `D:\runenv\go` (on the user PATH). There is no gcc: no cgo, no `-race`.

## Rules

- UI and lesson text in Vietnamese, identifiers in English.
- The judge runs the learner's code on this machine. Keep the loopback bind and the Host and Origin checks.
- A lesson lives in `content/lessons/<id>/` and is listed in `content/tracks.json`. Starters must fail and solutions must pass.
- `docs/ghi-chu/` holds notes on 200Lab lessons that are licensed to the learner. Keep it private: no publishing, no copied sentences in lessons.
- Sim and scene logic is pure TypeScript with `*.test.ts` next to it. Drawing code holds no rules.
- Use `app/src/ui` and `app/src/theme.tsx`; add no second set of buttons or colours.
