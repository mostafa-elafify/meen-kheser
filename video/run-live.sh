#!/bin/bash
# Live SIE run for the demo video: starts a local open-source sie-server, runs the real scripts, prints their output.
cd "$(dirname "$0")/.."; source ~/sievenv/bin/activate
wait_up(){ for i in $(seq 1 90); do curl -s -o /dev/null localhost:$1/ && return 0; sleep 2; done; return 1; }
echo "\$ sie-server serve --device cpu --port 8767 --models docling:ocr"
sie-server serve --device cpu --port 8767 --models docling:ocr > /tmp/sie-doc.log 2>&1 & P=$!; wait_up 8767
echo "\$ python scripts/desk-extract.py   # SIE extract: docling (PDF) and docling:ocr (image)"
SIE_BASE_URL=http://localhost:8767 python scripts/desk-extract.py; kill $P; wait $P 2>/dev/null; sleep 3
echo; echo "\$ sie-server serve --device cpu --port 8765 --models intfloat/multilingual-e5-small"
sie-server serve --device cpu --port 8765 --models intfloat/multilingual-e5-small > /tmp/sie-e5.log 2>&1 & P=$!; wait_up 8765
echo "\$ SIE_BASE_URL=http://localhost:8765 SIE_MODEL=intfloat/multilingual-e5-small npm run desk   # SIE encode"
SIE_BASE_URL=http://localhost:8765 SIE_MODEL=intfloat/multilingual-e5-small npm run desk 2>&1 | grep -v "^$" | tail -3
echo; echo "\$ SIE_BASE_URL=http://localhost:8765 SIE_MODEL=intfloat/multilingual-e5-small node tests/desk.mjs"
SIE_BASE_URL=http://localhost:8765 SIE_MODEL=intfloat/multilingual-e5-small node tests/desk.mjs 2>&1 | tail -15
kill $P; wait $P 2>/dev/null
