"""Free local SDXL-Turbo sketches (CPU). STUDY_PROJECT/images.json {key: prompt} -> assets/raw/<key>_<n>.png. Skips existing."""
import json, os, sys, time, zlib, torch
from diffusers import AutoPipelineForText2Image
STYLE = "hand drawn colored pencil sketch with black ink outlines, textbook illustration, isolated on plain white paper background, "
torch.set_num_threads(int(os.environ.get("THREADS", "6")))
pipe = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=torch.float32, variant="fp16")
pipe.set_progress_bar_config(disable=True)
here = os.path.abspath(os.environ.get("STUDY_PROJECT") or os.getcwd()); os.makedirs(os.path.join(here, "assets/raw"), exist_ok=True)
only = sys.argv[1:]
for k, v in json.load(open(os.path.join(here, "images.json"))).items():
    if only and k not in only: continue
    pr, w, h = v if isinstance(v, list) else (v, 768, 512)
    for n in range(int(os.environ.get("N", "1"))):
        dst = os.path.join(here, "assets/raw", f"{k}_{n}.png")
        if os.path.exists(dst): continue
        t = time.time(); seed = zlib.crc32(f"{k}{pr}{n}".encode()) % 100000
        pipe(prompt=STYLE + pr, num_inference_steps=3, guidance_scale=0.0, width=w, height=h,
             generator=torch.Generator().manual_seed(seed)).images[0].save(dst)
        print(k, n, f"{time.time()-t:.0f}s", flush=True)
print("ALL DONE", flush=True)
