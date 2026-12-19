// Kiểm thử logic frontend với DOM/API giả lập; không phải test trình duyệt thật.
// Chạy từ server: node --test scripts/test-password-reset-tracking-ui.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "../..");
const read = p => fs.readFileSync(path.join(root, p), "utf8");
const validToken = "a".repeat(64);
function el() {
    const events = {};
    return {
        value: "", hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {},
        classList: { toggle() {}, remove() {}, add() {} },
        addEventListener(event, cb) { events[event] = cb; },
        async fire(event) { return events[event]?.({ preventDefault() {} }); },
        focus() {}, select() {}, setAttribute() {}
    };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
function mockStorage() {
    const data = new Map();
    return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}
function contextBase() {
    const localStorage = mockStorage(), sessionStorage = mockStorage();
    const location = new URL("https://example.invalid/SapTet/order-tracking.html");
    const ctx = { URL, URLSearchParams, TextEncoder, Intl, Date, console, location,
        localStorage, sessionStorage, navigator: { clipboard: { async writeText() {} } },
        history: { replaceState(_a, _b, url) { location.href = url; } },
        setTimeout() {}, setInterval() { return 1; }, clearInterval() {} };
    ctx.window = ctx;
    return ctx;
}

test("Giao diện forgot-password: không chuyển bước thiếu token, mật khẩu đồng bộ 12 ký tự", async () => {
    const ctx = contextBase();
    const els = {}, boxes = Array.from({ length: 6 }, el);
    const get = id => els[id] ??= el();
    ctx.document = {
        getElementById: get,
        querySelectorAll(selector) { return selector === ".auth-otp-box" ? boxes : []; }
    };
    let returnToken = false;
    const calls = [];
    ctx.apiRequest = async (endpoint, options) => {
        calls.push({ endpoint, body: options.body });
        if (endpoint === "/auth/verify-otp") return returnToken ? { resetToken: validToken } : {};
        return {};
    };
    vm.runInNewContext(read("js/forgot-password.js"), ctx);
    get("fp-email").value = "customer@example.invalid";
    await get("fp-email-form").fire("submit");
    assert.equal(get("fp-step-2").hidden, false);
    boxes.forEach((box, i) => box.value = String(i + 1));
    await get("fp-otp-form").fire("submit");
    assert.equal(get("fp-step-3").hidden, true);
    returnToken = true;
    await get("fp-otp-form").fire("submit");
    assert.equal(get("fp-step-3").hidden, false);
    get("fp-new-password").value = get("fp-confirm-password").value = "short";
    await get("fp-reset-form").fire("submit");
    assert.match(get("fp-new-password-error").textContent, /12 ký tự/);
    get("fp-new-password").value = get("fp-confirm-password").value = "password-demo-2026";
    await get("fp-reset-form").fire("submit");
    assert.equal(get("fp-success").hidden, false);
    assert.equal(calls.at(-1).endpoint, "/auth/reset-password");
    assert.equal(calls.at(-1).body.resetToken, validToken);
    assert.equal("otp" in calls.at(-1).body, false);
});

test("Tracking: link có fragment được xoá, gửi token qua header options, không báo thành công khi xem lịch sử", async () => {
    const ctx = contextBase();
    ctx.location.href += "?orderId=12#token=" + validToken;
    const els = {};
    const get = s => s === "#ot-pay" ? null : els[s] ??= el();
    let init;
    ctx.document = { querySelector: get, addEventListener(event, cb) { if (event === "DOMContentLoaded") init = cb; } };
    let allow = true;
    const order = { orderCode: "ST-000012", orderDate: "2026-12-16", status: "Đang giao",
        recipient: { name: "Demo", phone: "0900000000", address: "Demo" }, shipping: { status: "Đang giao" },
        payment: { method: "COD", status: "Chờ thanh toán" },
        totalAmount: 10000, shippingFee: 0, discountAmount: 0, items: [] };
    const calls = [];
    ctx.apiRequest = async (endpoint, options) => {
        calls.push({ endpoint, options });
        if (!allow) { const e = new Error("Không có quyền"); e.status = 403; throw e; }
        return order;
    };
    vm.runInNewContext(read("js/order-tracking.js"), ctx);
    init();
    await tick();
    assert.equal(ctx.location.hash, "");
    assert.equal(calls[0].endpoint, "/orders/12");
    assert.equal(calls[0].options.orderToken, validToken);
    assert.match(get("#ot-result").innerHTML, /Đang giao/);
    assert.equal(get("#ot-banner").hidden, true);
    assert.equal(get("#ot-copy").hidden, false);
    allow = false;
    get("#ot-order").value = "ST-000013";
    get("#ot-token").value = "";
    await get("#ot-lookup").fire("submit"); await tick();
    assert.match(get("#ot-result").innerHTML, /Không thể truy cập/);
    assert.equal(get("#ot-copy").hidden, true);
    assert.equal(ctx.location.searchParams.has("token"), false);
});

test("API client thực sự truyền mã tra cứu bằng X-Order-Token", async () => {
    const ctx = contextBase();
    ctx.API_CONFIG = { BASE_URL: "https://api.example.invalid/api" };
    let request;
    ctx.fetch = async (url, options) => { request = { url, options }; return { ok: true, json: async () => ({ success: true, data: {} }) }; };
    vm.runInNewContext(read("js/api-client.js"), ctx);
    await ctx.apiRequest("/orders/12", { orderToken: validToken });
    assert.equal(request.options.headers["X-Order-Token"], validToken);
    assert.equal(request.url, "https://api.example.invalid/api/orders/12");
});

test("Các trang storefront có link tra cứu, lịch sử đơn có link đúng orderId", () => {
    for (const file of ["index.html", "products.html", "product-detail.html", "customize.html", "about.html",
        "cart.html", "checkout.html", "account.html", "order-tracking.html"]) {
        const html = read(file);
        assert.match(html, /<a href="order-tracking\.html" class="nav-link[^>]*>Tra cứu đơn<\/a>/, file);
    }
    assert.match(read("js/account.js"), /order-tracking\.html\?orderId=\$\{encodeURIComponent\(order\.orderId\)\}/);
    assert.match(read("server/server.js"), /"X-Order-Token"/);
});
