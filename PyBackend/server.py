# 1. Imports, config and shared state
import re
import threading
from pathlib import Path

import mimetypes
from urllib.parse import quote
from flask import Response

import yt_dlp
from flask import Flask, jsonify, request, send_file, abort

DOWNLOAD_DIR = Path(__file__).parent / "downloads"
DOWNLOAD_DIR.mkdir(exist_ok=True)

ALLOWED_ORIGIN = "*"          # better: your site, e.g. "https://example.com"
ID_RE = re.compile(r"^[\w-]{11}$")

app = Flask(__name__)
jobs = {}                      # video id -> {"state": "downloading" | "error", "error": str}
lock = threading.Lock()

# 2. Finding a finished file and reporting status
def find_file(vid):
    """Return the finished file for a video id, or None."""
    for p in DOWNLOAD_DIR.glob(f"{vid}.*"):
        if p.stem == vid and p.suffix not in (".part", ".ytdl"):
            return p
    return None

def cleanup(vid):
    """Delete the finished file and any leftovers (.part, fragments) of one video."""
    with lock:
        if jobs.get(vid, {}).get("state") == "downloading":
            return                       # a new download of the same video is running
    for p in DOWNLOAD_DIR.glob(f"{vid}.*"):
        try:
            p.unlink()
        except OSError:
            pass


def status_of(vid):
    job = jobs.get(vid)
    if job and job["state"] == "downloading":
        return {"state": "downloading"}
    if find_file(vid):
        return {"state": "done"}
    if job:
        return {"state": "error", "error": job["error"]}
    return {"state": "idle"}

# 3. The download worker
def worker(vid):
    opts = {
        "outtmpl": str(DOWNLOAD_DIR / "%(id)s.%(ext)s"),
        "format": "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b",
        "merge_output_format": "mp4",
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            ydl.download([f"https://www.youtube.com/watch?v={vid}"])
        with lock:
            jobs.pop(vid, None)
    except Exception as e:
        with lock:
            jobs[vid] = {"state": "error", "error": str(e)[:300]}

# 4. Route: start a download  
@app.post("/download/<vid>")
def download(vid):
    if not ID_RE.match(vid):
        abort(400)
    with lock:
        if jobs.get(vid, {}).get("state") == "downloading" or find_file(vid):
            return jsonify(status_of(vid))      # already running or already done
        jobs[vid] = {"state": "downloading"}
    threading.Thread(target=worker, args=(vid,), daemon=True).start()
    return jsonify({"state": "downloading"})  

# 5. Route: status of one or many videos
@app.get("/status")
def status():
    ids = [i for i in request.args.get("ids", "").split(",") if ID_RE.match(i)]
    return jsonify({i: status_of(i) for i in ids})

# 6. Route: send the file to the browser
@app.get("/file/<vid>")
def file(vid):
    if not ID_RE.match(vid):
        abort(400)
    path = find_file(vid)
    if not path:
        abort(404)

    name = re.sub(r'[\\/:*?"<>|]+', "_", request.args.get("name", vid)).strip() or vid
    size = path.stat().st_size

    def stream():
        with open(path, "rb") as f:
            while chunk := f.read(1024 * 1024):
                yield chunk
        cleanup(vid)                     # reached only if every byte was sent

    resp = Response(stream(), mimetype=mimetypes.guess_type(path.name)[0] or "application/octet-stream")
    resp.headers["Content-Length"] = str(size)
    resp.headers["Content-Disposition"] = (
        f'attachment; filename="{vid}{path.suffix}"; '
        f"filename*=UTF-8''{quote(name + path.suffix)}"
    )
    return resp

# 7. CORS headers and startup
@app.after_request
def cors(resp):
    resp.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
    resp.headers["Access-Control-Allow-Private-Network"] = "true"   # for https pages -> localhost
    return resp


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, threaded=True)



