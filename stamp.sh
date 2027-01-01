#!/bin/sh
# Set every ?v= stamp to the first 8 characters of the file's sha1. Order matters: live.js names live-sdk.js.
cd "$(dirname "$0")" || exit 1
v() { sha1sum "$1" | cut -c1-8; }
sed -i.bak "s|live-sdk\.js?v=[^']*'|live-sdk.js?v=$(v live-sdk.js)'|" live.js
for f in core.js live-config.js live.js; do sed -i.bak "s|src=\"$f?v=[^\"]*\"|src=\"$f?v=$(v $f)\"|" index.html; done
rm -f live.js.bak index.html.bak
grep -o '[a-z-]*\.js?v=[0-9a-f]*' live.js index.html
