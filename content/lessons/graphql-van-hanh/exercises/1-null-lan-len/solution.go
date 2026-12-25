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

func Execute(fields []Field) (data map[string]any, errs []Error) {
	data = map[string]any{}
	failed := false
	for _, f := range fields {
		v, bubble := resolve(f, f.Name, &errs)
		data[f.Name] = v
		failed = failed || bubble
	}
	if failed {
		data = nil
	}
	return data, errs
}

// resolve trả giá trị của field, và cho biết cha có phải thành null không.
func resolve(f Field, path string, errs *[]Error) (value any, bubble bool) {
	switch {
	case f.Err != "":
		*errs = append(*errs, Error{path, f.Err})
		return nil, f.NonNull
	case f.Fields != nil:
		obj := map[string]any{}
		bad := false
		for _, c := range f.Fields {
			v, b := resolve(c, path+"."+c.Name, errs)
			obj[c.Name] = v
			bad = bad || b
		}
		if bad {
			return nil, f.NonNull
		}
		return obj, false
	case f.Items != nil:
		list := []any{}
		bad := false
		for i, c := range f.Items {
			v, b := resolve(c, path+"."+strconv.Itoa(i), errs)
			list = append(list, v)
			bad = bad || b
		}
		if bad {
			return nil, f.NonNull
		}
		return list, false
	case f.Value == nil && f.NonNull:
		*errs = append(*errs, Error{path, "null ở field non-null"})
		return nil, true
	}
	return f.Value, false
}
