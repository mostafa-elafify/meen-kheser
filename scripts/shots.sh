#!/bin/sh
# Screenshots of the running app through headless Chrome (deep links: #open=N, #approve=N, #tab=sie)
PORT=${PORT:-8765} node scripts/serve-static.mjs & SP=$!; sleep 1
for spec in "list:#" "open2:#open=2" "approved:#open=1&approve=1" "sie:#tab=sie" "up:#tab=upload"; do n=${spec%%:*}; h=${spec#*:}
google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=1100,${H:-1500} --virtual-time-budget=8000 --screenshot=shots/$n.png "http://localhost:${PORT:-8765}/index.html$h" >/dev/null 2>&1; done; kill $SP
