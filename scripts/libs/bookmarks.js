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
                top: calc(100vh - 195px);
                left: 20px;
                width: 340px;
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
                max-height: 320px;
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
            <button type="button" data-min title="Minimize">—</button>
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
            if (!/\.csv$/i.test(file.name)) return alert("Please choose a .csv file.");

            const [header = [], ...rows] = parseCsv(await file.text());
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
            picker.accept = ".csv,text/csv";
            picker.onchange = () => picker.files[0] && importFile(picker.files[0]);
            picker.click();
        }

        panel.querySelector("#exportYtBookmark").onclick = exportBookmarks;
        panel.querySelector("#importYtBookmark").onclick = importBookmarks;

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
