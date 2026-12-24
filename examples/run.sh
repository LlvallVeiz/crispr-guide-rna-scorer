#!/usr/bin/env bash
# Run the bundled synthetic example end to end.
# Usage (from the repository root):  bash examples/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Ranked guide scan (table) =="
node src/cli.js scan --input examples/target.fasta --background examples/background.fasta

echo
echo "== JSON report -> examples/report.json =="
node src/cli.js scan --input examples/target.fasta --background examples/background.fasta \
  --format json --output examples/report.json

echo
echo "== Score a single guide =="
node src/cli.js score --guide GACATCGTACCTGAAGTACG

echo
echo "== Off-target candidates for the top guide =="
node src/cli.js offtarget --guide GACATCGTACCTGAAGTACG --background examples/background.fasta

echo
echo "== Preview figure (needs Python + matplotlib) =="
python3 tools/make_preview.py
