// admin/js/orders.js
(function () {
    const tbody = document.getElementById("orders-tbody");
    const globalAlert = document.getElementById("global-alert");
    const modal = document.getElementById("order-modal");
    const modalAlert = document.getElementById("modal-alert");
    const modalBody = document.getElementById("modal-body");
    const modalTitle = document.getElementById("modal-order-title");

    let currentStatusFilter = "all";
    let currentOrder = null;

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function formatMoney(val) {
        return `${Number(val || 0).toLocaleString("vi-VN")}đ`;
    }

    function showGlobalAlert(msg, type = "success") {
        globalAlert.textContent = msg;
        globalAlert.className = `alert show alert-${type}`;
        setTimeout(() => globalAlert.classList.remove("show"), 4500);
    }

    function showModalAlert(msg, type = "error") {
        modalAlert.textContent = msg;
        modalAlert.className = `alert show alert-${type}`;
    }

    function clearModalAlert() {
        modalAlert.className = "alert";
        modalAlert.textContent = "";
    }

    function renderStatusBadge(status) {
        switch (status) {
            case "Chờ xác nhận":
                return '<span class="badge badge-pending">Chờ xác nhận</span>';
            case "Đang giao":
                return '<span class="badge badge-shipping">Đang giao</span>';
            case "Hoàn tất":
                return '<span class="badge badge-completed">Hoàn tất</span>';
            case "Đã hủy":
                return '<span class="badge badge-cancelled">Đã hủy</span>';
            default:
                return `<span class="badge">${escapeHtml(status)}</span>`;
        }
    }

    function renderOrdersTable(items) {
        if (!items || items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#75685a;">Chưa có đơn hàng nào phù hợp.</td></tr>';
            return;
        }

        tbody.innerHTML = items.map((o) => {
            const customBadge = o.hasCustomBox
                ? '<span class="tag-custom">🎁 Có hộp tự phối</span>'
                : "";

            return `
                <tr>
                    <td>
                        <span class="order-code">${escapeHtml(o.orderCode)}</span>
                        ${customBadge}
                    </td>
                    <td>${escapeHtml(o.orderDate)}</td>
                    <td>
                        <strong>${escapeHtml(o.shipping.receiverName)}</strong>
                        <span class="sub-text">SĐT: ${escapeHtml(o.shipping.phone)}</span>
                        <span class="sub-text">${escapeHtml(o.shipping.address)}</span>
                    </td>
                    <td>${o.itemLines} dòng sản phẩm</td>
                    <td>
                        <strong>${escapeHtml(o.payment.method)}</strong>
                        <span class="sub-text">${escapeHtml(o.payment.status)}</span>
                    </td>
                    <td>
                        <strong>${formatMoney(o.totalAmount)}</strong>
                        ${o.voucherCode ? `<span class="sub-text">Mã: ${escapeHtml(o.voucherCode)} (-${formatMoney(o.discountAmount)})</span>` : ""}
                    </td>
                    <td>${renderStatusBadge(o.status)}</td>
                    <td>
                        <button type="button" class="btn btn-primary btn-sm" data-action="detail" data-id="${o.orderId}">
                            Chi tiết &amp; Xử lý
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function ensureAdminSession() {
        try {
            await window.apiRequest("/auth/me");
            return true;
        } catch {
            alert("Vui lòng đăng nhập tài khoản Quản trị viên!");
            window.location.href = "../login.html";
            return false;
        }
    }

    async function loadOrders() {
        const q = document.getElementById("filter-q").value.trim();
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (currentStatusFilter && currentStatusFilter !== "all") {
            params.set("status", currentStatusFilter);
        }

        tbody.innerHTML = '<tr><td colspan="8">Đang tải danh sách đơn hàng...</td></tr>';

        try {
            const data = await window.apiRequest(`/admin/orders?${params.toString()}`);
            renderOrdersTable(data?.items || []);
        } catch (err) {
            if (err.status === 401 || err.status === 403) {
                alert("Bạn không có quyền truy cập trang Quản trị!");
                window.location.href = "../login.html";
                return;
            }
            tbody.innerHTML = `<tr><td colspan="8" style="color:#dc2626;">${escapeHtml(err.detail || err.message || "Lỗi tải danh sách đơn hàng.")}</td></tr>`;
        }
    }

    function renderCustomBoxesHtml(customBoxes) {
        if (!customBoxes || customBoxes.length === 0) return "";

        const cards = customBoxes.map((cb, idx) => {
            const itemsRows = cb.items.map((it) => `
                <tr>
                    <td>${escapeHtml(it.code)}</td>
                    <td>${escapeHtml(it.name)}</td>
                    <td style="text-align:center;">${it.quantity}</td>
                    <td style="text-align:right;">${formatMoney(it.unitPrice)}</td>
                    <td style="text-align:right;">${formatMoney(it.unitPrice * it.quantity)}</td>
                </tr>
            `).join("");

            const cardSection = cb.card
                ? `<div class="card-note-box">
                        <strong>💌 Thiệp đính kèm:</strong> ${escapeHtml(cb.card.name)} (${escapeHtml(cb.card.code)}) — <strong>${formatMoney(cb.card.price)}</strong>
                        ${cb.cardMessage ? `<div style="margin-top:4px;"><em>“${escapeHtml(cb.cardMessage)}”</em></div>` : ""}
                   </div>`
                : `<div class="sub-text" style="margin-top:6px;">Không kèm thiệp chúc mừng.</div>`;

            return `
                <div class="custom-box-card">
                    <div class="custom-box-header">
                        <div>
                            <strong>Hộp tự phối #${idx + 1}: ${escapeHtml(cb.box.name)}</strong>
                            <span class="sub-text">Mã vỏ hộp: ${escapeHtml(cb.box.code)} • Giá vỏ hộp: ${formatMoney(cb.box.price)}</span>
                        </div>
                        <div style="text-align:right;">
                            <div>Số lượng đặt: <strong>${cb.quantity} hộp</strong></div>
                            <div style="color:#9e1b1e; font-weight:700;">Thành tiền: ${formatMoney(cb.lineTotal)}</div>
                        </div>
                    </div>

                    <table class="custom-subtable">
                        <thead>
                            <tr>
                                <th>Mã món</th>
                                <th>Món bên trong hộp</th>
                                <th style="text-align:center;">SL / hộp</th>
                                <th style="text-align:right;">Đơn giá</th>
                                <th style="text-align:right;">Tạm tính</th>
                            </tr>
                        </thead>
                        <tbody>${itemsRows}</tbody>
                    </table>

                    ${cardSection}
                </div>
            `;
        }).join("");

        return `<div class="section-title">🎁 Chi tiết Hộp quà tự phối (Custom Box)</div>${cards}`;
    }

    function renderStandardItemsHtml(standardItems) {
        if (!standardItems || standardItems.length === 0) return "";

        const typeLabels = {
            product: "Món lẻ",
            card: "Thiệp lẻ",
            combo: "Combo",
            giftbox: "Hộp có sẵn"
        };

        const rows = standardItems.map((it) => `
            <tr>
                <td>${escapeHtml(it.code)}</td>
                <td>
                    <strong>${escapeHtml(it.name)}</strong>
                    ${it.card ? `<span class="sub-text">💌 Kèm thiệp: ${escapeHtml(it.card.name)} ${it.cardMessage ? `— “${escapeHtml(it.cardMessage)}”` : ""}</span>` : ""}
                </td>
                <td>${typeLabels[it.itemType] || it.itemType}</td>
                <td style="text-align:center;">${it.quantity}</td>
                <td style="text-align:right;">${formatMoney(it.unitPrice)}</td>
                <td style="text-align:right;"><strong>${formatMoney(it.lineTotal)}</strong></td>
            </tr>
        `).join("");

        return `
            <div class="section-title">📦 Sản phẩm / Combo / Hộp có sẵn</div>
            <table class="custom-subtable">
                <thead>
                    <tr>
                        <th>Mã</th>
                        <th>Tên sản phẩm</th>
                        <th>Phân loại</th>
                        <th style="text-align:center;">SL</th>
                        <th style="text-align:right;">Đơn giá</th>
                        <th style="text-align:right;">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;
    }

    function renderOrderDetailModal(order) {
        currentOrder = order;
        modalTitle.innerHTML = `Chi tiết đơn hàng ${escapeHtml(order.orderCode)} &nbsp; ${renderStatusBadge(order.status)}`;

        const nextOptions = order.allowedNextStatuses || [];
        let statusUpdateSection = "";

        if (nextOptions.length > 0 || order.status === "Đang giao") {
            const optionsHtml = [
                `<option value="${escapeHtml(order.status)}">-- Giữ nguyên (${escapeHtml(order.status)}) --</option>`,
                ...nextOptions.map((st) => `<option value="${escapeHtml(st)}">Chuyển sang: ${escapeHtml(st)}${st === "Đã hủy" ? " (Tự động hoàn kho)" : ""}</option>`)
            ].join("");

            statusUpdateSection = `
                <div class="status-panel">
                    <h4>Cập nhật trạng thái đơn hàng &amp; giao vận</h4>
                    <div class="status-controls">
                        <select id="sel-next-status">${optionsHtml}</select>
                        <input type="text" id="inp-carrier" placeholder="Đơn vị vận chuyển (VD: GHTK, GHN)" value="${escapeHtml(order.shipping.carrier)}" />
                        <input type="text" id="inp-tracking" placeholder="Mã vận đơn" value="${escapeHtml(order.shipping.trackingCode)}" />
                        <button type="button" class="btn btn-primary" id="btn-update-status">Lưu cập nhật</button>
                    </div>
                    <div class="sub-text" style="margin-top:6px;">
                        * Lưu ý: Khi chuyển sang <strong>Đã hủy</strong>, hệ thống tự động cộng hoàn lại tồn kho cho toàn bộ vỏ hộp, món lẻ, combo và thiệp trong đơn.
                    </div>
                </div>
            `;
        } else {
            statusUpdateSection = `
                <div class="status-panel">
                    <strong>Đơn hàng đã ở trạng thái cuối (${escapeHtml(order.status)})</strong> — không thể thay đổi trạng thái thêm.
                </div>
            `;
        }

        modalBody.innerHTML = `
            <div class="info-grid">
                <div class="info-box">
                    <h4>Thông tin người nhận &amp; Giao hàng</h4>
                    <div><strong>Người nhận:</strong> ${escapeHtml(order.shipping.receiverName)}</div>
                    <div><strong>Điện thoại:</strong> ${escapeHtml(order.shipping.phone)}</div>
                    <div><strong>Địa chỉ:</strong> ${escapeHtml(order.shipping.address)}</div>
                    <div><strong>Trạng thái giao:</strong> ${escapeHtml(order.shipping.status)} ${order.shipping.carrier ? `(${escapeHtml(order.shipping.carrier)} - ${escapeHtml(order.shipping.trackingCode)})` : ""}</div>
                    ${order.note ? `<div><strong>Ghi chú khách:</strong> <em>${escapeHtml(order.note)}</em></div>` : ""}
                </div>
                <div class="info-box">
                    <h4>Thông tin Khách đặt &amp; Thanh toán</h4>
                    <div><strong>Tài khoản đặt:</strong> ${escapeHtml(order.customer.name)} (${escapeHtml(order.customer.email)})</div>
                    <div><strong>Thời gian đặt:</strong> ${escapeHtml(order.orderDate)}</div>
                    <div><strong>Thanh toán:</strong> ${escapeHtml(order.payment.method)} — <strong>${escapeHtml(order.payment.status)}</strong></div>
                    ${order.voucherCode ? `<div><strong>Mã giảm giá:</strong> ${escapeHtml(order.voucherCode)} (-${formatMoney(order.discountAmount)})</div>` : ""}
                </div>
            </div>

            ${renderCustomBoxesHtml(order.customBoxes)}
            ${renderStandardItemsHtml(order.standardItems)}

            <div class="totals-box">
                <div>Phí vận chuyển: <strong>${formatMoney(order.shipping.shippingFee)}</strong></div>
                <div>Giảm giá Voucher: <strong>-${formatMoney(order.discountAmount)}</strong></div>
                <div class="grand-total">Tổng thanh toán: ${formatMoney(order.totalAmount)}</div>
            </div>

            ${statusUpdateSection}
        `;

        const btnUpdate = document.getElementById("btn-update-status");
        if (btnUpdate) {
            btnUpdate.addEventListener("click", handleStatusUpdate);
        }
    }

    async function handleStatusUpdate() {
        if (!currentOrder) return;
        clearModalAlert();

        const nextStatus = document.getElementById("sel-next-status").value;
        const carrier = document.getElementById("inp-carrier").value.trim();
        const trackingCode = document.getElementById("inp-tracking").value.trim();

        if (nextStatus === "Đã hủy") {
            const ok = confirm(
                `Xác nhận HỦY đơn hàng ${currentOrder.orderCode}?\nHệ thống sẽ tự động hoàn trả tồn kho cho toàn bộ sản phẩm, vỏ hộp và thiệp trong đơn.`
            );
            if (!ok) return;
        }

        const btn = document.getElementById("btn-update-status");
        btn.disabled = true;

        try {
            const res = await window.apiRequest(`/admin/orders/${currentOrder.orderId}/status`, {
                method: "PATCH",
                body: { status: nextStatus, carrier, trackingCode }
            });
            const updated = res.order;
            renderOrderDetailModal(updated);
            showModalAlert(
                updated.restocked
                    ? `Đã hủy đơn ${updated.orderCode} và hoàn tồn kho thành công!`
                    : `Đã cập nhật đơn ${updated.orderCode} sang trạng thái "${updated.status}".`,
                "success"
            );
            await loadOrders();
        } catch (err) {
            showModalAlert(err.detail || err.message || "Không thể cập nhật trạng thái đơn hàng.", "error");
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    async function openOrderDetail(orderId) {
        clearModalAlert();
        modalTitle.textContent = "Đang tải chi tiết đơn hàng...";
        modalBody.innerHTML = "<p>Đang lấy dữ liệu đơn hàng...</p>";
        modal.classList.add("open");

        try {
            const data = await window.apiRequest(`/admin/orders/${orderId}`);
            renderOrderDetailModal(data.order);
        } catch (err) {
            modalBody.innerHTML = "";
            showModalAlert(err.detail || err.message || "Không thể tải chi tiết đơn hàng.", "error");
        }
    }

    tbody.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-action='detail']");
        if (!btn) return;
        openOrderDetail(Number(btn.dataset.id));
    });

    document.getElementById("status-tabs").addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (!btn) return;
        document.querySelectorAll("#status-tabs .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentStatusFilter = btn.dataset.status;
        loadOrders();
    });

    document.getElementById("btn-search").addEventListener("click", loadOrders);
    document.getElementById("filter-q").addEventListener("keydown", (e) => {
        if (e.key === "Enter") loadOrders();
    });
    document.getElementById("btn-close-modal").addEventListener("click", () => {
        modal.classList.remove("open");
    });

    (async function init() {
        const ok = await ensureAdminSession();
        if (ok) {
            await loadOrders();
        }
    })();
})();