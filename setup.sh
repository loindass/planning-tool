#!/usr/bin/env bash
# Set up the project: install dependencies, run tests and build.
# Usage: bash setup.sh

set -euo pipefail

# Ensure correct Node version if nvm is available
if [ -f .nvmrc ] && command -v nvm >/dev/null 2>&1; then
  nvm use
fi

# Install dependencies
npm install

# Run Jest tests
npm test

# Build the Next.js app
npm run build
