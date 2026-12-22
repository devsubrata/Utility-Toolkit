// Drop-in video bookmarks for an existing <iframe id="youtubePlayer">.
// No changes to your player code: just load this file with a <script> tag.
(() => {
    const STORE_KEY = "ytBookmarks";
    const IFRAME_ID = "youtubePlayer";

    function attach(iframe) {
        let videoId = null;
        let videoTitle = "";
        let currentTime = 0;
        let ready = false;

        // ---------- Floating bookmark window ----------
        const panel = document.createElement("div");
        panel.className = "ytbm";
        panel.innerHTML = `
        <style>
            .ytbm {
                position: fixed;
                top: calc(100vh - 300px);
                left: 20px;
                width: 650px;
                max-width: calc(100vw - 16px);
                z-index: 2147483647;
                background: #fff;
                color: #222;
                border: 1px solid #999;
                border-radius: 8px;
                box-shadow: 0 6px 20px #0005;
                font: 14px sans-serif;
                text-align: left;
                overflow: hidden;
            }
            .ytbm button,
            .ytbm input {
                font: inherit;
                color: #222;
                background: #fff;
                border: 1px solid #bbb;
                border-radius: 4px;
                padding: 3px 7px;
                margin: 0;
                width: auto;
            }
            .ytbm button {
                cursor: pointer;
            }
            .ytbm .head {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 6px 10px;
                background: #222;
                color: #fff;
                cursor: move;
                user-select: none;
                touch-action: none;
            }
            .ytbm .body {
                padding: 8px;
                height: 95%;
                max-height: 800px;
            }
            .ytbm .yt-navigation-bar {
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 3px;
                margin-bottom: 4px;
            }
            .ytbm .yt-navigation-bar button {
                font-size: 16px;
                padding: 2px;
                outline: none;
                border: none;
                background: #ddd;
            }
            .ytbm .scroll {
                height: 100%;
                overflow: auto;
            }
            .ytbm table {
                width: 100%;
                border-collapse: collapse;
                table-layout: fixed;
                margin: 0;
            }
            .ytbm th,
            .ytbm td {
                border: 1px solid #ddd;
                padding: 4px 6px;
                color: #222;
                overflow-wrap: anywhere;
                text-align: left;
            }
            .ytbm th {
                background: #f1f1f1;
            }
            .ytbm .name {
                cursor: text;
            }
            .ytbm .time {
                color: #06c;
                cursor: pointer;
                text-decoration: underline;
                border: 0;
                padding: 0;
                background: none;
            }
            .ytbm.min .body {
                display: none;
            }
            .ytbm.min {
                height: auto !important;
                min-height: 0 !important;
                resize: none;
            }
            .ytbm.drop-active {
                outline: 3px dashed #6366f1;
                outline-offset: -3px;
                background: #eef2ff;
            }
            .ytbm.drop-active::after {
                content: "📥 Drop CSV to import";
                position: absolute;
                inset: 0;
                z-index: 5;
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(238, 242, 255, 0.92);
                color: #3730a3;
                font:
                    600 15px system-ui,
                    sans-serif;
                pointer-events: none;
            }

        </style>
        <div class="head">
            <span>🔖 Bookmarks and Navigation</span>
            <div>
                <button type="button" data-min title="Minimize">—</button>
                <button type="button" id="closeBookmarkBtn">❌</button>
            </div>
        </div>
        <div class="body">
            <div class="yt-navigation-bar">
                <div>
                    <button type="button" id="yt-fastBackward" title="Backward">⏪</button>
                    <button type="button" id="yt-playBtn" title="Play / Pause">▶️</button>
                    <button type="button" id="yt-fastForward" title="Forward">⏩</button>
                </div>
                <div>
                    <button type="button" id="yt-captureBtn" title="Take Snapshot">📸</button>
                    <button type="button" id="exportYtBookmark" title="Export bookmark">📤</button>
                    <button type="button" id="importYtBookmark" title="Import bookmark">📥</button>
                    <button type="button" id="openBookmarkCreator" title="Create Bookmarks">🏷️</button>
                    <button type="button" data-add title="Add bookmark">🔖</button>
                </div>
            </div>
            <div class="scroll">
                <table>
                    <colgroup><col style="width:38px"><col><col style="width:82px"><col style="width:36px"></colgroup>
                        <thead>
                        <tr>
                            <th>SL</th>
                            <th>Bookmark name</th>
                            <th>Time</th>
                            <th></th>
                        </tr>
                        </thead>
                    <tbody data-list>
                    </tbody>
                </table>
            </div>
        </div>`;
        document.body.appendChild(panel);
        makeResizable(panel);

        const $ = (name) => panel.querySelector(`[data-${name}]`);

        // Stops your page's keyboard shortcuts from firing while typing here.
        panel.addEventListener("keydown", (e) => e.stopPropagation());
        $("min").onclick = () => panel.classList.toggle("min");

        // Drag by the title bar.
        const head = panel.querySelector(".head");
        head.onpointerdown = (e) => {
            if (e.target.closest("button")) return;
            const box = panel.getBoundingClientRect();
            const dx = e.clientX - box.left;
            const dy = e.clientY - box.top;
            head.setPointerCapture(e.pointerId);
            head.onpointermove = (ev) => {
                const x = Math.max(0, Math.min(ev.clientX - dx, window.innerWidth - panel.offsetWidth));
                const y = Math.max(0, Math.min(ev.clientY - dy, window.innerHeight - head.offsetHeight));
                Object.assign(panel.style, { left: x + "px", top: y + "px", right: "auto" });
            };
            head.onlostpointercapture = () => {
                head.onpointermove = null;
            };
        };

        head.querySelector("#closeBookmarkBtn").onclick = () => {
            const shown = panel.classList.toggle("yt-show");
            document.getElementById("toggleBookmarks").classList.toggle("is-off", !shown);
        };

        // ---------- Storage ----------
        function readAll() {
            try {
                return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
            } catch {
                return {};
            }
        }

        function writeList(list, id = videoId) {
            const all = readAll();
            if (list.length) all[id] = list;
            else delete all[id];
            try {
                localStorage.setItem(STORE_KEY, JSON.stringify(all));
            } catch {
                alert("Could not save the bookmark.");
            }
        }

        // ---------- Time helpers ----------
        // Accepts "90", "1:30" or "1:02:03". Returns seconds, or null if invalid.
        function parseTime(text) {
            if (!/^\d+(:[0-5]?\d){0,2}$/.test(text)) return null;
            return text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
        }

        function formatTime(sec) {
            sec = Math.floor(sec); // drop decimals for display only
            const h = Math.floor(sec / 3600);
            const m = Math.floor((sec % 3600) / 60);
            const s = String(sec % 60).padStart(2, "0");
            return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
        }
        // ---------- Player (talks to your iframe using postMessage) ----------
        function send(data) {
            iframe.contentWindow?.postMessage(JSON.stringify(data), "*");
        }

        function command(func, args = []) {
            send({ event: "command", func, args });
        }

        // Runs whenever your code changes iframe.src.
        function syncSrc() {
            const src = iframe.getAttribute("src") || "";
            if (!/youtube(-nocookie)?\.com\/embed\//.test(src)) {
                reset(null);
                return;
            }
            const url = new URL(src, location.href);
            if (url.searchParams.get("enablejsapi") !== "1") {
                url.searchParams.set("enablejsapi", "1");
                iframe.src = url.href; // triggers syncSrc again
                return;
            }
            const id = url.pathname.split("/")[2];
            reset(id === "videoseries" ? null : id);
        }

        function reset(id) {
            videoId = id;
            videoTitle = "";
            currentTime = 0;
            ready = false;
            render();
        }

        function onMessage(e) {
            if (!iframe.isConnected || e.source !== iframe.contentWindow) return;
            if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
            let data;
            try {
                data = JSON.parse(e.data);
            } catch {
                return;
            }
            const info = data.info;
            if (!["onReady", "initialDelivery", "infoDelivery"].includes(data.event)) return;
            ready = true;
            if (info?.videoData?.title) videoTitle = info.videoData.title;
            if (typeof info?.currentTime === "number") currentTime = info.currentTime;
            // Keeps the list correct when a playlist moves to the next video.
            const id = info?.videoData?.video_id;
            if (id && id !== videoId) {
                videoId = id;
                render();
            }
        }

        function jumpTo(sec) {
            if (!ready) return alert("Load a video first.");
            command("seekTo", [sec, true]);
            command("playVideo");
            currentTime = sec;
        }

        // Returns the typed time, or the current time if the box is empty.
        function chosenTime() {
            return Math.floor(currentTime);
        }

        // ---------- Playback ----------
        let playing = false;
        const playBtn = panel.querySelector("#yt-playBtn");

        function setPlaying(state) {
            playing = state;
            playBtn.textContent = state ? "⏸️" : "▶️";
        }

        function skip(direction) {
            if (!ready) return alert("Load a video first.");
            const step = Number(document.getElementById("setForBackTime")?.value) || 5;
            currentTime = Math.max(0, currentTime + direction * step);
            command("seekTo", [currentTime, true]);
        }

        playBtn.onclick = () => {
            if (!ready) return alert("Load a video first.");
            command(playing ? "pauseVideo" : "playVideo");
            setPlaying(!playing);
        };
        panel.querySelector("#yt-fastBackward").onclick = () => skip(-1);
        panel.querySelector("#yt-fastForward").onclick = () => skip(1);

        // ---------- Snapshot ----------
        let captureStream = null;
        let rootDir = null;
        const captureVideo = document.createElement("video");
        captureVideo.muted = true;

        let toastTimer;
        function showToast(text, duration = 100) {
            let toast = document.querySelector(".yt-toast");
            if (!toast) {
                toast = document.createElement("div");
                toast.className = "yt-toast";
                toast.style.cssText = `
                        position: fixed;
                        top: 20px;
                        left: 0;
                        z-index: 2147483647;
                        max-width: 360px;
                        box-sizing: border-box;
                        padding:14px 20px; color:#fff; background: #0000ff;
                        border: 2px solid #fff;
                        border-radius: 14px;
                        font-weight: bold;
                        pointer-events: none;`;
                document.body.appendChild(toast);
            }
            toast.textContent = text;
            toast.style.display = "block";
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => (toast.style.display = "none"), duration);
        }

        function timestampName() {
            const now = new Date();
            const pad = (n) => String(n).padStart(2, "0");
            const filename =
                now.getFullYear().toString() +
                pad(now.getMonth() + 1) +
                pad(now.getDate()) +
                "-" +
                pad(now.getHours()) +
                pad(now.getMinutes()) +
                pad(now.getSeconds()) +
                ".png";
            return filename;
        }

        // Video title as a folder name, using look-alikes for forbidden characters.
        function folderName() {
            const lookalikes = {
                "\\": "＼",
                "/": "／",
                ":": "：",
                "*": "＊",
                "?": "？",
                '"': "＂",
                "<": "＜",
                ">": "＞",
                "|": "｜",
            };
            const text = videoTitle
                .replace(/[\\/:*?"<>|]/g, (ch) => lookalikes[ch])
                .replace(/[\u0000-\u001f\u007f]/g, " ") // control characters
                .replace(/\s+/g, " ")
                .trim();
            const clean = Array.from(text) // doesn't cut an emoji in half
                .slice(0, 80)
                .join("")
                .trim()
                .replace(/^\.|\.$/g, "．"); // no leading or trailing dot
            return clean || videoId || "video";
        }

        async function takeSnapshot() {
            const floating = document.querySelectorAll(".ytbm, .ytpl");
            try {
                // First click: choose where the video folders will be created.
                if (!rootDir) {
                    if (!window.showDirectoryPicker) throw new Error("Use desktop Chrome or Edge to save into folders.");
                    rootDir = await window.showDirectoryPicker({ id: "yt-snapshots", mode: "readwrite" });
                    return alert("Folder selected. Click 📸 again to take a snapshot.");
                }
                const name = timestampName();
                const folder = folderName();

                if (!captureStream?.active) {
                    captureStream = await navigator.mediaDevices.getDisplayMedia({
                        video: { displaySurface: "browser" },
                        audio: false,
                        preferCurrentTab: true,
                    });
                    captureVideo.srcObject = captureStream;
                    await captureVideo.play();
                }

                // Hide only the windows that overlap the video.
                const area = iframe.getBoundingClientRect();
                const covering = [...floating].filter((el) => {
                    const r = el.getBoundingClientRect();
                    return r.width && r.height && r.left < area.right && r.right > area.left && r.top < area.bottom && r.bottom > area.top;
                });
                covering.forEach((el) => (el.style.visibility = "hidden"));

                const justStarted = !captureStream?.active;
                // Wait for a fresh frame only if something was hidden, or sharing just started.
                if (covering.length || justStarted) {
                    await new Promise((resolve) => setTimeout(resolve, 400));
                }

                const box = iframe.getBoundingClientRect();
                const sx = captureVideo.videoWidth / window.innerWidth;
                const sy = captureVideo.videoHeight / window.innerHeight;
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(box.width * sx);
                canvas.height = Math.round(box.height * sy);
                canvas
                    .getContext("2d")
                    .drawImage(captureVideo, box.left * sx, box.top * sy, box.width * sx, box.height * sy, 0, 0, canvas.width, canvas.height);

                const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
                const dir = await rootDir.getDirectoryHandle(folder, { create: true });
                const file = await dir.getFileHandle(name, { create: true });
                const writer = await file.createWritable();
                await writer.write(blob);
                await writer.close();
                showToast(`📸 ${name}`, 200);
            } catch (err) {
                if (err.name !== "AbortError") alert("Snapshot failed: " + err.message);
            } finally {
                floating.forEach((el) => (el.style.visibility = ""));
            }
        }

        panel.querySelector("#yt-captureBtn").onclick = takeSnapshot;

        // ---------- Bookmarks ----------
        function addBookmark() {
            if (!ready || !videoId) return alert("Load a video first.");
            const time = chosenTime();
            if (time === null) return;
            const list = readAll()[videoId] || [];
            list.push({ time, label: "Bookmark " + (list.length + 1) });
            list.sort((a, b) => a.time - b.time);
            writeList(list);
            render();
        }

        function render() {
            const id = videoId;
            const list = (id && readAll()[id]) || [];
            $("list").replaceChildren(
                ...list.map((mark, i) => {
                    const row = document.createElement("tr");
                    const [sl, name, time, action] = [0, 1, 2, 3].map(() => row.insertCell());
                    sl.textContent = i + 1;

                    // Click the name to edit it. Enter saves, Escape cancels.
                    name.className = "name";
                    name.textContent = mark.label;
                    name.title = "Click to rename";
                    name.contentEditable = "true";
                    name.onkeydown = (e) => {
                        if (e.isComposing) return;
                        if (e.key === "Escape") name.textContent = mark.label;
                        if (e.key === "Enter" || e.key === "Escape") {
                            e.preventDefault();
                            name.blur();
                        }
                    };
                    name.onblur = () => {
                        mark.label = name.textContent.trim() || mark.label;
                        name.textContent = mark.label;
                        writeList(list, id);
                    };

                    const go = document.createElement("button");
                    go.type = "button";
                    go.className = "time";
                    go.textContent = formatTime(mark.time);
                    go.onclick = () => jumpTo(mark.time);
                    time.appendChild(go);

                    const del = document.createElement("button");
                    del.type = "button";
                    del.textContent = "✕";
                    del.title = "Delete";
                    del.onclick = () => {
                        list.splice(i, 1);
                        writeList(list, id);
                        render();
                    };
                    action.appendChild(del);
                    return row;
                }),
            );
        }

        $("add").onclick = addBookmark;

        // ---------- Export / Import (CSV) ----------
        function csvField(value) {
            const text = String(value);
            return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        }

        // Handles quoted fields, commas inside names and Windows line endings.
        function parseCsv(text) {
            const rows = [];
            let row = [],
                field = "",
                quoted = false;
            text = text.replace(/^\uFEFF/, "");
            for (let i = 0; i < text.length; i++) {
                const ch = text[i];
                if (quoted) {
                    if (ch !== '"') field += ch;
                    else if (text[i + 1] === '"') {
                        field += '"';
                        i++;
                    } else quoted = false;
                } else if (ch === '"' && field === "") quoted = true;
                else if (ch === ",") {
                    row.push(field);
                    field = "";
                } else if (ch === "\n" || ch === "\r") {
                    if (ch === "\r" && text[i + 1] === "\n") i++;
                    row.push(field);
                    rows.push(row);
                    row = [];
                    field = "";
                } else field += ch;
            }
            if (field !== "" || row.length) {
                row.push(field);
                rows.push(row);
            }
            return rows.filter((r) => r.some((c) => c.trim() !== ""));
        }

        // Converts "MM:SS name" / "HH:MM:SS name" lines (also "[MM:SS](url) name")
        // into the same shape parseCsv returns: [header, ...rows]
        function parseTxt(text) {
            const lineRe = /^\s*\[?(\d{1,2}(?::\d{2}){1,2})\]?(?:\([^)]*\))?\s+(.*?)\s*$/;
            const rows = [];

            text.replace(/^\uFEFF/, "")
                .split(/\r?\n/)
                .forEach((line) => {
                    if (!line.trim()) return;
                    const match = line.match(lineRe);
                    if (!match) return; // skip unrecognized lines

                    const seconds = match[1].split(":").reduce((total, part) => total * 60 + Number(part), 0);

                    rows.push([String(rows.length + 1), String(seconds), match[2]]);
                });

            return [["sl", "timestamp", "bookmark_name"], ...rows];
        }

        // Accepts seconds (228.261492) or m:ss / h:mm:ss.
        function toSeconds(text) {
            const value = String(text || "").trim();
            if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(value)) return null;
            return value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
        }

        function exportBookmarks() {
            const list = (videoId && readAll()[videoId]) || [];
            if (!list.length) return alert("No bookmarks to export.");
            const lines = ["sl,timestamp,bookmark_name"];
            list.forEach((mark, i) => lines.push([i + 1, mark.time, mark.label].map(csvField).join(",")));
            // The BOM helps Excel read Bangla and Hindi names correctly.
            const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${folderName()}_bookmarks.csv`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        async function importFile(file) {
            const id = videoId;
            if (!id) return alert("Load a video first.");
            if (!/\.(csv|txt)$/i.test(file.name)) return alert("Please choose a .csv or .txt file.");

            const text = await file.text();
            const [header = [], ...rows] = /\.txt$/i.test(file.name) ? parseTxt(text) : parseCsv(text);

            const names = header.map((h) => h.trim().toLowerCase());
            const timeCol = names.indexOf("timestamp");
            const nameCol = names.indexOf("bookmark_name");
            if (timeCol < 0 || nameCol < 0) return alert("CSV needs 'timestamp' and 'bookmark_name' columns.");

            // Merge with existing bookmarks, skipping exact duplicates.
            const list = readAll()[id] || [];
            let added = 0;
            for (const row of rows) {
                const time = toSeconds(row[timeCol]);
                if (time === null) continue;
                const label = (row[nameCol] || "").trim() || "Bookmark " + (list.length + 1);
                if (list.some((m) => m.time === time && m.label === label)) continue;
                list.push({ time, label });
                added++;
            }
            list.sort((a, b) => a.time - b.time);
            writeList(list, id);
            render();
            alert(`Imported ${added} of ${rows.length} bookmarks.`);
        }

        function importBookmarks() {
            const picker = document.createElement("input");
            picker.type = "file";
            picker.accept = ".csv,.txt,text/csv,text/plain";
            picker.onchange = () => picker.files[0] && importFile(picker.files[0]);
            picker.click();
        }

        panel.querySelector("#exportYtBookmark").onclick = exportBookmarks;
        panel.querySelector("#importYtBookmark").onclick = importBookmarks;
        panel.querySelector("#openBookmarkCreator").onclick = openBookmarkCreatorWindow;

        // ---------- Drag and drop ----------
        const hasFiles = (e) => e.dataTransfer?.types.includes("Files");

        ["dragenter", "dragover"].forEach((type) =>
            panel.addEventListener(type, (e) => {
                if (!hasFiles(e)) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "copy";
                panel.classList.add("drop-active");
            }),
        );

        panel.addEventListener("dragleave", (e) => {
            // Ignore moves between elements inside the window.
            if (!panel.contains(e.relatedTarget)) panel.classList.remove("drop-active");
        });

        panel.addEventListener("drop", (e) => {
            if (!hasFiles(e)) return;
            e.preventDefault(); // stops the browser from opening the file
            e.stopPropagation();
            panel.classList.remove("drop-active");
            const file = e.dataTransfer.files[0];
            if (file) importFile(file);
        });

        //TODO:---------------Bookmark Creator window
        /* =========================================================
    BOOKMARK CREATOR
    Draggable / resizable editor window opened by #openBookmarkCreator.
    Paste YouTube chapter text, clean it up (Find & Replace etc.),
    then press "Load" -> builds a .txt File and calls importFile(file).

    Needs these existing globals from your app:
        importFile(file)   (async)
        parseTxt(text)     (optional, only used for the live "N bookmarks" count)
   ========================================================= */
        function openBookmarkCreatorWindow() {
            const bookmarkWindow = document.getElementById("bookmarkCreatorWindow");
            if (bookmarkWindow) return;

            let win = null;
            window.__bmcZ = window.__bmcZ || 30000;

            /* ---------- styles (injected once) ---------- */
            function injectStyle() {
                if (document.getElementById("bmc-style")) return;
                const css = `
                    .bmc-win {
                    --bg: #1e1f24;
                    --bg2: #2a2c33;
                    --bd: #3d4048;
                    --fg: #e6e6e6;
                    --mut: #9aa0aa;
                    --acc: #4e8cff;
                    --accfg: #fff;
                    --hover: rgba(255, 255, 255, 0.1);
                    --on: rgba(78, 140, 255, 0.28);
                    --shadow: rgba(0, 0, 0, 0.45);
                    position: fixed;
                    top: 80px;
                    left: 80px;
                    width: 700px;
                    height: 525px;
                    min-width: 420px;
                    min-height: 320px;
                    display: none;
                    flex-direction: column;
                    background: var(--bg);
                    color: var(--fg);
                    border: 1px solid var(--bd);
                    border-radius: 8px;
                    box-shadow: 0 12px 40px var(--shadow);
                    overflow: hidden;
                    resize: both;
                    z-index: 30000;
                    font:
                        15px/1.4 system-ui,
                        -apple-system,
                        "Segoe UI",
                        sans-serif;
                }
                /* ---- Theme 2: Light ---- */
                .bmc-win[data-theme="light"] {
                    --bg: #ffffff;
                    --bg2: #f1f3f6;
                    --bd: #d3d8df;
                    --fg: #1d2330;
                    --mut: #667085;
                    --acc: #2563eb;
                    --accfg: #fff;
                    --hover: rgba(0, 0, 0, 0.07);
                    --on: rgba(37, 99, 235, 0.16);
                    --shadow: rgba(16, 24, 40, 0.25);
                }
                /* ---- Theme 3: Midnight (deep navy + teal) ---- */
                .bmc-win[data-theme="midnight"] {
                    --bg: #0b1220;
                    --bg2: #111b2e;
                    --bd: #22314d;
                    --fg: #d6e4ff;
                    --mut: #7f93b5;
                    --acc: #2dd4bf;
                    --accfg: #04201c;
                    --hover: rgba(45, 212, 191, 0.12);
                    --on: rgba(45, 212, 191, 0.25);
                    --shadow: rgba(0, 0, 0, 0.6);
                }
                .bmc-win * {
                    box-sizing: border-box;
                }
                .bmc-title {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 8px 10px 8px 14px;
                    background: var(--bg2);
                    border-bottom: 1px solid var(--bd);
                    cursor: move;
                    user-select: none;
                    touch-action: none;
                    font-weight: 600;
                    font-size: 16px;
                }
                .bmc-title button {
                    cursor: pointer;
                }
                .bmc-bar {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 4px;
                    align-items: center;
                    padding: 6px 8px;
                    background: var(--bg2);
                    border-bottom: 1px solid var(--bd);
                }
                .bmc-win button {
                    background: transparent;
                    color: var(--fg);
                    border: 1px solid transparent;
                    border-radius: 5px;
                    padding: 4px 9px;
                    font: inherit;
                    cursor: pointer;
                    min-height: 32px;
                }
                .bmc-win button:hover {
                    background: var(--hover);
                    border-color: var(--bd);
                }
                .bmc-win button.on {
                    background: var(--on);
                    border-color: var(--acc);
                }
                .bmc-sep {
                    width: 1px;
                    height: 20px;
                    background: var(--bd);
                    margin: 0 4px;
                }
                .bmc-find {
                    display: none;
                    flex-direction: column;
                    gap: 5px;
                    padding: 8px;
                    background: var(--bg2);
                    border-bottom: 1px solid var(--bd);
                }
                .bmc-find.show {
                    display: flex;
                }
                .bmc-row {
                    display: flex;
                    gap: 4px;
                    align-items: center;
                }
                .bmc-win input[type="text"] {
                    flex: 1;
                    min-width: 0;
                    background: var(--bg);
                    color: var(--fg);
                    border: 1px solid var(--bd);
                    border-radius: 5px;
                    padding: 6px 8px;
                    font: inherit;
                }
                .bmc-win input[type="text"]:focus {
                    outline: 1px solid var(--acc);
                }
                .bmc-win input.bad {
                    border-color: #e5484d;
                    outline: 1px solid #e5484d;
                }
                .bmc-count {
                    color: var(--mut);
                    min-width: 96px;
                    text-align: right;
                    font-size: 13px;
                }
                .bmc-edit {
                    position: relative;
                    flex: 1;
                    min-height: 0;
                    background: var(--bg);
                }
                .bmc-win textarea,
                .bmc-back-in {
                    padding: 10px 12px;
                    font:
                        16px/26px ui-monospace,
                        Menlo,
                        Consolas,
                        monospace;
                    white-space: pre;
                }
                .bmc-win textarea {
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    resize: none;
                    border: 0;
                    outline: 0;
                    overflow: auto;
                    background: transparent;
                    color: var(--fg);
                }
                .bmc-back {
                    position: absolute;
                    inset: 0;
                    overflow: hidden;
                    pointer-events: none;
                }
                .bmc-back-in {
                    color: transparent;
                    will-change: transform;
                }
                .bmc-back mark {
                    background: rgba(255, 196, 0, 0.4);
                    color: transparent;
                    border-radius: 2px;
                }
                .bmc-back mark.cur {
                    background: rgba(255, 140, 0, 0.75);
                } /* active match */

                .bmc-foot {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    padding: 8px 22px 8px 12px;
                    background: var(--bg2);
                    border-top: 1px solid var(--bd);
                }
                .bmc-status {
                    color: var(--mut);
                    font-size: 13px;
                }
                .bmc-win button.bmc-load {
                    background: var(--acc);
                    color: var(--accfg);
                    font-weight: 600;
                    padding: 5px 18px;
                }
                .bmc-win button.bmc-load:hover {
                    filter: brightness(1.1);
                    background: var(--acc);
                }

                `;
                const s = document.createElement("style");
                s.id = "bmc-style";
                s.textContent = css;
                document.head.appendChild(s);
            }

            /* ---------- build the window ---------- */
            function build() {
                injectStyle();
                const w = document.createElement("div");
                w.className = "bmc-win";
                w.id = "bookmarkCreatorWindow";
                w.innerHTML = `
                    <div class="bmc-title">
                        <span>🏷️ Bookmark Creator</span>
                        <button type="button" data-a="close" title="Close">✕</button>
                    </div>
                    <div class="bmc-bar">
                        <button type="button" data-a="undo" title="Undo (Ctrl+Z)">↶</button>
                        <button type="button" data-a="redo" title="Redo (Ctrl+Y)">↷</button>
                        <span class="bmc-sep"></span>
                        <button type="button" data-a="cut" title="Cut (Ctrl+X)">✂</button>
                        <button type="button" data-a="copy" title="Copy (Ctrl+C)">⧉</button>
                        <button type="button" data-a="paste" title="Paste (Ctrl+V)">📋</button>
                        <button type="button" data-a="delete" title="Delete selection (or current line if nothing is selected)">🗑</button>
                        <button type="button" data-a="clear" title="Clear all text">🚫</button>
                        <button type="button" data-a="selectall" title="Select all (Ctrl+A)">Select all</button>
                        <span class="bmc-sep"></span>
                        <button type="button" data-a="findtoggle" title="Find & Replace (Ctrl+F / Ctrl+H)">🔍 Find &amp; Replace</button>
                        <button type="button" data-a="clean" title="Remove dashes after the timestamp, trim trailing spaces">✨ Clean</button>
                        <button type="button" data-a="theme" title="Switch theme">🎨</button>
                    </div>
                    <div class="bmc-find">
                        <div class="bmc-row">
                            <input type="text" class="bmc-q" placeholder="Find" spellcheck="false">
                            <button type="button" data-o="case" title="Match case">Aa</button>
                            <button type="button" data-o="word" title="Whole word">ab</button>
                            <button type="button" data-o="regex" title="Use regular expression">.*</button>
                            <button type="button" data-a="prev" title="Previous (Shift+Enter)">↑</button>
                            <button type="button" data-a="next" title="Next (Enter)">↓</button>
                            <span class="bmc-count"></span>
                        </div>
                        <div class="bmc-row">
                            <input type="text" class="bmc-r" placeholder="Replace" spellcheck="false">
                            <button type="button" data-a="replace" title="Replace">Replace</button>
                            <button type="button" data-a="replaceall" title="Replace all">Replace all</button>
                        </div>
                    </div>
                    <div class="bmc-edit">
                        <div class="bmc-back"><div class="bmc-back-in"></div></div>
                        <textarea spellcheck="false" wrap="off" placeholder="Paste YouTube chapter text here…"></textarea>
                    </div>
                    <div class="bmc-foot">
                        <span class="bmc-status"></span>
                        <button type="button" class="bmc-load" data-a="load" title="Create a .txt file from this text and import it">Load</button>
                    </div>
                `;
                document.body.appendChild(w);
                const THEMES = ["dark", "light", "midnight"];
                let saved = "dark";
                try {
                    saved = localStorage.getItem("bmc-theme") || "dark";
                } catch (e) {}
                w.dataset.theme = THEMES.includes(saved) ? saved : "dark";

                const $ = (sel) => w.querySelector(sel);
                const ta = $("textarea");
                const backIn = $(".bmc-back-in");
                let lastMs = [];
                const findBox = $(".bmc-find");
                const qIn = $(".bmc-q");
                const rIn = $(".bmc-r");
                const countEl = $(".bmc-count");
                const statusEl = $(".bmc-status");
                const opts = { case: false, word: false, regex: false };

                /* ----- dragging (title bar) ----- */
                const title = $(".bmc-title");
                title.addEventListener("pointerdown", (e) => {
                    if (e.target.closest("button")) return;
                    const r = w.getBoundingClientRect();
                    const dx = e.clientX - r.left,
                        dy = e.clientY - r.top;
                    title.setPointerCapture(e.pointerId);
                    const move = (ev) => {
                        const x = Math.min(Math.max(0, ev.clientX - dx), innerWidth - 80);
                        const y = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40);
                        w.style.left = x + "px";
                        w.style.top = y + "px";
                    };
                    const up = () => {
                        title.removeEventListener("pointermove", move);
                        title.removeEventListener("pointerup", up);
                    };
                    title.addEventListener("pointermove", move);
                    title.addEventListener("pointerup", up);
                });

                /* ----- helpers ----- */
                // execCommand keeps the browser's native undo/redo stack working
                function insertText(text) {
                    ta.focus();
                    if (!document.execCommand("insertText", false, text)) {
                        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
                        ta.dispatchEvent(new Event("input", { bubbles: true }));
                    }
                }
                function replaceAllText(text) {
                    ta.focus();
                    ta.select();
                    if (text === "") {
                        if (!document.execCommand("delete")) {
                            ta.value = "";
                            ta.dispatchEvent(new Event("input", { bubbles: true }));
                        }
                    } else insertText(text);
                }
                function updateStatus() {
                    let n = 0;
                    const text = ta.value;
                    if (text.trim()) {
                        try {
                            n = typeof parseTxt === "function" ? parseTxt(text).length - 1 : text.split(/\r?\n/).filter((l) => l.trim()).length;
                        } catch (e) {
                            n = 0;
                        }
                    }
                    statusEl.textContent = `${n} bookmark${n === 1 ? "" : "s"} detected`;
                }

                /* ----- find & replace ----- */
                function buildRegex() {
                    const q = qIn.value;
                    qIn.classList.remove("bad");
                    if (!q) return null;
                    let src = opts.regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                    if (opts.word) src = `\\b(?:${src})\\b`;
                    try {
                        return new RegExp(src, "gm" + (opts.case ? "" : "i"));
                    } catch (e) {
                        qIn.classList.add("bad");
                        return null;
                    }
                }
                function allMatches(re) {
                    const out = [],
                        text = ta.value;
                    re.lastIndex = 0;
                    let m;
                    while ((m = re.exec(text)) && out.length < 20000) {
                        out.push({ index: m.index, len: m[0].length });
                        if (m[0].length === 0) re.lastIndex++;
                    }
                    return out;
                }
                function replacement() {
                    let r = rIn.value;
                    if (opts.regex) r = r.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
                    return r;
                }

                const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

                function paintHighlights(ms) {
                    const text = ta.value,
                        ss = ta.selectionStart,
                        se = ta.selectionEnd;
                    let html = "",
                        pos = 0;
                    for (const m of ms.slice(0, 5000)) {
                        if (!m.len) continue;
                        const cur = m.index === ss && m.index + m.len === se ? ' class="cur"' : "";
                        html += esc(text.slice(pos, m.index)) + `<mark${cur}>` + esc(text.slice(m.index, m.index + m.len)) + "</mark>";
                        pos = m.index + m.len;
                    }
                    backIn.innerHTML = html + esc(text.slice(pos)) + "\n"; // trailing \n keeps heights equal
                    syncScroll();
                }

                function syncScroll() {
                    backIn.style.transform = `translate(${-ta.scrollLeft}px, ${-ta.scrollTop}px)`;
                }

                function refreshCount() {
                    const re = buildRegex();
                    if (!re) {
                        countEl.textContent = qIn.value ? "No results" : "";
                        lastMs = [];
                        paintHighlights(lastMs);
                        return [];
                    }
                    const ms = allMatches(re);
                    lastMs = ms;
                    countEl.textContent = ms.length ? `${ms.length} found` : "No results";
                    paintHighlights(ms);
                    return ms;
                }
                function selectMatch(m) {
                    ta.focus();
                    ta.setSelectionRange(m.index, m.index + m.len);
                    paintHighlights(lastMs); // re-mark the active match in orange
                    // give focus back so Enter keeps stepping through matches
                    if (findBox.classList.contains("show")) qIn.focus();
                }
                function step(dir) {
                    const ms = refreshCount();
                    if (!ms.length) return;
                    const from = dir > 0 ? ta.selectionEnd : ta.selectionStart;
                    let pick;
                    if (dir > 0) pick = ms.find((m) => m.index >= from) || ms[0];
                    else pick = [...ms].reverse().find((m) => m.index + m.len <= from) || ms[ms.length - 1];
                    selectMatch(pick);
                }
                function replaceOne() {
                    const re = buildRegex();
                    if (!re) return;
                    const s = ta.selectionStart,
                        e = ta.selectionEnd;
                    const sel = ta.value.slice(s, e);
                    re.lastIndex = 0;
                    const m = re.exec(sel);
                    if (m && m.index === 0 && m[0].length === sel.length && sel.length) {
                        const one = new RegExp(re.source, re.flags.replace("g", ""));
                        const out = opts.regex ? sel.replace(one, replacement()) : replacement();
                        ta.focus();
                        ta.setSelectionRange(s, e);
                        insertText(out);
                        updateStatus();
                    }
                    step(1);
                }
                function replaceAll() {
                    const re = buildRegex();
                    if (!re) return;
                    const n = allMatches(re).length;
                    if (!n) {
                        countEl.textContent = "No results";
                        return;
                    }
                    const r = replacement();
                    const next = ta.value.replace(re, opts.regex ? r : () => r);
                    replaceAllText(next);
                    countEl.textContent = `${n} replaced`;
                    updateStatus();
                }
                function toggleFind(show, withSelection) {
                    const on = show ?? !findBox.classList.contains("show");
                    findBox.classList.toggle("show", on);
                    w.querySelector('[data-a="findtoggle"]').classList.toggle("on", on);
                    if (on) {
                        const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
                        if (withSelection && sel && !sel.includes("\n")) qIn.value = sel;
                        qIn.focus();
                        qIn.select();
                        refreshCount();
                    } else ta.focus();
                }

                /* ----- clipboard & edit actions ----- */
                async function paste() {
                    try {
                        insertText(await navigator.clipboard.readText());
                    } catch (e) {
                        ta.focus();
                        statusEl.textContent = "Browser blocked paste button — use Ctrl+V";
                    }
                }
                function deleteSel() {
                    ta.focus();
                    if (ta.selectionStart === ta.selectionEnd) {
                        const t = ta.value,
                            p = ta.selectionStart;
                        const a = t.lastIndexOf("\n", p - 1) + 1;
                        let b = t.indexOf("\n", p);
                        b = b === -1 ? t.length : b + 1;
                        ta.setSelectionRange(a, b);
                    }
                    document.execCommand("delete");
                }
                function clean() {
                    // "[00:04:07](url) - name"  ->  "[00:04:07](url) name"
                    const out = ta.value.replace(/^(\s*\[?[\d:]+\]?(?:\([^)]*\))?)\s*[-–—:|•]+\s*/gm, "$1 ").replace(/[ \t]+$/gm, "");
                    if (out !== ta.value) replaceAllText(out);
                    updateStatus();
                }
                async function load() {
                    const text = ta.value.trim();
                    if (!text) return alert("Nothing to load. Paste some bookmark text first.");
                    if (typeof importFile !== "function") return alert("importFile() is not available.");
                    const file = new File([ta.value], "bookmarks.txt", { type: "text/plain" });
                    await importFile(file);
                }

                const actions = {
                    close: () => w.remove(),
                    undo: () => {
                        ta.focus();
                        document.execCommand("undo");
                    },
                    redo: () => {
                        ta.focus();
                        document.execCommand("redo");
                    },
                    cut: () => {
                        ta.focus();
                        document.execCommand("cut");
                    },
                    copy: () => {
                        ta.focus();
                        document.execCommand("copy");
                    },
                    paste,
                    delete: deleteSel,
                    selectall: () => {
                        ta.focus();
                        ta.select();
                    },
                    findtoggle: () => toggleFind(),
                    clean,
                    clear: () => {
                        replaceAllText("");
                        updateStatus();
                    },
                    prev: () => step(-1),
                    next: () => step(1),
                    replace: replaceOne,
                    replaceall: replaceAll,
                    load,
                    theme: () => {
                        const next = THEMES[(THEMES.indexOf(w.dataset.theme) + 1) % THEMES.length];
                        w.dataset.theme = next;
                        try {
                            localStorage.setItem("bmc-theme", next);
                        } catch (e) {}
                    },
                };

                w.addEventListener("click", (e) => {
                    const o = e.target.closest("[data-o]");
                    if (o) {
                        opts[o.dataset.o] = !opts[o.dataset.o];
                        o.classList.toggle("on", opts[o.dataset.o]);
                        refreshCount();
                        return;
                    }
                    const a = e.target.closest("[data-a]");
                    if (a && actions[a.dataset.a]) actions[a.dataset.a]();
                });
                // keep toolbar clicks from stealing the textarea selection
                w.querySelector(".bmc-bar").addEventListener("mousedown", (e) => {
                    if (e.target.closest("button")) e.preventDefault();
                });

                ta.addEventListener("input", () => {
                    updateStatus();
                    if (findBox.classList.contains("show")) refreshCount();
                });
                ta.addEventListener("scroll", syncScroll);

                qIn.addEventListener("input", refreshCount);
                qIn.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        step(e.shiftKey ? -1 : 1);
                    }
                });
                rIn.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        replaceOne();
                    }
                });
                w.addEventListener("keydown", (e) => {
                    const k = e.key.toLowerCase();
                    if ((e.ctrlKey || e.metaKey) && (k === "f" || k === "h")) {
                        e.preventDefault();
                        toggleFind(true, true);
                        if (k === "h") rIn.focus();
                    } else if (e.key === "Escape" && findBox.classList.contains("show")) {
                        e.preventDefault();
                        toggleFind(false);
                    } else {
                        paintHighlights([]);
                        // ta.focus();
                    }
                });
                // stop the app's global hotkey / typing handlers from seeing events typed inside this window
                // ["keydown", "keypress", "keyup", "paste"].forEach((type) => w.addEventListener(type, (e) => e.stopPropagation()));

                // keep a clicked window on top of other floating windows
                w.addEventListener("pointerdown", () => {
                    // bring to front, starting from the same base as the CSS (30000)
                    w.style.zIndex = ++window.__bmcZ;
                });

                updateStatus();
                return w;
            }

            function openCreator() {
                if (!win) win = build();
                win.style.display = "flex";
                win.querySelector("textarea").focus();
            }

            openCreator();
        }

        // ---------- Connect to your iframe ----------
        window.addEventListener("message", onMessage);
        new MutationObserver(syncSrc).observe(iframe, { attributes: true, attributeFilter: ["src"] });
        // Ask the player to start reporting until it answers.
        const timer = setInterval(() => {
            // If your player window is removed, remove the bookmark window too.
            if (!iframe.isConnected) {
                clearInterval(timer);
                window.removeEventListener("message", onMessage);
                panel.remove();
                attached.delete(iframe);
                return;
            }
            // Hide the bookmark window while the player is hidden.
            panel.style.display = iframe.getClientRects().length ? "" : "none";
            if (!ready && iframe.getAttribute("src")) {
                send({ event: "listening", id: IFRAME_ID, channel: "widget" });
            }
        }, 500);
        syncSrc();
    }

    // Waits for the iframe, so it also works if your floating window is created later.
    const attached = new WeakSet();
    function findIframe() {
        const iframe = document.getElementById(IFRAME_ID);
        if (iframe && !attached.has(iframe)) {
            attached.add(iframe);
            attach(iframe);
        }
    }
    new MutationObserver(findIframe).observe(document.documentElement, { childList: true, subtree: true });
    findIframe();
})();
