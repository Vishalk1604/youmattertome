#!/bin/bash
# films the dance without the game, in two halves at the same time: film.sh out.mp4 seconds [music.wav]
cd "$(dirname "$0")"; O="$1"; T="$2"; H=$(python -c "print(round($T/2*24)/24)"); T1="$(dirname "$O")/part"
half(){ bash pv.sh Film 720x560 24 $1 $2 2>/dev/null | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 720x560 -r 24 -i - -c:v libx264 -crf 19 -pix_fmt yuv420p "$T1$3.mp4"; }
half 0 $H 1 & half $H $T 2 & wait; printf "file 'part1.mp4'\nfile 'part2.mp4'\n" > "$T1.txt"; if [ -n "$3" ]; then ffmpeg -v error -y -f concat -i "$T1.txt" -i "$3" -c:v copy -c:a aac -b:a 160k "$O"; else ffmpeg -v error -y -f concat -i "$T1.txt" -c copy "$O"; fi; rm "$T1"1.mp4 "$T1"2.mp4 "$T1.txt"
