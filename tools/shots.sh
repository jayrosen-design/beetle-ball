for i in "$@"; do node preview/shot.mjs $i --one 38,14 --size 420 >/dev/null; done
