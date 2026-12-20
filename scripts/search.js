// for look a terms from various links
if (!document.getElementById("searchBar")) {
    const search_links = lookUpLinks();

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL("styles/search.css");
    document.head.appendChild(link);

    const searchDiv = document.createElement("div");
    searchDiv.id = "searchBar";
    searchDiv.innerHTML = `
        <div id="search-modal" class="search-modal">
            <div id="largePromptWrap">
                <div id="shortcutBar">
                    <div class="left-btns"></div>
                    <div class="right-btns"></div>
                </div>
                <textarea id="largePromptInput" placeholder="Write a long prompt... (Ctrl+Enter to search, Esc to close)"></textarea>
            </div>
            <select id="search_options"></select>
            <input type="text" id="searchInput" placeholder="Enter a word...">
            <button id="searchButton">🔍</button>
            <button id="addLargePrompt" title="Toggle large text box">LT</button>
            <button id="clearSearchInput">Clear</button>
            <input type="checkbox" id="newTab" title="Open in new tab">
            <button id="closeSearchModal">❌</button>
        </div>
    `;
    // <textarea type="text" id="searchInput" placeholder="Enter a word..."></textarea>
    document.body.appendChild(searchDiv);

    // Populate the select element
    const search_options = document.getElementById("search_options");
    Object.keys(search_links).forEach((key) => {
        const option = document.createElement("option");
        option.value = search_links[key];
        option.textContent = key;
        if (key === "Oxford dictionary") option.selected = true;
        search_options.appendChild(option);
    });

    const search_modal = document.getElementById("search-modal");
    search_modal.style.display = "flex";

    const searchBtn = document.getElementById("searchButton");
    searchBtn.replaceWith(searchBtn.cloneNode(true));

    const searchInput = document.getElementById("searchInput");
    const newSearchBtn = document.getElementById("searchButton");

    const largeWrap = document.getElementById("largePromptWrap");
    const largePrompt = document.getElementById("largePromptInput");
    const largeBtn = document.getElementById("addLargePrompt");
    const shortcutBar = document.getElementById("shortcutBar");

    const isLargeMode = () => largeWrap.classList.contains("open");

    function getSearchText() {
        return (isLargeMode() ? largePrompt.value : searchInput.value).trim();
    }

    function toggleLargePrompt(forceOpen) {
        const opening = forceOpen ?? !isLargeMode();

        if (opening) {
            // Center the whole panel on the input; the CSS translateX(-50%) does the symmetric spread
            largeWrap.style.left = searchInput.offsetLeft + searchInput.offsetWidth / 2 + "px";
            largePrompt.style.width = Math.round(searchInput.offsetWidth * 1.5) + "px";
            largePrompt.value = largePrompt.value || searchInput.value;
        } else {
            searchInput.value = largePrompt.value.replace(/\s+/g, " ").trim();
        }

        largeWrap.classList.toggle("open", opening);
        largeBtn.classList.toggle("active", opening);
        (opening ? largePrompt : searchInput).focus();
    }

    // One place that builds the URL and opens it (used by the main button AND the shortcuts)
    function openSearch(urlTemplate) {
        const term = getSearchText();
        if (!term) {
            alert("No input for search");
            return;
        }
        const url = urlTemplate.replace("{search_term}", () => encodeURIComponent(term));
        if (document.getElementById("newTab").checked) window.open(url, "_blank");
        else openOnRightHalf(url);
    }

    function searchTerm() {
        openSearch(search_options.value);
    }

    const GooglePrompt = [
        {
            icon: "M",
            title: "Means",
            prompt: '"{search_term}" means',
            url: "https://www.google.com/search?q={search_term}",
        },
        {
            icon: "DM",
            title: "Dissect meaning",
            prompt: 'Dissect meaning of the sentence: "{search_term}", explaining underlying vocabs and expressions',
            url: "https://www.google.com/search?q={search_term}",
        },
        {
            icon: "PH",
            title: "Explain phrase",
            prompt: 'Explain the phrase "{search_term}" with meaning, type, contexts, examples sentences, and synonyms/similar/related languages',
            url: "https://www.google.com/search?q={search_term}",
        },
        {
            icon: "GB",
            title: "Grammar and Meaning breakdown",
            prompt: 'Break down the grammar & meaning of \n"{search_term}"\n clause by clause, find out reusable sentence structure, provide examples using the structure',
            url: "https://www.google.com/search?q={search_term}",
        },
    ];

    // Shortcut buttons: edit this list freely
    const SHORTCUTS = [
        { icon: "🌎", title: "Google", url: "https://www.google.com/search?q={search_term}" },
        { icon: "🛣️", title: "Map search", url: "https://www.google.com/maps/search/{search_term}" },
        { icon: "🇼", title: "Wikipedia", url: "https://en.wikipedia.org/w/index.php?search={search_term}" },
        { icon: "🖼️", title: "Image search", url: "https://www.google.com/search?&tbs=isz:l&tbm=isch&q={search_term}" },
        { icon: "▶", title: "YouTube", url: "https://www.youtube.com/results?search_query={search_term}" },
        { icon: "🎓", title: "Google Scholar", url: "https://scholar.google.com/scholar?q={search_term}" },
        { icon: "🔤", title: "Translate", url: "https://translate.google.com/?sl=auto&tl=bn&text={search_term}&op=translate" },
    ];

    SHORTCUTS.forEach(({ icon, title, url }) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shortcut-btn";
        btn.textContent = icon;
        btn.title = title;
        btn.addEventListener("click", () => openSearch(url));
        shortcutBar.querySelector(".left-btns").appendChild(btn);
    });

    GooglePrompt.forEach(({ icon, title, prompt, url }) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shortcut-btn";
        btn.textContent = icon;
        btn.title = title;
        btn.addEventListener("click", () => {
            const term = getSearchText();
            if (!term) {
                alert("No input for search");
                return;
            }
            const appliedPrompt = prompt.replace("{search_term}", term);
            const Url = url.replace("{search_term}", encodeURIComponent(appliedPrompt));
            if (document.getElementById("newTab").checked) window.open(Url, "_blank");
            else openOnRightHalf(Url);
        });
        shortcutBar.querySelector(".right-btns").appendChild(btn);
    });

    largeBtn.addEventListener("click", () => toggleLargePrompt());

    largePrompt.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            searchTerm();
        } else if (e.key === "Escape") {
            toggleLargePrompt(false);
        }
    });

    newSearchBtn.addEventListener("click", searchTerm);
    searchInput.onkeydown = (e) => {
        if (e.key === "Enter") searchTerm();
    };

    document.getElementById("clearSearchInput").addEventListener("click", () => {
        searchInput.value = "";
        largePrompt.value = "";
        (isLargeMode() ? largePrompt : searchInput).focus();
    });

    makeDraggable(document.getElementById("search-modal"), false);
    closeWindow(searchDiv.querySelector("#closeSearchModal"), searchDiv, null);
}

function openOnRightHalf(url) {
    const laptopWidth = 1920; // Width of your laptop screen
    const lgScreenWidth = 2560; // Width of LG monitor
    const halfLgWidth = lgScreenWidth / 2;
    const left = laptopWidth + halfLgWidth; // Start at middle of LG screen
    const top = 0;
    const width = 930;
    const height = 1200;

    const win = window.open(url, "_blank", `width=${width},height=${height},left=${left},top=${top}`);

    // Optional moveTo fallback (may work in some browsers)
    setTimeout(() => {
        try {
            win.moveTo(left, top);
            win.resizeTo(width, height);
        } catch (e) {
            console.warn("Browser blocked moveTo:", e);
        }
    }, 100);
}
