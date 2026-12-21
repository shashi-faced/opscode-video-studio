"""Paint EMPTY backdrops for the 3D Cartoon style with SDXL-Turbo on this computer (free, 2 steps, CPU or CUDA).
Optional: used only when torch, diffusers and the model are already installed. Called by backdrops.mjs.

  paint_backdrop.py --check     exit 0 when it can run, else print why
  paint_backdrop.py < job.json  {dir, width, height, candidates, jobs: [{id, prompt}]} -> <dir>/<id>-1..n.jpg, <id>.json

The model ignores negative wording at guidance 0, so prompts only say what is there. Several seeds are painted and the
calmest usable one is kept: enough contrast and colour, a clear ground area, and little busy detail in the middle
(where the characters stand; people and signs the model sometimes adds show up there as fine detail)."""
import gc, glob, importlib.util, json, os, sys, zlib

MODEL = "stabilityai/sdxl-turbo"
STYLE = "3d animated film background matte painting, pixar style environment, cinematic lighting, highly detailed, wide angle, "


def check():
    for m in ("torch", "diffusers", "transformers", "PIL", "numpy"):
        if importlib.util.find_spec(m) is None:
            return f"the Python package {m} is not installed"
    hub = os.environ.get("HF_HUB_CACHE") or os.path.join(os.environ.get("HF_HOME") or os.path.expanduser("~/.cache/huggingface"), "hub")
    if not glob.glob(os.path.join(hub, "models--stabilityai--sdxl-turbo", "snapshots", "*", "unet", "*.safetensors")):
        return "the SDXL-Turbo model is not downloaded"
    return None


def score(im):
    import numpy as np
    a = np.asarray(im.convert("RGB").resize((144, max(1, round(144 * im.height / im.width)))), dtype="float32") / 255
    g = a.mean(axis=2)
    h, w = g.shape
    edge = np.abs(np.diff(g, axis=0))[:, : w - 1] + np.abs(np.diff(g, axis=1))[: h - 1]
    mid, floor = edge[int(h * .35):int(h * .8), int(w * .28):int(w * .72)].mean(), edge[int(h * .8):].mean()
    sat = (a.max(axis=2) - a.min(axis=2)).mean()
    light = g.mean()
    return float(min(g.std(), .24) * 4 + min(sat, .34) * 2 - mid * 9 - floor * 4 - abs(light - .42) * 1.2 - max(0, edge.mean() - .09) * 6)


def main():
    if "--check" in sys.argv:
        why = check()
        print(why or "ok")
        sys.exit(1 if why else 0)
    job = json.load(sys.stdin)
    os.environ.setdefault("HF_HUB_OFFLINE", "1")   # use the installed model; never download
    import torch
    from PIL import ImageFilter
    from diffusers import AutoPipelineForText2Image
    gpu = torch.cuda.is_available()
    pipe = AutoPipelineForText2Image.from_pretrained(MODEL, torch_dtype=torch.float16 if gpu else torch.float32, variant="fp16", local_files_only=True)
    if gpu:
        pipe.to("cuda")
    pipe.set_progress_bar_config(disable=True)
    # Read all prompts first, then drop the text models: painting itself needs 3 GB less that way.
    words = [pipe.encode_prompt(STYLE + j["prompt"], device=pipe.device, num_images_per_prompt=1, do_classifier_free_guidance=False) for j in job["jobs"]]
    pipe.text_encoder = pipe.text_encoder_2 = None
    gc.collect()
    for j, (emb, _, pooled, _) in zip(job["jobs"], words):
        best = None
        for k in range(1, job["candidates"] + 1):
            seed = zlib.crc32(f"{j['id']}|{k}".encode()) % 100000
            im = pipe(prompt_embeds=emb, pooled_prompt_embeds=pooled, num_inference_steps=2, guidance_scale=0.0, width=job["width"], height=job["height"],
                      generator=torch.Generator().manual_seed(seed)).images[0]
            s = score(im)
            im.filter(ImageFilter.UnsharpMask(radius=2, percent=50, threshold=2)).save(os.path.join(job["dir"], f"{j['id']}-{k}.jpg"), quality=93)
            if best is None or s > best[0]:
                best = (s, k)
        with open(os.path.join(job["dir"], f"{j['id']}.json"), "w", encoding="utf-8") as f:
            json.dump({"best": best[1], "prompt": j["prompt"]}, f, ensure_ascii=False)
        print("DONE", j["id"], flush=True)


main()
