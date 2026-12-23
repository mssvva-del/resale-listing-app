#!/bin/bash
# Walks the app in every language; one failing language does not hide the others.
export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=300000; cd "$(dirname "$0")"; bad=0; mkdir -p out
# One retry: on a busy CI Mac the test driver itself sometimes fails to start. A real bug fails twice.
# Android removes the previous window for a moment after a data wipe and kills an app started right then: close it and let it settle first.
MORE=""; [ -z "$ANDROID_QA" ] && MORE="flow_2photo.yaml flow_2photo.yaml" # iPhone: photo to listing three times, it used to hang now and then
N=0; for f in flow_*.yaml $MORE; do N=$((N+1)); [ -n "$ANDROID_QA" ] && { adb shell am force-stop com.prisra.resellerhelper; adb shell input keyevent HOME; sleep 8; }; maestro test --debug-output "out/$N-${f%.yaml}" "$f" || { echo "RETRY $f"; maestro test --debug-output "out/$N-${f%.yaml}_retry" "$f"; } || bad=1; done
exit $bad
