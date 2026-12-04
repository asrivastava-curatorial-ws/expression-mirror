package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Seed only the app's private browser profile. Existing Chromium decisions,
// including a denial, take precedence over this first-run default.
func cameraProfile(profile, kind, origin string) error {
	var path string
	if strings.Contains(kind, "firefox") {
		path = filepath.Join(profile, "user.js")
	} else {
		dir := filepath.Join(profile, "Default")
		if err := os.MkdirAll(dir, 0700); err != nil {
			return err
		}
		path = filepath.Join(dir, "Preferences")
	}
	raw, err := os.ReadFile(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	var out []byte
	if strings.Contains(kind, "firefox") {
		rules := base64.StdEncoding.EncodeToString([]byte("origin\tcamera\t1\t" + origin + "\n"))
		line := []byte("user_pref(\"permissions.manager.defaultsUrl\", \"data:text/plain;base64," + rules + "\");")
		if bytes.Contains(raw, line) {
			return nil
		}
		out = append(append(append(raw, '\n'), line...), '\n')
	} else {
		root := map[string]any{}
		if len(raw) > 0 {
			d := json.NewDecoder(bytes.NewReader(raw))
			d.UseNumber()
			if err := d.Decode(&root); err != nil {
				return err
			}
		}
		if root == nil {
			return fmt.Errorf("empty kiosk profile preferences")
		}
		node := root
		for _, key := range []string{"profile", "content_settings", "exceptions", "media_stream_camera"} {
			if node[key] == nil {
				node[key] = map[string]any{}
			}
			next, ok := node[key].(map[string]any)
			if !ok {
				return fmt.Errorf("unexpected kiosk profile field %s", key)
			}
			node = next
		}
		if _, ok := node[origin+",*"]; ok {
			return nil
		}
		node[origin+",*"] = map[string]any{"setting": 1}
		out, err = json.Marshal(root)
		if err != nil {
			return err
		}
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".mirror-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(out); err != nil {
		f.Close()
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	return os.Rename(f.Name(), path)
}
