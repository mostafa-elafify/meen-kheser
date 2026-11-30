#!/bin/sh
# Builds the demo video: one still per scene (video/sN.png from shoot.sh) shown for the length of its narration clip (video/audio/sN.wav).
set -e; cd "$(dirname "$0")"; : > list.txt
for id in $(node -e "console.log(JSON.parse(require('fs').readFileSync('scenes.json')).map(s=>s.id).join(' '))"); do
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 audio/$id.wav); d=$(awk "BEGIN{print $d + 0.5}")
  ffmpeg -y -loglevel error -loop 1 -i $id.png -i audio/$id.wav -t $d -vf "scale=1280:720,format=yuv420p" -r 25 -c:v libx264 -tune stillimage -c:a aac -b:a 128k -ar 44100 -ac 1 seg_$id.mp4
  echo "file seg_$id.mp4" >> list.txt
done
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy meen-kheser-demo.mp4; rm -f seg_*.mp4 list.txt; ffprobe -v error -show_entries format=duration -of csv=p=0 meen-kheser-demo.mp4
