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
            <textarea id="largePromptInput" placeholder="Write a long prompt... (Ctrl+Enter to search, Esc to close)"></textarea>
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

    const largePrompt = document.getElementById("largePromptInput");
    const largeBtn = document.getElementById("addLargePrompt");

    const isLargeMode = () => largePrompt.classList.contains("open");

    function getSearchText() {
        return (isLargeMode() ? largePrompt.value : searchInput.value).trim();
    }

    function toggleLargePrompt(forceOpen) {
        const opening = forceOpen ?? !isLargeMode();

        if (opening) {
            // Anchor to the input's horizontal center
            const inputCenter = searchInput.offsetLeft + searchInput.offsetWidth / 2;
            largePrompt.style.left = inputCenter + "px";

            // Starting width: 1.5× the input (change the multiplier to taste)
            largePrompt.style.width = Math.round(searchInput.offsetWidth * 1.5) + "px";

            largePrompt.value = largePrompt.value || searchInput.value;
        } else {
            // Carry text back to the single-line input (newlines become spaces)
            searchInput.value = largePrompt.value.replace(/\s+/g, " ").trim();
        }

        largePrompt.classList.toggle("open", opening);
        largeBtn.classList.toggle("active", opening);
        (opening ? largePrompt : searchInput).focus();
    }

    function searchTerm() {
        const link = search_options.value;
        const term = getSearchText();

        if (!term) {
            alert("No input for search");
            return;
        }

        // Encode so long prompts with spaces, newlines, &, ?, # don't break the URL
        const url = link.replace("{search_term}", encodeURIComponent(term));
        const isNewTabChecked = document.getElementById("newTab").checked;

        if (isNewTabChecked) window.open(url, "_blank");
        else openOnRightHalf(url);
    }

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
