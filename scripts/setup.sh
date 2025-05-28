#!/usr/bin/env bash
set -euo pipefail

# Ensure the correct Node version is active when nvm is installed
if command -v nvm >/dev/null 2>&1 && [ -f .nvmrc ]; then
  nvm use
fi

# Install dependencies
npm install

# Inform the user how to run tests and build
cat <<'EOM'
Dependencies installed.
You can now run:
  npm test      # run the Jest test suite
  npm run build # build the Next.js application
EOM
