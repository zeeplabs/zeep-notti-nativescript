#!/usr/bin/env bash
set -euo pipefail

apk=${1:?Pass the demo debug APK}
command -v python3 >/dev/null || { echo 'Python 3 is required to locate the demo button.' >&2; exit 1; }
app=app.zeepnotti.nativescript.demo
log=$(mktemp)
ui=/data/local/tmp/notti-demo-smoke.xml
trap 'rm -f "$log"; adb -e shell rm -f "$ui" >/dev/null 2>&1 || true' EXIT

run_button_center() {
  adb -e shell uiautomator dump "$ui" >/dev/null || return 1
  adb -e exec-out cat "$ui" | python3 -c '
import re
import sys
from xml.etree import ElementTree

nodes = ElementTree.parse(sys.stdin).iter("node")
button = next((node for node in nodes if node.get("content-desc") == "Run all actions"
               and node.get("enabled") == "true"), None)
if button is None:
    sys.exit(1)
left, top, right, bottom = map(int, re.findall(r"\d+", button.attrib["bounds"]))
print((left + right) // 2, (top + bottom) // 2)
'
}

adb -e install -r "$apk"
adb -e shell am force-stop "$app"
adb -e shell am start -W -n "$app/com.tns.NativeScriptActivity"

# Use the new app process so a previous launch cannot satisfy this smoke test.
pid=
tapped=false
deadline=$((SECONDS + 90))
while ((SECONDS < deadline)); do
  if [[ -z "$pid" ]]; then
    pid=$(adb -e shell pidof -s "$app" | tr -d '\r') || true
  fi
  if [[ -n "$pid" ]]; then
    adb -e logcat -d --pid="$pid" > "$log"
    if grep -Eq 'FATAL EXCEPTION|\[notti-demo\] (smoke run failed|launch events failed)' "$log"; then
      break
    fi
    if [[ "$tapped" == false ]] && grep -Fq '[notti-demo] getInitialNotificationClick ->' "$log"; then
      if center=$(run_button_center); then
        adb -e logcat -d --pid="$pid" > "$log"
        if grep -Fq '[notti-demo] smoke run started' "$log"; then
          echo 'The demo ran SDK actions before the button was tapped.' >&2
          exit 1
        fi
        read -r x y <<< "$center"
        adb -e shell input tap "$x" "$y"
        tapped=true
      fi
    fi
    if [[ "$tapped" == true ]] && grep -Fq '[notti-demo] smoke run done' "$log"; then
      for message in 'Notti.initialize returned' 'listeners added (4)' 'getInitialNotificationClick -> null' 'smoke run started' 'listeners removed (4)' 'addListeners ok'; do
        grep -F "[notti-demo] $message" "$log" || { echo "Missing demo output: $message" >&2; exit 1; }
      done
      if ! awk '
        /\[notti-demo\] listeners removed \(4\)/ { removed = 1 }
        removed && /\[notti-demo\] listeners added \(4\)/ { added_again = 1 }
        END { exit !added_again }
      ' "$log"; then
        echo 'Expected four listeners to be registered again after removal.' >&2
        exit 1
      fi
      exit 0
    fi
    if ! adb -e shell pidof -s "$app" >/dev/null; then break; fi
  fi
  sleep 1
done

echo 'Android demo failed to complete its native smoke run.' >&2
if [[ "$tapped" == false ]]; then echo 'Run all actions was never tapped.' >&2; fi
if [[ -s "$log" ]]; then tail -120 "$log" >&2; else adb -e logcat -b crash -d -t 80 >&2; fi
exit 1
