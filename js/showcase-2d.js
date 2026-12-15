// Showcase 2D: hộp mở nhìn từ trên xuống, tự xếp món theo kích thước (cm).
// Chạy hoàn toàn ở trình duyệt, không gọi server khi đổi vị trí ảnh.
(function () {
    "use strict";
    const NS = "http://www.w3.org/2000/svg";
    const FILLERS = [
        { key: "ivory", label: "Ngà", color: "#F7E7CE" },
        { key: "burgundy", label: "Đỏ đô", color: "#7A1F2B" },
        { key: "green", label: "Xanh lá", color: "#2E5A44" },
        { key: "gold", label: "Vàng", color: "#D4A045" },
        { key: "kraft", label: "Nâu kraft", color: "#B08B5B" }
    ];
    const FILLER_STORE = "sapTetShowcaseFiller";
    const FALLBACK_COLORS = ["#C86D2D", "#A81810", "#8C4A27", "#2E5A44", "#B8862B", "#7A1F2B"];

    let filler = readFiller();
    let selectedId = null;
    let last = null; // { data, handlers } để vẽ lại khi bấm chọn món / đổi giấy lót

    function readFiller() {
        try {
            const v = sessionStorage.getItem(FILLER_STORE);
            return FILLERS.some((f) => f.key === v) ? v : "ivory";
        } catch (_) { return "ivory"; }
    }
    function saveFiller(key) {
        try { sessionStorage.setItem(FILLER_STORE, key); } catch (_) { /* bỏ qua */ }
    }

    function svgEl(name, attrs) {
        const node = document.createElementNS(NS, name);
        Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
        return node;
    }

    // SP-001 -> "1", SP-012 -> "12"; TH-001 -> "01" (khi pad = 2)
    function codeNumber(code, pad) {
        const m = String(code || "").match(/(\d+)/);
        if (!m) return "";
        const n = String(Number(m[1]));
        return pad ? n.padStart(pad, "0") : n;
    }
    const itemTopdown = (code) => `images/showcase/topdown/sp${codeNumber(code)}-topdown.webp.png`;
    const itemShowcase = (code) => `images/products/sp${codeNumber(code)}-showcase.webp.png`;
    const cardImage = (code, side) => `images/showcase/cards/card${codeNumber(code, 2)}-${side}.webp.png`;
    const fillerImage = (key) => `images/showcase/fillers/filler-${key}.webp.png`;

    // Cùng quy tắc với canPack trong customize.js: món lớn trước, được xoay 90°, không thu nhỏ.
    function pack(box, units) {
        const free = [{ x: 0, y: 0, w: box.width, h: box.depth }];
        const placed = [];
        let failed = 0;
        units.sort((a, b) => b.w * b.d - a.w * a.d);
        units.forEach((u) => {
            let done = false;
            for (let i = 0; i < free.length && !done; i++) {
                const r = free[i];
                const options = [[u.w, u.d, false], [u.d, u.w, true]];
                for (const [w, h, rot] of options) {
                    if (w <= r.w && h <= r.h) {
                        placed.push({ ...u, x: r.x, y: r.y, w, h, rot });
                        free.splice(i, 1,
                            { x: r.x + w, y: r.y, w: r.w - w, h },
                            { x: r.x, y: r.y + h, w: r.w, h: r.h - h });
                        done = true;
                        break;
                    }
                }
            }
            if (!done) failed++;
        });
        return { placed, failed };
    }

    function renderFillers() {
        const wrap = document.querySelector("#showcase-fillers");
        if (!wrap) return;
        if (!wrap.children.length) {
            FILLERS.forEach((f) => {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "sc-filler";
                b.dataset.key = f.key;
                const dot = document.createElement("i");
                dot.style.background = f.color;
                b.append(dot, f.label);
                b.addEventListener("click", () => {
                    filler = f.key;
                    saveFiller(f.key);
                    if (last) render(last.data, last.handlers);
                });
                wrap.appendChild(b);
            });
        }
        wrap.querySelectorAll(".sc-filler").forEach((b) => {
            b.setAttribute("aria-pressed", String(b.dataset.key === filler));
        });
    }

    function drawItem(svg, p, index) {
        const g = svgEl("g", {
            class: "sc-item" + (p.id === selectedId ? " is-selected" : ""),
            tabindex: "0", role: "button", "aria-label": `Xem ${p.name}`
        });
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        const tile = svgEl("rect", {
            class: "sc-tile", x: p.x, y: p.y, width: p.w, height: p.h, rx: 0.8,
            fill: FALLBACK_COLORS[index % FALLBACK_COLORS.length], "fill-opacity": 0.85,
            stroke: "#fff", "stroke-width": 0.3
        });
        g.appendChild(tile);

        const label = svgEl("text", {
            x: cx, y: cy, "text-anchor": "middle", "dominant-baseline": "middle",
            "font-size": 1.4, fill: "#fff"
        });
        label.textContent = p.name.length > 14 ? p.name.slice(0, 13) + "…" : p.name;
        g.appendChild(label);

        // Ảnh top-down gốc có kích thước w×d; nếu ô bị xoay 90° thì xoay ảnh theo
        const iw = p.rot ? p.h : p.w;
        const ih = p.rot ? p.w : p.h;
        const attrs = {
            href: itemTopdown(p.id), x: cx - iw / 2, y: cy - ih / 2, width: iw, height: ih,
            preserveAspectRatio: "xMidYMid meet"
        };
        if (p.rot) attrs.transform = `rotate(90 ${cx} ${cy})`;
        const img = svgEl("image", attrs);
        img.addEventListener("load", () => { tile.setAttribute("fill-opacity", "0.02"); label.remove(); });
        img.addEventListener("error", () => img.remove()); // thiếu ảnh -> giữ ô màu
        g.appendChild(img);

        const toggle = () => {
            selectedId = selectedId === p.id ? null : p.id;
            if (last) render(last.data, last.handlers);
        };
        g.addEventListener("click", toggle);
        g.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
        });
        svg.appendChild(g);
    }

    function drawCard(svg, box, card, message) {
        let ch = Math.min(box.depth * 0.7, box.width * 0.28 * 1.5);
        const cw = ch / 1.5;
        const x = box.width - cw - 1;
        const y = box.depth - ch - 1;
        const g = svgEl("g", { transform: `rotate(-5 ${x + cw / 2} ${y + ch / 2})` });
        const paper = svgEl("rect", {
            x, y, width: cw, height: ch, rx: 0.5, fill: "#FFFDF8", stroke: "#C91C14", "stroke-width": 0.3
        });
        g.appendChild(paper);
        const text = svgEl("text", {
            x: x + cw / 2, y: y + ch / 2, "text-anchor": "middle",
            "dominant-baseline": "middle", "font-size": 1.3, fill: "#C91C14"
        });
        text.textContent = "Thiệp";
        g.appendChild(text);
        const img = svgEl("image", {
            href: cardImage(card.id, message ? "message" : "front"),
            x, y, width: cw, height: ch, preserveAspectRatio: "xMidYMid meet"
        });
        img.addEventListener("load", () => { paper.setAttribute("fill-opacity", "0"); text.remove(); });
        img.addEventListener("error", () => img.remove());
        g.appendChild(img);
        g.setAttribute("class", "sc-item" + (selectedId === "__card__" ? " is-selected" : ""));
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", "Xem thiệp và lời chúc");
        const openCard = () => {
            selectedId = selectedId === "__card__" ? null : "__card__";
            if (last) render(last.data, last.handlers);
        };
        g.addEventListener("click", openCard);
        g.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(); }
        });
        svg.appendChild(g);
    }

    function renderInfo(data, handlers) {
        const info = document.querySelector("#showcase-info");
        if (!info) return;
        if (selectedId === "__card__" && data.card) {
            info.textContent = "";
            info.classList.add("is-card");
            const wrap = document.createElement("div");
            wrap.className = "sc-card-preview";
            const img = document.createElement("img");
            img.alt = data.card.name;
            img.src = cardImage(data.card.id, data.message ? "message" : "front");
            img.addEventListener("error", () => img.remove());
            const text = document.createElement("div");
            text.className = "sc-card-text";
            if (data.message) {
                const msg = document.createElement("span");
                msg.className = "sc-card-text__msg";
                const len = [...data.message].length;
                msg.dataset.size = len <= 60 ? "l" : len <= 140 ? "m" : "s";
                msg.textContent = data.message;
                text.appendChild(msg);
            }
            wrap.append(img, text);
            const title = document.createElement("strong");
            title.textContent = data.message ? data.card.name : `${data.card.name} (chưa có lời chúc)`;
            info.append(wrap, title);
            info.hidden = false;
            return;
        }
        info.classList.remove("is-card");
        const entry = data.entries.find((e) => e.id === selectedId);
        if (!entry) { info.hidden = true; info.textContent = ""; return; }

        info.textContent = "";
        const img = document.createElement("img");
        img.alt = entry.name;
        img.src = itemShowcase(entry.id);
        img.addEventListener("error", () => {
            if (img.dataset.fallback) { img.remove(); return; }
            img.dataset.fallback = "1";
            img.src = itemTopdown(entry.id);
        });

        const box = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = entry.name;
        const actions = document.createElement("div");
        actions.className = "sc-info-actions";
        const minus = document.createElement("button");
        minus.type = "button"; minus.textContent = "−";
        minus.setAttribute("aria-label", `Giảm số lượng ${entry.name}`);
        minus.addEventListener("click", () => handlers.onChange(entry.id, -1));
        const qty = document.createElement("span");
        qty.textContent = `Số lượng: ${entry.qty}`;
        const plus = document.createElement("button");
        plus.type = "button"; plus.textContent = "+";
        plus.setAttribute("aria-label", `Tăng số lượng ${entry.name}`);
        plus.addEventListener("click", () => handlers.onChange(entry.id, 1));
        const clear = document.createElement("button");
        clear.type = "button"; clear.textContent = "Bỏ món này";
        clear.addEventListener("click", () => handlers.onClear(entry.id));
        actions.append(minus, qty, plus, clear);
        box.append(name, actions);
        info.append(img, box);
        info.hidden = false;
    }

    function render(data, handlers) {
        last = { data, handlers };
        const stage = document.querySelector("#showcase-stage");
        const hint = document.querySelector("#showcase-hint");
        if (!stage || !hint) return;
        renderFillers();
        stage.textContent = "";

        const box = data && data.box;
        if (!box) {
            hint.textContent = "Chọn mẫu hộp để xem trước. Nếu chưa thấy hộp, hãy kiểm tra kết nối máy chủ.";
            renderInfo({ entries: [] }, handlers);
            return;
        }
        if (selectedId !== "__card__" && !data.entries.some((e) => e.id === selectedId)) selectedId = null;
        if (selectedId === "__card__" && !data.card) selectedId = null;

        const pad = 2;
        const svg = svgEl("svg", {
            viewBox: `${-pad} ${-pad} ${box.width + pad * 2} ${box.depth + pad * 2}`,
            role: "img", "aria-label": `Hộp ${box.name} nhìn từ trên xuống`
        });
        const defs = svgEl("defs");
        const clip = svgEl("clipPath", { id: "sc-clip" });
        clip.appendChild(svgEl("rect", { x: 0, y: 0, width: box.width, height: box.depth, rx: 1 }));
        defs.appendChild(clip);
        svg.appendChild(defs);

        // Thành hộp
        svg.appendChild(svgEl("rect", {
            x: -pad / 2, y: -pad / 2, width: box.width + pad, height: box.depth + pad, rx: 2,
            fill: "#8B1718", stroke: "#D4A045", "stroke-width": 0.5
        }));
        // Giấy lót
        const fill = FILLERS.find((f) => f.key === filler) || FILLERS[0];
        svg.appendChild(svgEl("rect", { x: 0, y: 0, width: box.width, height: box.depth, rx: 1, fill: fill.color }));
        const lining = svgEl("image", {
            href: fillerImage(fill.key), x: 0, y: 0, width: box.width, height: box.depth,
            preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#sc-clip)"
        });
        lining.addEventListener("error", () => lining.remove());
        svg.appendChild(lining);

        const units = [];
        data.entries.forEach((e) => {
            if (!e.w || !e.d) return;
            for (let i = 0; i < e.qty; i++) units.push({ id: e.id, name: e.name, w: e.w, d: e.d });
        });
        const { placed, failed } = pack(box, units);
        placed.forEach((p, i) => drawItem(svg, p, i));
        if (data.card) drawCard(svg, box, data.card, data.message);
        stage.appendChild(svg);

        const parts = [];
        if (!units.length) parts.push("Hộp đang trống. Chọn món ở bên phải để xếp vào hộp.");
        else parts.push(`${placed.length} món trong hộp. Bấm vào món để xem hoặc bỏ bớt.`);
        if (failed) parts.push(`${failed} món không còn chỗ trong hộp.`);
        if (data.card) parts.push(`Kèm thiệp: ${data.card.name}.`);
        hint.textContent = parts.join(" ");
        renderInfo(data, handlers);
    }

    window.Showcase2D = { render };
})();