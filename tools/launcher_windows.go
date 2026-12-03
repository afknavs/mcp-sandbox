// Windows resolves bin/launch to launch.exe. Unix executes the shell script.
// Keep all runtime discovery in windows.cmd. This adapter only selects it.
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
)

func main() {
	self, err := os.Executable()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	// The command is constant. No student input is interpreted by cmd.exe.
	line := "call windows.cmd"
	if len(os.Args) == 2 && os.Args[1] == "--version" {
		line += " --version"
	}
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "cmd.exe"), "/d", "/s", "/c", line)
	cmd.Dir = filepath.Dir(self)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		if failure, ok := err.(*exec.ExitError); ok {
			os.Exit(failure.ExitCode())
		}
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
