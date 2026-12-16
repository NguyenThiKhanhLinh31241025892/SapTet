(function () {
    const ITEM_TYPE_MAP = {
        product: "Món lẻ / Thiệp",
        combo: "Combo",
        custom_box: "Hộp tự chọn"
    };

    function formatMoney(amount) {
        return Number(amount || 0).toLocaleString("vi-VN") + " đ";
    }

    function showError(msg) {
        const el = document.getElementById("dash-alert");
        if (!el) return;
        if (!msg) {
            el.className = "alert";
            el.textContent = "";
            return;
        }
        el.className = "alert show";
        el.textContent = msg;
    }

    async function ensureAdminAccess() {
        try {
            await window.apiRequest("/auth/me");
            return true;
        } catch (err) {
            if (err.status === 401) {
                alert("Vui lòng đăng nhập bằng tài khoản Quản trị viên.");
                window.location.href = "../login.html?backend=local";
            } else {
                alert(err.detail || err.message || "Bạn không có quyền truy cập trang Quản trị viên.");
                window.location.href = "../index.html";
            }
            return false;
        }
    }

    async function loadDashboard() {
        showError("");
        try {
            const res = await window.apiRequest("/admin/dashboard");
            const data = res?.data || res;
            const kpis = data.kpis || {};

            // 1. Doanh thu
            document.getElementById("kpi-revenue").textContent = formatMoney(kpis.total_revenue);

            // 2. Số đơn hàng
            document.getElementById("kpi-orders").textContent = `${kpis.active_orders} đơn`;
            document.getElementById("kpi-orders-sub").textContent =
                `Hoàn tất: ${kpis.completed_orders} | Tổng cả đơn hủy: ${kpis.total_orders}`;

            // 3. Bán chạy nhất
            if (kpis.best_seller) {
                document.getElementById("kpi-bestseller").textContent = kpis.best_seller.name;
                document.getElementById("kpi-bestseller-sub").textContent =
                    `Đã bán: ${kpis.best_seller.total_sold} (${formatMoney(kpis.best_seller.total_sales)})`;
            } else {
                document.getElementById("kpi-bestseller").textContent = "Chưa có dữ liệu";
                document.getElementById("kpi-bestseller-sub").textContent = "0 sản phẩm đã bán";
            }

            // 4. Đơn chờ xử lý
            document.getElementById("kpi-pending").textContent = `${kpis.pending_orders} đơn`;

            // 5. Số khách hàng
            document.getElementById("kpi-customers").textContent = `${kpis.total_customers} khách`;

            // Bảng Top bán chạy
            const topBody = document.getElementById("top-selling-tbody");
            const topList = data.top_selling || [];
            if (!topList.length) {
                topBody.innerHTML = `<tr><td colspan="5">Chưa có dữ liệu bán hàng.</td></tr>`;
            } else {
                topBody.innerHTML = topList.map((item, idx) => `
                    <tr>
                        <td><strong>#${idx + 1}</strong></td>
                        <td>${item.item_name}</td>
                        <td><span class="badge badge-type">${ITEM_TYPE_MAP[item.item_type] || item.item_type}</span></td>
                        <td><strong>${item.total_sold}</strong></td>
                        <td>${formatMoney(item.total_sales)}</td>
                    </tr>
                `).join("");
            }

            // Bảng Đơn chờ xác nhận
            const pendingBody = document.getElementById("pending-orders-tbody");
            const pendingList = data.pending_list || [];
            if (!pendingList.length) {
                pendingBody.innerHTML = `<tr><td colspan="4">Không có đơn hàng nào đang chờ xác nhận.</td></tr>`;
            } else {
                pendingBody.innerHTML = pendingList.map((o) => `
                    <tr>
                        <td><strong>${o.order_code}</strong></td>
                        <td>${o.recipient_name}<br><small style="color:#75685a">${o.recipient_phone}</small></td>
                        <td>${formatMoney(o.total_amount)}</td>
                        <td><span class="badge">${o.payment_status}</span></td>
                    </tr>
                `).join("");
            }

            const now = new Date().toLocaleTimeString("vi-VN");
            document.getElementById("last-updated").textContent =
                `Cập nhật lúc ${now} — Dữ liệu truy vấn trực tiếp từ MySQL (Orders, Payments, Order_Items, Users)`;
        } catch (err) {
            if (err.status === 401 || err.status === 403) {
                alert("Bạn không có quyền Quản trị viên.");
                window.location.href = "../login.html?backend=local";
                return;
            }
            showError(err.detail || err.message || "Không thể tải dữ liệu Dashboard.");
        }
    }

    document.addEventListener("DOMContentLoaded", async () => {
        const ok = await ensureAdminAccess();
        if (!ok) return;
        window.SapTetSalesChart?.init();
        window.SapTetAnalytics?.init();
        await loadDashboard();
        document.getElementById("btn-refresh").addEventListener("click", () => {
            loadDashboard();
            window.SapTetSalesChart?.refresh();
            window.SapTetAnalytics?.refresh();
        });
    });
})();
