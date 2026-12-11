#!/usr/bin/env bash
# Dec 10 (v5): one continuous photoreal flight (FLUX 3 Video Edit repaint of the 3D model path "first flight v3").
# raw/flight-master.mp4 = the repaint, 24 fps, 357 frames, rendered 1.302x fast to fit one 15 s job,
# with the second-base chalk smear and bag edge cleaned. Each leg is cut at a stop frame (the camera's
# stillest frame at that stop), slowed back by 1.302 with motion interpolation to 30 fps, then encoded:
# desktop 1920x1080 crf 21, phone 1280x720 crf 24. Each leg's last frame = the next leg's first frame.
# Usage: bash bake.sh   (run from staging/fly/src)
set -e
IN=raw/flight-master.mp4; OUT=../assets; K=1.302
while read stem a b; do
  # frames a..b (1-based, inclusive); clone the last frame once so interpolation ends exactly on it
  vf="select='between(n\,$((a-1))\,$((b-1)))',setpts=N/24/TB,tpad=stop_mode=clone:stop=1,setpts=$K*PTS,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
  ffmpeg -nostdin -v error -y -i "$IN" -vf "$vf,scale=1920:1080:flags=lanczos,format=yuv420p" -an -c:v libx264 -preset slow -crf 21 -g 60 -movflags +faststart "$OUT/$stem.mp4"
  ffmpeg -nostdin -v error -y -i "$IN" -vf "$vf,scale=1280:720:flags=lanczos,format=yuv420p" -an -c:v libx264 -preset slow -crf 24 -g 60 -movflags +faststart "$OUT/$stem-m.mp4"
  # poster = the leg's first frame
  ffmpeg -nostdin -v error -y -i "$IN" -vf "select='eq(n\,$((a-1)))',scale=1280:-2" -frames:v 1 -c:v libwebp -quality 78 "$OUT/${stem/leg/p}.webp"
  echo "$stem frames $a-$b $(ffprobe -v error -show_entries format=duration -of csv=p=0 $OUT/$stem.mp4)s $(du -h $OUT/$stem.mp4 | cut -f1) / $(du -h $OUT/$stem-m.mp4 | cut -f1)"
done <<'L'
legA 1 147
legB 147 181
legC 181 243
legD 243 284
legE 284 322
legF 322 357
L
