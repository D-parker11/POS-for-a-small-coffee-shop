#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export PORT=5181
url=http://127.0.0.1:5181
ready() {
  curl -fsS --max-time 2 "$url/api/session" 2>/dev/null | grep -q '"setup":'
}
if ready; then
  echo "CoffeePOS is already running at $url"
  open "$url" 2>/dev/null || echo "Open $url in your browser"
  exit
fi
echo "Keep this Terminal window open while using CoffeePOS. Press Control+C to stop."
(
  for attempt in {1..45}; do
    sleep 1
    if ready; then open "$url" 2>/dev/null || echo "Open $url in your browser"; exit; fi
  done
) &
watcher=$!
trap 'kill "$watcher" 2>/dev/null || true' EXIT
npm run dev
