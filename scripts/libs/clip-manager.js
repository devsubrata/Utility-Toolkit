/**
 * =============================================================================
 *  ClipManager
 *  Draggable timestamp bookmarks and clips for any <audio> or <video> element.
 * =============================================================================
 *
 *  USAGE
 *    const clips = new ClipManager('#audioPlayer');        // selector or element
 *    const clips = new ClipManager(videoElement, { theme: 'sepia' });
 *
 *  OPTIONS (all optional)
 *    title       Text shown in the title bar            ('Clip Manager')
 *    storageKey  Prefix for browser storage             ('clipManager')
 *    key         Name under which bookmarks are saved   (the media URL)
 *    x, y        Starting position in pixels            (20, 90)
 *    theme       'light' | 'sepia' | 'dark'             ('light')
 *
 *  PUBLIC METHODS
 *    addTimestamp(time?, remarks?)   bookmark a time (default: current time)
 *    playFrom(time)                  normal playback from a time
 *    toggleClip(clipId)              play / pause one clip
 *    stopClips()                     leave clip playback mode
 *    exportData() / exportFile()     get data as an object / download it
 *    importData(object)              merge exported data into the current media
 *    setKey(name)                    switch to another saved set
 *    setTheme(name)                  change colours
 *    show() / hide() / destroy()
 *
 *  Methods starting with "_" are internal.
 *
 *  FILE MAP (search for the number to jump to a section)
 *    [1] Styles          colours, layout
 *    [2] Icons
 *    [3] HTML template   the fixed skeleton of the panel
 *    [4] Helpers
 *    [5] Class: setup and public methods
 *    [6] Class: data and storage
 *    [7] Class: export / import
 *    [8] Class: playback
 *    [9] Class: window behaviour (events, dragging, tabs, theme)
 *    [10] Class: button actions
 *    [11] Class: rendering
 *
 *  DATA MODEL  (this.data, saved to localStorage)
 *    {
 *      stamps: [ { id, time, remarks } ],              // always sorted by time
 *      clips:  [ { id, name, ranges: [ { from, to } ] } ]
 *    }
 *    "from" and "to" are timestamp ids, not seconds.
 *
 *  OTHER STATE  (not saved)
 *    this.selected  ids of ticked rows  { stamps: Set, clips: Set }
 *    this.draft     ranges of the clip being built or edited
 *    this.editing   id of the clip being edited, or null
 *    this.run       clip playback in progress, or null
 *                   { id, i, queue: [ { clipId, k, start, end } ] }
 *                   id    = a clip id, 'clipId:k' for one range, or 'selected'
 *                   i     = position in the queue
 *                   k     = index of the range inside its clip
 *
 *  THE BASIC FLOW
 *    user clicks  ->  an action changes this.data  ->  this._commit()
 *    _commit() saves the data and redraws the panel.
 *
 *  HOW TO ADD A NEW BUTTON
 *    1. In the HTML template [3]:   <button data-act="sortByName">Sort</button>
 *    2. In _createActions() [10]:
 *         sortByName: () => {
 *           this.data.clips.sort((a, b) => a.name.localeCompare(b.name));
 *           this._commit();
 *         },
 *    No extra event listener is needed.
 *
 *  HOW TO ADD A NEW FIELD (for example "tag" on a timestamp)
 *    1. addTimestamp()       give it a default value
 *    2. HTML template [3]    add a <th>
 *    3. _renderStamps()      add a cell, and raise the column count of _emptyRow
 *    4. exportData() and importData()   copy the field, or it is lost on export
 *
 *  HOW TO ADD A NEW THEME
 *    1. Copy a .panel[data-theme="..."] block in [1] and change the colours.
 *    2. Add its name to the THEMES list in [4].
 * =============================================================================
 */
(function (global) {
    "use strict";

    /* ===========================================================================
     * [1] STYLES
     * The panel lives in a Shadow DOM, so these rules do not affect your page,
     * and your page's CSS does not affect the panel.
     * ======================================================================== */

    // Colour variables. The first block is the default (light) theme.
    const CSS_THEMES = `
        .panel {
        --bg: #f4f6fb;       --card: #ffffff;    --card2: #eef1f8;   /* backgrounds        */
        --line: #dde2ee;     --text: #1d2333;    --mute: #626a82;    /* borders and text   */
        --accent: #4f46e5;   --accent2: #2563eb;                     /* main buttons       */
        --ok: #067a55;       --bad: #c62a45;     --warn: #8a5300;    /* playing/delete/msg */
        --pill: #4338ca;                                             /* timestamp text     */
        --tint: rgba(79,70,229,.09);                                 /* ticked rows        */
        --oktint: rgba(6,122,85,.10);                                /* playing rows       */
        --hover: rgba(30,40,80,.035);
        --head1: #4f46e5;    --head2: #2563eb;                       /* title bar gradient */
        --lift: .96;                                                 /* button hover light */
        color-scheme: light;
    }
    .panel[data-theme="sepia"] {
        --bg: #f3ead8;       --card: #fbf5e9;    --card2: #eee2c9;
        --line: #dccdae;     --text: #3b2f1e;    --mute: #75644a;
        --accent: #9a4f1c;   --accent2: #86601a;
        --ok: #3f6b22;       --bad: #a8322a;     --warn: #7a4a00;
        --pill: #86430f;
        --tint: rgba(154,79,28,.11);
        --oktint: rgba(63,107,34,.13);
        --hover: rgba(80,50,10,.045);
        --head1: #8c4a1f;    --head2: #8a6420;
    }
    .panel[data-theme="dark"] {
        --bg: #12131a;       --card: #1b1d27;    --card2: #232634;
        --line: #2e3243;     --text: #eceef6;    --mute: #8b90a8;
        --accent: #7c5cff;   --accent2: #4f8cff;
        --ok: #2fd69a;       --bad: #ff6b81;     --warn: #ffcf70;
        --pill: #c3b5ff;
        --tint: rgba(124,92,255,.14);
        --oktint: rgba(47,214,154,.10);
        --hover: rgba(255,255,255,.025);
        --head1: #6a45f5;    --head2: #3d7bf0;
        --lift: 1.25;
        color-scheme: dark;
    }
  `;

    // The floating window itself
    const CSS_WINDOW = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; font-family: Inter, "Segoe UI", system-ui, sans-serif; }
    [hidden] { display: none !important; }

    .panel {
        position: fixed;
        z-index: 2147483000;
        width: 700px;              /* default size: change here */
        height: 680px;
        min-width: 320px;
        min-height: 280px;
        max-width: 100vw;
        max-height: 100vh;
        display: flex;
        flex-direction: column;
        resize: both;              /* resize handle at bottom-right */
        overflow: hidden;
        font-size: 15px;           /* base font size */
        color: var(--text);
        background: var(--bg);
        border: 1px solid var(--line);
        border-radius: 16px;
        box-shadow: 0 24px 60px rgba(20,30,70,.22), 0 4px 12px rgba(20,30,70,.12);
    }
    .panel.min { height: auto !important; min-height: 0; resize: none; }
    .panel.min .body, .panel.min .msg, .panel.min .now-bar { display: none; }

    /* Title bar (also the drag handle) */
    header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
        padding: 8px;
        color: #fff;
        background: linear-gradient(120deg, var(--head1), var(--head2));
        cursor: move;
        user-select: none;
        touch-action: none;        /* lets touch screens drag instead of scroll */
    }
    header .head { flex: 1; min-width: 0; }
    header b { display: block; font-size: 16px; }
    header small { display: block; font-size: 13px; opacity: .8; }
    header button { width: 32px; height: 32px; padding: 0; color: #fff; background: rgba(255,255,255,.14); border: 0; }
    header button.text { width: auto; padding: 0 10px; }
    .logo { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; background: rgba(255,255,255,.18); }

    /* Layout and tabs */
    .body { flex: 1; display: flex; flex-direction: column; min-height: 0; }
    .tab { flex: 1; display: flex; flex-direction: column; min-height: 0; }
    .scroll { flex: 1; overflow: auto; padding: 12px 14px; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .toolbar { padding: 12px 14px 0; }
    .clip-toolbar { margin-bottom: 8px; }
    .space { flex: 1; }          /* pushes later items to the right */

    nav { display: flex; gap: 4px; margin: 12px 14px 0; padding: 4px; background: var(--card); border-radius: 12px; }
    nav button { flex: 1; color: var(--mute); background: transparent; border-color: transparent; }
    nav button.on { color: var(--text); background: var(--card2); }
    .badge { min-width: 20px; padding: 1px 6px; font-size: 12px; border-radius: 20px; background: var(--line); }
    nav button.on .badge { color: #fff; background: var(--accent); }
  `;

    // Buttons, inputs, icons
    const CSS_CONTROLS = `
            svg {
            width: 16px;
            height: 16px;
            flex: none;
            pointer-events: none;
            fill: none;
            stroke: currentColor;
            stroke-width: 2;
            stroke-linecap: round;
            stroke-linejoin: round;
        }
        svg.solid {
            fill: currentColor;
        }

        button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            padding: 7px 12px;
            font-size: 14px;
            font-weight: 600;
            white-space: nowrap;
            color: var(--text);
            background: var(--card2);
            border: 1px solid var(--line);
            border-radius: 9px;
            cursor: pointer;
            transition:
                filter 0.15s,
                background 0.15s;
        }
        button:hover:not(:disabled) {
            filter: brightness(var(--lift));
        }
        button:disabled {
            opacity: 0.3;
            cursor: default;
        }
        button.primary {
            color: #fff;
            background: linear-gradient(120deg, var(--accent), var(--accent2));
            border-color: transparent;
        }
        button.danger {
            color: var(--bad);
        }
        button.icon {
            width: 32px;
            height: 32px;
            padding: 0;
            color: var(--mute);
            background: transparent;
            border-color: transparent;
        }
        button.icon:hover:not(:disabled) {
            color: var(--text);
            background: var(--card2);
        }
        button.round {
            width: 40px;
            height: 40px;
            padding: 0;
            border-radius: 50%;
        }
        button.time {
            padding: 4px 10px;
            color: var(--pill);
            background: var(--tint);
            border-radius: 20px;
            font-variant-numeric: tabular-nums;
        }

        select,
        input[type="text"] {
            min-width: 0;
            padding: 7px 10px;
            font-size: 14px;
            color: var(--text);
            background: var(--bg);
            border: 1px solid var(--line);
            border-radius: 9px;
        }
        input[type="checkbox"] {
            width: 17px;
            height: 17px;
            accent-color: var(--accent);
            cursor: pointer;
        }
        button:focus-visible,
        input:focus-visible,
        select:focus-visible {
            outline: 2px solid var(--accent2);
            outline-offset: 1px;
        }
    `;

    // Tables, clip builder, now-playing bar, messages
    const CSS_CONTENT = `
        .card {
            background: var(--card);
            border: 1px solid var(--line);
            border-radius: 12px;
            overflow: auto;
        }

        /* Tables */
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th,
        td {
            padding: 9px 8px;
            text-align: left;
            vertical-align: middle;
            border-bottom: 1px solid var(--line);
        }
        th {
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.07em;
            color: var(--mute);
            background: var(--card2);
        }
        tbody tr:last-child > td {
            border-bottom: 0;
        }
        tbody tr:hover {
            background: var(--hover);
        }
        tr.sel,
        tr.sel:hover {
            background: var(--tint);
        }
        tr.active,
        tr.active:hover {
            background: var(--oktint);
        }
        tr.active > td:first-child {
            box-shadow: inset 3px 0 0 var(--ok);
        }
        .c {
            width: 1%;
            text-align: center;
            white-space: nowrap;
        } /* narrow centred column */
        .num {
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        }
        .empty {
            padding: 22px 12px;
            text-align: center;
            color: var(--mute);
        }
        td input[type="text"] {
            width: 100%;
            min-width: 80px;
            background: transparent;
            border-color: transparent;
        }
        td input[type="text"]:hover,
        td input[type="text"]:focus {
            background: var(--bg);
            border-color: var(--line);
        }
        .meta {
            display: flex;
            align-items: center;
            gap: 4px;
            padding-left: 10px;
            font-size: 13px;
            color: var(--mute);
            white-space: nowrap;
        }

        /* Range table inside each saved clip */
        .sub {
            background: var(--bg);
            border: 1px solid var(--line);
            border-radius: 9px;
            overflow: hidden;
        }
        .sub th,
        .sub td {
            padding: 5px 8px;
            font-size: 14px;
        }
        .sub th {
            font-size: 11px;
            background: transparent;
        }
        .sub tbody tr {
            cursor: pointer;
        }
        .sub tr.now td {
            color: var(--ok);
            font-weight: 700;
            background: var(--oktint);
        }

        /* Clip builder */
        .builder {
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-bottom: 12px;
            padding: 12px;
            overflow: visible;
        }
        .builder h4 {
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--mute);
        }
        .bar.pick {
            align-items: flex-end;
        }
        .field {
            display: flex;
            flex-direction: column;
            flex: 1;
            gap: 4px;
            min-width: 110px;
            font-size: 13px;
            color: var(--mute);
        }
        .name {
            flex: 1;
        }
        .draft {
            background: var(--bg);
        }
        .draft td {
            padding: 5px 8px;
        }

        /* Now-playing bar */
        .now-bar {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 14px;
            background: var(--card);
            border-top: 1px solid var(--line);
        }
        .now-info {
            flex: 1;
            min-width: 0;
        }
        .now-title {
            display: block;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-weight: 700;
        }
        .now-sub {
            font-size: 13px;
            color: var(--mute);
            font-variant-numeric: tabular-nums;
        }
        .track {
            height: 4px;
            margin-top: 6px;
            overflow: hidden;
            background: var(--line);
            border-radius: 4px;
        }
        .fill {
            width: 0;
            height: 100%;
            background: linear-gradient(90deg, var(--accent), var(--ok));
        }

        /* Short messages */
        .msg {
            padding: 8px 14px;
            font-size: 14px;
            color: var(--warn);
            background: var(--card2);
        }
        .msg:empty {
            display: none;
        }

    `;

    const CSS = CSS_THEMES + CSS_WINDOW + CSS_CONTROLS + CSS_CONTENT;

    /* ===========================================================================
     * [2] ICONS
     * Each entry is the inside of a 24x24 SVG. To add one, add a line here and
     * use icon('yourName').
     * ======================================================================== */

    const ICON_PATHS = {
        play: '<path d="M7 4l13 8-13 8z"/>',
        pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
        stop: '<path d="M6 6h12v12H6z"/>',
        prev: '<path d="M19 5L9 12l10 7zM5 5v14"/>',
        next: '<path d="M5 5l10 7-10 7zM19 5v14"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
        edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        min: '<path d="M5 12h14"/>',
        up: '<path d="M6 15l6-6 6 6"/>',
        down: '<path d="M6 9l6 6 6-6"/>',
        save: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
        load: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
        theme: '<path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M12 7h6M12 12h9M12 17h6"/>',
        film: '<path d="M4 5h16v14H4zM8 5v14M16 5v14M4 12h16"/>',
    };

    // These icons are filled; all others are drawn as outlines
    const SOLID_ICONS = ["play", "pause", "stop"];

    /** SVG markup for an icon. Only pass fixed names, never user text. */
    function icon(name) {
        const cls = SOLID_ICONS.includes(name) ? ' class="solid"' : "";
        return `<svg viewBox="0 0 24 24" aria-hidden="true"${cls}>${ICON_PATHS[name]}</svg>`;
    }

    /* ===========================================================================
     * [3] HTML TEMPLATE
     * Attributes used by the script:
     *   data-act="..."   a button; runs the action of that name, see [10]
     *   data-tab="..."   a tab button
     *   data-pane="..."  the content of a tab
     *   data-all="..."   the "tick everything" checkbox of a table
     * Table rows are filled in by the rendering methods, see [11].
     * ======================================================================== */

    const HTML_HEADER = `
        <header>
            <span class="logo">${icon("film")}</span>
            <div class="head">
                <b class="title"></b>
                <small class="summary"></small>
            </div>
            <button class="text" data-act="import" title="Load timestamps and clips from a file">${icon("load")}</button>
            <button class="text" data-act="export" title="Save timestamps and clips to a file">${icon("save")}</button>
            <button data-act="theme" title="Change colour theme">${icon("theme")}</button>
            <button data-act="min" title="Minimise">${icon("min")}</button>
            <button data-act="hide" title="Close">${icon("close")}</button>
            <input type="file" class="importFile" accept=".json,application/json" hidden>
        </header>
    `;

    const HTML_TIMESTAMPS_TAB = `
        <section class="tab" data-pane="stamps">
            <div class="bar toolbar">
                <button class="primary" data-act="add">${icon("plus")} Add current time</button>
                <span class="space"></span>
                <button class="danger" data-act="delStamps">${icon("trash")} Delete selected</button>
            </div>
            <div class="scroll">
                <div class="card">
                <table>
                    <thead>
                    <tr>
                        <th class="c"><input type="checkbox" data-all="stamps"></th>
                        <th class="c">sl</th>
                        <th class="c">timestamp</th>
                        <th>remarks</th>
                    </tr>
                    </thead>
                    <tbody class="stampRows"></tbody>
                </table>
                </div>
            </div>
        </section>`;

    const HTML_CLIPS_TAB = `
        <section class="tab" data-pane="clips" hidden>
            <div class="scroll">

                <!-- Clip builder -->
                <div class="card builder">
                <h4 class="builderTitle"></h4>
                <div class="bar pick">
                    <label class="field">Start<select class="from"></select></label>
                    <label class="field">End<select class="to"></select></label>
                    <button data-act="addRange">${icon("plus")} Add range</button>
                    <button data-act="fromTicked" title="Pairs ticked timestamps: 1st-2nd, 3rd-4th …">Use ticked</button>
                </div>
                <div class="card draft">
                    <table>
                    <thead>
                        <tr><th class="c">#</th><th>start</th><th>end</th><th>length</th><th class="c">order / remove</th></tr>
                    </thead>
                    <tbody class="draftRows"></tbody>
                    </table>
                </div>
                <div class="bar">
                    <input type="text" class="name" placeholder="Clip name">
                    <button data-act="cancel">Clear</button>
                    <button class="primary" data-act="save"></button>
                </div>
                </div>

                <!-- Saved clips -->
                <div class="bar clip-toolbar">
                    <button data-act="playSel"></button>
                    <span class="space"></span>
                    <button class="danger" data-act="delClips">${icon("trash")} Delete selected</button>
                    <button class="primary" data-act="autoClips">Auto paragraphs</button>
                </div>
                <div class="card">
                <table>
                    <thead>
                    <tr>
                        <th class="c"><input type="checkbox" data-all="clips"></th>
                        <th class="c">sl</th>
                        <th>name</th>
                        <th>clips information</th>
                        <th class="c">play/pause</th>
                    </tr>
                    </thead>
                    <tbody class="clipRows"></tbody>
                </table>
                </div>

            </div>
        </section>`;

    const HTML_NOW_BAR = `
        <div class="now-bar" hidden>
            <button class="icon" data-act="prev" title="Previous range">${icon("prev")}</button>
            <button class="primary round" data-act="pause" title="Play / pause"></button>
            <button class="icon" data-act="next" title="Next range">${icon("next")}</button>
            <div class="now-info">
                <span class="now-title"></span>
                <span class="now-sub"></span>
                <div class="track"><div class="fill"></div></div>
            </div>
            <button class="icon" data-act="stop" title="Stop clip">${icon("stop")}</button>
        </div>`;

    const HTML = `
        <div class="panel">
            ${HTML_HEADER}
            <div class="body">
                <nav>
                <button data-tab="stamps" class="on">Timestamps <span class="badge nStamps">0</span></button>
                <button data-tab="clips">Clips <span class="badge nClips">0</span></button>
                </nav>
                ${HTML_TIMESTAMPS_TAB}
                ${HTML_CLIPS_TAB}
            </div>
            <div class="msg"></div>
            ${HTML_NOW_BAR}
        </div>`;

    /* ===========================================================================
     * [4] SETTINGS AND HELPERS
     * ======================================================================== */

    const DEFAULT_OPTIONS = { title: "Clip Manager", storageKey: "clipManager", x: 20, y: 90 };
    const THEMES = ["light", "sepia", "dark"]; // order used by the theme button
    const TICK_MS = 40; // how often the end of a range is checked
    const SEEK_TOLERANCE = 0.5; // seconds; seeking further out stops the clip
    const SAME_TIME = 0.05; // seconds; import treats closer times as equal
    const MESSAGE_MS = 4000; // how long a message stays visible

    /** Short unique id. */
    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /** Seconds to text: 75.25 -> "01:15.3", with hours added when needed. */
    function formatTime(seconds) {
        const tenths = Math.round(seconds * 10);
        const total = Math.floor(tenths / 10);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return (h ? h + ":" : "") + pad(m) + ":" + pad(s) + "." + (tenths % 10);
    }

    /**
     * Creates an element: el('td', { className: 'c' }, 'text', otherElement)
     * Strings are added as plain text, so user input can never inject HTML.
     */
    function el(tag, props, ...children) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }

    /** localStorage with JSON, which silently does nothing if storage is blocked. */
    const store = {
        get(key) {
            try {
                return JSON.parse(localStorage.getItem(key));
            } catch (e) {
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch (e) {
                /* storage unavailable */
            }
        },
    };

    class ClipManager {
        /* =========================================================================
         * [5] SETUP AND PUBLIC METHODS
         * ====================================================================== */

        constructor(media, options = {}) {
            this.media = typeof media === "string" ? document.querySelector(media) : media;
            if (!(this.media instanceof HTMLMediaElement)) {
                throw new Error("ClipManager: audio/video element not found");
            }
            this.opt = Object.assign({}, DEFAULT_OPTIONS, options);
            this.fixedKey = this.opt.key || null;

            // State (described at the top of this file)
            this.selected = { stamps: new Set(), clips: new Set() };
            this.draft = [];
            this.editing = null;
            this.run = null;

            // Used by destroy() to remove all listeners at once
            this.abort = new AbortController();
            this.actions = this._createActions();

            this._build();
            this._bindMedia();
            this._load();
        }

        addTimestamp(time = this.media.currentTime, remarks = "") {
            const stamp = { id: uid(), time: Math.max(0, +time || 0), remarks };
            this.data.stamps.push(stamp);
            this._sortStamps(this.data.stamps);
            this._commit();
            return stamp;
        }

        playFrom(time) {
            this.stopClips();
            this.media.currentTime = time;
            this._play();
        }

        toggleClip(clipId) {
            if (this.run && this.run.id === clipId) return this._togglePause();
            const clip = this._clip(clipId);
            if (clip) this._startRun(clipId, this._queueFor([clip]));
        }

        stopClips() {
            if (!this.run) return;
            this.run = null;
            clearInterval(this.timer);
            this._renderClips();
        }

        setKey(name) {
            this.fixedKey = name;
            this._load();
        }

        setTheme(name, remember = true) {
            this.theme = THEMES.includes(name) ? name : THEMES[0];
            this.panel.dataset.theme = this.theme;
            if (remember) store.set(this.opt.storageKey + ":theme", this.theme);
        }

        show() {
            this.host.style.display = "";
            this._keepOnScreen();
        }

        hide() {
            this.host.style.display = "none";
        }

        /** Removes the panel and all its listeners. */
        destroy() {
            this.run = null;
            clearInterval(this.timer);
            clearTimeout(this.messageTimer);
            this.abort.abort();
            this.resizeObserver.disconnect();
            this.host.remove();
        }

        /* =========================================================================
         * [6] DATA AND STORAGE
         * ====================================================================== */

        /** Name used for saving: the fixed key, otherwise the media URL. */
        _storageName() {
            const id = this.fixedKey || this.media.currentSrc || this.media.src || "default";
            return this.opt.storageKey + ":" + id;
        }

        /** Readable media name for exported files ('' if unknown). */
        _mediaName() {
            if (this.fixedKey) return this.fixedKey;
            const src = this.media.currentSrc || this.media.src;
            if (!src || /^(blob|data):/.test(src)) return "";
            const last = src.split(/[?#]/)[0].split("/").pop();
            try {
                return decodeURIComponent(last);
            } catch (e) {
                return last;
            }
        }

        /** Loads the saved data of the current media. Does nothing if already loaded. */
        _load() {
            const name = this._storageName();
            if (name === this.loadedName) return;
            this.stopClips();
            this.loadedName = name;

            const saved = store.get(name);
            const valid = saved && Array.isArray(saved.stamps) && Array.isArray(saved.clips);
            this.data = valid ? saved : { stamps: [], clips: [] };

            this.selected.stamps.clear();
            this.selected.clips.clear();
            this._resetDraft();
            this._render();
        }

        _save() {
            store.set(this.loadedName, this.data);
        }

        /** Call after changing this.data. */
        _commit() {
            this._save();
            this._render();
        }

        _stamp(id) {
            return this.data.stamps.find((s) => s.id === id);
        }

        _clip(id) {
            return this.data.clips.find((c) => c.id === id);
        }

        _sortStamps(stamps) {
            stamps.sort((a, b) => a.time - b.time);
        }

        /** Total length in seconds of a list of ranges. */
        _length(ranges) {
            return ranges.reduce((sum, r) => sum + this._stamp(r.to).time - this._stamp(r.from).time, 0);
        }

        /* =========================================================================
         * [7] EXPORT / IMPORT
         * File format:
         *   { app, version, media, duration, exportedAt,
         *     timestamps: [ { time, remarks } ],
         *     clips: [ { name, ranges: [ [startIndex, endIndex] ] } ] }
         * The indexes point into the "timestamps" list of the same file.
         * ====================================================================== */

        exportData() {
            const position = new Map(this.data.stamps.map((s, i) => [s.id, i]));
            return {
                app: "ClipManager",
                version: 1,
                media: this._mediaName(),
                duration: Number.isFinite(this.media.duration) ? this.media.duration : null,
                exportedAt: new Date().toISOString(),
                timestamps: this.data.stamps.map((s) => ({ time: s.time, remarks: s.remarks })),
                clips: this.data.clips.map((c) => ({
                    name: c.name,
                    ranges: c.ranges.map((r) => [position.get(r.from), position.get(r.to)]),
                })),
            };
        }

        exportFile() {
            const data = this.exportData();
            if (!data.timestamps.length) return this._say("Nothing to export yet.");

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const baseName = (data.media || "media")
                .replace(/\.[a-z0-9]{2,5}$/i, "") // drop the extension
                .replace(/[\\/:*?"<>|]+/g, "_"); // drop characters not allowed in file names

            el("a", { href: url, download: baseName + ".clips.json" }).click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            this._say(`Exported ${data.timestamps.length} timestamps and ${data.clips.length} clips.`);
        }

        /** Merges exported data into the current media. Existing entries are kept. */
        importData(input) {
            this._validateImport(input);

            // Work on a copy, so a failure cannot leave half-imported data
            const data = JSON.parse(JSON.stringify(this.data));
            const stamps = this._mergeStamps(data, input.timestamps);
            const newClips = this._mergeClips(data, input.clips, stamps.ids);
            this._sortStamps(data.stamps);

            this.stopClips();
            this.data = data;
            this._commit();

            const differentLength = input.duration && Number.isFinite(this.media.duration) && Math.abs(input.duration - this.media.duration) > 1;
            this._say(
                `Imported ${stamps.added} new timestamps and ${newClips} new clips.` +
                    (differentLength ? " Warning: the file was made for audio of a different length." : ""),
            );

            return { timestamps: stamps.added, clips: newClips };
        }

        _validateImport(input) {
            if (!input || input.app !== "ClipManager" || !Array.isArray(input.timestamps) || !Array.isArray(input.clips)) {
                throw new Error("this is not a Clip Manager file.");
            }
            if (!input.timestamps.every((t) => t && Number.isFinite(t.time) && t.time >= 0)) {
                throw new Error("the file has an invalid timestamp.");
            }
        }

        /**
         * Adds imported timestamps to "data", reusing duplicates.
         * Returns { ids, added }; ids[i] is the local id of the i-th imported one.
         */
        _mergeStamps(data, imported) {
            let added = 0;
            const ids = imported.map((item) => {
                const remarks = String(item.remarks || "");
                const duplicate = data.stamps.find(
                    (s) => Math.abs(s.time - item.time) < SAME_TIME && (s.remarks === remarks || !s.remarks || !remarks),
                );

                if (duplicate) {
                    duplicate.remarks = duplicate.remarks || remarks;
                    return duplicate.id;
                }
                const stamp = { id: uid(), time: item.time, remarks };
                data.stamps.push(stamp);
                added++;
                return stamp.id;
            });
            return { ids, added };
        }

        /** Adds imported clips to "data", skipping duplicates. Returns how many were added. */
        _mergeClips(data, imported, ids) {
            const timeOf = (id) => data.stamps.find((s) => s.id === id).time;
            let added = 0;

            imported.forEach((item) => {
                const pairs = item && Array.isArray(item.ranges) ? item.ranges : [];
                const ranges = pairs
                    .map((pair) => ({ from: ids[pair && pair[0]], to: ids[pair && pair[1]] }))
                    .filter((r) => r.from && r.to && timeOf(r.to) > timeOf(r.from));
                if (!ranges.length) return;

                const name = String(item.name || "clip");
                const signature = JSON.stringify(ranges);
                if (data.clips.some((c) => c.name === name && JSON.stringify(c.ranges) === signature)) return;

                data.clips.push({ id: uid(), name, ranges });
                added++;
            });
            return added;
        }

        async _importFile(file) {
            try {
                this.importData(JSON.parse(await file.text()));
            } catch (err) {
                const reason = err instanceof SyntaxError ? "not a valid JSON file." : err.message;
                this._say("Import failed: " + reason);
            }
        }

        /* =========================================================================
         * [8] PLAYBACK
         * A "run" plays a queue of ranges one after another. A timer watches the
         * current time and jumps to the next range when the current one ends.
         * ====================================================================== */

        /** Turns clips into a flat list of ranges to play. */
        _queueFor(clips) {
            return clips.flatMap((clip) => clip.ranges.map((range, k) => this._queueItem(clip, k)));
        }

        _queueItem(clip, k) {
            const range = clip.ranges[k];
            return { clipId: clip.id, k, start: this._stamp(range.from).time, end: this._stamp(range.to).time };
        }

        _startRun(runId, queue) {
            if (!queue.length) return;
            this.stopClips();
            this.run = { id: runId, queue, i: 0 };
            // 'timeupdate' fires only a few times a second, so a timer gives tighter cuts
            this.timer = setInterval(() => this._tick(), TICK_MS);
            this._seekToCurrentRange();
            this._play();
            this._renderClips();
        }

        /** Plays a single range of a clip. */
        _playRange(clip, k) {
            this._startRun(clip.id + ":" + k, [this._queueItem(clip, k)]);
        }

        _currentRange() {
            return this.run.queue[this.run.i];
        }

        _seekToCurrentRange() {
            this.media.currentTime = this._currentRange().start;
        }

        _tick() {
            if (!this.run || this.media.seeking) return;
            this._renderProgress();
            if (this.media.currentTime >= this._currentRange().end) this._finishRange();
        }

        /** The current range has ended: go to the next one, or stop. */
        _finishRange() {
            if (this.run.i + 1 >= this.run.queue.length) {
                this.media.pause();
                this.stopClips();
                return;
            }
            this._jump(1);
            if (this.media.paused) this._play();
        }

        /** Moves forward (1) or back (-1) in the queue. */
        _jump(step) {
            if (!this.run) return;
            const i = this.run.i + step;
            if (i < 0 || i >= this.run.queue.length) return;
            this.run.i = i;
            this._seekToCurrentRange();
            this._renderClips();
        }

        _play() {
            const promise = this.media.play();
            if (promise) {
                promise.catch((err) => {
                    if (err.name !== "AbortError") this._say("Cannot play: " + err.message);
                });
            }
        }

        _togglePause() {
            if (this.media.paused) this._play();
            else this.media.pause();
        }

        /** Listens to the audio / video element. */
        _bindMedia() {
            const on = (type, handler) => this.media.addEventListener(type, handler, { signal: this.abort.signal });

            on("timeupdate", () => this._tick());
            on("play", () => this._renderClips());
            on("pause", () => this._renderClips());
            on("ended", () => {
                if (this.run && this.media.ended) this._finishRange();
            });
            on("loadstart", () => this._load()); // another file was loaded
            on("emptied", () => this.stopClips());

            // If the user seeks outside the current range, leave clip mode
            on("seeking", () => {
                if (!this.run) return;
                const { start, end } = this._currentRange();
                const time = this.media.currentTime;
                if (time < start - SEEK_TOLERANCE || time > end + SEEK_TOLERANCE) this.stopClips();
            });
        }

        /* =========================================================================
         * [9] WINDOW BEHAVIOUR
         * ====================================================================== */

        /** Creates the panel and connects its events. Runs once. */
        _build() {
            this.host = document.createElement("div");
            this.root = this.host.attachShadow({ mode: "open" });
            this.root.innerHTML = "<style>" + CSS + "</style>" + HTML;
            document.body.append(this.host);

            this.$ = (selector) => this.root.querySelector(selector); // search inside the panel
            this.panel = this.$(".panel");
            this.$(".title").textContent = this.opt.title;

            // Keep typing in the panel from triggering your page's keyboard shortcuts
            ["keydown", "keyup", "keypress"].forEach((type) => this.host.addEventListener(type, (e) => e.stopPropagation()));

            // One listener handles every button that has data-tab or data-act
            this.root.addEventListener("click", (e) => {
                const button = e.target.closest("button");
                if (!button) return;
                if (button.dataset.tab) this._showTab(button.dataset.tab);
                if (button.dataset.act) this.actions[button.dataset.act]();
            });

            // "Tick everything" checkboxes
            this.root.querySelectorAll("[data-all]").forEach((box) => {
                box.addEventListener("change", () => {
                    const kind = box.dataset.all; // 'stamps' or 'clips'
                    this.selected[kind].clear();
                    if (box.checked) this.data[kind].forEach((item) => this.selected[kind].add(item.id));
                    this._render();
                });
            });

            const picker = this.$(".importFile");
            picker.addEventListener("change", () => {
                const file = picker.files[0];
                picker.value = ""; // allows choosing the same file again
                if (file) this._importFile(file);
            });

            this.setTheme(store.get(this.opt.storageKey + ":theme") || this.opt.theme, false);
            this._makeDraggable();
        }

        _makeDraggable() {
            const handle = this.$("header");
            const positionKey = this.opt.storageKey + ":position";
            const start = store.get(positionKey) || { x: this.opt.x, y: this.opt.y };
            this.panel.style.left = start.x + "px";
            this.panel.style.top = start.y + "px";

            let grab = null; // pointer offset inside the panel while dragging

            handle.addEventListener("pointerdown", (e) => {
                if (e.target.closest("button") || e.button !== 0) return;
                const box = this.panel.getBoundingClientRect();
                grab = { x: e.clientX - box.left, y: e.clientY - box.top };
                handle.setPointerCapture(e.pointerId);
            });

            handle.addEventListener("pointermove", (e) => {
                if (grab) this._moveTo(e.clientX - grab.x, e.clientY - grab.y);
            });

            const drop = () => {
                if (!grab) return;
                grab = null;
                store.set(positionKey, { x: parseFloat(this.panel.style.left), y: parseFloat(this.panel.style.top) });
            };
            handle.addEventListener("pointerup", drop);
            handle.addEventListener("pointercancel", drop);

            // Stay visible when the browser window or the panel changes size
            window.addEventListener("resize", () => this._keepOnScreen(), { signal: this.abort.signal });
            this.resizeObserver = new ResizeObserver(() => this._keepOnScreen());
            this.resizeObserver.observe(this.panel);
            this._keepOnScreen();
        }

        /** Moves the panel, without letting it leave the screen. */
        _moveTo(x, y) {
            const maxX = Math.max(0, document.documentElement.clientWidth - this.panel.offsetWidth);
            const maxY = Math.max(0, window.innerHeight - this.panel.offsetHeight);
            this.panel.style.left = Math.min(Math.max(0, x), maxX) + "px";
            this.panel.style.top = Math.min(Math.max(0, y), maxY) + "px";
        }

        _keepOnScreen() {
            if (!this.panel.offsetWidth) return; // hidden
            this._moveTo(parseFloat(this.panel.style.left), parseFloat(this.panel.style.top));
        }

        _showTab(name) {
            this.root.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
            this.root.querySelectorAll("[data-pane]").forEach((p) => {
                p.hidden = p.dataset.pane !== name;
            });
        }

        /** Shows a short message. */
        _say(text) {
            this.$(".msg").textContent = text;
            clearTimeout(this.messageTimer);
            this.messageTimer = setTimeout(() => {
                this.$(".msg").textContent = "";
            }, MESSAGE_MS);
        }

        /* =========================================================================
         * [10] BUTTON ACTIONS
         * Each key matches a data-act="..." attribute in the HTML template.
         * ====================================================================== */

        _createActions() {
            return {
                // Title bar
                import: () => this.$(".importFile").click(),
                export: () => this.exportFile(),
                theme: () => this._nextTheme(),
                min: () => this.panel.classList.toggle("min"),
                hide: () => this.hide(),

                // Timestamps tab
                add: () => this.addTimestamp(),
                delStamps: () => this._deleteSelectedStamps(),

                // Clip builder
                addRange: () => this._addRangeFromLists(),
                fromTicked: () => this._addRangesFromTicked(),
                save: () => this._saveDraft(),
                cancel: () => {
                    this._resetDraft();
                    this._renderDraft();
                },

                // Saved clips
                playSel: () => this._toggleSelectedClips(),
                delClips: () => this._deleteSelectedClips(),

                // Now-playing bar
                prev: () => this._jump(-1),
                pause: () => this._togglePause(),
                next: () => this._jump(1),
                stop: () => {
                    this.media.pause();
                    this.stopClips();
                },

                autoClips: () => this.createParagraphClips(),
            };
        }

        _nextTheme() {
            const next = THEMES[(THEMES.indexOf(this.theme) + 1) % THEMES.length];
            this.setTheme(next);
            this._say("Theme: " + next);
        }

        _deleteSelectedStamps() {
            const ticked = this.selected.stamps;
            if (!ticked.size) return this._say("Tick some timestamps first.");

            const usesTicked = (r) => ticked.has(r.from) || ticked.has(r.to);
            if (
                this.data.clips.some((c) => c.ranges.some(usesTicked)) &&
                !confirm("Some clips use these timestamps. Those ranges will be removed too. Continue?")
            )
                return;

            this.stopClips();
            this.data.clips.forEach((c) => {
                c.ranges = c.ranges.filter((r) => !usesTicked(r));
            });
            this.data.clips = this.data.clips.filter((c) => c.ranges.length); // drop empty clips
            this.data.stamps = this.data.stamps.filter((s) => !ticked.has(s.id));
            this.draft = this.draft.filter((r) => !usesTicked(r));
            if (!this._clip(this.editing)) this.editing = null;
            ticked.clear();
            this._commit();
        }

        /** "Add range": uses the Start and End drop-down lists. */
        _addRangeFromLists() {
            const from = this.$(".from").value;
            const to = this.$(".to").value;
            if (!from || !to) return this._say("Add at least two timestamps first.");
            if (this._stamp(to).time <= this._stamp(from).time) return this._say("End must be after start.");
            this.draft.push({ from, to });
            this._renderDraft();
        }

        /** "Use ticked": pairs ticked timestamps as 1st-2nd, 3rd-4th, ... */
        _addRangesFromTicked() {
            const ticked = this.data.stamps.filter((s) => this.selected.stamps.has(s.id));
            if (ticked.length < 2 || ticked.length % 2) {
                return this._say("Tick an even number of timestamps (2, 4, 6 …).");
            }
            const ranges = [];
            for (let i = 0; i < ticked.length; i += 2) {
                if (ticked[i + 1].time <= ticked[i].time) return this._say("Two ticked timestamps have the same time.");
                ranges.push({ from: ticked[i].id, to: ticked[i + 1].id });
            }
            this.draft.push(...ranges);
            this.selected.stamps.clear();
            this._render();
        }

        /** Creates a new clip, or updates the one being edited. */
        _saveDraft() {
            if (!this.draft.length) return this._say("Add at least one range.");
            const name = this.$(".name").value.trim();
            const existing = this._clip(this.editing);

            if (existing) {
                this.stopClips();
                existing.ranges = this.draft;
                existing.name = name || existing.name;
            } else {
                const fallback = "clip " + (this.data.clips.length + 1);
                this.data.clips.push({ id: uid(), name: name || fallback, ranges: this.draft });
            }
            this._resetDraft();
            this._commit();
        }

        /** Loads a saved clip into the builder. */
        _editClip(clip) {
            this.editing = clip.id;
            this.draft = clip.ranges.map((r) => ({ ...r })); // copy, so "Clear" cancels the edit
            this.$(".name").value = clip.name;
            this._renderDraft();
            this.$('[data-pane="clips"] .scroll').scrollTop = 0;
        }

        _resetDraft() {
            this.draft = [];
            this.editing = null;
            this.$(".name").value = "";
        }

        _moveDraftRange(a, b) {
            [this.draft[a], this.draft[b]] = [this.draft[b], this.draft[a]];
            this._renderDraft();
        }

        _toggleSelectedClips() {
            if (this.run && this.run.id === "selected") return this._togglePause();
            const clips = this.data.clips.filter((c) => this.selected.clips.has(c.id));
            if (!clips.length) return this._say("Tick some clips first.");
            this._startRun("selected", this._queueFor(clips));
        }

        _deleteSelectedClips() {
            const ticked = this.selected.clips;
            if (!ticked.size) return this._say("Tick some clips first.");
            this.stopClips();
            this.data.clips = this.data.clips.filter((c) => !ticked.has(c.id));
            if (ticked.has(this.editing)) this._resetDraft();
            ticked.clear();
            this._commit();
        }

        /** One clip per paragraph: from each timestamp to the next; the last one ends with the audio. */
        createParagraphClips() {
            const duration = this.media.duration;
            if (!Number.isFinite(duration)) return this._say("Load the audio first.");
            const stamps = this.data.stamps;
            if (!stamps.length) return this._say("Add the paragraph start times first.");

            // Make sure there is a timestamp marking the end of the audio
            if (duration - stamps[stamps.length - 1].time > 0.5) {
                stamps.push({ id: uid(), time: duration, remarks: "end" });
            }

            let added = 0;
            for (let i = 0; i < stamps.length - 1; i++) {
                const from = stamps[i],
                    to = stamps[i + 1];
                if (to.time <= from.time) continue;
                const exists = this.data.clips.some((c) => c.ranges.length === 1 && c.ranges[0].from === from.id && c.ranges[0].to === to.id);
                if (exists) continue;
                this.data.clips.push({
                    id: uid(),
                    name: from.remarks || "Paragraph " + (i + 1),
                    ranges: [{ from: from.id, to: to.id }],
                });
                added++;
            }
            this._commit();
            this._say(added + " paragraph clips created.");
        }

        /* =========================================================================
         * [11] RENDERING
         * These methods only draw what is in the state.
         * ====================================================================== */

        /** Redraws everything. */
        _render() {
            this._renderStamps();
            this._renderRangeLists();
            this._renderDraft();
            this._renderClips();
        }

        /* ----- small building blocks ----- */

        _iconButton(iconName, title, onClick, className = "icon") {
            const button = el("button", { className, title });
            button.innerHTML = icon(iconName);
            button.addEventListener("click", (e) => {
                e.stopPropagation(); // do not trigger the row behind the button
                onClick();
            });
            return button;
        }

        /** The tick box at the start of a row. kind is 'stamps' or 'clips'. */
        _checkCell(kind, id) {
            const box = el("input", { type: "checkbox", checked: this.selected[kind].has(id) });
            box.addEventListener("change", () => {
                if (box.checked) this.selected[kind].add(id);
                else this.selected[kind].delete(id);
                box.closest("tr").classList.toggle("sel", box.checked);
                this._syncAllCheckbox(kind);
            });
            return el("td", { className: "c" }, box);
        }

        /** Shows the header tick box as ticked, empty or partly ticked. */
        _syncAllCheckbox(kind) {
            const box = this.$(`[data-all="${kind}"]`);
            const ticked = this.selected[kind].size;
            const total = this.data[kind].length;
            box.checked = total > 0 && ticked === total;
            box.indeterminate = ticked > 0 && ticked < total;
        }

        /** An editable cell. Saves on every keystroke. */
        _textCell(value, placeholder, onChange) {
            const input = el("input", { type: "text", value, placeholder });
            input.addEventListener("input", () => {
                onChange(input.value);
                this._save();
            });
            return el("td", {}, input);
        }

        _emptyRow(columns, text) {
            return el("tr", {}, el("td", { colSpan: columns, className: "empty" }, text));
        }

        /** The cells "#, start, end, length" of one range. */
        _rangeCells(range, k) {
            const start = this._stamp(range.from).time;
            const end = this._stamp(range.to).time;
            return [
                el("td", { className: "c" }, String(k + 1)),
                el("td", { className: "num" }, formatTime(start)),
                el("td", { className: "num" }, formatTime(end)),
                el("td", { className: "num" }, formatTime(end - start)),
            ];
        }

        /* ----- timestamps tab ----- */

        _renderStamps() {
            const rows = this.data.stamps.map((stamp, i) => this._stampRow(stamp, i));
            this.$(".stampRows").replaceChildren(...(rows.length ? rows : [this._emptyRow(4, "No timestamps yet")]));
            this._syncAllCheckbox("stamps");
        }

        _stampRow(stamp, i) {
            const timeButton = el("button", { className: "time", title: "Play from here" }, formatTime(stamp.time));
            timeButton.addEventListener("click", () => this.playFrom(stamp.time));

            const remarks = this._textCell(stamp.remarks, "add remarks…", (value) => {
                stamp.remarks = value;
                this._renderRangeLists(); // remarks also appear in the drop-down lists
            });

            return el(
                "tr",
                { className: this.selected.stamps.has(stamp.id) ? "sel" : "" },
                this._checkCell("stamps", stamp.id),
                el("td", { className: "c" }, String(i + 1)),
                el("td", { className: "c" }, timeButton),
                remarks,
            );
        }

        /* ----- clip builder ----- */

        /** Fills the Start and End drop-down lists, keeping the current choice. */
        _renderRangeLists() {
            const from = this.$(".from");
            const to = this.$(".to");

            [from, to].forEach((list) => {
                const previous = list.value;
                list.replaceChildren(
                    ...this.data.stamps.map((s, i) => {
                        const remarks = s.remarks ? " · " + s.remarks.slice(0, 20) : "";
                        return el("option", { value: s.id }, `${i + 1}. ${formatTime(s.time)}${remarks}`);
                    }),
                );
                if (this._stamp(previous)) list.value = previous;
            });

            // Do not offer the same timestamp as both start and end
            if (from.value === to.value && to.options[from.selectedIndex + 1]) {
                to.selectedIndex = from.selectedIndex + 1;
            }
        }

        _renderDraft() {
            const rows = this.draft.map((range, k) => {
                const up = this._iconButton("up", "Move up", () => this._moveDraftRange(k, k - 1));
                const down = this._iconButton("down", "Move down", () => this._moveDraftRange(k, k + 1));
                const remove = this._iconButton("close", "Remove range", () => {
                    this.draft.splice(k, 1);
                    this._renderDraft();
                });
                up.disabled = k === 0;
                down.disabled = k === this.draft.length - 1;
                return el("tr", {}, ...this._rangeCells(range, k), el("td", { className: "c" }, up, down, remove));
            });
            const hint = this._emptyRow(5, "Pick a start and end, then add a range.");
            this.$(".draftRows").replaceChildren(...(rows.length ? rows : [hint]));

            const save = this.$('[data-act="save"]');
            save.textContent = this.editing ? "Update clip" : "Create clip";
            save.disabled = !this.draft.length;
            this.$(".builderTitle").textContent = this.editing ? "Edit clip" : "New clip";
        }

        /* ----- saved clips ----- */

        _renderClips() {
            const rows = this.data.clips.map((clip, i) => this._clipRow(clip, i));
            const body = this.$(".clipRows");
            const focused = this.root.activeElement;

            if (focused && focused.type === "text" && body.contains(focused)) {
                // A name is being typed: replace only the other cells, so the cursor stays
                [...body.rows].forEach((row, i) => {
                    if (!rows[i]) return;
                    const [, , , info, play] = rows[i].cells;
                    row.className = rows[i].className;
                    row.cells[3].replaceWith(info);
                    row.cells[4].replaceWith(play);
                });
            } else {
                body.replaceChildren(...(rows.length ? rows : [this._emptyRow(5, "No clips yet")]));
            }

            this._renderPlaySelectedButton();
            this._renderCounts();
            this._syncAllCheckbox("clips");
            this._renderNowBar();
        }

        /** One row: tick box, sl, name, ranges, play/pause. */
        _clipRow(clip, i) {
            // The range of this clip that is playing now, if any
            const current = this.run && this._currentRange().clipId === clip.id ? this._currentRange() : null;
            const isPlaying = current && !this.media.paused;

            const name = this._textCell(clip.name, "name…", (value) => {
                clip.name = value;
                this._renderNowBar();
            });
            const count = clip.ranges.length;
            const summary = `${count} range${count > 1 ? "s" : ""} · ${formatTime(this._length(clip.ranges))}`;
            name.append(
                el(
                    "div",
                    { className: "meta" },
                    summary,
                    this._iconButton("edit", "Edit ranges", () => this._editClip(clip)),
                ),
            );

            const playButton = this._iconButton(
                isPlaying ? "pause" : "play",
                isPlaying ? "Pause" : "Play",
                () => (current ? this._togglePause() : this.toggleClip(clip.id)),
                isPlaying ? "round" : "primary round",
            );

            let rowClass = this.selected.clips.has(clip.id) ? "sel" : "";
            if (current) rowClass = "active";

            return el(
                "tr",
                { className: rowClass },
                this._checkCell("clips", clip.id),
                el("td", { className: "c" }, String(i + 1)),
                name,
                el("td", {}, this._rangeTable(clip, current)),
                el("td", { className: "c" }, playButton),
            );
        }

        /** The small table of ranges inside a clip row. */
        _rangeTable(clip, current) {
            const head = el("tr", {}, ...["#", "start", "end", "length"].map((title, i) => el("th", { className: i === 0 ? "c" : "" }, title)));

            const rows = clip.ranges.map((range, k) => {
                const row = el("tr", { title: "Play this range", className: current && current.k === k ? "now" : "" }, ...this._rangeCells(range, k));
                row.addEventListener("click", () => this._playRange(clip, k));
                return row;
            });

            return el("div", { className: "sub" }, el("table", {}, el("thead", {}, head), el("tbody", {}, ...rows)));
        }

        _renderPlaySelectedButton() {
            const playing = this.run && this.run.id === "selected" && !this.media.paused;
            this.$('[data-act="playSel"]').innerHTML = icon(playing ? "pause" : "play") + (playing ? " Pause selected" : " Play selected");
        }

        /** Numbers in the tabs and under the title. */
        _renderCounts() {
            const stamps = this.data.stamps.length;
            const clips = this.data.clips.length;
            const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
            this.$(".nStamps").textContent = stamps;
            this.$(".nClips").textContent = clips;
            this.$(".summary").textContent = `${plural(stamps, "timestamp")} · ${plural(clips, "clip")}`;
        }

        /* ----- now-playing bar ----- */

        _renderNowBar() {
            this.$(".now-bar").hidden = !this.run;
            if (!this.run) return;

            const clip = this._clip(this._currentRange().clipId);
            this.$(".now-title").textContent = clip ? clip.name : "";
            this.$('[data-act="pause"]').innerHTML = icon(this.media.paused ? "play" : "pause");
            this.$('[data-act="prev"]').disabled = this.run.i === 0;
            this.$('[data-act="next"]').disabled = this.run.i === this.run.queue.length - 1;
            this._renderProgress();
        }

        _renderProgress() {
            const { queue, i } = this.run;
            const current = this._currentRange();
            const lengthOf = (list) => list.reduce((sum, q) => sum + q.end - q.start, 0);

            const inCurrent = Math.min(Math.max(this.media.currentTime - current.start, 0), current.end - current.start);
            const done = lengthOf(queue.slice(0, i)) + inCurrent;
            const total = lengthOf(queue);

            this.$(".fill").style.width = (total > 0 ? (100 * done) / total : 0) + "%";
            this.$(".now-sub").textContent = `Range ${i + 1} of ${queue.length}  ·  ${formatTime(done)} / ${formatTime(total)}`;
        }
    }

    global.ClipManager = ClipManager;
})(window);
