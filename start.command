#!/bin/zsh
# Double-click to play. Uses Node if present, otherwise the Python that ships with Xcode tools.
cd "${0:A:h}"
found=(${commands[node]} ~/.nvm/versions/node/*/bin/node(NOn) /opt/homebrew/bin/node(N) /usr/local/bin/node(N))
if (( $#found )); then exec "$found[1]" server.mjs --open; fi
(sleep 1; open "http://localhost:5178/") &
exec /usr/bin/python3 -m http.server 5178 --bind 127.0.0.1
