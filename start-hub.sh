#!/bin/bash
# Start AgentHub API server if not already running
if ! pgrep -f "uvicorn app.main:app" > /dev/null; then
  cd /home/jux/workspace/boards
  nohup uvicorn app.main:app --host 0.0.0.0 --port 8000 > /tmp/agenthub.log 2>&1 &
  echo "AgentHub started on :8000"
else
  echo "AgentHub already running"
fi
