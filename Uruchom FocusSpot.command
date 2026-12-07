#!/bin/bash
# Dwuklik w Finderze uruchamia lokalny serwer i otwiera FocusSpot w przeglądarce.
cd "$(dirname "$0")" || exit 1
PORT=8080
while lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT+1)); done
URL="http://localhost:$PORT"
echo "FocusSpot: $URL  (zamknij to okno, aby zatrzymać serwer)"
( sleep 1; open -a "Brave Browser" "$URL" 2>/dev/null || open "$URL" ) &
if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v node >/dev/null 2>&1; then
  node scripts/serve.mjs "$PORT"
else
  echo "Brak python3 i node. Zainstaluj narzędzia: xcode-select --install"; read -r
fi
