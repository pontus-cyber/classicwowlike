#!/bin/sh
# act.sh <port> <command> [args]: send one command to harness.mjs; prints the screenshot path.
p="$1"; c="$2"; shift 2
case "$c" in
  shot|reload|quit) curl -s "http://127.0.0.1:$p/$c" ;;
  key) curl -s -G "http://127.0.0.1:$p/key" --data-urlencode "k=$1" ;;
  click|move) curl -s "http://127.0.0.1:$p/$c?x=$1&y=$2" ;;
  type) curl -s -G "http://127.0.0.1:$p/type" --data-urlencode "t=$*" ;;
  wait) curl -s "http://127.0.0.1:$p/wait?ms=$1" ;;
  *) echo "commands: shot | key K | click X Y | move X Y | type TEXT | wait MS | reload | quit" ;;
esac
