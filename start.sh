#!/usr/bin/env bash
# Exit on error
set -o errexit

echo "--- Starting Application ---"
cd backend
uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
