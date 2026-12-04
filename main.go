// Expression Mirror serves its embedded exhibit to a browser on the same machine.
package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

//go:embed web
var exhibit embed.FS

func browser() (string, error) {
	candidates := []string{"firefox", "chromium", "chromium-browser", "google-chrome"}
	if runtime.GOOS == "windows" {
		candidates = nil
		for _, root := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
			if root == "" {
				continue
			}
			for _, name := range []string{"Microsoft/Edge/Application/msedge.exe", "Chromium/Application/chrome.exe", "Google/Chrome/Application/chrome.exe", "Mozilla Firefox/firefox.exe"} {
				candidates = append(candidates, filepath.Join(root, name))
			}
		}
	}
	if custom := os.Getenv("MIRROR_BROWSER"); custom != "" {
		candidates = []string{custom}
	}
	for _, path := range candidates {
		if exe, err := exec.LookPath(path); err == nil {
			return exe, nil
		}
	}
	return "", fmt.Errorf("Install Chromium, Firefox, Chrome or Edge, or set MIRROR_BROWSER to the browser executable")
}

func run() error {
	const address = "127.0.0.1:47653"
	serveOnly := len(os.Args) == 2 && os.Args[1] == "--serve"
	files, err := fs.Sub(exhibit, "web")
	if err != nil {
		return err
	}
	listener, err := net.Listen("tcp4", address)
	if err != nil {
		return fmt.Errorf("Cannot open local port 47653. Close any running mirror first. %w", err)
	}
	defer listener.Close()
	static := http.FileServer(http.FS(files))
	server := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address || (r.Method != "GET" && r.Method != "HEAD") {
			http.Error(w, "Forbidden", http.StatusForbidden)
			return
		}
		w.Header().Set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-store")
		static.ServeHTTP(w, r)
	})}
	if serveOnly {
		fmt.Println("http://" + address)
		return server.Serve(listener)
	}
	path, err := browser()
	if err != nil {
		return err
	}
	profile, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	kind := strings.ToLower(filepath.Base(path))
	profile = filepath.Join(profile, "expression-mirror", kind)
	if runtime.GOOS == "linux" {
		home, _ := os.UserHomeDir()
		snap := ""
		if strings.Contains(kind, "firefox") {
			snap = "firefox"
		} else if strings.Contains(kind, "chromium") {
			snap = "chromium"
		}
		if snap != "" {
			if _, err := os.Stat("/snap/" + snap + "/current"); err == nil {
				profile = filepath.Join(home, "snap", snap, "common", "expression-mirror")
			}
		}
	}
	if err := os.MkdirAll(profile, 0700); err != nil {
		return err
	}
	origin := "http://" + address
	if err := cameraProfile(profile, kind, origin); err != nil {
		return fmt.Errorf("Cannot prepare the kiosk camera setting: %w", err)
	}
	url := origin + "/"
	args := []string{"--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--kiosk", url}
	if strings.Contains(kind, "firefox") {
		args = []string{"--no-remote", "--profile", profile, "--kiosk", url}
	}
	if strings.Contains(kind, "msedge") {
		args = []string{"--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--start-fullscreen", "--app=" + url}
	}
	go server.Serve(listener)
	defer server.Close()
	return exec.Command(path, args...).Run()
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		notify(err.Error())
		os.Exit(1)
	}
}
