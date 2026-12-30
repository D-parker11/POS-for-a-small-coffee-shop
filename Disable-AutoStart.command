#!/bin/zsh
set -eu
label=local.coffeepos.server
service=gui/$(id -u)/$label
agent="$HOME/Library/LaunchAgents/$label.plist"
if launchctl print "$service" >/dev/null 2>&1; then
  launchctl bootout "$service"
fi
rm -f "$agent"
echo "CoffeePOS automatic startup is off. Run Start-CoffeePOS.command for manual startup."
