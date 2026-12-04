#!/bin/sh
# Builds the order-desk demo video from scenes.json: each image is shown for the length of its narration clip audio/<id>.wav. Tall screenshots scroll top to bottom.
set -e; cd "$(dirname "$0")"; : > list.txt
for id in $(node -e "console.log(JSON.parse(require('fs').readFileSync('scenes.json')).map(s=>s.id).join(' '))"); do
  img=$(node -e "console.log(JSON.parse(require('fs').readFileSync('scenes.json')).find(s=>s.id=='$id').img)")
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 audio/$id.wav); d=$(awk "BEGIN{print $d + 0.6}")
  ffmpeg -y -loglevel error -loop 1 -i $img -i audio/$id.wav -t $d -vf "scale=1280:-2,pad=1280:max(720\,ih):0:0:color=0xf6f3ee,crop=1280:720:0:'(ih-720)*min(1,t/($d-0.8))',format=yuv420p" -r 25 -c:v libx264 -c:a aac -b:a 128k -ar 44100 -ac 1 seg_$id.mp4
  echo "file seg_$id.mp4" >> list.txt
done
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy meen-kheser-order-desk-demo.mp4; rm -f seg_*.mp4 list.txt; ffprobe -v error -show_entries format=duration -of csv=p=0 meen-kheser-order-desk-demo.mp4
