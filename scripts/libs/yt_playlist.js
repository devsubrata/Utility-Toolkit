// Draggable playlist window for an existing <iframe id="youtubePlayer">.
// Several named playlists (saved in the browser) + export / import to a JSON file.
// Add videos from your own button:  ytPlaylist.add(urlOrId, title)
(() => {
    const STORE_KEY = "ytPlaylists";
    const OLD_KEY = "ytPlaylist"; // old single-playlist storage, migrated once into "Default"
    const IFRAME_ID = "youtubePlayer";

    //TODO---------------Video Download logic----------------
    // 1. State and the backend address
    const API = "http://127.0.0.1:5000";
    const dlState = new Map(); // video id -> "idle" | "busy" | "done" | "error"
    const watching = new Set(); // ids currently being polled
    // 2. Button painter
    const ICONS = {
        idle: "⬇️",
        busy: '<span class="spin"></span>',
        done: "💾",
        error: "⚠️",
    };
    const TIPS = {
        idle: "Download",
        busy: "Downloading…",
        done: "Save to your computer",
        error: "Failed, click to retry",
    };

    function paintButton(btn, state = "idle") {
        btn.innerHTML = ICONS[state];
        btn.title = TIPS[state];
        btn.disabled = state === "busy"; // instruction 2: click disabled while downloading
    }

    // Repaints every button of one video (the table may have been redrawn meanwhile).
    function paintDownload(id) {
        panel?.querySelectorAll(`button[data-dl="${id}"]`).forEach((b) => paintButton(b, dlState.get(id)));
    }

    // 3. Polling while a download runs
    const STATE_MAP = { idle: "idle", downloading: "busy", done: "done", error: "error" };

    async function fetchStatus(ids) {
        const r = await fetch(`${API}/status?ids=${ids.join(",")}`);
        return r.json(); // { id: { state, error? } }
    }

    function watch(id) {
        if (watching.has(id)) return;
        watching.add(id);
        const timer = setInterval(async () => {
            try {
                const s = (await fetchStatus([id]))[id];
                dlState.set(id, STATE_MAP[s.state]);
                paintDownload(id);
                if (s.state === "downloading") return;
                if (s.state === "error") alert("Download failed:\n" + s.error);
            } catch {
                dlState.set(id, "error"); // backend unreachable
                paintDownload(id);
            }
            clearInterval(timer);
            watching.delete(id);
        }, 1500);
    }

    // 4. Click handler: first click downloads, second click saves
    async function onDownloadClick(video) {
        const state = dlState.get(video.id) || "idle";
        if (state === "busy") return;
        if (state === "done") return saveFile(video); // instruction 4

        dlState.set(video.id, "busy");
        paintDownload(video.id);
        try {
            const r = await fetch(`${API}/download/${video.id}`, { method: "POST" });
            if (!r.ok) throw new Error(r.status);
            watch(video.id);
        } catch {
            dlState.set(video.id, "error");
            paintDownload(video.id);
            alert("Could not reach the download server. Is server.py running?");
        }
    }

    function saveFile(video) {
        const a = document.createElement("a");
        a.href = `${API}/file/${video.id}?name=${encodeURIComponent(video.title)}`;
        document.body.appendChild(a);
        a.click();
        a.remove();

        // The server deletes its copy after sending, so go back to "not downloaded".
        dlState.set(video.id, "idle");
        paintDownload(video.id);
    }

    //TODO------------Playlist-------------------
    let panel = null;
    let data = load(); // { current: "name", playlists: [{ name, videos: [{ id, title }] }] }
    let list = active().videos; // videos of the selected playlist

    // ---------- Helpers ----------

    // Accepts a video ID, or a watch / youtu.be / embed / shorts / live URL.
    function extractId(text) {
        const value = String(text || "").trim();
        if (/^[\w-]{11}$/.test(value)) return value;
        const match = value.match(/(?:[?&]v=|youtu\.be\/|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/);
        return match ? match[1] : null;
    }

    // Keeps only valid, unique videos: [{ id, title }]. Also used to check imported files.
    function cleanVideos(items) {
        const seen = new Set();
        return (Array.isArray(items) ? items : []).flatMap((v) => {
            const id = extractId(typeof v === "string" ? v : v?.id);
            if (!id || seen.has(id)) return [];
            seen.add(id);
            const title = (typeof v?.title === "string" && v.title.trim()) || "Video " + seen.size;
            return [{ id, title }];
        });
    }

    // ---------- Storage ----------

    function load() {
        let playlists = [];
        let current = null;
        try {
            const saved = JSON.parse(localStorage.getItem(STORE_KEY));
            if (saved && Array.isArray(saved.playlists)) {
                playlists = saved.playlists
                    .filter((p) => p && typeof p.name === "string" && p.name)
                    .map((p) => ({ name: p.name, videos: cleanVideos(p.videos) }));
                current = saved.current;
            }
        } catch {}
        if (!playlists.length) {
            let old = [];
            try {
                old = JSON.parse(localStorage.getItem(OLD_KEY));
            } catch {}
            playlists = [{ name: "Default", videos: cleanVideos(old) }];
        }
        if (!playlists.some((p) => p.name === current)) current = playlists[0].name;
        return { current, playlists };
    }

    function save() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(data));
        } catch {
            alert("Could not save the playlist.");
        }
    }

    // ---------- Playlist management ----------

    function active() {
        return data.playlists.find((p) => p.name === data.current);
    }

    function nameExists(name) {
        return data.playlists.some((p) => p.name === name);
    }

    function uniqueName(base) {
        let name = base;
        let n = 2;
        while (nameExists(name)) name = `${base} (${n++})`;
        return name;
    }

    function updateTitle() {
        const el = panel?.querySelector("#plName");
        if (!el) return;
        el.textContent = "🎵 " + data.current;
        el.title = data.current;
    }

    function select(name) {
        data.current = name;
        list = active().videos;
        save();
        render();
        updateTitle();
        closeMenu();
    }

    function newPlaylist() {
        closeMenu();
        const name = prompt("New playlist name:", uniqueName("Playlist " + (data.playlists.length + 1)))?.trim();
        if (!name) return;
        if (nameExists(name)) return alert(`A playlist named "${name}" already exists.`);
        data.playlists.push({ name, videos: [] });
        select(name);
    }

    // Creates a new playlist from outside code, e.g. a channel playlist rendered on the page.
    // videos: [{ id, title }]. Returns true when created.
    function createFrom(name, videos) {
        const clean = cleanVideos(videos);
        if (!clean.length) {
            alert("This playlist has no valid videos.");
            return false;
        }
        const fallback = "Playlist " + (data.playlists.length + 1);
        const unique = uniqueName(String(name || "").trim() || fallback); // "Name (2)" if the name is taken
        data.playlists.push({ name: unique, videos: clean });
        select(unique); // saves, redraws and switches the window to the new playlist
        return true;
    }

    function renamePlaylist() {
        closeMenu();
        const old = data.current;
        const name = prompt("Rename playlist:", old)?.trim();
        if (!name || name === old) return;
        if (nameExists(name)) return alert(`A playlist named "${name}" already exists.`);
        active().name = name;
        data.current = name;
        save();
        updateTitle();
    }

    function deletePlaylist() {
        closeMenu();
        if (data.playlists.length < 2) return alert("You need at least one playlist.");
        if (!confirm(`Delete the playlist "${data.current}"?`)) return;
        const i = data.playlists.indexOf(active());
        data.playlists.splice(i, 1);
        select(data.playlists[Math.min(i, data.playlists.length - 1)].name);
    }

    // ---------- Export / Import ----------

    function download(filename, obj) {
        const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function exportLists(all) {
        closeMenu();
        const playlists = all ? data.playlists : [active()];
        const filename = all ? "ytPlaylists-all.json" : data.current.replace(/[\\/:*?"<>|]+/g, "_") + ".json";
        download(filename, { app: "ytPlaylist", version: 1, playlists });
    }

    // Understands our own export (one or many playlists) and a plain array of videos / IDs.
    function parseImport(json, fileName) {
        const fallback = fileName.replace(/\.[^.]+$/, "").trim() || "Imported";
        const items = Array.isArray(json)
            ? [{ name: fallback, videos: json }]
            : Array.isArray(json?.playlists)
              ? json.playlists
              : Array.isArray(json?.videos)
                ? [{ name: json.name, videos: json.videos }]
                : [];
        return items
            .filter((p) => p && typeof p === "object")
            .map((p) => ({ name: (typeof p.name === "string" && p.name.trim()) || fallback, videos: cleanVideos(p.videos) }));
    }

    // Imported playlists are added next to the existing ones (a name clash gets "(2)"), and the first one is opened.
    function importLists() {
        closeMenu();
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,application/json";
        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;
            try {
                const items = parseImport(JSON.parse(await file.text()), file.name);
                if (!items.length) throw new Error("empty");
                let first = null;
                for (const { name, videos } of items) {
                    const unique = uniqueName(name);
                    data.playlists.push({ name: unique, videos });
                    first ??= unique;
                }
                select(first);
            } catch {
                alert("Could not import: this is not a valid playlist file.");
            }
        };
        input.click();
    }

    // ---------- Dropdown menu (lives inside the head) ----------

    function buildMenu() {
        const menu = panel.querySelector(".menu");
        menu.replaceChildren();

        const items = document.createElement("div");
        items.className = "items";
        data.playlists.forEach((p) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = p.name === data.current ? "current" : "";
            b.textContent = `${p.name === data.current ? "✓ " : ""}${p.name} (${p.videos.length})`;
            b.title = p.name;
            b.onclick = () => select(p.name);
            items.appendChild(b);
        });
        menu.appendChild(items);

        menu.appendChild(document.createElement("hr"));

        const playlistBtnContainer = document.createElement("div");
        Object.assign(playlistBtnContainer.style, {
            display: "flex",
            justifyContent: "center",
            gap: "3px",
        });

        const btnStyles = {
            cursor: "pointer",
            backgroundColor: "#eee",
            padding: "1px 3px",
            borderRadius: "3px",
        };
        [
            ["➕", "Create New playlist", newPlaylist],
            ["⏳", "Load videos from a YouTube playlist", loadYoutubePlaylist],
            ["✏️", "Rename this playlist", renamePlaylist],
            ["🗑️", "Delete this playlist", deletePlaylist],
            ["📤", "Export this playlist", () => exportLists(false)],
            ["📤", "Export all playlists", () => exportLists(true)],
            ["📥", "Import from file…", importLists],
        ].forEach(([text, title, fn]) => {
            const b = document.createElement("span");
            Object.assign(b.style, btnStyles);

            b.textContent = text;
            b.title = title;
            b.onclick = fn;
            playlistBtnContainer.appendChild(b);
        });
        menu.appendChild(playlistBtnContainer);
    }

    function openMenu() {
        buildMenu();
        const menu = panel.querySelector(".menu");
        const r = panel.querySelector("#playlistMenuBtn").getBoundingClientRect();
        menu.style.display = "block";
        const h = menu.offsetHeight;
        const below = innerHeight - r.bottom - 8;
        const above = r.top - 8;
        // Opens under the button; flips above it when there is no room below.
        const top = h <= below || below >= above ? r.bottom + 4 : r.top - h - 4;
        menu.style.top = Math.max(8, top) + "px";
        menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
    }

    function closeMenu() {
        const menu = panel?.querySelector(".menu");
        if (menu) menu.style.display = "none";
    }

    // ---------- Videos ----------

    // With no arguments, adds what is in #videoInput (or else the playing video).
    function add(urlOrId, title) {
        const source = urlOrId || document.getElementById("videoInput")?.value.trim() || document.getElementById(IFRAME_ID)?.getAttribute("src");
        const id = extractId(source);
        if (!id) {
            alert("No valid YouTube video ID or URL.");
            return false;
        }
        if (list.some((v) => v.id === id)) {
            alert("This video is already in the playlist.");
            return false;
        }
        const fallback = "Video " + (list.length + 1);
        const name = title || prompt("Video title:", fallback);
        if (name === null) return false; // cancelled
        list.push({ id, title: String(name).trim() || fallback });
        save();
        render();
        return true;
    }

    // Loads through your own load_media_into_player().
    function play(video) {
        if (typeof load_media_into_player !== "function") return alert("load_media_into_player() was not found.");
        // Your function drops the first 3 characters for the tooltip, so add a 3-character number.
        const number = String((list.indexOf(video) + 1) % 100).padStart(2, "0");
        load_media_into_player(video.id, `${number} ${video.title}`);
    }

    function render() {
        if (!panel) return;
        panel.querySelector("tbody").replaceChildren(
            ...list.map((video, i) => {
                const row = document.createElement("tr");
                const [sl, title, idCell, action] = [0, 1, 2, 3].map(() => row.insertCell());
                sl.textContent = i + 1;

                // Click the title to edit it. Enter saves, Escape cancels.
                title.className = "name";
                title.textContent = video.title;
                title.title = "Click to rename";
                title.contentEditable = "true";
                title.onkeydown = (e) => {
                    if (e.isComposing) return;
                    if (e.key === "Escape") title.textContent = video.title;
                    if (e.key === "Enter" || e.key === "Escape") {
                        e.preventDefault();
                        title.blur();
                    }
                };
                title.onblur = () => {
                    video.title = title.textContent.trim() || video.title;
                    title.textContent = video.title;
                    save();
                };

                const go = document.createElement("button");
                go.type = "button";
                go.className = "link";
                go.textContent = video.id;
                go.onclick = () => play(video);
                idCell.appendChild(go);

                const dl = document.createElement("button");
                dl.type = "button";
                dl.dataset.dl = video.id; // lets paintDownload() find it
                dl.onclick = () => onDownloadClick(video);
                paintButton(dl, dlState.get(video.id));
                action.appendChild(dl);

                const del = document.createElement("button");
                del.type = "button";
                del.textContent = "✕";
                del.style.marginLeft = "3px";
                del.title = "Remove";
                del.onclick = () => {
                    list.splice(list.indexOf(video), 1);
                    save();
                    render();
                };
                action.appendChild(del);
                return row;
            }),
        );
        syncDownloads();
    }

    // Asks the backend once about videos we know nothing about yet
    // (already downloaded earlier, or still downloading from before a page reload).
    async function syncDownloads() {
        const ids = list.map((v) => v.id).filter((id) => !dlState.has(id));
        if (!ids.length) return;
        try {
            const all = await fetchStatus(ids);
            for (const id of ids) {
                dlState.set(id, STATE_MAP[all[id].state]);
                paintDownload(id);
                if (all[id].state === "downloading") watch(id);
            }
        } catch {} // backend is off: buttons simply stay ⬇️
    }

    function build() {
        panel = document.createElement("div");
        panel.className = "ytpl";
        panel.innerHTML = `
            <style>
                .ytpl {
                    position: fixed;
                    top: 100px;
                    right: 100px;
                    width: 700px;
                    max-width: calc(100vw - 16px);
                    max-height: calc(100vh - 20px);
                    z-index: 2147483647;
                    background: #fff;
                    color: #222;
                    border: 1px solid #999;
                    border-radius: 8px;
                    box-shadow: 0 6px 20px #0005;
                    font: 14px sans-serif;
                    overflow: hidden;
                    text-align: left;
                }
                .ytpl button {
                    font: inherit;
                    color: #222;
                    background: #fff;
                    border: 1px solid #bbb;
                    border-radius: 4px;
                    padding: 3px 7px;
                    margin: 0;
                    width: auto;
                    cursor: pointer;
                }
                .ytpl .head {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 6px;
                    padding: 6px 10px;
                    background: #222;
                    color: #fff;
                    cursor: move;
                    user-select: none;
                    touch-action: none;
                }
                .ytpl .head > span {
                    flex: 1 1 auto;
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .ytpl .head > div {
                    flex: none;
                    display: flex;
                    gap: 2px;
                }
                .ytpl .head > button {
                    flex: none;
                }
                .ytpl .body {
                    padding: 8px;
                    height: 95%;
                    overflow-y: auto;
                }
                .ytpl table {
                    width: 100%;
                    border-collapse: collapse;
                    table-layout: fixed;
                    margin: 0;
                }

                .ytpl th,
                .ytpl td {
                    border: 1px solid #ddd;
                    padding: 4px 6px;
                    color: #222;
                    overflow-wrap: anywhere;
                    text-align: left;
                }
                .ytpl th {
                    background: #f1f1f1;
                }
                .ytpl .name {
                    cursor: text;
                }
                .ytpl .link {
                    color: #06c;
                    text-decoration: underline;
                    border: 0;
                    padding: 0;
                    background: none;
                    text-align: left;
                }
                .ytpl.min .body {
                    display: none;
                }
                .ytpl.min {
                    height: auto !important;
                    min-height: 0 !important;
                    resize: none;
                }
                .ytpl tbody tr.playing td {
                    background: #e0e7ff;
                    color: #312e81;
                    font-weight: 600;
                    border-color: #a5b4fc;
                }
                .ytpl tbody tr.playing td:first-child {
                    box-shadow: inset 4px 0 0 #6366f1;
                }
                .ytpl tbody tr.playing td:first-child::before {
                    content: "▶ ";
                    font-size: 10px;
                }

                .ytpl .spin {
                    display: inline-block;
                    width: 12px;
                    height: 12px;
                    border: 2px solid #bbb;
                    border-top-color: #6366f1;
                    border-radius: 50%;
                    animation: ytpl-spin 0.8s linear infinite;
                    vertical-align: middle;
                }
                @keyframes ytpl-spin {
                    to { transform: rotate(360deg); }
                }
                .ytpl button:disabled {
                    cursor: wait;
                }

                /* Playlist drop-down. Fixed position so the window's overflow never clips it. */
                .ytpl .menu {
                    display: none;
                    position: fixed;
                    z-index: 1;
                    min-width: 220px;
                    max-width: min(320px, calc(100vw - 16px));
                    padding: 4px;
                    background: #fff;
                    color: #222;
                    border: 1px solid #999;
                    border-radius: 6px;
                    box-shadow: 0 6px 20px #0005;
                    cursor: default;
                    text-align: left;
                }
                .ytpl .menu .items {
                    max-height: 35vh;
                    overflow-y: auto;
                }
                .ytpl .menu button {
                    display: block;
                    width: 100%;
                    padding: 6px 8px;
                    border: 0;
                    background: none;
                    text-align: left;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .ytpl .menu button:hover {
                    background: #eef2ff;
                }
                .ytpl .menu button.current {
                    background: #e0e7ff;
                    font-weight: 700;
                }
                .ytpl .menu hr {
                    border: 0;
                    border-top: 1px solid #ddd;
                    margin: 4px 0;
                }
            </style>
            <div class="head">
                <span id="plName"></span>
                <div>
                    <button type="button" id="playlistMenuBtn" title="Playlists">📂</button>
                    <button type="button" id="loadPrevVideo" title="Load Previous Video">⬅️</button>
                    <button type="button" id="loadNextVideo" title="Load Next Video">➡️</button>
                    <button type="button" id="toggleAutoPlay" title="Auto Play On/Off">🔁</button>
                </div>
                <button type="button" id="minimizePlaylistBtn" title="Minimize">—</button>
                <button type="button" id="closePlaylistBtn" title="close">❌</button>
                <div class="menu" id="playlistMenu"></div>
            </div>
            <div class="body">
                <table>
                    <colgroup>
                        <col style="width:38px">
                        <col>
                        <col style="width:130px">
                        <col style="width:80px">
                    </colgroup>
                    <thead>
                        <tr>
                            <th>SL</th>
                            <th>Title</th>
                            <th>Video ID</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>`;
        document.body.appendChild(panel);
        makeResizable(panel);

        panel.addEventListener("keydown", (e) => e.stopPropagation());
        const head = panel.querySelector(".head");
        head.querySelector("#minimizePlaylistBtn").onclick = () => panel.classList.toggle("min");
        head.querySelector("#closePlaylistBtn").onclick = () => {
            const shown = panel.classList.toggle("yt-show");
            document.getElementById("togglePlayList").classList.toggle("is-off", !shown);
        };

        // ---------- Playlist drop-down ----------
        const menu = head.querySelector("#playlistMenu");
        const menuBtn = head.querySelector("#playlistMenuBtn");
        menu.onpointerdown = (e) => e.stopPropagation(); // clicking the menu must not start a window drag
        menuBtn.onclick = () => (menu.style.display === "block" ? closeMenu() : openMenu());
        // Close on any outside click, Escape, or resize.
        document.addEventListener(
            "pointerdown",
            (e) => {
                if (!e.target.closest?.("#playlistMenu, #playlistMenuBtn")) closeMenu();
            },
            true,
        );
        document.addEventListener(
            "keydown",
            (e) => {
                if (e.key === "Escape") closeMenu();
            },
            true,
        );
        window.addEventListener("resize", closeMenu);

        // Drag by the title bar.
        head.onpointerdown = (e) => {
            if (e.target.closest("button")) return;
            const box = panel.getBoundingClientRect();
            const dx = e.clientX - box.left;
            const dy = e.clientY - box.top;
            head.setPointerCapture(e.pointerId);
            head.onpointermove = (ev) => {
                const x = Math.max(0, Math.min(ev.clientX - dx, window.innerWidth - panel.offsetWidth));
                const y = Math.max(0, Math.min(ev.clientY - dy, window.innerHeight - head.offsetHeight));
                Object.assign(panel.style, { left: x + "px", top: y + "px" });
            };
            head.onlostpointercapture = () => {
                head.onpointermove = null;
            };
        };
        // ---------- Previous / Next / Auto play ----------
        const autoBtn = head.querySelector("#toggleAutoPlay");
        let autoPlay = true;
        let wasPlaying = false;

        // Position of the current video in the list (-1 if not listed).
        function currentIndex() {
            const id = extractId(document.getElementById(IFRAME_ID)?.getAttribute("src"));
            return list.findIndex((v) => v.id === id);
        }

        // step: 1 = next, -1 = previous. Wraps around at both ends.
        function playStep(step) {
            if (!list.length) return alert("The playlist is empty.");
            const i = currentIndex();
            const next = i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length;
            wasPlaying = false;
            play(list[next]);
        }

        head.querySelector("#loadPrevVideo").onclick = () => playStep(-1);
        head.querySelector("#loadNextVideo").onclick = () => playStep(1);
        autoBtn.onclick = () => {
            autoPlay = !autoPlay;
            autoBtn.style.opacity = autoPlay ? "1" : "0.4";
        };

        // Moves to the next video when the current one ends.
        window.addEventListener("message", (e) => {
            const iframe = document.getElementById(IFRAME_ID);
            if (!iframe || e.source !== iframe.contentWindow) return;
            if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
            let msg;
            try {
                msg = JSON.parse(e.data);
            } catch {
                return;
            }
            const state = msg.info?.playerState;
            if (state === 1) wasPlaying = true;
            if (state !== 0 || !wasPlaying) return;
            wasPlaying = false; // advance only once per video
            const i = currentIndex();
            if (autoPlay && i >= 0 && i < list.length - 1) playStep(1);
        });

        // ---------- Highlight the playing row ----------
        const tbody = panel.querySelector("tbody");
        let lastPlaying = -1;

        function highlight() {
            const i = currentIndex();
            [...tbody.rows].forEach((row, n) => row.classList.toggle("playing", n === i));

            // Scroll to the row only when the video changes.
            if (i !== lastPlaying) {
                lastPlaying = i;
                tbody.rows[i]?.scrollIntoView({ block: "nearest", inline: "nearest" });
            }
        }

        // Re-apply when the table is redrawn.
        new MutationObserver(highlight).observe(tbody, { childList: true });

        // Follow video changes, even if the player is created later.
        new MutationObserver(highlight).observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["src"],
        });

        updateTitle();
        render();
    }

    function toggle() {
        if (panel) {
            panel.hidden = !panel.hidden;
            panel.style.display = panel.hidden ? "none" : "";
            closeMenu();
        }
    }

    //** Load from yt a playlist */
    async function fetchPlaylistVideos(pid, key) {
        const videos = [];
        let pageToken = "";
        do {
            const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
            url.search = new URLSearchParams({
                part: "snippet",
                maxResults: 50, // API maximum per page
                playlistId: pid,
                key,
                ...(pageToken && { pageToken }),
            });
            const res = await (await fetch(url)).json();
            if (res.error) {
                throw Object.assign(new Error(res.error.message), { reason: res.error.errors?.[0]?.reason });
            }
            for (const item of res.items) {
                const s = item.snippet;
                if (s.title === "Private video" || s.title === "Deleted video") continue;
                videos.push({ id: s.resourceId.videoId, title: s.title });
            }
            pageToken = res.nextPageToken || "";
        } while (pageToken);
        return videos;
    }

    // Accepts a bare playlist ID (PL…, UU…, OLAK5uy…) or any URL containing ?list=…
    function extractPlaylistId(text) {
        const value = String(text).trim();
        const match = value.match(/[?&]list=([\w-]+)/);
        if (match) return match[1];
        return /^[\w-]{10,64}$/.test(value) ? value : null;
    }

    let loadingYt = false;

    async function loadYoutubePlaylist() {
        closeMenu();
        if (loadingYt) return alert("Already loading a playlist.");

        const input = prompt("YouTube playlist ID or URL:");
        if (input === null) return;
        const pid = extractPlaylistId(input);
        if (!pid) return alert("No valid YouTube playlist ID.");

        const response = await fetch(chrome.runtime.getURL("scripts/API/api_key.json"));
        const data = await response.json();
        const apiKey = data.YT_API_KEY;

        const nameEl = panel.querySelector("#plName");
        loadingYt = true;
        nameEl.textContent = "⏳ Loading playlist…";
        try {
            const videos = await fetchPlaylistVideos(pid, apiKey);

            // Merge into the CURRENT playlist, skipping videos it already has.
            const have = new Set(list.map((v) => v.id));
            const fresh = cleanVideos(videos).filter((v) => !have.has(v.id));
            list.push(...fresh);
            save();
            render();
            alert(`Added ${fresh.length} video(s).\nSkipped ${videos.length - fresh.length} already in the list.`);
        } catch (err) {
            // ask again next time
            alert("Could not load the playlist:\n" + err.message);
        } finally {
            loadingYt = false;
            updateTitle();
        }
    }

    // "Add to Playlist" buttons on video cards, including cards created later.
    // Capture phase: the click won't also trigger the card's own click handler.
    document.addEventListener(
        "click",
        (e) => {
            const btn = e.target.closest?.(".add-to-playlist[data-id]");
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            const { id, title } = btn.dataset;
            if (add(id, title || id)) btn.textContent = "✓";
        },
        true,
    );

    window.ytPlaylist = { add, toggle, createFrom };
    if (document.body) build();
    else document.addEventListener("DOMContentLoaded", build);
})();
