#!/bin/sh
# sh test/cup.sh hard medium full 100 : splits the games over 4 processes and adds them up
q=$(( ($4+3)/4 )); cd "$(dirname "$0")/.."
for i in 0 1 2 3; do node test/arena.js "$1" "$2" "$3" $q $((i*q+${5:-0})) & done | node -e '
let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const o={};for(const l of t.trim().split("\n")){const r=JSON.parse(l);for(const k in r)o[k]=k==="slowest"?Math.max(o[k]||0,r[k]):(o[k]||0)+r[k]}console.log(process.argv.slice(1).join(" "),JSON.stringify(o))})' "$@"
