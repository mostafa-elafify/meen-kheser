#!/bin/sh
# Renders each scene of video/scenes.json to a 1280x720 PNG through headless Chrome (caption bar included).
PORT=${PORT:-8913} node scripts/serve-static.mjs & SP=$!; sleep 1
node -e "
const s=JSON.parse(require('fs').readFileSync('video/scenes.json'));
for(const x of s) console.log(x.id+'\t'+x.hash+'&cap='+encodeURIComponent(x.cap));" | while IFS="$(printf '\t')" read id h; do
google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=1280,720 --virtual-time-budget=9000 --screenshot=video/$id.png "http://localhost:${PORT:-8913}/index.html#$h" >/dev/null 2>&1; done; kill $SP
