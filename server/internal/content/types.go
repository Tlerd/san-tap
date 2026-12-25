// Package content reads the syllabus and the lesson folders into typed values.
package content

// Track is one entry of tracks.json.
type Track struct {
	ID      string        `json:"id"`
	Title   string        `json:"title"`
	Level   string        `json:"level"`
	Summary string        `json:"summary"`
	Lessons []LessonEntry `json:"lessons"`
}

// Path is one role path of paths.json: lessons to study for one goal.
type Path struct {
	ID      string     `json:"id"`
	Title   string     `json:"title"`
	Summary string     `json:"summary"`
	Steps   []PathStep `json:"steps"`
}

type PathStep struct {
	Title   string   `json:"title"`
	Outcome string   `json:"outcome"`
	Lessons []string `json:"lessons"`
}

// LessonEntry is the syllabus line of a lesson. The lesson folder may not exist yet.
type LessonEntry struct {
	ID        string   `json:"id"`
	Title     string   `json:"title"`
	Minutes   int      `json:"minutes"`
	Scenes    []string `json:"scenes"`
	Sims      []string `json:"sims"`
	Outline   string   `json:"outline"`
	ReadFrom  []string `json:"readFrom"`
	Exercises []string `json:"exercises"`
}

// Lesson is one parsed lesson folder.
type Lesson struct {
	ID        string
	Meta      Meta
	Stages    []Stage
	Quiz      []QuizItem
	Cards     []Card
	Exercises []Exercise
}

type Meta struct {
	Summary string   `json:"summary"`
	Goals   []string `json:"goals"`
	Sources []Source `json:"sources"`
}

type Source struct {
	Title string `json:"title"`
	URL   string `json:"url"`
	Kind  string `json:"kind"`
}

type Stage struct {
	ID     string  `json:"id"`
	Blocks []Block `json:"blocks"`
}

// QuizItem keeps the answer. Never send it to the client before grading.
type QuizItem struct {
	Kind      string   `json:"kind"`
	Q         string   `json:"q"`
	Options   []string `json:"options"`
	Answer    []int    `json:"answer"`
	Number    *float64 `json:"number"`
	Tolerance float64  `json:"tolerance"`
	Unit      string   `json:"unit"`
	Why       string   `json:"why"`
}

type Card struct {
	Front string `json:"front"`
	Back  string `json:"back"`
}

// Exercise holds the files of one exercise folder.
type Exercise struct {
	ID       string
	Title    string
	Kind     string // go, file, sql, js
	File     string
	Lang     string
	Level    int
	Prompt   []Block
	Hints    []string
	Starter  string
	Solution string
	Check    string // content of the check file
}

// Exercise returns the exercise with this id.
func (l *Lesson) Exercise(id string) (*Exercise, bool) {
	for i := range l.Exercises {
		if l.Exercises[i].ID == id {
			return &l.Exercises[i], true
		}
	}
	return nil, false
}
