#!/bin/sh
# trailer/run.sh look|take "names for browser one" "names for browser two"   (two browsers is the project's limit)
cd "$(dirname "$0")/.."; for i in 1 2; do eval n=\$$((i+1)); [ -n "$n" ] && { node trailer/capture.mjs "$1" "$n" > "$WORK/run$i.log" 2>&1 & }; done; wait; for i in 1 2; do eval n=\$$((i+1)); [ -n "$n" ] && tail -n +2 "$WORK/run$i.log" | cut -c1-420; done; true
