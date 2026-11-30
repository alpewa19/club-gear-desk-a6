#!/bin/sh
# Usage: tools/mark.sh <approach> <phase> <start|end>. Appends a wall-clock mark to evidence/timing.csv.
F="$(dirname "$0")/../evidence/timing.csv"
[ -f "$F" ] || echo "approach,phase,event,epoch,local_time" > "$F"
echo "$1,$2,$3,$(date +%s),$(date +%H:%M:%S)" >> "$F"
