#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
label=local.coffeepos.server
domain=gui/$(id -u)
agent="$HOME/Library/LaunchAgents/$label.plist"
logs="$HOME/Library/Logs/CoffeePOS"
umask 077
nodebin=$(command -v node)
"$nodebin" --env-file-if-exists=.env --check server/index.js
[[ -d node_modules ]] || { echo "Install dependencies with npm ci first."; exit 1; }
tmp=$(mktemp -d)
trap 'rm -f "$tmp/job.plist"; rmdir "$tmp"' EXIT
"$nodebin" --input-type=module - "$label" "$logs" <<'JS' | plutil -convert xml1 -o "$tmp/job.plist" -- -
const [Label,logs]=process.argv.slice(2)
console.log(JSON.stringify({
 Label,WorkingDirectory:process.cwd(),
 ProgramArguments:[process.execPath,'--env-file-if-exists=.env','server/index.js'],
 EnvironmentVariables:{PORT:'5181'},
 RunAtLoad:true,KeepAlive:true,ThrottleInterval:15,
 StandardOutPath:logs+'/server.log',StandardErrorPath:logs+'/error.log'
}))
JS
plutil -lint "$tmp/job.plist"
if [[ ${1:-} == --check ]]; then
  plutil -p "$tmp/job.plist"
  exit 0
fi
if [[ -e "$agent" ]] && ! cmp -s "$tmp/job.plist" "$agent"; then
  echo "Another CoffeePOS configuration exists. Review $agent before changing it."
  exit 1
fi
mkdir -p "$logs" "${agent:h}"
if [[ ! -e "$agent" ]]; then install -m 600 "$tmp/job.plist" "$agent"; fi
if ! launchctl print "$domain/$label" >/dev/null 2>&1; then
  launchctl bootstrap "$domain" "$agent"
fi
for attempt in {1..30}; do
  sleep 1
  pid=$(launchctl print "$domain/$label" | awk '$1=="pid" {print $3; exit}')
  if [[ -n "$pid" ]] && lsof -nP -a -p "$pid" -iTCP:5181 -sTCP:LISTEN >/dev/null && curl -fsS --max-time 2 http://127.0.0.1:5181/api/session 2>/dev/null | grep -q '"setup":'; then
    echo "CoffeePOS is running in the background. You can close Terminal."
    open http://127.0.0.1:5181/ 2>/dev/null || echo "Open http://127.0.0.1:5181/"
    exit 0
  fi
done
echo "Startup registered but not verified. Stop any manual CoffeePOS server with Control+C. Check $logs/error.log."
exit 1
