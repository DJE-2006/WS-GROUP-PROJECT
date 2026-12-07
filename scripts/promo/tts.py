import json, sys, wave
from pathlib import Path
from piper_tts import PiperVoice, SynthesisConfig

here = Path(__file__).parent
model = Path(sys.argv[1])
work = here / "out"
out = work / "voice"
out.mkdir(parents=True, exist_ok=True)
voice = PiperVoice.load(str(model))
cfg = SynthesisConfig(length_scale=1.08, noise_scale=0.6, noise_w_scale=0.7)
durations = {}
for line in json.loads((here / "narration.json").read_text(encoding="utf-8")):
    path = out / f"{line['id']}.wav"
    with wave.open(str(path), "wb") as wf:
        voice.synthesize_wav(line["text"], wf, syn_config=cfg)
    with wave.open(str(path), "rb") as wf:
        durations[line["id"]] = round(wf.getnframes() / wf.getframerate(), 3)
    print(line["id"], durations[line["id"]])
(work / "durations.json").write_text(json.dumps(durations, indent=1))
