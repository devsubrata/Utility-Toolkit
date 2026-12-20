let imgName = "";

if (!document.getElementById("annotationToolbar")) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = chrome.runtime.getURL("styles/annotate.css");
    document.head.appendChild(link);

    const annotationDiv = document.createElement("div");
    annotationDiv.id = "annotationToolbar";
    annotationDiv.classList.add("glassy");
    annotationDiv.innerHTML = `
        <div class="gui-sizes">
            <input type="radio" id="size1" name="size" value="1" checked title="one-row-toolbar"/>
            <input type="radio" id="size2" name="size" value="2" title="three-row-toolbar"/>
            <input type="radio" id="size3" name="size" value="3" title="two-column-toolbar" />
            <input type="radio" id="size4" name="size" value="4" title="three-column-toolbar"/>
            <input type="radio" id="size5" name="size" value="5" title="four-row-toolbar" />
            <input type="radio" id="size6" name="size" value="6" title="two-row-toolbar" />
        </div>
        <div id="activeColor" title="Active Color"></div>
        <div id="togglePreset" title="Toggle preset">P</div>
        <div class="color-picker"></div>
        <div class="color-picker"></div>
        <div class="highlight_div">
            <button id="highlight" title="Highlight Text">🎨</button>
            <input type="number" id="highlighterSize" min="10" max="50" value="20" step="5"/>
        </div>
        <button id="filledRectangle" title="Filled rectangle">🟫</button>
        <div class="line_div">
            <button id="lines" title="draw line">―</button>
            <select id="line-select" title="select line patterns">
                <option value="H-line">―</option>
                <option value="V-line">┃</option>
                <option value="I-line">⸝⸝</option>
            </select>
        </div>
        <button id="rectangle" title="Rectangle">▭</button>
        <button id="eraser" title="Erase" class="active">𝐄</button>
        <button id="borderedRectangle" title="Bordered Rectangle">🔲</button>
        <button id="borderedCircle" title="Bordered Circle">🔘</button>
        <select id="line-type" class="line-type" title="Select line type"></select>
        <input type="number" id="brushSize" title="Adjust line, rect, brush, circle, stroke-width" min="1" max="50" value="2" />
        <button id="whiteEraser" title="White color eraser">▆</button>
        <button id="miniTextTool" title="Mini text tool">T</button> 
        <button id="insertImage" title="Insert Image">🖼️</button>
        <button id="undo" title="undo">↪️</button>
        <div class="opacity_control">
            <label for="opacity">🌓</label>
            <input type="number" title="Adjust opacity" id="opacity" min="0.00" max="1.00" step="0.05" value="1" />
        </div>     
        <button id="saveWholeCanvas" title="Export Canvas As Image">📥</button>
        <button id="setBackgroundBtn" title="set image background">🌄</button>
        <div class="save-menu">
            <button class="save-menu-btn" title="More options">☰</button>
            <div class="menu-content">
                <select id="miniText-font-select">
                    ${canvasFontOptions()}
                </select>
                <input type="checkbox" id="isTextBold" title="check bold text"/>
                <button id="drawNumber" title="Draw Number Sequentially">🔢</button>
                <div class="highlightOpacityContainer">
                    <label for="highlightOpacity">🌞</label>
                    <input type="number" title="Adjust highlighter opacity" id="highlightOpacity" min="0.00" max="1.00" step="0.05" value="0.2" />
                </div>
                <div class="colorBandNumberContainer">
                    <input type="checkbox" id="colorPaletteCheck" title="Use different colors"/>
                    <input type="number" id="colorBandNumber" title="Adjust colors number"  min="2" max="10" step="1" value="2" />
                </div>
                <button id="parallelLines" title="Draw parallel lines">🟰</button>
                <div class="borderRadiusContainer">
                    <input type="checkbox" id="isBorderRadius" title="Apply border radius"/>
                    <input type="number" id="borderRadiusNumber" title="Set border radius"  min="2" max="100" step="5" value="10" />
                </div>
                <button id="redo" title="redo">↩️</button>
                <button id="brush" title="Brush">🖌️</button>
                <button id="circle" title="Circle">◯</button>
                <button id="filledCircle" title="Filled circle">⚫</button>
                <button id="color_detector" title="Pick color from canvas">🔥</button>
                <button id="typeText" title="Add formatted text">FT</button>
                <button id="clear" title="Erase everything">🆑</button>
                <button id="save" title="Take Snapshot">📸</button>
                <button id="pasteBtn" title="Paste Image">🫙</button>
                <button id="saveLayer" title="Save all layers">💾</button>
                <button id="placeBottom" title="place bottom">🗕</button>
                <input type="file" id="inputBackgroundImage" style="display: none;" accept="image/*">
                <button id="restoreLayer" title="Restore layers">📂</button>
                <button id="exit">❌</button>
            </div>
        </div>
        <input type="file" id="fileInput" accept="image/png" style="display:none">
    `;

    document.body.appendChild(annotationDiv);
    makeDraggable(annotationDiv, false);

    const textModal = document.createElement("div");
    textModal.id = "modal";
    textModal.classList.add("modal");
    textModal.innerHTML = `
        <div id="modal-header" class="title">
            <select id="font-select">
                ${canvasFontOptions()}
            </select>
            <div class="text-color-picker"></div>
            <input type="number" title="Font Size" id="font-size" min="10" max="100" step="2" value="25"/>
            <input type="number" title="add font angle" id="rotation-input" value="0" step="10" min="-360" max="360">
            ${create_bullet_menu()}
            <button id="addBullet">Add Marker</button>
            <div class="text-style">
                <label style="display: inline-flex; align-items: center; gap: 3px;">
                    <input type="checkbox" id="bold-check">
                    <span>Bold</span>
                </label>
                <label style="display: inline-flex; align-items: center; gap: 3px;">
                    <input type="checkbox" id="color-sentences-check">
                    <span>MultiColor</span>
                </label>
                <label style="display: inline-flex; align-items: center; gap: 3px;">
                    <input type="checkbox" id="italic-check">
                    <span>Italic</span>
                </label>
            </div>
            <button id="closeModal">❌</button>
        </div>
        <textarea id="textInput" placeholder="Add note..." autofocus></textarea>
        <div id="submit_block">
            <p>Word Count:&nbsp;<span id="wc">0</span></p>
            <div>
                <button id="clearText">Clear</button>
                <button id="submitText">Add Text</button>
            </div>
        </div>
    `;
    document.body.appendChild(textModal);
    bullet_menu_listener();
    makeDraggable(textModal, false);

    const colors = `
            <div class="color-picker-button" title="Color Picker"></div>
            <div class="color-swatches">
                ${colorList()}
            </div>
    `;

    const colorPickers = document.querySelectorAll(".color-picker");
    colorPickers.forEach((colorPicker) => {
        colorPicker.innerHTML = colors;
    });

    injectCanvas();
    expandCanvasArea();
    createNavigation();

    document.getElementById("exit")?.addEventListener("click", () => {
        if (!confirm("Are you sure to close?")) return;

        ["drawingCanvas", "annotationToolbar", "expand_canvas", "bottomNavBar"].forEach((id) => {
            document.getElementById(id)?.remove();
        });
    });

    // let imgName = "";
    const bgInput = document.getElementById("inputBackgroundImage");
    const setBgBtn = document.getElementById("setBackgroundBtn");
    setBgBtn.onclick = () => {
        bgInput.click();
    };
    bgInput.onchange = async () => {
        const file = bgInput.files[0];
        if (!file) return;
        imgName = file.name.replace(/\.[^/.]+$/, "");

        await setImageAsBackground({
            canvasId: "drawingCanvas",
            imageFile: file,
        });
        // reset so same file can be selected again
        bgInput.value = "";
        document.title = imgName;
    };
}

document.getElementById("saveWholeCanvas").onclick = async () => {
    imgName = await saveCanvasImage("drawingCanvas", imgName);
};

function create_bullet_menu() {
    return `
        <div class="custom-select">
            <div id="bullet" class="selected" data-value="⭐">⭐</div>
            <div class="bullet-options">
                <div class="category-row">
                    <span class="option" data-value="✅">✅</span>
                    <span class="option" data-value="☑️">☑️</span>
                    <span class="option" data-value="✔️">✔️</span>
                    <span class="option" data-value="🗸">🗸</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="➡️">➡️</span>
                    <span class="option" data-value="⬅️">⬅️</span>
                    <span class="option" data-value="⬆️">⬆️</span>
                    <span class="option" data-value="⬇️">⬇️</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="✿ ">✿</span>
                    <span class="option" data-value="❀ ">❀</span>
                    <span class="option" data-value="✷ ">✷</span>
                    <span class="option" data-value="𖤐 ">𖤐</span>
                    <span class="option" data-value="𖤓 ">𖤓</span>
                    <span class="option" data-value="✩ ">✩</span>
                    <span class="option" data-value="✦ ">✦</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="🟣">🟣</span>
                    <span class="option" data-value="🔴">🔴</span>
                    <span class="option" data-value="🟠">🟠</span>
                    <span class="option" data-value="🟡">🟡</span>
                    <span class="option" data-value="🟢">🟢</span>
                    <span class="option" data-value="🔵">🔵</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="⇒ ">⇒</span>
                    <span class="option" data-value="➜ ">➜</span>
                    <span class="option" data-value="★ ">★</span>
                    <span class="option" data-value="— ">—</span>
                    <span class="option" data-value="🔹">🔹</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="     — ">tab—</span>
                    <span class="option" data-value="     ⇒ ">tab⟹</span>
                    <span class="option" data-value="     ➜ ">tab➜</span>
                    <span class="option" data-value="     ★ ">tab★</span>
                    <span class="option" data-value="     🔹">tab🔹</span>
                    <span class="option" data-value="     ">5 Space</span>
                    <span class="option" data-value="          ">10 Space</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="🔶">🔶</span>
                    <span class="option" data-value="⭐">⭐</span>
                    <span class="option" data-value="🔹">🔹</span>
                    <span class="option" data-value="❌">❌</span>
                    <span class="option" data-value="🔢">🔢</span>
                    <span class="option" data-value="ABC">ABC</span>
                    <span class="option" data-value="abc">abc</span>
                </div>
                <div class="category-row">
                    <span class="option" data-value="🪰">🪰</span>
                    <span class="option" data-value="🪳">🪳</span>
                    <span class="option" data-value="🕷️">🕷️</span>
                    <span class="option" data-value="🦋">🦋</span>
                    <span class="option" data-value="🦉">🦉</span>
                    <span class="option" data-value="🐧">🐧</span>
                    <span class="option" data-value="🏵️">🏵️</span>
                    <span class="option" data-value="🪲">🪲</span>
                </div>
            </div>
        </div>
    `;
}

function bullet_menu_listener() {
    const selected = document.querySelector(".selected");
    const menu = document.querySelector(".bullet-options");
    const options = document.querySelectorAll(".option");

    selected.addEventListener("click", () => {
        menu.style.display = menu.style.display === "block" ? "none" : "block";
    });

    options.forEach((option) => {
        option.addEventListener("click", () => {
            selected.textContent = option.textContent;
            selected.setAttribute("data-value", option.getAttribute("data-value"));
            menu.style.display = "none";
        });
    });

    document.addEventListener("click", (e) => {
        if (!document.querySelector(".custom-select").contains(e.target)) {
            menu.style.display = "none";
        }
    });
}

function injectCanvas() {
    let canvas = document.createElement("canvas");
    canvas.tabindex = 0;
    canvas.id = "drawingCanvas";
    document.body.appendChild(canvas);

    function setupCanvas() {
        canvas.width = document.documentElement.scrollWidth;
        canvas.height = document.documentElement.scrollHeight;
        canvas.style.position = "absolute";
        canvas.style.top = "0";
        canvas.style.left = "0";
        canvas.style.zIndex = "9999";
        canvas.style.pointerEvents = "auto";
        canvas.style.backgroundColor = "transparent";
    }
    setupCanvas();

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const brushSizeInput = document.getElementById("brushSize");

    //TODO:-------------- Tools------------------------
    const tools = {
        brush: document.getElementById("brush"),
        highlighter: document.getElementById("highlight"),
        lines: document.getElementById("lines"),
        rectangle: document.getElementById("rectangle"),
        filledRectangle: document.getElementById("filledRectangle"),
        borderedRectangle: document.getElementById("borderedRectangle"),
        parallelLines: document.getElementById("parallelLines"),
        typeText: document.getElementById("typeText"),
        miniTextTool: document.getElementById("miniTextTool"),
        pasteImage: document.getElementById("insertImage"),
        eraser: document.getElementById("eraser"),
        whiteEraser: document.getElementById("whiteEraser"),
        eyeDropperTool: document.getElementById("color_detector"),
        circle: document.getElementById("circle"),
        filledCircle: document.getElementById("filledCircle"),
        borderedCircle: document.getElementById("borderedCircle"),
        drawNumber: document.getElementById("drawNumber"),
    };

    let painting = false;
    let isTyping = false;
    let isPasting = false;
    let brushSize = 2;
    let highlighterSize = 20;
    let highlighterColorOpacity = 0.2;
    let opacity = 1.0;
    let color1 = `rgba(255,255,255,${opacity})`;
    let color2 = `rgba(255,165,0,${highlighterColorOpacity})`;
    let textColor = `#000000`;
    let currentTool = "eraser";
    let startX, startY;
    let snapshot; // Store canvas state before drawing a rectangle
    let pasteHandler = null;
    let drawCount = null;
    let drawVertical = false; // horizontal default
    let noOfParallelLines = 2;

    let colorBandIndex = 0;
    let activeColors = [];
    function useColorBand(no_of_colors = 2) {
        const a = document.getElementById("highlightOpacity").value;
        const customColors = getColorBand(parseFloat(a));
        // Create the masterPalette inside by combining the 2 globals with the custom ones
        const masterPalette = [color1, color2, ...customColors];
        // Slice the master array based on user input
        activeColors = masterPalette.slice(0, no_of_colors);
        if (activeColors.length === 0) {
            ctx.fillStyle = color2;
            return;
        }
        ctx.fillStyle = activeColors[colorBandIndex];
    }
    function manageColorBandIndex() {
        if (currentTool === "highlighter") {
            colorBandIndex = (colorBandIndex + 1) % activeColors.length;
            setCursor("highlighter");
        }
    }

    const circleConfig = {
        enabled: false, // no circle by default
        style: null, // "stroke" | "fill" | "both"
    };
    const undoStack = [];
    const redoStack = [];

    const [colorPicker1, colorPicker2] = document.querySelectorAll(".color-picker");
    colorPicker1.children[0].style.backgroundColor = color1;
    colorPicker2.children[0].style.backgroundColor = `rgba(255, 165, 0, 1)`;

    // populate line type
    function populateLineType() {
        const lineDict = {
            "────": "[]",
            "5,5": "[5, 5]",
            "10,5": "[10, 5]",
            "10,8": "[10, 8]",
            "10,10": "[10, 10]",
            "20,10": "[20, 10]",
            "20,15": "[20, 15]",
        };
        const lineContainer = document.getElementById("line-type");
        Object.keys(lineDict).forEach((key) => {
            const option = document.createElement("option");
            option.value = lineDict[key];
            option.textContent = key;
            lineContainer.appendChild(option);
        });
    }
    populateLineType();

    //** Set Respective cursor
    function setCursor(tool) {
        let crossCursorNeeded = ["Rectangle", "filledRectangle", "borderedRectangle", "parallelLines", "eraser", "whiteEraser"].includes(tool);
        if (!crossCursorNeeded) {
            canvas.style.cursor = "default";
            document.getElementById("crosshair")?.remove();
        }
        let { r: r2, g: g2, b: b2 } = extractRGB(color2);
        let color2RGB = `rgb(${r2},${g2},${b2})`;
        switch (tool) {
            case "highlighter":
                const size = Number(document.getElementById("highlighterSize").value);
                const useColorPalette = document.getElementById("colorPaletteCheck").checked;
                if (!useColorPalette) canvas.style.cursor = highlighterCursor(size, color2RGB);
                else {
                    useColorBand(parseInt(document.getElementById("colorBandNumber").value));
                    const color = activeColors[colorBandIndex];
                    const { r, g, b } = extractRGB(color);
                    canvas.style.cursor = highlighterCursor(size, `rgb(${r},${g},${b})`);
                }
                break;
            case "horizontalLine":
            case "verticalLine":
            case "inclinedLine":
                canvas.style.cursor = lineCursor(brushSize, color1);
                break;
            case "rectangle":
            case "parallelLines":
                canvas.style.cursor = rectCursor(`rgba(255,255,255,0)`, color1, +document.getElementById("brushSize").value);
                infiniteCrossCursor(canvas, "cyan", 1);
                break;
            case "filledRectangle":
                canvas.style.cursor = solidRectCursor(`rgba(${r2},${g2},${b2},0.8)`);
                infiniteCrossCursor(canvas, "cyan", 1);
                break;
            case "borderedRectangle":
                canvas.style.cursor = rectCursor(color1, color2RGB, +document.getElementById("brushSize").value);
                infiniteCrossCursor(canvas, "cyan", 1);
                break;
            case "eraser":
                let isWhite = color1 === "rgba(255,255,255,1)";
                if (isWhite) canvas.style.cursor = solidRectCursor("rgba(255,255,255,0.93)");
                else canvas.style.cursor = solidRectCursor(color1);
                infiniteCrossCursor(canvas, "cyan", 1);
                break;
            case "whiteEraser":
                canvas.style.cursor = solidRectCursor("rgba(255,255,255,0.93)");
                infiniteCrossCursor(canvas, "cyan", 1);
                break;
            default:
                canvas.style.cursor = "default";
        }
    }

    // Set active tool
    function setActiveTool(tool) {
        setCursor(tool);

        if (tool !== "highlighter") colorBandIndex = 0;
        if (tool !== "typeText") isTyping = false;
        if (tool !== "miniTextTool") isTyping = false;
        if (tool !== "pasteImage") {
            isPasting = false;
            if (pasteHandler) pasteHandler.destroy();
        }
        if (tool !== "drawNumber") drawCount = null;
        if (tool === "parallelLines") noOfParallelLines = parseInt(prompt("Enter of parallel lines: ") || 2, 10);

        currentTool = tool;

        Object.values(tools).forEach((btn) => btn.classList.remove("active"));

        const isLine = ["horizontalLine", "verticalLine", "inclinedLine"].includes(currentTool);
        if (isLine) tools["lines"].classList.add("active");
        else tools[tool].classList.add("active");

        const activeColor = document.getElementById("activeColor");
        if (tool === "highlighter" || tool === "filledRectangle") activeColor.style.backgroundColor = color2;
        else activeColor.style.backgroundColor = color1;
    }

    //TODO:--------------- Start drawing -----------------------
    function startPainting(e) {
        e.preventDefault();
        if (currentTool === "typeText" || currentTool === "miniTextTool") {
            isTyping = true;
            return;
        }
        if (currentTool === "eyeDropperTool") return;
        if (currentTool === "pasteImage") return;
        if (currentTool === "drawNumber") return;

        painting = true;

        let pos = { x: e.offsetX, y: e.offsetY };
        startX = pos.x;
        startY = pos.y;

        ctx.beginPath();

        switch (currentTool) {
            case "horizontalLine":
            case "verticalLine":
            case "inclinedLine":
            case "rectangle":
            case "filledRectangle":
            case "borderedRectangle":
            case "parallelLines":
            case "circle":
            case "filledCircle":
            case "borderedCircle":
            case "highlighter":
            case "eraser":
            case "whiteEraser":
                snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
                break;
            default:
                ctx.moveTo(startX, startY);
        }
    }

    // Draw function
    function draw(e) {
        if (!painting) return;
        e.preventDefault();

        let pos = { x: e.offsetX, y: e.offsetY };

        ctx.lineWidth = brushSize;
        ctx.lineCap = "square";
        ctx.strokeStyle = color1;

        // Set line dash: [dashLength, gapLength]
        const dashArray = JSON.parse(document.getElementById("line-type").value);
        ctx.setLineDash(dashArray);

        switch (currentTool) {
            case "horizontalLine":
            case "verticalLine":
            case "inclinedLine":
                ctx.putImageData(snapshot, 0, 0);
                ctx.beginPath();
                ctx.moveTo(startX, startY);

                if (currentTool === "horizontalLine") {
                    ctx.lineTo(pos.x, startY);
                    ctx.stroke();
                } else if (currentTool === "verticalLine") {
                    ctx.lineTo(startX, pos.y);
                    ctx.stroke();
                } else {
                    ctx.lineTo(pos.x, pos.y);
                    ctx.stroke();
                }
                break;
            case "rectangle":
            case "filledRectangle":
            case "borderedRectangle":
            case "whiteEraser":
            case "eraser":
                ctx.putImageData(snapshot, 0, 0);

                let width = pos.x - startX;
                let height = pos.y - startY;

                let applyBorderRadius = document.getElementById("isBorderRadius").checked;
                let borderRadius = applyBorderRadius ? Number(document.getElementById("borderRadiusNumber").value) : 0;

                // IMPORTANT: Always open a fresh subpath before doing any custom path work
                if (currentTool !== "whiteEraser") ctx.beginPath();

                if (currentTool === "rectangle") {
                    ctx.roundRect(startX, startY, width, height, borderRadius);
                    ctx.stroke();
                } else if (currentTool === "filledRectangle") {
                    ctx.fillStyle = color2;
                    ctx.roundRect(startX, startY, width, height, borderRadius);
                    ctx.fill();
                } else if (currentTool === "borderedRectangle") {
                    const { r, g, b } = extractRGB(color2);
                    ctx.strokeStyle = `rgb(${r},${g},${b})`;
                    ctx.fillStyle = color1;
                    // You only need to define the path ONCE!
                    ctx.roundRect(startX, startY, width, height, borderRadius);
                    // Always FILL first, then STROKE second.
                    // This stops the fill color from overriding the inner half of your border line.
                    ctx.fill();
                    ctx.stroke();
                } else if (currentTool === "whiteEraser") {
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(startX, startY, width, height);
                } else {
                    ctx.fillStyle = color1;
                    ctx.roundRect(startX, startY, width, height, borderRadius);
                    ctx.fill();
                }
                break;

            case "parallelLines":
                ctx.putImageData(snapshot, 0, 0);
                let hDistance = pos.x - startX;
                let vDistance = pos.y - startY;

                let [x1, y1] = [startX, startY];
                let [x2, y2] = [pos.x, pos.y];

                const rect = { x1, y1, x2, y2 };

                if (noOfParallelLines > 2) {
                    drawParallelLines(rect, noOfParallelLines);
                    break;
                }
                if (drawVertical) {
                    ctx.beginPath();
                    // left line
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x1, y2);
                    // right line
                    ctx.moveTo(x2, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                } else {
                    ctx.beginPath();
                    // top line
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y1);
                    // bottom line
                    ctx.moveTo(x1, y2);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
                break;
            case "circle":
            case "filledCircle":
            case "borderedCircle":
                ctx.putImageData(snapshot, 0, 0);
                const radius = Math.sqrt((startX - pos.x) ** 2 + (startY - pos.y) ** 2);
                ctx.beginPath();
                ctx.arc(startX, startY, radius, 0, Math.PI * 2);
                if (currentTool === "circle") {
                    ctx.stroke();
                } else if (currentTool === "borderedCircle") {
                    const { r, g, b } = extractRGB(color2);
                    ctx.strokeStyle = `rgb(${r},${g},${b})`;
                    ctx.stroke();
                    ctx.fillStyle = color1;
                    ctx.fill();
                } else {
                    ctx.fillStyle = color1;
                    ctx.fill();
                }
                break;
            case "highlighter":
                ctx.putImageData(snapshot, 0, 0);
                let w = pos.x - startX;
                if (!document.getElementById("colorPaletteCheck").checked) ctx.fillStyle = color2;
                else useColorBand(parseInt(document.getElementById("colorBandNumber").value));
                // else useColorBand(3);
                ctx.fillRect(startX, startY, w, highlighterSize);
                break;
            default:
                ctx.lineTo(pos.x, pos.y);
                ctx.stroke();
        }
        function drawParallelLines(rect, noOfParallelLines) {
            ctx.beginPath();
            const { x1, y1, x2, y2 } = rect;
            if (drawVertical) {
                for (i = 0; i < noOfParallelLines; i++) {
                    ctx.moveTo(x1 + i * (x2 - x1), y1);
                    ctx.lineTo(x1 + i * (x2 - x1), y2);
                }
            } else {
                for (i = 0; i < noOfParallelLines; i++) {
                    ctx.moveTo(x1, y1 + i * (y2 - y1));
                    ctx.lineTo(x2, y1 + i * (y2 - y1));
                }
            }
            ctx.stroke();
        }
    }

    // Stop drawing
    function stopPainting() {
        painting = false;
        ctx.closePath();

        const state = canvas.toDataURL();
        undoStack.push(state);
        redoStack.length = 0;
        manageColorBandIndex();
    }

    // Toggle vertical mode when "V" is pressed
    document.addEventListener("keydown", (e) => {
        if (currentTool !== "parallelLines") return;
        if (e.key.toLowerCase() === "v") {
            drawVertical = !drawVertical;
        }
    });

    //TODO:--------- Event Listeners for canvas ---------------------------------
    canvas.addEventListener("mousedown", startPainting);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopPainting);
    canvas.addEventListener("mouseout", stopPainting);
    canvas.addEventListener("click", (e) => {
        canvas.focus();
        let clickPosition = { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        clickPosition.x = e.clientX - rect.left;
        clickPosition.y = e.clientY - rect.top;

        if (currentTool === "eyeDropperTool") {
            canvas.style.pointerEvents = "none";
            const element = document.elementFromPoint(e.clientX, e.clientY);
            canvas.style.pointerEvents = "auto";
            if (element) {
                color1 = getBackgroundColor(element);
                if (color1 === "None") return;
                colorPicker1.children[0].style.backgroundColor = color1;
            }
        } else if (currentTool === "pasteImage") {
            if (pasteHandler) pasteHandler.destroy(); // 🔥 remove old listener
            pasteHandler = enableCanvasImagePaste({
                canvas,
                ctx,
                isEnabled: isPasting,
                clickPosition,
            });
            document.getElementById("pasteBtn").onclick = () => pasteImageByButtonClick({ canvas, ctx, isEnabled: isPasting, clickPosition });
        } else if (currentTool === "miniTextTool") {
            const { r, g, b } = extractRGB(color1);
            let txtColor = `rgb(${r},${g},${b})` === `rgb(255,255,255)` ? `rgb(3, 16, 126)` : `rgb(${r},${g},${b})`;
            const useColorPalette = document.querySelector("#colorPaletteCheck").checked;
            const fontVariable = {
                fontSize: highlighterSize,
                fontFamily: document.getElementById("miniText-font-select").value,
                color: txtColor,
                fontWeight: document.getElementById("isTextBold").checked ? "bold" : "normal",
            };
            addTextToCanvas(ctx, clickPosition, null, fontVariable, useColorPalette);
            // addTextToCanvas(ctx, clickPosition, null, highlighterSize, "Open Sans", txtColor, useColorPalette);
        } else if (currentTool === "drawNumber") {
            drawNumberInSequence(e);
        } else {
            showModal(e);
        }
        // Function to get the actual background color
        function getBackgroundColor(el) {
            while (el) {
                let bgColor = window.getComputedStyle(el).backgroundColor;
                if (bgColor !== "rgba(0, 0, 0, 0)" && bgColor !== "transparent") return bgColor;
                el = el.parentElement;
            }
            return "None";
        }
    });
    // Prevent default behavior
    canvas.addEventListener("dragover", function (e) {
        e.preventDefault();
    });
    // Handle drop (add an image as a canvas background)
    canvas.addEventListener("drop", async (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
            imgName = file.name.replace(/\.[^/.]+$/, "");
            await setImageAsBackground({
                canvasId: "drawingCanvas",
                imageFile: file,
            });
            document.title = imgName;
        }
    });

    function lineToolsHandler() {
        const lineType = document.getElementById("line-select").value;
        const lineBtn = document.getElementById("lines");

        if (lineType === "H-line") {
            setActiveTool("horizontalLine");
            lineBtn.textContent = "―";
        } else if (lineType === "V-line") {
            setActiveTool("verticalLine");
            lineBtn.textContent = "┃";
        } else {
            setActiveTool("inclinedLine");
            lineBtn.textContent = "⸝⸝";
        }
    }
    document.getElementById("line-select").addEventListener("change", () => {
        const isLine = ["horizontalLine", "verticalLine", "inclinedLine"].includes(currentTool);
        if (!isLine) return;
        lineToolsHandler();
    });

    //TODO:----------Tool Handlers-----------------------------------
    tools.brush.addEventListener("click", () => setActiveTool("brush"));
    tools.highlighter.addEventListener("click", () => setActiveTool("highlighter"));
    tools.lines.addEventListener("click", lineToolsHandler);
    tools.rectangle.addEventListener("click", () => setActiveTool("rectangle"));
    tools.filledRectangle.addEventListener("click", () => setActiveTool("filledRectangle"));
    tools.borderedRectangle.addEventListener("click", () => setActiveTool("borderedRectangle"));
    tools.parallelLines.addEventListener("click", () => setActiveTool("parallelLines"));
    tools.eraser.addEventListener("click", () => setActiveTool("eraser"));
    tools.whiteEraser.addEventListener("click", () => setActiveTool("whiteEraser"));
    tools.eyeDropperTool.addEventListener("click", () => setActiveTool("eyeDropperTool"));
    tools.typeText.addEventListener("click", () => {
        isTyping = true;
        setActiveTool("typeText");
    });
    tools.miniTextTool.addEventListener("click", () => {
        isTyping = true;
        setActiveTool("miniTextTool");
    });
    tools.pasteImage.addEventListener("click", () => {
        isPasting = true;
        setActiveTool("pasteImage");
    });
    tools.circle.addEventListener("click", () => setActiveTool("circle"));
    tools.filledCircle.addEventListener("click", () => setActiveTool("filledCircle"));
    tools.borderedCircle.addEventListener("click", () => setActiveTool("borderedCircle"));
    tools.drawNumber.addEventListener("click", () => setActiveTool("drawNumber"));

    // highlighter Size
    document.getElementById("highlighterSize").addEventListener("input", (e) => {
        highlighterSize = parseInt(e.target.value);
        setCursor(currentTool);
    });

    // Brush Size
    brushSizeInput.addEventListener("input", (e) => {
        brushSize = e.target.value;
        setCursor(currentTool);
    });

    // Clear Canvas
    document.getElementById("clear").addEventListener("click", () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    });

    document.getElementById("save").onclick = () => {
        startFullPageCapture();
    };
    document.getElementById("saveLayer").onclick = () => {
        saveAllLayers();
    };
    document.getElementById("restoreLayer").onclick = () => {
        restoreAllLayers();
    };

    // Opacity Control
    function color_opacity_control() {
        const opacity_input = document.getElementById("opacity");

        if (opacity_input.value === "") return;
        opacity = opacity_input.value;

        const { r, g, b } = extractRGB(color1);
        color1 = `rgba(${r},${g},${b},${opacity})`;
        if (currentTool !== "highlighter") document.getElementById("activeColor").style.backgroundColor = color1;
        setCursor(currentTool);
    }
    document.getElementById("opacity").addEventListener("input", color_opacity_control);
    let opacityIndex = 0;
    let opacities = [1, 0.2, 0.5, 0.8];
    document.querySelector(".opacity_control label").onclick = () => {
        let opacityInput = document.getElementById("opacity");
        opacityInput.value = opacities[opacityIndex++];
        opacityIndex %= opacities.length;
        color_opacity_control();
    };

    function highlighterColorOpacityControl() {
        const { r, g, b } = extractRGB(color2);
        color2 = `rgba(${r},${g},${b},${highlighterColorOpacity})`;
        if (currentTool === "highlighter") document.getElementById("activeColor").style.backgroundColor = color2;
        setCursor(currentTool);
    }
    document.getElementById("highlightOpacity").addEventListener("input", (e) => {
        if (e.target.value === "") return;
        highlighterColorOpacity = e.target.value;
        highlighterColorOpacityControl();
    });
    document.querySelector(".highlightOpacityContainer label").onclick = () => {
        const highlightOpacityInput = document.getElementById("highlightOpacity");
        highlighterColorOpacity = parseFloat(highlightOpacityInput.value) === 0.2 ? 0.4 : 0.2;
        document.getElementById("highlightOpacity").value = highlighterColorOpacity;
        highlighterColorOpacityControl();
    };

    // Undo functionality
    document.getElementById("undo").addEventListener("click", () => {
        if (undoStack.length >= 1) {
            // Ensure there's a state to undo to
            const currentState = undoStack.pop(); // Pop current state
            redoStack.push(currentState); // Push to redo stack
            const prevState = undoStack[undoStack.length - 1]; // Get previous state
            restoreCanvas(prevState, canvas, ctx); // Restore canvas
        }
    });

    // Redo functionality
    document.getElementById("redo").addEventListener("click", () => {
        if (redoStack.length > 0) {
            // Ensure there's a state to redo to
            const nextState = redoStack.pop(); // Pop next state
            undoStack.push(nextState); // Push to undo stack
            restoreCanvas(nextState, canvas, ctx); // Restore canvas
        }
    });

    function createRGBA(hex, opacity) {
        hex = hex.replace("#", "");
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        const rgba = `rgba(${r},${g},${b},${opacity})`;
        return rgba;
    }

    function extractRGB(rgbaString) {
        const rgbaRegex = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/;
        const match = rgbaString.match(rgbaRegex);
        if (match === null) return;
        return { r: parseInt(match[1], 10), g: parseInt(match[2], 10), b: parseInt(match[3], 10) };
    }

    // Code for color pickers
    function assignColor(colorPicker, colorVariable) {
        // Code for predefined color
        const colorPickerButton = colorPicker.querySelector(".color-picker-button");
        const colorSwatches = colorPicker.querySelector(".color-swatches");
        const HtmlColorInput = colorPicker.querySelector(".html-color-input");

        // Toggle color swatches visibility on button click
        colorPickerButton.addEventListener("click", function (event) {
            event.stopPropagation(); // Prevent event from bubbling up
            colorSwatches.classList.toggle("visible");
        });

        // Handle color selection
        colorSwatches.querySelectorAll(".color-swatch").forEach((swatch) => {
            swatch.addEventListener("click", function () {
                // Get the selected color's hex code
                const selectedColor = this.getAttribute("data-color");
                // Update button color
                colorPickerButton.style.backgroundColor = selectedColor;
                // Hide swatches after selection
                colorSwatches.classList.remove("visible");
                resolveActiveColor(selectedColor, opacity);
                setCursor(currentTool);
            });
        });

        HtmlColorInput.addEventListener("input", function () {
            const selectedColor = this.value;
            colorPickerButton.style.backgroundColor = selectedColor;
            resolveActiveColor(selectedColor, opacity);
        });

        function resolveActiveColor(selectedColor, opacity) {
            if (colorVariable === 1) color1 = createRGBA(selectedColor, opacity);
            else color2 = createRGBA(selectedColor, highlighterColorOpacity);

            if (currentTool === "highlighter" || currentTool === "filledRectangle")
                document.getElementById("activeColor").style.backgroundColor = color2;
            else document.getElementById("activeColor").style.backgroundColor = color1;
        }

        // Close swatches when clicking outside
        document.addEventListener("click", function (event) {
            if (!event.target.closest(".color-picker")) colorSwatches.classList.remove("visible");
        });
    }
    assignColor(colorPicker1, 1);
    assignColor(colorPicker2, 2);

    function assignTextColor(colorPicker) {
        const colorSwatches = colorPicker.querySelector(".color-swatches");
        // Toggle swatch visibility when the picker is clicked
        colorPicker.addEventListener("click", function (event) {
            event.stopPropagation();
            colorSwatches.classList.toggle("visible");
        });

        // Handle swatch selection
        colorSwatches.querySelectorAll(".color-swatch").forEach((swatch) => {
            swatch.addEventListener("click", function (event) {
                event.stopPropagation(); // stop bubbling event fires from colorPicker
                const selectedColor = this.getAttribute("data-color");
                colorPicker.style.backgroundColor = selectedColor;
                colorSwatches.classList.remove("visible");
                textColor = selectedColor;
            });
        });

        // Hide the color swatches if click is outside the picker
        document.addEventListener("click", function (event) {
            if (!event.target.closest(".text-color-picker")) colorSwatches.classList.remove("visible");
        });
    }

    function addText(x, y, text) {
        const fontSize = parseInt(document.getElementById("font-size").value);
        const fontFamily = document.getElementById("font-select").value;
        const isBold = document.getElementById("bold-check").checked;
        const isItalic = document.getElementById("italic-check").checked;
        const rotationDeg = parseFloat(document.getElementById("rotation-input").value) || 0;

        const useSentenceColors = document.getElementById("color-sentences-check").checked;
        const colors = ["#00172D", "#2c55a1", "#4d8d29", "#5a1d8a", "#aa4205"];

        ctx.font = `${isItalic ? "italic " : ""}${isBold ? "bold " : ""}${fontSize}px ${fontFamily}`;
        const rotationRad = -(rotationDeg * (Math.PI / 180));
        const lineHeight = fontSize + 6;

        const lines = text.split("\n");

        // Abbreviation list to ignore
        const abbreviations = ["Dr.", "Mr.", "Mrs.", "Ms.", "Prof.", "Sr.", "Jr.", "St.", "e.g.", "i.e.", "vs."];

        // Precompute sentence boundaries including quotes
        let sentenceBoundaries = [];
        let start = 0;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1] || "";
            const nextNextChar = text[i + 2] || "";
            const nextNextNextChar = text[i + 3] || "";

            // Check if this dot is part of an abbreviation
            let isAbbreviation = false;
            for (const abbr of abbreviations) {
                if (text.substring(i - abbr.length + 1, i + 1) === abbr) {
                    isAbbreviation = true;
                    break;
                }
            }

            if (isAbbreviation) continue;

            // Sentence boundary: punctuation + space + capital OR quote + space + capital OR newline/end
            const isBoundary =
                (char === "." || char === "?" || char === "!") &&
                nextChar === " " &&
                (/[A-Z]/.test(nextNextChar) || nextNextChar === '"' || nextNextChar === "'" || nextNextChar === "(");

            if (isBoundary) {
                sentenceBoundaries.push({ start: start, end: i + 1 });
                start = i + 1;
            }
        }

        if (start < text.length) {
            sentenceBoundaries.push({ start: start, end: text.length });
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotationRad);

        if (!useSentenceColors) {
            lines.forEach((line, index) => {
                const offsetY = (fontSize * 2.3) / 3 + lineHeight * index;
                if (document.getElementById("colorPaletteCheck").checked) ctx.fillStyle = colors[index % colors.length];
                else ctx.fillStyle = textColor;
                ctx.fillText(line, 0, offsetY);
            });
        } else {
            let globalSentenceIndex = 0;
            let globalCharIndex = 0;

            lines.forEach((line, lineIndex) => {
                const offsetY = (fontSize * 2.3) / 3 + lineHeight * lineIndex;
                let currentX = 0;
                let i = 0;

                while (i < line.length) {
                    while (globalSentenceIndex < sentenceBoundaries.length && globalCharIndex >= sentenceBoundaries[globalSentenceIndex].end) {
                        globalSentenceIndex++;
                    }

                    if (globalSentenceIndex >= sentenceBoundaries.length) {
                        const remaining = line.substring(i);
                        ctx.fillStyle = colors[globalSentenceIndex % colors.length];
                        ctx.fillText(remaining, currentX, offsetY);
                        break;
                    }

                    const sentence = sentenceBoundaries[globalSentenceIndex];
                    const substringEnd = Math.min(i + (sentence.end - globalCharIndex), line.length);
                    const substring = line.substring(i, substringEnd);

                    ctx.fillStyle = colors[globalSentenceIndex % colors.length];
                    ctx.fillText(substring, currentX, offsetY);
                    currentX += ctx.measureText(substring).width;

                    i = substringEnd;
                    globalCharIndex += substring.length;
                }

                globalCharIndex++; // account for \n
            });
        }

        ctx.restore();
    }

    function showModal(e) {
        if (!isTyping) return;

        const modal = document.getElementById("modal");
        modal.style.display = "block";
        disableScroll();

        const bullet = document.getElementById("bullet");
        const addBulletBtn = document.getElementById("addBullet");
        const submitBtn = document.getElementById("submitText");
        const clearBtn = document.getElementById("clearText");
        const textInput = document.getElementById("textInput");
        const closeBtn = document.getElementById("closeModal");
        if (textInput) textInput.focus();

        let autoNumber = 0;
        let autoLetterIndex = 0;
        const numbers = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
        const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

        const textColorPicker = document.querySelector(".text-color-picker");
        textColorPicker.innerHTML = `<div class="color-swatches">${colorList()}</div>`;
        assignTextColor(textColorPicker);

        // Remove any existing event listener to avoid duplication
        addBulletBtn.replaceWith(addBulletBtn.cloneNode(true));
        const newAddBulletBtn = document.getElementById("addBullet");

        newAddBulletBtn.addEventListener("click", () => {
            let currentBullet = bullet.dataset.value;

            if (currentBullet === "🔢") {
                currentBullet = numbers[autoNumber];
                autoNumber = (autoNumber + 1) % numbers.length; // Increment and reset after 🔟
            }
            if (currentBullet === "ABC") {
                currentBullet = letters[autoLetterIndex] + "). ";
                autoLetterIndex = (autoLetterIndex + 1) % letters.length;
            }
            if (currentBullet === "abc") {
                currentBullet = letters[autoLetterIndex].toLowerCase() + "). ";
                autoLetterIndex = (autoLetterIndex + 1) % letters.length;
            }

            // Get current cursor position
            let start = textInput.selectionStart;
            let end = textInput.selectionEnd;

            // Insert bullet at cursor position
            let text = textInput.value;
            textInput.value = text.slice(0, start) + currentBullet + text.slice(end);

            // Move cursor after the inserted bullet
            textInput.selectionStart = textInput.selectionEnd = start + currentBullet.length;

            // Focus back on textInput
            textInput.focus();

            navigator.clipboard.writeText(currentBullet);
        });

        textInput.addEventListener("input", (e) => {
            const wordCountDisplay = document.getElementById("wc");
            const text = e.target.value.trim();
            const words = text === "" ? 0 : text.split(/\s+/).length;
            wordCountDisplay.textContent = words;
        });

        // Function to handle submission
        function submitText() {
            if (textInput.value.trim() !== "") {
                addText(e.offsetX, e.offsetY, textInput.value);
                navigator.clipboard.writeText(textInput.value);
            }
            modal.style.display = "none";
            textInput.value = "";
            document.getElementById("wc").textContent = "0";
            // document.getElementById("bold-check").checked = false;
            document.getElementById("italic-check").checked = false;
            document.getElementById("rotation-input").value = 0;
            enableScroll();
        }

        submitBtn.onclick = submitText;

        // Listen for Shift + Enter key press
        textInput.onkeydown = (event) => {
            if (event.shiftKey && event.key === "Enter") {
                event.preventDefault(); // Prevent default newline behavior
                submitText();
            }
        };

        clearBtn.onclick = () => {
            textInput.value = "";
            document.getElementById("wc").textContent = "0";
            autoNumber = 0;
            autoLetterIndex = 0;
        };
        closeBtn.onclick = () => {
            modal.style.display = "none";
            enableScroll();
            textInput.value = "";
            autoNumber = 0;
            autoLetterIndex = 0;
        };
        //Stop scrolling document when mouse on modal
        function disableScroll() {
            const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
            document.body.style.overflow = "hidden";
            document.body.style.paddingRight = `${scrollbarWidth}px`; // Prevents content shift
        }

        function enableScroll() {
            document.body.style.overflow = "";
            document.body.style.paddingRight = ""; // Reset padding
        }
    }

    //**TODO:---Add Number sequence automatically---- */
    function drawNumberInSequence(e) {
        const [x, y] = [e.offsetX, e.offsetY];

        // One-time setup
        if (drawCount === null) {
            drawCount = parseInt(prompt("Enter starting number:", "1"), 10);
            if (isNaN(drawCount)) drawCount = 1;

            circleConfig.enabled = confirm("Do you want a circle around the number?");

            if (circleConfig.enabled) {
                const style = prompt("Circle style:\n" + "1 = stroked\n" + "2 = filled\n" + "3 = stroked & filled", "1");
                if (style === "2") circleConfig.style = "fill";
                else if (style === "3") circleConfig.style = "both";
                else circleConfig.style = "stroke"; // default
            }
        }
        const fontSize = highlighterSize;
        const radius = fontSize * 0.9;
        // Draw circle first
        if (circleConfig.enabled) {
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            if (circleConfig.style === "fill" || circleConfig.style === "both") {
                ctx.fillStyle = color1;
                ctx.fill();
            }
            if (circleConfig.style === "stroke" || circleConfig.style === "both") {
                let { r, g, b } = extractRGB(color1);
                ctx.strokeStyle = `rgb(${r},${g},${b})`;
                ctx.lineWidth = brushSize;
                const dashArray = JSON.parse(document.getElementById("line-type").value);
                ctx.setLineDash(dashArray);
                ctx.stroke();
            }
        }
        // Draw number
        ctx.font = `${fontSize}px Tahoma`;
        let { r, g, b } = extractRGB(color2);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(drawCount.toString(), x, y);
        drawCount++;
    }

    //* resize/position tool bar
    changeToolbarSize();
    document.getElementById("placeBottom").addEventListener("click", () => {
        const toolbar = document.getElementById("annotationToolbar");
        toolbar.style.width = "max-content";
        toolbar.style.height = "63px";
        toolbar.style.top = "96%";
        toolbar.style.left = "50%";
        toolbar.style.transform = "translate(-50%, -50%)";
        // document.querySelector(".save-menu .menu-content").style.display = "none";
    });

    //* setting presets
    function togglePreset(presetNumber) {
        function colorSettings(r, g, b, a, picker) {
            if (picker === 1) {
                color1 = `rgba(${r},${g},${b},${a})`;
                document.querySelector(".color-picker-button").style.backgroundColor = `rgba(${r},${g},${b},1)`;
                color_opacity_control();
                setCursor(currentTool);
            } else {
                color2 = `rgba(${r},${g},${b},${a})`;
                document.querySelectorAll(".color-picker-button")[1].style.backgroundColor = `rgba(${r},${g},${b},1)`;
            }
        }
        const preset1 = () => {
            opacity = 1;
            brushSize = 1;
            color1 = `rgba(2,132,199,${opacity})`;
            document.querySelector(".color-picker-button").style.backgroundColor = color1;
            document.getElementById("opacity").value = opacity;
            document.getElementById("brushSize").value = brushSize;
            color_opacity_control();
            setActiveTool("rectangle");
        };
        const preset2 = (setOpacity, setBrushSize, rgb) => {
            opacity = setOpacity;
            brushSize = setBrushSize;

            document.getElementById("opacity").value = opacity;
            document.getElementById("brushSize").value = brushSize;

            lineToolsHandler();

            const { r, g, b } = rgb;
            colorSettings(r, g, b, opacity, 1);
        };
        const preset3 = (setOpacity, isborderedRectangle = true) => {
            opacity = setOpacity;
            document.getElementById("opacity").value = opacity;
            color_opacity_control();
            if (isborderedRectangle) {
                setActiveTool("borderedRectangle");
                colorSettings(254, 59, 0, opacity, 1);
                colorSettings(254, 59, 0, opacity, 2);
                brushSize = 2;
                document.getElementById("brushSize").value = brushSize;
            } else {
                setActiveTool("eraser");
                colorSettings(255, 165, 0, opacity, 1);
            }
        };

        if (presetNumber === 0) preset1();
        if (presetNumber === 1) preset2(0.5, 3, { r: 13, g: 148, b: 136 });
        if (presetNumber === 2) preset3(0.2);
        if (presetNumber === 3) preset2(1, 1, { r: 102, g: 1, b: 255 });
        if (presetNumber === 4) preset3(0.067, false);
    }
    let presetNumber = 0;
    document.getElementById("togglePreset").addEventListener("click", () => {
        togglePreset(presetNumber++);
        presetNumber %= 5;
    });
}
//TODO:------------save & restore canvas drawing-------------------------------
async function saveAllLayers() {
    const canvas = document.getElementById("drawingCanvas");
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));

    const handle = await window.showSaveFilePicker({
        suggestedName: "canvas.png",
        types: [{ description: "PNG Image", accept: { "image/png": [".png"] } }],
    });

    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
}

function restoreAllLayers() {
    // Trigger hidden file input
    document.getElementById("fileInput").click();
    // When file is selected
    document.getElementById("fileInput").onchange = function (event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                const canvas = document.getElementById("drawingCanvas");
                const ctx = canvas.getContext("2d");

                // Clear canvas and draw restored image at top-left corner
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    };
}

async function startFullPageCapture() {
    const originalScrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const totalHeight = document.body.scrollHeight;
    const numScreenshots = Math.ceil(totalHeight / viewportHeight);

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = window.innerWidth;
    canvas.height = totalHeight;

    // Hide fixed/sticky elements
    const hiddenElements = [];
    document.querySelectorAll("*").forEach((el) => {
        const style = window.getComputedStyle(el);
        if (style.position === "fixed" || style.position === "sticky") {
            hiddenElements.push({
                element: el,
                originalDisplay: el.style.display,
            });
            el.style.display = "none";
        }
    });

    const images = [];

    for (let i = 0; i < numScreenshots; i++) {
        window.scrollTo(0, i * viewportHeight);
        await new Promise((resolve) => setTimeout(resolve, 500)); // wait for rendering

        const dataUrl = await new Promise((resolve) => {
            chrome.runtime.sendMessage({ action: "capture" }, resolve);
        });

        const img = new Image();
        img.src = dataUrl;
        await new Promise((resolve) => (img.onload = resolve));
        images.push(img);
    }

    // Restore hidden elements
    for (const { element, originalDisplay } of hiddenElements) {
        element.style.display = originalDisplay;
    }

    window.scrollTo(0, originalScrollY); // restore scroll

    // Stitch image
    let y = 0;
    for (const img of images) {
        context.drawImage(img, 0, y);
        y += img.height;
    }

    const finalImage = canvas.toDataURL("image/png");

    // Download
    const a = document.createElement("a");
    a.href = finalImage;
    a.download = `fullpage-${Date.now()}.png`;
    a.click();
}

function expandCanvasArea() {
    const expandCanvasContainer = document.createElement("div");
    expandCanvasContainer.classList.add("expand-canvas-container");
    document.body.appendChild(expandCanvasContainer);

    const expandCanvasUpBtn = document.createElement("button");
    expandCanvasUpBtn.classList.add("expand-canvas-up-btn");
    expandCanvasUpBtn.textContent = "⮝";
    expandCanvasUpBtn.title = "Expand Canvas Up";
    expandCanvasContainer.appendChild(expandCanvasUpBtn);

    const expandInput = document.createElement("input");
    expandInput.classList.add("expand-canvas-input");
    expandCanvasContainer.appendChild(expandInput);

    const expandCanvasDownBtn = document.createElement("button");
    expandCanvasDownBtn.classList.add("expand-canvas-down-btn");
    expandCanvasDownBtn.textContent = "⮟";
    expandCanvasDownBtn.title = "Expand Canvas Down";
    expandCanvasContainer.appendChild(expandCanvasDownBtn);

    function backupImageData() {
        const canvas = document.getElementById("drawingCanvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const canvasIncrement = parseInt(expandInput.value) || 600;

        canvas.height += canvasIncrement;
        return { ctx, imageData, canvasIncrement };
    }

    expandCanvasUpBtn.addEventListener("click", () => {
        const { ctx, imageData, canvasIncrement } = backupImageData();
        ctx.putImageData(imageData, 0, canvasIncrement);
    });
    expandCanvasDownBtn.addEventListener("click", () => {
        const { ctx, imageData } = backupImageData();
        ctx.putImageData(imageData, 0, 0);
    });
}

function createNavigation() {
    const navDiv = document.createElement("div");
    navDiv.id = "bottomNavBar";
    navDiv.classList.add("scroll-buttons");
    navDiv.innerHTML = `
        <button id="scrollToTop">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" style="vertical-align: middle;">
                <path d="M12 4.41l-6.3 6.3 1.42 1.42L12 6.83l4.88 4.88 1.42-1.42L12 4.41zm0 6l-6.3 6.3 1.42 1.42L12 12.83l4.88 4.88 1.42-1.42-6.3-6.3z"/>
            </svg>
        </button>      
        <button id="scrollUp">▲</button>        
        <button id="scrollDown">▼</button>       
        <button id="scrollToBottom">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" style="vertical-align: middle;">
            <path d="M12 19.59l6.3-6.3-1.42-1.42L12 16.75l-4.88-4.88-1.42 1.42 6.3 6.3zm0-6l6.3-6.3-1.42-1.42L12 10.75 7.12 5.87 5.7 7.29l6.3 6.3z"/>
        </svg>
        </button>   
    `;
    document.body.appendChild(navDiv);

    handleNavigation(window);
}

function changeToolbarSize() {
    const toolbar = document.getElementById("annotationToolbar");
    const radioButtons = document.querySelectorAll('input[name="size"]');

    radioButtons.forEach((radio) => {
        radio.addEventListener("change", (e) => {
            const size = e.target.value;
            switch (size) {
                case "1":
                    positionToolbar();
                    toolbar.style.width = "max-content";
                    toolbar.style.height = "63px";
                    break;
                case "2":
                    positionToolbar();
                    toolbar.style.width = "408px";
                    toolbar.style.height = "148px";
                    break;
                case "3":
                    positionToolbar();
                    toolbar.style.width = "107px";
                    toolbar.style.height = "740px";
                    break;
                case "4":
                    positionToolbar();
                    toolbar.style.width = "165px";
                    toolbar.style.height = "415px";
                    break;
                case "5":
                    positionToolbar();
                    toolbar.style.width = "335px";
                    toolbar.style.height = "188px";
                    break;
                case "6":
                    positionToolbar();
                    toolbar.style.width = "590px";
                    toolbar.style.height = "105px";
                    break;
            }
        });
        function positionToolbar() {
            toolbar.style.top = "30px";
            toolbar.style.left = "50%";
            toolbar.style.transform = "translateX(-50%)";
        }
    });
}
