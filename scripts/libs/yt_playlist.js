// Draggable playlist window for an existing <iframe id="youtubePlayer">.
// Add videos from your own button:  ytPlaylist.add(urlOrId, title)
(() => {
    const STORE_KEY = "ytPlaylist";
    const IFRAME_ID = "youtubePlayer";
    let panel = null;
    let list = read();

    function read() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORE_KEY));
            return Array.isArray(saved) ? saved : [];
        } catch {
            return [];
        }
    }

    function save() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(list));
        } catch {
            alert("Could not save the playlist.");
        }
    }

    // Accepts a video ID, or a watch / youtu.be / embed / shorts / live URL.
    function extractId(text) {
        const value = String(text || "").trim();
        if (/^[\w-]{11}$/.test(value)) return value;
        const match = value.match(/(?:[?&]v=|youtu\.be\/|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/);
        return match ? match[1] : null;
    }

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

                const del = document.createElement("button");
                del.type = "button";
                del.textContent = "✕";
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
    }

    function build() {
        panel = document.createElement("div");
        panel.className = "ytpl";
        panel.innerHTML = `
            <style>
                .ytpl {
                    position: fixed;
                    top: calc(100vh - 195px);
                    left: 455px;
                    width: 400px;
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
                    padding: 6px 10px;
                    background: #222;
                    color: #fff;
                    cursor: move;
                    user-select: none;
                    touch-action: none;
                }
                .ytpl .body {
                    padding: 8px;
                    height: 100%;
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
                .ytpl .head {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap:6px;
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
            </style>
            <div class="head">
                <span>🎵 Playlist</span>
                <div>
                    <button type="button" id="loadPrevVideo" title="Load Previous Video">⬅️</button>
                    <button type="button" id="loadNextVideo" title="Load Next Video">➡️</button>
                    <button type="button" id="toggleAutoPlay" title="Auto Play On/Off">🔁</button>
                </div>
                <button type="button" id="minimizePlaylistBtn" title="Minimize">—</button>
            </div>
            <div class="body">
                <table>
                    <colgroup>
                        <col style="width:38px">
                        <col>
                        <col style="width:130px">
                        <col style="width:36px">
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
            let data;
            try {
                data = JSON.parse(e.data);
            } catch {
                return;
            }
            const state = data.info?.playerState;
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

        render();
    }

    function toggle() {
        if (panel) ((panel.hidden = !panel.hidden), (panel.style.display = panel.hidden ? "none" : ""));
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

    window.ytPlaylist = { add, toggle };
    if (document.body) build();
    else document.addEventListener("DOMContentLoaded", build);
})();
