// Admin Dashboard: line chart native Canvas, không phụ thuộc CDN hoặc thư viện biểu đồ.
(function () {
    "use strict";
    const $ = id => document.getElementById(id);
    const money = value => Number(value || 0).toLocaleString("vi-VN") + " đ";
    const fullDate = date => date.split("-").reverse().join("/");
    const shortDate = date => fullDate(date).slice(0, 5);
    const font = '"Be Vietnam Pro", Arial, sans-serif';
    let series = [];
    let selected = -1;
    let seriesRequest = 0;
    let detailRequest = 0;
    let detailPage = 1;
    let totalPages = 1;
    let points = [];
    let initialized = false;
    let resizeObserver;

    function setStatus(id, message) { $(id).textContent = message; }

    function emptyTable(message) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = message;
        row.append(cell);
        $("sales-orders-tbody").replaceChildren(row);
    }

    function resetDetails(message) {
        $("sales-day-revenue").textContent = "—";
        $("sales-day-orders").textContent = "—";
        $("sales-day-average").textContent = "—";
        $("sales-pagination").hidden = true;
        emptyTable(message);
    }

    function axisLabel(value) {
        return new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
    }

    function draw() {
        const canvas = $("sales-chart");
        if (!series.length || canvas.hidden) return;
        const scroll = $("sales-chart-scroll");
        const width = Math.max(scroll.clientWidth, 120 + (series.length - 1) * 25);
        const height = 280;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);
        const left = 66, right = width - 24, top = 20, bottom = height - 52;
        const peak = Math.max(0, ...series.map(day => day.revenue));
        // Chọn bước trục tung dễ đọc (1, 2 hoặc 5 x 10^n).
        const roughStep = Math.max(peak / 4, 1000);
        const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
        const scaled = roughStep / magnitude;
        const step = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * magnitude;
        const max = step * 4;
        ctx.font = "11px " + font;
        ctx.fillStyle = "#75685a";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = bottom - (bottom - top) * i / 4;
            ctx.strokeStyle = "rgba(162,126,77,.22)";
            ctx.beginPath();
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
            ctx.stroke();
            ctx.fillText(axisLabel(step * i), left - 9, y);
        }
        points = series.map((day, i) => ({
            x: left + (right - left) * i / Math.max(1, series.length - 1),
            y: bottom - Math.max(0, Number(day.revenue)) / max * (bottom - top)
        }));
        const gradient = ctx.createLinearGradient(0, top, 0, bottom);
        gradient.addColorStop(0, "rgba(112,18,20,.18)");
        gradient.addColorStop(1, "rgba(112,18,20,.015)");
        ctx.beginPath();
        ctx.moveTo(points[0].x, bottom);
        points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.lineTo(points[points.length - 1].x, bottom);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.beginPath();
        points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.strokeStyle = "#701214";
        ctx.lineWidth = 2.5;
        ctx.lineJoin = "round";
        ctx.stroke();
        const activePoint = points[selected];
        if (activePoint) {
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = "#c8a15a";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(activePoint.x, top);
            ctx.lineTo(activePoint.x, bottom);
            ctx.stroke();
            ctx.restore();
        }
        const labelEvery = Math.max(1, Math.ceil(60 / ((right - left) / Math.max(1, series.length - 1))));
        points.forEach((p, i) => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, i === selected ? 6 : 3.25, 0, Math.PI * 2);
            ctx.fillStyle = i === selected ? "#c8a15a" : "#fffdf8";
            ctx.fill();
            ctx.strokeStyle = "#701214";
            ctx.lineWidth = i === selected ? 2.5 : 1.5;
            ctx.stroke();
            if (i === 0 || i === series.length - 1 || (i % labelEvery === 0 && i < series.length - labelEvery / 2)) {
                ctx.font = (i === selected ? "bold " : "") + "11px " + font;
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillStyle = "#75685a";
                ctx.fillText(shortDate(series[i].date), p.x, bottom + 13);
            }
        });
    }

    function selectDay(index, reveal = false) {
        if (index < 0 || index >= series.length) return;
        selected = index;
        const day = series[index];
        $("sales-date-select").value = day.date;
        $("sales-selected-date").textContent = fullDate(day.date);
        $("sales-chart").setAttribute("aria-label", "Biểu đồ doanh thu. Đang chọn ngày " + fullDate(day.date) + ", " + money(day.revenue) + ". Dùng phím trái, phải để đổi ngày.");
        draw();
        if (reveal && points[index]) {
            const scroll = $("sales-chart-scroll");
            const x = points[index].x;
            if (x < scroll.scrollLeft + 30 || x > scroll.scrollLeft + scroll.clientWidth - 30) {
                scroll.scrollLeft = x - scroll.clientWidth / 2;
            }
        }
        loadDay(day.date, 1);
    }

    async function loadDay(date, page) {
        const request = ++detailRequest;
        resetDetails("Đang tải chi tiết...");
        setStatus("sales-detail-status", "");
        try {
            const data = await window.apiRequest("/admin/dashboard/sales/day?date=" + encodeURIComponent(date) + "&page=" + page);
            if (request !== detailRequest) return;
            const revenue = Number(data.revenue || 0);
            const orders = Number(data.order_count || 0);
            $("sales-day-revenue").textContent = money(revenue);
            $("sales-day-orders").textContent = orders.toLocaleString("vi-VN") + " đơn";
            $("sales-day-average").textContent = money(orders ? Math.round(revenue / orders) : 0);
            const items = data.items || [];
            if (!items.length) {
                emptyTable("Không có giao dịch thành công trong ngày này.");
            } else {
                const fragment = document.createDocumentFragment();
                for (const item of items) {
                    const row = document.createElement("tr");
                    [item.order_code, item.sale_time, item.payment_method, item.order_status, money(item.revenue)].forEach(value => {
                        const cell = document.createElement("td");
                        cell.textContent = value || "—";
                        row.append(cell);
                    });
                    fragment.append(row);
                }
                $("sales-orders-tbody").replaceChildren(fragment);
            }
            detailPage = data.page || 1;
            totalPages = data.total_pages || 1;
            $("sales-page").textContent = "Trang " + detailPage + "/" + totalPages;
            $("sales-prev").disabled = detailPage <= 1;
            $("sales-next").disabled = detailPage >= totalPages;
            $("sales-pagination").hidden = totalPages <= 1;
        } catch (err) {
            if (request !== detailRequest) return;
            emptyTable("Không thể tải giao dịch.");
            setStatus("sales-detail-status", err.message || "Vui lòng thử lại.");
        }
    }

    async function refresh() {
        const request = ++seriesRequest;
        ++detailRequest;
        const previousDate = series[selected]?.date;
        const days = Number($("sales-range").value);
        selected = -1;
        series = [];
        points = [];
        $("sales-chart").hidden = true;
        $("sales-date-select").disabled = true;
        $("sales-selected-date").textContent = "—";
        resetDetails("Đang tải dữ liệu...");
        setStatus("sales-detail-status", "");
        setStatus("sales-chart-status", "Đang tải biểu đồ...");
        try {
            const data = await window.apiRequest("/admin/dashboard/sales?days=" + days);
            if (request !== seriesRequest) return;
            series = Array.isArray(data?.series) ? data.series : [];
            if (!series.length) {
                setStatus("sales-chart-status", "Chưa có dữ liệu doanh số.");
                emptyTable("Chưa có dữ liệu.");
                return;
            }
            const dateSelect = $("sales-date-select");
            dateSelect.replaceChildren(...series.map(day => {
                const option = document.createElement("option");
                option.value = day.date;
                option.textContent = fullDate(day.date);
                return option;
            }));
            dateSelect.disabled = false;
            $("sales-chart").hidden = false;
            setStatus("sales-chart-status", fullDate(series[0].date) + " – " + fullDate(series[series.length - 1].date));
            const index = series.findIndex(day => day.date === previousDate);
            selectDay(index < 0 ? series.length - 1 : index, true);
        } catch (err) {
            if (request !== seriesRequest) return;
            setStatus("sales-chart-status", err.message || "Không thể tải biểu đồ doanh số.");
            emptyTable("Không thể tải dữ liệu.");
        }
    }

    function init() {
        if (initialized || !$("sales-chart")) return;
        initialized = true;
        const canvas = $("sales-chart");
        $("sales-range").addEventListener("change", refresh);
        $("sales-date-select").addEventListener("change", event => {
            selectDay(series.findIndex(day => day.date === event.target.value), true);
        });
        canvas.addEventListener("click", event => {
            if (!points.length) return;
            const x = event.clientX - canvas.getBoundingClientRect().left;
            let nearest = 0;
            points.forEach((point, i) => {
                if (Math.abs(point.x - x) < Math.abs(points[nearest].x - x)) nearest = i;
            });
            selectDay(nearest);
        });
        canvas.addEventListener("keydown", event => {
            if (!series.length || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? 0 : event.key === "End" ? series.length - 1
                : Math.max(0, Math.min(series.length - 1, selected + (event.key === "ArrowLeft" ? -1 : 1)));
            selectDay(next, true);
        });
        $("sales-prev").addEventListener("click", () => {
            if (series[selected] && detailPage > 1) loadDay(series[selected].date, detailPage - 1);
        });
        $("sales-next").addEventListener("click", () => {
            if (series[selected] && detailPage < totalPages) loadDay(series[selected].date, detailPage + 1);
        });
        resizeObserver = new ResizeObserver(draw);
        resizeObserver.observe($("sales-chart-scroll"));
        refresh();
    }

    window.SapTetSalesChart = { init, refresh };
})();
