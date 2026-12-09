#!/usr/bin/env bash
# Bake each leg's playback speed into the file and encode for normal playback (30 fps, GOP 60).
# desktop 1920x1080 crf 21, phone 1280x720 crf 24. Usage: bash bake.sh  (run from fly/raw)
set -e
OUT=../site/assets
while read stem src rate; do
  vf="setpts=PTS/${rate},fps=30"
  ffmpeg -nostdin -v error -y -i "$src" -vf "$vf,scale=1920:1080:flags=lanczos,format=yuv420p" -an -c:v libx264 -preset slow -crf 21 -g 60 -movflags +faststart "$OUT/$stem.mp4"
  ffmpeg -nostdin -v error -y -i "$src" -vf "$vf,scale=1280:720:flags=lanczos,format=yuv420p" -an -c:v libx264 -preset slow -crf 24 -g 60 -movflags +faststart "$OUT/$stem-m.mp4"
  echo "$stem $(ffprobe -v error -show_entries format=duration -of csv=p=0 $OUT/$stem.mp4)s $(du -h $OUT/$stem.mp4 | cut -f1) / $(du -h $OUT/$stem-m.mp4 | cut -f1)"
done <<'L'
leg1 c1e.mp4 3.0
legdeck odb-trim.mp4 1.6
legod c7b-ondeck.mp4 1.0
leg3 c3b-trim.mp4 1.4
leg4 c4d-stop.mp4 1.5
leg5 c5a.mp4 1.6
legh3 c3b-revflip.mp4 2.4
legh2 c2e-revflip.mp4 2.4
L
