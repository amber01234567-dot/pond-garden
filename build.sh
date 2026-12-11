#!/bin/sh
# 把 src/ 裡的模組依檔名順序接成 game.js，再和頁面外殼組成 index.html
cd "$(dirname "$0")"
cat src/*.js > game.js
{ cat head.html; echo '<script>'; cat game.js; echo '</script>'; cat tail.html; } > index.html
node --check game.js && echo "built $(wc -c < index.html) bytes"
