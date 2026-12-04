package main

import "os/exec"

func notify(message string) {
	if path, e := exec.LookPath("zenity"); e == nil {
		_ = exec.Command(path, "--error", "--title=Expression Mirror", "--text", message).Run()
	}
}
