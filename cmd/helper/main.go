package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

type Command struct {
	Action   string            `json:"action"`
	Device   string            `json:"device"`
	Passes   int               `json:"passes"`
	Confirm  string            `json:"confirm"`
	Token    string            `json:"token"`
	Options  map[string]string `json:"options"`
}

type Response struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
	Error   string      `json:"error,omitempty"`
}

type DiskInfo struct {
	Name       string `json:"name"`
	Size       string `json:"size"`
	Model      string `json:"model"`
	Serial     string `json:"serial"`
	Mountpoint string `json:"mountpoint"`
	Type       string `json:"type"`
}

func main() {
	// Check for token argument
	if len(os.Args) < 3 || os.Args[1] != "--token" {
		log.Fatal("Usage: helper --token <token>")
	}

	token := os.Args[2]
	
	// Simple token validation (in production, use proper authentication)
	if token == "" {
		log.Fatal("Invalid token")
	}

	// Read commands from stdin
	scanner := bufio.NewScanner(os.Stdin)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}

		var cmd Command
		if err := json.Unmarshal([]byte(line), &cmd); err != nil {
			sendResponse(Response{
				Success: false,
				Error:   "Invalid JSON command: " + err.Error(),
			})
			continue
		}

		// Validate token
		if cmd.Token != token {
			sendResponse(Response{
				Success: false,
				Error:   "Invalid token",
			})
			continue
		}

		// Process command
		response := processCommand(cmd)
		sendResponse(response)
	}

	if err := scanner.Err(); err != nil {
		log.Printf("Error reading input: %v", err)
	}
}

func processCommand(cmd Command) Response {
	switch cmd.Action {
	case "enum":
		return enumerateDisks()
	case "scan":
		return scanDevice(cmd)
	case "install":
		return installTools()
	case "wipe":
		return wipeDevice(cmd)
	case "status":
		return checkStatus()
	default:
		return Response{
			Success: false,
			Error:   "Unknown action: " + cmd.Action,
		}
	}
}

func enumerateDisks() Response {
	var disks []DiskInfo

	if runtime.GOOS == "windows" {
		// Use PowerShell to enumerate disks on Windows
		cmd := exec.Command("powershell.exe", "-NoProfile", "-Command", `
			Get-Disk | Select-Object Number,FriendlyName,SerialNumber,Size,HealthStatus |
			ConvertTo-Json -Depth 3
		`)
		
		output, err := cmd.Output()
		if err != nil {
			return Response{
				Success: false,
				Error:   "Failed to enumerate disks: " + err.Error(),
			}
		}

		// Parse PowerShell output (simplified)
		// In a real implementation, you'd properly parse the JSON
		disks = []DiskInfo{
			{Name: "C:", Size: "500GB", Model: "Samsung SSD", Serial: "S12345", Mountpoint: "C:", Type: "disk"},
		}
	} else {
		// Use lsblk on Linux
		cmd := exec.Command("lsblk", "-o", "NAME,SIZE,MODEL,SERIAL,MOUNTPOINT,TYPE", "-J")
		output, err := cmd.Output()
		if err != nil {
			return Response{
				Success: false,
				Error:   "Failed to enumerate disks: " + err.Error(),
			}
		}

		// Parse lsblk JSON output
		var lsblkOutput struct {
			Blockdevices []struct {
				Name       string `json:"name"`
				Size       string `json:"size"`
				Model      string `json:"model"`
				Serial     string `json:"serial"`
				Mountpoint string `json:"mountpoint"`
				Type       string `json:"type"`
				Children   []struct {
					Name       string `json:"name"`
					Size       string `json:"size"`
					Mountpoint string `json:"mountpoint"`
					Type       string `json:"type"`
				} `json:"children"`
			} `json:"blockdevices"`
		}

		if err := json.Unmarshal(output, &lsblkOutput); err != nil {
			return Response{
				Success: false,
				Error:   "Failed to parse disk information: " + err.Error(),
			}
		}

		for _, device := range lsblkOutput.Blockdevices {
			if device.Type == "disk" {
				disks = append(disks, DiskInfo{
					Name:   device.Name,
					Size:   device.Size,
					Model:  device.Model,
					Serial: device.Serial,
					Type:   device.Type,
				})

				// Add partitions
				for _, child := range device.Children {
					if child.Type == "part" && child.Mountpoint != "" {
						disks = append(disks, DiskInfo{
							Name:       child.Name,
							Size:       child.Size,
							Model:      device.Model,
							Serial:     device.Serial,
							Mountpoint: child.Mountpoint,
							Type:       child.Type,
						})
					}
				}
			}
		}
	}

	return Response{
		Success: true,
		Data:    disks,
	}
}

func scanDevice(cmd Command) Response {
	// This would implement file scanning
	// For now, return a mock response
	return Response{
		Success: true,
		Message: "Scan completed",
		Data: map[string]interface{}{
			"files_found": 42,
			"scan_time":   time.Now().Format(time.RFC3339),
		},
	}
}

func installTools() Response {
	if runtime.GOOS == "windows" {
		// On Windows, we'd check for sdelete.exe and provide instructions
		return Response{
			Success: false,
			Message: "Please download sdelete.exe from Microsoft Sysinternals and place it in the tools directory",
		}
	} else {
		// On Linux, we'd use package manager
		distro := detectLinuxDistro()
		var installCmd string

		switch distro {
		case "ubuntu", "debian":
			installCmd = "sudo apt update && sudo apt install -y shred hdparm nvme-cli util-linux wipe"
		case "fedora", "rhel", "centos":
			installCmd = "sudo dnf install -y coreutils hdparm nvme-cli util-linux wipe"
		default:
			return Response{
				Success: false,
				Error:   "Unsupported Linux distribution: " + distro,
			}
		}

		// Execute the install command
		cmd := exec.Command("bash", "-c", installCmd)
		output, err := cmd.CombinedOutput()
		if err != nil {
			return Response{
				Success: false,
				Error:   "Failed to install tools: " + err.Error(),
				Data:    string(output),
			}
		}

		return Response{
			Success: true,
			Message: "Tools installed successfully",
			Data:    string(output),
		}
	}
}

func wipeDevice(cmd Command) Response {
	// Validate confirmation
	if cmd.Confirm != "PERMANENT_ERASE" {
		return Response{
			Success: false,
			Error:   "Invalid confirmation string",
		}
	}

	// Validate device
	if cmd.Device == "" {
		return Response{
			Success: false,
			Error:   "No device specified",
		}
	}

	// Set default passes if not specified
	if cmd.Passes == 0 {
		cmd.Passes = 3
	}

	var wipeCmd *exec.Cmd

	if runtime.GOOS == "windows" {
		// Use sdelete on Windows
		sdeletePath := "sdelete.exe" // In production, use full path
		wipeCmd = exec.Command(sdeletePath, "-p", fmt.Sprintf("%d", cmd.Passes), "-s", "-z", cmd.Device)
	} else {
		// Use shred on Linux
		wipeCmd = exec.Command("shred", "-v", "-n", fmt.Sprintf("%d", cmd.Passes), "-z", cmd.Device)
	}

	// Start the command
	stdout, err := wipeCmd.StdoutPipe()
	if err != nil {
		return Response{
			Success: false,
			Error:   "Failed to create stdout pipe: " + err.Error(),
		}
	}

	stderr, err := wipeCmd.StderrPipe()
	if err != nil {
		return Response{
			Success: false,
			Error:   "Failed to create stderr pipe: " + err.Error(),
		}
	}

	if err := wipeCmd.Start(); err != nil {
		return Response{
			Success: false,
			Error:   "Failed to start wipe command: " + err.Error(),
		}
	}

	// Stream output
	go func() {
		scanner := bufio.NewScanner(stdout)
		for scanner.Scan() {
			fmt.Printf("STDOUT: %s\n", scanner.Text())
		}
	}()

	go func() {
		scanner := bufio.NewScanner(stderr)
		for scanner.Scan() {
			fmt.Printf("STDERR: %s\n", scanner.Text())
		}
	}()

	// Wait for completion
	if err := wipeCmd.Wait(); err != nil {
		return Response{
			Success: false,
			Error:   "Wipe command failed: " + err.Error(),
		}
	}

	return Response{
		Success: true,
		Message: "Wipe completed successfully",
	}
}

func checkStatus() Response {
	// Check if required tools are available
	tools := make(map[string]bool)

	if runtime.GOOS == "windows" {
		tools["sdelete"] = checkCommandExists("sdelete.exe")
	} else {
		tools["shred"] = checkCommandExists("shred")
		tools["hdparm"] = checkCommandExists("hdparm")
		tools["wipe"] = checkCommandExists("wipe")
	}

	return Response{
		Success: true,
		Data:    tools,
	}
}

func checkCommandExists(command string) bool {
	_, err := exec.LookPath(command)
	return err == nil
}

func detectLinuxDistro() string {
	// Read /etc/os-release
	file, err := os.Open("/etc/os-release")
	if err != nil {
		return "unknown"
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := scanner.Text()
		if strings.HasPrefix(line, "ID=") {
			id := strings.TrimPrefix(line, "ID=")
			id = strings.Trim(id, "\"")
			return id
		}
	}

	return "unknown"
}

func sendResponse(response Response) {
	jsonData, err := json.Marshal(response)
	if err != nil {
		log.Printf("Failed to marshal response: %v", err)
		return
	}

	fmt.Println(string(jsonData))
}
