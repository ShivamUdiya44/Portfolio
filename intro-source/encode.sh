#!/bin/bash
# encode.sh FRAMES_DIR SOUND.wav OUT_PREFIX [HEIGHT] [WIDTH]
# Grades the rendered frames (soft bloom, vignette, fades in from the homepage
# background #0B0C0E; the last shot holds so the homepage can take over from it) and writes OUT_PREFIX.mp4, .webm and a .webp poster.
set -e
FF=${FFMPEG:-ffmpeg}; H=${4:-720}; W=${5:-$((H * 16 / 9))}; R=$((H / 40))
GRADE="hue=s='if(lt(t,5.15),1,max(0,1-(t-5.15)/0.35))',format=gbrp,split[a][b];[b]curves=all='0/0 0.6/0 1/0.5',gblur=sigma=$R:steps=3[g];[a][g]blend=all_mode=screen,vignette=angle=PI/9,scale=$W:$H:flags=lanczos,fade=t=in:s=0:n=6:c=0x0B0C0E,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
TAGS="-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
IN="-framerate 30 -start_number 1 -i $1/%04d.png -i $2"
"$FF" -v error -y $IN -filter_complex "[0:v]$GRADE[v]" -map "[v]" -map 1:a -c:v libx264 -preset slow -crf 21 $TAGS -c:a aac -b:a 128k -shortest -movflags +faststart "$3.mp4" &
"$FF" -v error -y $IN -filter_complex "[0:v]$GRADE[v]" -map "[v]" -map 1:a -c:v libvpx-vp9 -crf 32 -b:v 0 -row-mt 1 -threads 8 -cpu-used 2 $TAGS -c:a libopus -b:a 96k -shortest "$3.webm" &
wait
"$FF" -v error -y -ss 6.2 -i "$3.mp4" -frames:v 1 -c:v libwebp -quality 82 "$3-poster.webp"
ls -la "$3".* "$3-poster.webp"
