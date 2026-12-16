// Kiểm thử tương tác sales-chart.js bằng DOM/canvas và API giả lập.
// Không thay cho kiểm thử trực quan trên trình duyệt hay kiểm thử DB thật.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

class Element {
    constructor() {
        this.children = [];
        this.listeners = {};
        this.style = {};
        this.hidden = false;
        this.value = "";
        this.textContent = "";
        this.clientWidth = 1000;
        this.scrollLeft = 0;
        this.disabled = false;
    }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items.flatMap(item => item.fragment ? item.children : [item]); }
    setAttribute(name, value) { this[name] = value; }
    getBoundingClientRect() { return { left: 0 }; }
    getContext() {
        return new Proxy({}, {
            get: (_, key) => key === "createLinearGradient"
                ? () => ({ addColorStop() {} }) : () => {}
        });
    }
    dispatch(name, data = {}) { this.listeners[name]?.({ target: this, preventDefault() {}, ...data }); }
}

async function main() {
    const ids = new Map();
    const get = id => {
        if (!ids.has(id)) ids.set(id, new Element());
        return ids.get(id);
    };
    get("sales-range").value = "30";
    get("sales-chart").hidden = true;
    const calls = [];
    let failSeries = false;
    let failDay = false;
    const server = async endpoint => {
        calls.push(endpoint);
        const url = new URL("https://mock.test" + endpoint);
        if (url.pathname.endsWith("/sales/day")) {
            if (failDay) throw new Error("Chi tiết không khả dụng");
            const date = url.searchParams.get("date");
            const page = Number(url.searchParams.get("page"));
            if (date === "2026-12-15") return { date, revenue: 0, order_count: 0, items: [], page: 1, total_pages: 1 };
            return { date, revenue: 600000, order_count: 3, page, total_pages: 2, items: [
                { order_code: "ST-00000" + page, sale_time: "09:15:00", payment_method: "COD", order_status: "Hoàn tất", revenue: 600000 }
            ] };
        }
        if (failSeries) throw new Error("Biểu đồ không khả dụng");
        const days = Number(url.searchParams.get("days"));
        return { series: Array.from({ length: days }, (_, i) => {
            const date = new Date(Date.UTC(2026, 11, 16 - days + 1 + i)).toISOString().slice(0, 10);
            return { date, revenue: date === "2026-12-15" ? 0 : 600000, order_count: date === "2026-12-15" ? 0 : 3 };
        }) };
    };
    const window = { apiRequest: server, devicePixelRatio: 1 };
    const context = vm.createContext({
        window, Intl, ResizeObserver: class { observe() {} },
        document: { getElementById: get, createElement: () => new Element(), createDocumentFragment: () => Object.assign(new Element(), { fragment: true }) }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../../admin/js/sales-chart.js"), "utf8"), context);
    const settle = () => new Promise(resolve => setImmediate(resolve));
    window.SapTetSalesChart.init();
    await settle();
    assert.equal(get("sales-selected-date").textContent, "16/12/2026");
    assert.equal(get("sales-day-orders").textContent, "3 đơn");
    assert.equal(get("sales-date-select").children.length, 30);
    // Mô phỏng click vị trí ngang của ngày thứ 29 trong canvas 1000 px.
    get("sales-chart").dispatch("click", { clientX: 66 + (1000 - 24 - 66) * 28 / 29 });
    await settle();
    assert.equal(get("sales-selected-date").textContent, "15/12/2026");
    assert.equal(get("sales-day-orders").textContent, "0 đơn");
    assert.match(get("sales-orders-tbody").children[0].children[0].textContent, /Không có giao dịch/);
    get("sales-chart").dispatch("keydown", { key: "ArrowLeft" });
    await settle();
    assert.equal(get("sales-selected-date").textContent, "14/12/2026");
    assert.equal(get("sales-pagination").hidden, false);
    get("sales-next").dispatch("click");
    await settle();
    assert.equal(get("sales-page").textContent, "Trang 2/2");
    get("sales-range").value = "7";
    get("sales-range").dispatch("change");
    await settle();
    assert.equal(get("sales-date-select").children.length, 7);
    get("sales-range").value = "90";
    get("sales-range").dispatch("change");
    await settle();
    assert.equal(get("sales-date-select").children.length, 90);
    get("sales-date-select").value = "2026-12-16";
    get("sales-date-select").dispatch("change");
    await settle();
    assert.equal(get("sales-selected-date").textContent, "16/12/2026");
    failDay = true;
    get("sales-chart").dispatch("keydown", { key: "ArrowLeft" });
    await settle();
    assert.equal(get("sales-detail-status").textContent, "Chi tiết không khả dụng");
    failDay = false;
    failSeries = true;
    await window.SapTetSalesChart.refresh();
    assert.equal(get("sales-chart-status").textContent, "Biểu đồ không khả dụng");
    assert.equal(get("sales-chart").hidden, true);
    failSeries = false;
    await window.SapTetSalesChart.refresh();
    await settle();
    assert.equal(get("sales-selected-date").textContent, "16/12/2026");
    assert.ok(calls.some(url => url.includes("days=7")) && calls.some(url => url.includes("days=90")));
    console.log("PASS: click, chọn ngày, bàn phím, lọc 7/30/90, ngày trống, phân trang, lỗi và làm mới (DOM/API mock).");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
