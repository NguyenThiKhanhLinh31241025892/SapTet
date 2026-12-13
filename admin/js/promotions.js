(function () {
    const tbody = document.getElementById("promotions-tbody");
    const globalAlert = document.getElementById("global-alert");
    const modal = document.getElementById("promotion-modal");
    const modalAlert = document.getElementById("modal-alert");
    const form = document.getElementById("promotion-form");

    let cachedItems = [];

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function formatMoney(val) {
        if (val === null || val === undefined) return "0đ";
        return `${Number(val).toLocaleString("vi-VN")}đ`;
    }

    function showGlobalAlert(msg, type = "success") {
        globalAlert.textContent = msg;
        globalAlert.className = `alert show alert-${type}`;
        setTimeout(() => {
            globalAlert.classList.remove("show");
        }, 4500);
    }

    function clearFieldErrors() {
        modalAlert.classList.remove("show");
        modalAlert.textContent = "";
        form.querySelectorAll(".field-error").forEach((el) => {
            el.textContent = "";
        });
    }

    function renderStatusBadge(item) {
        switch (item.runtimeStatus) {
            case "locked":
                return '<span class="badge badge-locked">Đã khóa</span>';
            case "expired":
                return '<span class="badge badge-expired">Hết hạn</span>';
            case "upcoming":
                return '<span class="badge badge-upcoming">Sắp diễn ra</span>';
            case "exhausted":
                return '<span class="badge badge-expired">Hết lượt</span>';
            default:
                return '<span class="badge badge-active">Đang áp dụng</span>';
        }
    }

    function renderDiscount(item) {
        if (item.discountType === "Phần trăm") {
            const maxPart = item.maxDiscountValue
                ? `<span class="sub-text">Tối đa ${formatMoney(item.maxDiscountValue)}</span>`
                : "";
            return `<strong>Giảm ${item.discountValue}%</strong>${maxPart}`;
        }
        return `<strong>Giảm ${formatMoney(item.discountValue)}</strong>`;
    }

    function renderCondition(item) {
        const minOrder = item.minOrderValue && item.minOrderValue > 0
            ? `Đơn từ ${formatMoney(item.minOrderValue)}`
            : "Không yêu cầu đơn tối thiểu";
        return `${minOrder}<span class="sub-text">Đối tượng: ${escapeHtml(item.audience)} • ${item.usageLimitPerUser} lượt/khách</span>`;
    }

    function renderUsage(item) {
        if (item.usageLimit === null) {
            return `${item.usedCount} / ∞`;
        }
        return `${item.usedCount} / ${item.usageLimit}`;
    }

    function renderTable(items) {
        if (!items || items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#75685a;">Chưa có mã khuyến mãi nào phù hợp.</td></tr>';
            return;
        }

        tbody.innerHTML = items.map((item) => {
            const toggleBtn = item.isActive
                ? `<button type="button" class="btn btn-warning btn-sm" data-action="toggle" data-id="${item.id}" data-next="false">Khóa</button>`
                : `<button type="button" class="btn btn-success btn-sm" data-action="toggle" data-id="${item.id}" data-next="true">Mở khóa</button>`;

            const deleteBtn = item.usedCount === 0
                ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${item.id}">Xóa</button>`
                : "";

            return `
                <tr>
                    <td><span class="code-pill">${escapeHtml(item.code)}</span></td>
                    <td><strong>${escapeHtml(item.description)}</strong></td>
                    <td>${renderDiscount(item)}</td>
                    <td>${renderCondition(item)}</td>
                    <td>
                        <span>${escapeHtml(item.startDate)}</span>
                        <span class="sub-text">đến ${escapeHtml(item.endDate)}</span>
                    </td>
                    <td><strong>${renderUsage(item)}</strong></td>
                    <td>${renderStatusBadge(item)}</td>
                    <td>
                        <div class="actions">
                            <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${item.id}">Sửa</button>
                            ${toggleBtn}
                            ${deleteBtn}
                        </div>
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

    async function loadPromotions() {
        const q = document.getElementById("filter-q").value.trim();
        const status = document.getElementById("filter-status").value;
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (status) params.set("status", status);

        tbody.innerHTML = '<tr><td colspan="8">Đang tải dữ liệu...</td></tr>';

        try {
            const data = await window.apiRequest(`/admin/promotions?${params.toString()}`);
            cachedItems = data?.items || [];
            renderTable(cachedItems);
        } catch (err) {
            if (err.status === 401 || err.status === 403) {
                alert("Bạn không có quyền truy cập trang Quản trị!");
                window.location.href = "../login.html";
                return;
            }
            tbody.innerHTML = `<tr><td colspan="8" style="color:#dc2626;">${escapeHtml(err.detail || err.message || "Lỗi tải danh sách khuyến mãi.")}</td></tr>`;
        }
    }

    function updateDiscountFieldsUI() {
        const type = document.getElementById("f-discountType").value;
        const lbl = document.getElementById("lbl-discountValue");
        const wrapMax = document.getElementById("wrap-maxDiscount");
        if (type === "Phần trăm") {
            lbl.textContent = "Mức giảm (%) *";
            wrapMax.style.visibility = "visible";
        } else {
            lbl.textContent = "Số tiền giảm (VNĐ) *";
            wrapMax.style.visibility = "hidden";
            document.getElementById("f-maxDiscountValue").value = "";
        }
    }

    function openCreateModal() {
        clearFieldErrors();
        form.reset();
        document.getElementById("modal-title").textContent = "Tạo mã khuyến mãi mới";
        document.getElementById("f-mode").value = "create";
        document.getElementById("f-id").value = "";
        const codeInput = document.getElementById("f-code");
        codeInput.disabled = false;

        const today = new Date();
        const nextTwoWeeks = new Date(today.getTime() + 14 * 86400000);
        document.getElementById("f-startDate").value = today.toISOString().slice(0, 10);
        document.getElementById("f-endDate").value = nextTwoWeeks.toISOString().slice(0, 10);
        document.getElementById("f-usageLimitPerUser").value = "1";
        document.getElementById("f-isActive").checked = true;

        updateDiscountFieldsUI();
        modal.classList.add("open");
    }

    function openEditModal(item) {
        clearFieldErrors();
        document.getElementById("modal-title").textContent = `Sửa mã khuyến mãi: ${item.code}`;
        document.getElementById("f-mode").value = "edit";
        document.getElementById("f-id").value = item.id;

        const codeInput = document.getElementById("f-code");
        codeInput.value = item.code;
        codeInput.disabled = true;

        document.getElementById("f-audience").value = item.audience;
        document.getElementById("f-description").value = item.description;
        document.getElementById("f-discountType").value = item.discountType;
        document.getElementById("f-discountValue").value = item.discountValue;
        document.getElementById("f-maxDiscountValue").value = item.maxDiscountValue ?? "";
        document.getElementById("f-minOrderValue").value = item.minOrderValue ?? "";
        document.getElementById("f-startDate").value = item.startDate;
        document.getElementById("f-endDate").value = item.endDate;
        document.getElementById("f-usageLimit").value = item.usageLimit ?? "";
        document.getElementById("f-usageLimitPerUser").value = item.usageLimitPerUser;
        document.getElementById("f-isActive").checked = item.isActive;

        updateDiscountFieldsUI();
        modal.classList.add("open");
    }

    function closeModal() {
        modal.classList.remove("open");
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearFieldErrors();

        const mode = document.getElementById("f-mode").value;
        const id = document.getElementById("f-id").value;

        const payload = {
            code: document.getElementById("f-code").value.trim().toUpperCase(),
            audience: document.getElementById("f-audience").value,
            description: document.getElementById("f-description").value.trim(),
            discountType: document.getElementById("f-discountType").value,
            discountValue: document.getElementById("f-discountValue").value,
            maxDiscountValue: document.getElementById("f-maxDiscountValue").value || null,
            minOrderValue: document.getElementById("f-minOrderValue").value || null,
            startDate: document.getElementById("f-startDate").value,
            endDate: document.getElementById("f-endDate").value,
            usageLimit: document.getElementById("f-usageLimit").value || null,
            usageLimitPerUser: document.getElementById("f-usageLimitPerUser").value,
            isActive: document.getElementById("f-isActive").checked
        };

        const btnSave = document.getElementById("btn-save");
        btnSave.disabled = true;

        try {
            if (mode === "create") {
                await window.apiRequest("/admin/promotions", { method: "POST", body: payload });
                showGlobalAlert(`Đã tạo thành công mã khuyến mãi ${payload.code}!`, "success");
            } else {
                await window.apiRequest(`/admin/promotions/${id}`, { method: "PUT", body: payload });
                showGlobalAlert(`Đã cập nhật mã khuyến mãi ${payload.code}!`, "success");
            }
            closeModal();
            await loadPromotions();
        } catch (err) {
            modalAlert.textContent = err.detail || err.message || "Có lỗi xảy ra.";
            modalAlert.classList.add("show");

            if (err.fields && typeof err.fields === "object") {
                Object.entries(err.fields).forEach(([key, msg]) => {
                    const errEl = form.querySelector(`[data-err="${key}"]`);
                    if (errEl) errEl.textContent = msg;
                });
            }
        } finally {
            btnSave.disabled = false;
        }
    });

    tbody.addEventListener("click", async (e) => {
        const btn = e.target.closest("button[data-action]");
        if (!btn) return;

        const action = btn.dataset.action;
        const id = Number(btn.dataset.id);
        const item = cachedItems.find((x) => x.id === id);
        if (!item) return;

        if (action === "edit") {
            openEditModal(item);
            return;
        }

        if (action === "toggle") {
            const nextActive = btn.dataset.next === "true";
            const confirmMsg = nextActive
                ? `Mở khóa lại mã "${item.code}" để khách hàng tiếp tục sử dụng?`
                : `Khóa mã "${item.code}"? Khách hàng sẽ không thể áp dụng mã này ở trang Checkout nữa.`;
            if (!confirm(confirmMsg)) return;

            try {
                await window.apiRequest(`/admin/promotions/${id}/status`, {
                    method: "PATCH",
                    body: { isActive: nextActive }
                });
                showGlobalAlert(
                    nextActive ? `Đã mở khóa mã ${item.code}.` : `Đã khóa mã ${item.code}.`,
                    "success"
                );
                await loadPromotions();
            } catch (err) {
                showGlobalAlert(err.detail || err.message || "Không thể đổi trạng thái mã.", "error");
            }
            return;
        }

        if (action === "delete") {
            if (!confirm(`Xóa vĩnh viễn mã "${item.code}"?`)) return;
            try {
                await window.apiRequest(`/admin/promotions/${id}`, { method: "DELETE" });
                showGlobalAlert(`Đã xóa mã ${item.code}.`, "success");
                await loadPromotions();
            } catch (err) {
                showGlobalAlert(err.detail || err.message || "Không thể xóa mã.", "error");
            }
        }
    });

    document.getElementById("btn-open-create").addEventListener("click", openCreateModal);
    document.getElementById("btn-close-modal").addEventListener("click", closeModal);
    document.getElementById("btn-search").addEventListener("click", loadPromotions);
    document.getElementById("filter-status").addEventListener("change", loadPromotions);
    document.getElementById("filter-q").addEventListener("keydown", (e) => {
        if (e.key === "Enter") loadPromotions();
    });
    document.getElementById("f-discountType").addEventListener("change", updateDiscountFieldsUI);

    (async function init() {
        const ok = await ensureAdminSession();
        if (ok) {
            await loadPromotions();
        }
    })();
})();