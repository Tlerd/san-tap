package exercise

import "strconv"

type Field struct {
	Name    string
	NonNull bool
	Value   any
	Err     string
	Fields  []Field // object
	Items   []Field // danh sách
}

type Error struct {
	Path    string
	Message string
}

// Execute bản đầu: field lỗi thì null, không lan đi đâu.
func Execute(fields []Field) (data map[string]any, errs []Error) {
	data = map[string]any{}
	for _, f := range fields {
		data[f.Name] = resolve(f, f.Name, &errs)
	}
	return data, errs
}

func resolve(f Field, path string, errs *[]Error) any {
	if f.Err != "" {
		*errs = append(*errs, Error{path, f.Err})
		return nil
	}
	if f.Fields != nil {
		obj := map[string]any{}
		for _, c := range f.Fields {
			obj[c.Name] = resolve(c, path+"."+c.Name, errs)
		}
		return obj
	}
	if f.Items != nil {
		list := []any{}
		for i, c := range f.Items {
			list = append(list, resolve(c, path+"."+strconv.Itoa(i), errs))
		}
		return list
	}
	return f.Value
}
