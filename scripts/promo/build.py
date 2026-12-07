import json, shutil, subprocess, sys
from pathlib import Path
import imageio_ffmpeg

HERE = Path(__file__).parent
WORK = HERE / "out"
TAKE = WORK / sys.argv[1]
DEST = Path(sys.argv[2]).resolve()
FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICE_LEAD = 0.25

tl = json.loads((TAKE / "timeline.json").read_text())
lines = {l["id"]: l for l in json.loads((HERE / "narration.json").read_text(encoding="utf-8"))}
dur = json.loads((WORK / "durations.json").read_text())
frames, end = tl["frames"], tl["end"]
t0 = frames[0][0]
total = end - t0

with open(TAKE / "frames.ffconcat", "w") as f:
    f.write("ffconcat version 1.0\n")
    for i, (ts, name) in enumerate(frames):
        nxt = frames[i + 1][0] if i + 1 < len(frames) else end
        f.write(f"file 'frames/{name}'\nduration {max(nxt - ts, 0.001):.4f}\n")
    f.write(f"file 'frames/{frames[-1][1]}'\n")

events = []
marks = tl["marks"]
for i, m in enumerate(marks):
    sid = m["id"]
    voice_at = m["t"] - t0 + VOICE_LEAD
    nxt = marks[i + 1]["t"] - t0 + VOICE_LEAD if i + 1 < len(marks) else total
    events.append({"id": sid, "voice": voice_at, "start": voice_at - 0.1,
                   "end": min(voice_at + dur[sid] + 0.4, nxt - 0.12)})


def ass_time(s):
    cs = int(round(s * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def srt_time(s):
    ms = int(round(s * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


box = "&H001A1C1C"
ass = [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1280", "PlayResY: 720",
    "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
    "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
    "MarginR, MarginV, Encoding",
    f"Style: center,Segoe UI Semibold,25,&H00FFFFFF,&H00FFFFFF,{box},{box},0,0,0,0,100,100,0.2,0,3,9,0,2,190,190,30,1",
    f"Style: left,Segoe UI Semibold,23,&H00FFFFFF,&H00FFFFFF,{box},{box},0,0,0,0,100,100,0.2,0,3,9,0,2,48,688,30,1",
    "", "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
]
srt = []
for n, e in enumerate(events, 1):
    text = lines[e["id"]]["text"]
    ass.append(f"Dialogue: 0,{ass_time(e['start'])},{ass_time(e['end'])},{lines[e['id']]['pos']},,0,0,0,,"
               f"{{\\fad(150,150)}}{text}")
    srt += [str(n), f"{srt_time(e['start'])} --> {srt_time(e['end'])}", text, ""]
(TAKE / "subs.ass").write_text("\n".join(ass) + "\n", encoding="utf-8")

fonts = TAKE / "fonts"
fonts.mkdir(exist_ok=True)
shutil.copy("C:/Windows/Fonts/seguisb.ttf", fonts)

cmd = [FF, "-y", "-hide_banner", "-loglevel", "error", "-stats",
       "-f", "concat", "-safe", "0", "-i", "frames.ffconcat"]
for e in events:
    cmd += ["-i", str(WORK / "voice" / f"{e['id']}.wav")]
fc = [f"[0:v]fps=30,scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,ass=subs.ass:fontsdir=fonts,"
      f"fade=t=in:st=0:d=0.4,fade=t=out:st={total - 0.9:.2f}:d=0.9[v]"]
for i, e in enumerate(events, 1):
    ms = int(e["voice"] * 1000)
    fc.append(f"[{i}:a]aresample=48000,adelay={ms}:all=1[a{i}]")
fc.append("".join(f"[a{i}]" for i in range(1, len(events) + 1))
          + f"amix=inputs={len(events)}:normalize=0:dropout_transition=0,highpass=f=70,"
            f"loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:{total:.3f}[a]")
cmd += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-t", f"{total:.3f}", str(DEST)]
DEST.parent.mkdir(parents=True, exist_ok=True)
subprocess.run(cmd, cwd=TAKE, check=True)
DEST.with_suffix(".srt").write_text("\n".join(srt), encoding="utf-8")
print(f"built {DEST} ({total:.1f}s)")
print(json.dumps([{k: (round(v, 2) if isinstance(v, float) else v) for k, v in e.items()} for e in events]))
