#!/bin/bash
set -e

# Install/sync dependencies
npm install --legacy-peer-deps

# DB migrations run automatically on server boot via runMigrations() in server/schema.js
# No manual migration step needed here.
