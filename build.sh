#!/usr/bin/env bash
# Exit on error
set -o errexit

echo "--- Building Frontend ---"
cd frontend
npm install
npm run build
cd ..

echo "--- Building Backend ---"
cd backend
pip install -r requirements.txt

echo "--- Build Complete ---"
