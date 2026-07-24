#!/bin/sh

api_pid=''
web_pid=''

cleanup() {
  trap - INT TERM EXIT
  [ -n "$api_pid" ] && kill "$api_pid" 2>/dev/null
  [ -n "$web_pid" ] && kill "$web_pid" 2>/dev/null
  wait 2>/dev/null
}

trap cleanup INT TERM EXIT

node server/index.js </dev/null &
api_pid=$!

node server/web.js </dev/null &
web_pid=$!

wait
