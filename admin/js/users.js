(function () {
    let currentAdminId = null;

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function formatDate(dateStr) {
        if (!dateStr) return "-";
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleString("vi-VN");
    }

    function formatMoney(amount) {
        return Number(amount || 0).toLocaleString("vi-VN") + " đ";
    }

    function showAlert(message, type = "error") {
        const el = document.getElementById("global-alert");
        if (!el) return;
        if (!message) {
            el.className = "alert";
            el.textContent = "";
            return;
        }
        el.className = `alert show ${type === "success" ? "alert-success" : "alert-error"}`;
        el.textContent = message;
    }

    // 1. Kiểm tra quyền Quản trị viên ngay khi mở trang
    async function ensureAdminAccess() {
        try {
            const me = await window.apiRequest("/auth/me");
            const user = me?.user || me;
            currentAdminId = Number(user?.user_id ?? user?.userId ?? user?.id ?? 0);

            // Gọi thử API admin/users để Backend xác thực quyền Quản trị viên
            await window.apiRequest("/admin/users?limit=1");
            return true;
        } catch (err) {
            if (err.status === 401) {
                alert("Vui lòng đăng nhập bằng tài khoản Quản trị viên.");
                window.location.href = "../login.html?backend=local";
            } else {
                alert(err.detail || err.message || "Bạn không có quyền truy cập trang Quản trị viên (403).");
                window.location.href = "../index.html";
            }
            return false;
        }
    }

    // 2. Tải danh sách người dùng theo bộ lọc
    async function loadUsers() {
        const tbody = document.getElementById("users-tbody");
        tbody.innerHTML = `<tr><td colspan="8">Đang tải danh sách...</td></tr>`;

        const q = document.getElementById("filter-q").value.trim();
        const role = document.getElementById("filter-role").value;
        const status = document.getElementById("filter-status").value;

        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (role && role !== "all") params.set("role", role);
        if (status && status !== "all") params.set("status", status);

        try {
            const queryString = params.toString();
            const res = await window.apiRequest(`/admin/users${queryString ? `?${queryString}` : ""}`);
            const items = res?.items || [];

            if (items.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8">Không tìm thấy người dùng nào phù hợp.</td></tr>`;
                return;
            }

            tbody.innerHTML = items.map((u) => {
                const isActive = Boolean(u.is_active);
                const isAdmin = u.role === "Quản trị viên";
                const isSelf = Number(u.user_id) === currentAdminId;

                const roleBadge = isAdmin
                    ? `<span class="badge badge-admin">Quản trị viên</span>`
                    : `<span class="badge badge-customer">Khách hàng</span>`;

                const statusBadge = isActive
                    ? `<span class="badge badge-active">Hoạt động</span>`
                    : `<span class="badge badge-locked">Đã khóa</span>`;

                let lockActionBtn = "";
                if (isSelf) {
                    lockActionBtn = `<button class="btn btn-secondary btn-sm" disabled title="Không thể tự khóa tài khoản của chính mình">Tài khoản của bạn</button>`;
                } else if (isActive) {
                    lockActionBtn = `<button class="btn btn-warning btn-sm" data-action="lock" data-id="${u.user_id}" data-name="${escapeHtml(u.full_name)}">Khóa</button>`;
                } else {
                    lockActionBtn = `<button class="btn btn-success btn-sm" data-action="unlock" data-id="${u.user_id}" data-name="${escapeHtml(u.full_name)}">Mở khóa</button>`;
                }

                return `
                    <tr>
                        <td><strong>#${u.user_id}</strong></td>
                        <td>${escapeHtml(u.full_name)}</td>
                        <td>${escapeHtml(u.email)}</td>
                        <td>${escapeHtml(u.phone || "-")}</td>
                        <td>${roleBadge}</td>
                        <td>${statusBadge}</td>
                        <td>${formatDate(u.created_at)}</td>
                        <td class="actions">
                            <button class="btn btn-secondary btn-sm" data-action="detail" data-id="${u.user_id}">Chi tiết</button>
                            ${lockActionBtn}
                        </td>
                    </tr>
                `;
            }).join("");
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="8">Lỗi tải dữ liệu: ${escapeHtml(err.detail || err.message)}</td></tr>`;
        }
    }

    // 3. Xem chi tiết 1 người dùng
    async function openDetailModal(userId) {
        const modal = document.getElementById("user-detail-modal");
        const body = document.getElementById("user-detail-body");
        body.innerHTML = "Đang tải thông tin chi tiết...";
        modal.classList.add("open");

        try {
            const u = await window.apiRequest(`/admin/users/${userId}`);
            const isActive = Boolean(u.is_active);
            body.innerHTML = `
                <div class="detail-row"><span>ID người dùng:</span><span><strong>#${u.user_id}</strong></span></div>
                <div class="detail-row"><span>Họ và tên:</span><span><strong>${escapeHtml(u.full_name)}</strong></span></div>
                <div class="detail-row"><span>Email:</span><span>${escapeHtml(u.email)}</span></div>
                <div class="detail-row"><span>Số điện thoại:</span><span>${escapeHtml(u.phone || "Chưa cập nhật")}</span></div>
                <div class="detail-row"><span>Địa chỉ:</span><span>${escapeHtml(u.address || "Chưa cập nhật")}</span></div>
                <div class="detail-row"><span>Vai trò:</span><span><strong>${escapeHtml(u.role)}</strong></span></div>
                <div class="detail-row"><span>Trạng thái tài khoản:</span><span>${isActive ? '<span class="badge badge-active">Đang hoạt động</span>' : '<span class="badge badge-locked">Đã khóa</span>'}</span></div>
                <div class="detail-row"><span>Ngày đăng ký:</span><span>${formatDate(u.created_at)}</span></div>
                <div class="detail-row"><span>Tổng số đơn hàng:</span><span><strong>${u.stats?.total_orders ?? 0} đơn</strong></span></div>
                <div class="detail-row"><span>Tổng chi tiêu (không tính đơn hủy):</span><span><strong>${formatMoney(u.stats?.total_spent ?? 0)}</strong></span></div>
            `;
        } catch (err) {
            body.innerHTML = `<p style="color:#dc2626;">Không thể tải chi tiết: ${escapeHtml(err.detail || err.message)}</p>`;
        }
    }

    // 4. Xử lý các nút Chi tiết / Khóa / Mở khóa trên bảng
    async function handleTableClick(event) {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;

        const action = btn.dataset.action;
        const userId = btn.dataset.id;
        const userName = btn.dataset.name || `#${userId}`;

        if (action === "detail") {
            await openDetailModal(userId);
            return;
        }

        if (action === "lock" || action === "unlock") {
            const nextActive = action === "unlock";
            const confirmMsg = nextActive
                ? `Xác nhận MỞ KHÓA tài khoản "${userName}"?`
                : `Xác nhận KHÓA tài khoản "${userName}"? Người dùng sẽ bị đăng xuất ngay lập tức và không thể đăng nhập lại.`;

            if (!confirm(confirmMsg)) return;

            try {
                await window.apiRequest(`/admin/users/${userId}/status`, {
                    method: "PATCH",
                    body: { isActive: nextActive }
                });
                showAlert(
                    nextActive
                        ? `Đã mở khóa tài khoản "${userName}" thành công.`
                        : `Đã khóa tài khoản "${userName}" và thu hồi phiên đăng nhập.`,
                    "success"
                );
                await loadUsers();
            } catch (err) {
                showAlert(err.detail || err.message || "Thao tác thất bại.", "error");
            }
        }
    }

    // Khởi tạo sự kiện
    document.addEventListener("DOMContentLoaded", async () => {
        const ok = await ensureAdminAccess();
        if (!ok) return;

        await loadUsers();

        document.getElementById("btn-search").addEventListener("click", loadUsers);
        document.getElementById("filter-role").addEventListener("change", loadUsers);
        document.getElementById("filter-status").addEventListener("change", loadUsers);
        document.getElementById("filter-q").addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                loadUsers();
            }
        });

        document.getElementById("btn-reset").addEventListener("click", () => {
            document.getElementById("filter-q").value = "";
            document.getElementById("filter-role").value = "all";
            document.getElementById("filter-status").value = "all";
            showAlert("");
            loadUsers();
        });

        document.getElementById("users-tbody").addEventListener("click", handleTableClick);
        document.getElementById("btn-close-detail").addEventListener("click", () => {
            document.getElementById("user-detail-modal").classList.remove("open");
        });
    });
})();