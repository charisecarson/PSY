#!/bin/bash
# usage: make-sounds.sh [OUT_DIR]  (исходники в originals/ рядом со скриптом)
set -e
D=$(cd "$(dirname "$0")" && pwd); S=$D/originals
O=${1:-$D/../../interactives/dyhatelnaya-pauza/sounds}; mkdir -p "$O"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
loop() { # in start total fade filter out channels rate bitrate
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$1" -vn -af "$5,loudnorm=I=-23:TP=-2" -ac "$7" -ar "$8" "$T/n.wav"
  ffmpeg -v error -y -i "$T/n.wav" -filter_complex "[0]asplit=3[a][b][c];[a]atrim=$(echo "$3-$4"|bc):$3,asetpts=N/SR/TB,afade=t=out:d=$4:curve=qsin[t];[b]atrim=0:$4,asetpts=N/SR/TB,afade=t=in:d=$4:curve=qsin[h];[t][h]amix=inputs=2:duration=longest:normalize=0[x];[c]atrim=$4:$(echo "$3-$4"|bc),asetpts=N/SR/TB[m];[x][m]concat=n=2:v=0:a=1" -ac "$7" -ar "$8" -b:a "$9" -map_metadata -1 -fflags +bitexact "$6"
}
loop "$S/birds.ogg" 105 34 4 "highpass=f=600:poles=2,lowpass=f=9000:poles=2" "$O/birds-2.mp3" 1 32000 48k
loop "$S/forest.ogg" 0 34 4 "highpass=f=100:poles=2" "$O/forest-2.mp3" 1 32000 48k
loop "$S/rain.ogg" 960 60 4 "highpass=f=80" "$O/rain-2.mp3" 1 32000 48k
loop "$S/relax.mp3" 32 96 6 "anull" "$O/relax-3.mp3" 2 44100 192k
