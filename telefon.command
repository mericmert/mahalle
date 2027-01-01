#!/bin/zsh
# Double-click to play on a phone or tablet in the same Wi-Fi network. Prints the address to open there. Needs Node.
cd "${0:A:h}"
found=(${commands[node]} ~/.nvm/versions/node/*/bin/node(NOn) /opt/homebrew/bin/node(N) /usr/local/bin/node(N))
if (( $#found )); then exec "$found[1]" server.mjs --phone; fi
echo "Telefonda oynamak için bu Mac’te Node kurulu olmalı: https://nodejs.org"
