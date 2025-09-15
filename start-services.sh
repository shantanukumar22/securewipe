#!/bin/bash

# Start all SecureWipe services

echo "Starting SecureWipe services..."

# Function to start a service
start_service() {
    local service_name=$1
    local service_dir=$2
    local port=$3
    
    echo "Starting $service_name on port $port..."
    cd "$service_dir"
    npm start &
    local pid=$!
    echo "$service_name started with PID $pid"
    echo $pid > "../${service_name}.pid"
    cd ..
}

# Start auth service
start_service "auth-service" "services/auth" "3001"

# Start verify service  
start_service "verify-service" "services/verify" "3002"

echo ""
echo "All services started!"
echo "Auth service: http://localhost:3001"
echo "Verify service: http://localhost:3002"
echo ""
echo "To stop services, run: ./stop-services.sh"
echo "To view logs, check the service directories"
