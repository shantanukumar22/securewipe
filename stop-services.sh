#!/bin/bash

# Stop all SecureWipe services

echo "Stopping SecureWipe services..."

# Function to stop a service
stop_service() {
    local service_name=$1
    local pid_file="${service_name}.pid"
    
    if [ -f "$pid_file" ]; then
        local pid=$(cat "$pid_file")
        if kill -0 "$pid" 2>/dev/null; then
            echo "Stopping $service_name (PID $pid)..."
            kill "$pid"
            rm "$pid_file"
            echo "$service_name stopped"
        else
            echo "$service_name was not running"
            rm "$pid_file"
        fi
    else
        echo "$service_name PID file not found"
    fi
}

# Stop auth service
stop_service "auth-service"

# Stop verify service
stop_service "verify-service"

echo "All services stopped!"
