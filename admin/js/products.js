(function () {
    let currentType = "item";
    let allItemOptions = []; // Lưu danh sách món lẻ để chọn cho Combo
    let categoriesList = [];

    const TYPE_LABELS = {
        item: "món lẻ",
        card: "thiệp",
        combo: "combo",
        box: "vỏ hộp"
    };

    function formatMoney(amount) {
        return Number(amount || 0).toLocaleString("vi-VN") + " đ";
    }

    function showAlert(elId, message, type = "error") {
        const el = document.getElementById(elId);
        if (!el) return;
        if (!message) {
            el.className = "alert";
            el.textContent = "";
            return;
        }
        el.className = `alert show ${type === "success" ? "alert-success" : "alert-error"}`;
        el.textContent = message;
    }

    function clearFieldErrors() {
        document.querySelectorAll(".field-error").forEach((el) => {
            el.textContent = "";
        });
    }

    function renderFieldErrors(fields) {
        clearFieldErrors();
        if (!fields) return;
        Object.entries(fields).forEach(([key, msg]) => {
            const target = document.querySelector(`.field-error[data-err="${key}"]`);
            if (target) target.textContent = msg;
        });
    }

    // 1. Kiểm tra quyền Quản trị viên ngay khi vào trang
    async function ensureAdminAccess() {
        try {
            const me = await window.apiRequest("/auth/me");
            // Thử gọi trực tiếp API admin để Backend tự xác thực chuẩn nhất
            await window.apiRequest("/admin/products?type=item&limit=1");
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

    // 2. Tải danh sách danh mục (nếu nhóm đã có API /admin/categories thì dùng, không thì trích từ sản phẩm)
    async function loadCategoriesAndItems() {
        try {
            const res = await window.apiRequest("/admin/categories");
            categoriesList = (res?.items || res || [])
                .map((c) => c.name)
                .filter((name) => name && name !== "Thiệp");
        } catch {
            // Dự phòng lấy danh mục đang có từ danh sách món lẻ
            const sample = await window.apiRequest("/admin/products?type=item&status=all&limit=100");
            const set = new Set((sample?.items || []).map((i) => i.category).filter(Boolean));
            set.delete("Thiệp");
            categoriesList = Array.from(set);
        }

        // Đổ vào dropdown lọc & dropdown form
        const filterCat = document.getElementById("filter-category");
        const formCat = document.getElementById("f-category");
        filterCat.innerHTML = `<option value="">Tất cả danh mục</option>` +
            categoriesList.map((c) => `<option value="${c}">${c}</option>`).join("");
        formCat.innerHTML = categoriesList.map((c) => `<option value="${c}">${c}</option>`).join("");

        // Tải danh sách món lẻ làm nguồn chọn thành phần Combo
        const itemsRes = await window.apiRequest("/admin/products?type=item&status=all&limit=100");
        allItemOptions = itemsRes?.items || [];
    }

    // 3. Tải danh sách sản phẩm theo tab hiện tại
    async function loadProducts() {
        const tbody = document.getElementById("products-tbody");
        tbody.innerHTML = `<tr><td colspan="7">Đang tải...</td></tr>`;

        const q = document.getElementById("filter-q").value.trim();
        const status = document.getElementById("filter-status").value;
        const category = currentType === "box" || currentType === "card"
            ? ""
            : document.getElementById("filter-category").value;

        document.getElementById("filter-category").style.display =
            (currentType === "box" || currentType === "card") ? "none" : "inline-block";
        document.getElementById("col-extra-header").textContent =
            currentType === "box" ? "Kích thước / Chủ đề" : "Danh mục";

        const params = new URLSearchParams({
            type: currentType,
            status,
            page: "1",
            limit: "100"
        });
        if (q) params.set("q", q);
        if (category) params.set("category", category);

        try {
            const data = await window.apiRequest(`/admin/products?${params.toString()}`);
            const items = data?.items || [];

            if (items.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7">Chưa có ${TYPE_LABELS[currentType]} nào phù hợp.</td></tr>`;
                return;
            }

            tbody.innerHTML = items.map((item) => {
                const extraCol = currentType === "box"
                    ? `${item.size || "-"} / ${item.theme || "-"}`
                    : (item.category || "-");
                const statusBadge = item.isActive
                    ? `<span class="badge badge-active">Đang bán</span>`
                    : `<span class="badge badge-hidden">Đã ẩn</span>`;
                const toggleBtn = item.isActive
                    ? `<button class="btn btn-warning btn-sm" data-action="hide" data-code="${item.code}">Ẩn</button>`
                    : `<button class="btn btn-success btn-sm" data-action="show" data-code="${item.code}">Mở bán</button>`;

                return `
                    <tr>
                        <td><strong>${item.code}</strong></td>
                        <td>${item.name}</td>
                        <td>${extraCol}</td>
                        <td>${formatMoney(item.price)}</td>
                        <td>${item.stock}</td>
                        <td>${statusBadge}</td>
                        <td class="actions">
                            <button class="btn btn-secondary btn-sm" data-action="edit" data-code="${item.code}">Sửa</button>
                            ${toggleBtn}
                            <button class="btn btn-danger btn-sm" data-action="delete" data-code="${item.code}">Xóa</button>
                        </td>
                    </tr>
                `;
            }).join("");
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="7">Lỗi tải dữ liệu: ${err.detail || err.message}</td></tr>`;
        }
    }

    // 4. Quản lý dòng thành phần Combo trong Modal
    function addComponentRow(productCode = "", quantity = 1) {
        const container = document.getElementById("combo-components-list");
        const row = document.createElement("div");
        row.className = "combo-row";

        const optionsHtml = allItemOptions.map((item) =>
            `<option value="${item.code}" ${item.code === productCode ? "selected" : ""}>
                ${item.code} - ${item.name} (${formatMoney(item.price)})
            </option>`
        ).join("");

        row.innerHTML = `
            <select class="comp-code">${optionsHtml}</select>
            <input type="number" class="comp-qty" min="1" max="20" value="${quantity}" />
            <button type="button" class="btn btn-danger btn-sm btn-remove-comp">X</button>
        `;
        row.querySelector(".btn-remove-comp").addEventListener("click", () => row.remove());
        container.appendChild(row);
    }

    function configureModalFields(type, isEdit) {
        const isBox = type === "box";
        const isCard = type === "card";
        const isCombo = type === "combo";

        document.getElementById("group-food-fields").style.display = isBox ? "none" : "block";
        document.getElementById("group-box-fields").style.display = isBox ? "block" : "none";
        document.getElementById("wrap-category").style.display = isCard ? "none" : "block";
        document.getElementById("wrap-discount").style.display = isCombo ? "block" : "none";
        document.getElementById("group-combo-components").style.display = isCombo ? "block" : "none";
        document.getElementById("f-code").disabled = isEdit;
    }

    function openCreateModal() {
        clearFieldErrors();
        showAlert("modal-alert", "");
        document.getElementById("product-form").reset();
        document.getElementById("f-mode").value = "create";
        document.getElementById("f-original-code").value = "";
        document.getElementById("f-isActive").checked = true;
        document.getElementById("modal-title").textContent = `Thêm ${TYPE_LABELS[currentType]} mới`;
        document.getElementById("combo-components-list").innerHTML = "";

        configureModalFields(currentType, false);
        if (currentType === "combo") {
            addComponentRow();
        }
        document.getElementById("product-modal").classList.add("open");
    }

    async function openEditModal(code) {
        clearFieldErrors();
        showAlert("modal-alert", "");
        try {
            const product = await window.apiRequest(`/admin/products/${code}`);
            document.getElementById("f-mode").value = "edit";
            document.getElementById("f-original-code").value = product.code;
            document.getElementById("modal-title").textContent = `Cập nhật ${product.code} - ${product.name}`;

            configureModalFields(product.type, true);

            document.getElementById("f-code").value = product.code || "";
            document.getElementById("f-name").value = product.name || "";
            document.getElementById("f-price").value = product.price ?? 0;
            document.getElementById("f-stock").value = product.stock ?? 0;
            document.getElementById("f-imageUrl").value = product.imageUrl || "";
            document.getElementById("f-description").value = product.description || "";
            document.getElementById("f-isActive").checked = Boolean(product.isActive);

            if (product.type === "box") {
                document.getElementById("f-size").value = product.size || "";
                document.getElementById("f-theme").value = product.theme || "";
            } else {
                if (product.type !== "card") {
                    document.getElementById("f-category").value = product.category || "";
                }
                document.getElementById("f-shelfLifeDays").value = product.shelfLifeDays ?? "";
                document.getElementById("f-taste").value = product.taste || "";
                document.getElementById("f-recipient").value = product.recipient || "";
                document.getElementById("f-isVegetarian").value =
                    product.isVegetarian === null || product.isVegetarian === undefined
                        ? ""
                        : String(product.isVegetarian);
            }

            if (product.type === "combo") {
                document.getElementById("f-discountPercent").value = product.discountPercent ?? "";
                const compList = document.getElementById("combo-components-list");
                compList.innerHTML = "";
                (product.components || []).forEach((c) => addComponentRow(c.productCode, c.quantity));
            }

            document.getElementById("product-modal").classList.add("open");
        } catch (err) {
            showAlert("global-alert", err.detail || err.message, "error");
        }
    }

    function closeModal() {
        document.getElementById("product-modal").classList.remove("open");
    }

    // 5. Lưu Thêm mới hoặc Cập nhật
    async function handleFormSubmit(event) {
        event.preventDefault();
        clearFieldErrors();
        showAlert("modal-alert", "");

        const mode = document.getElementById("f-mode").value;
        const originalCode = document.getElementById("f-original-code").value;

        const payload = {
            type: currentType,
            name: document.getElementById("f-name").value.trim(),
            price: Number(document.getElementById("f-price").value),
            stock: Number(document.getElementById("f-stock").value),
            imageUrl: document.getElementById("f-imageUrl").value.trim() || null,
            description: document.getElementById("f-description").value.trim() || null,
            isActive: document.getElementById("f-isActive").checked
        };

        if (mode === "create") {
            const rawCode = document.getElementById("f-code").value.trim();
            if (rawCode) payload.code = rawCode;
        }

        if (currentType === "box") {
            payload.size = document.getElementById("f-size").value.trim() || null;
            payload.theme = document.getElementById("f-theme").value.trim() || null;
        } else {
            if (currentType !== "card") {
                payload.category = document.getElementById("f-category").value;
            }
            const shelf = document.getElementById("f-shelfLifeDays").value;
            payload.shelfLifeDays = shelf ? Number(shelf) : null;
            payload.taste = document.getElementById("f-taste").value.trim() || null;
            payload.recipient = document.getElementById("f-recipient").value.trim() || null;
            const veg = document.getElementById("f-isVegetarian").value;
            payload.isVegetarian = veg === "" ? null : veg === "true";
        }

        if (currentType === "combo") {
            const disc = document.getElementById("f-discountPercent").value;
            payload.discountPercent = disc !== "" ? Number(disc) : null;
            payload.components = Array.from(document.querySelectorAll("#combo-components-list .combo-row")).map((row) => ({
                productCode: row.querySelector(".comp-code").value,
                quantity: Number(row.querySelector(".comp-qty").value)
            }));
        }

        try {
            if (mode === "create") {
                const created = await window.apiRequest("/admin/products", {
                    method: "POST",
                    body: payload
                });
                showAlert("global-alert", `Đã thêm mới ${created.code} - ${created.name}.`, "success");
            } else {
                const updated = await window.apiRequest(`/admin/products/${originalCode}`, {
                    method: "PUT",
                    body: payload
                });
                showAlert("global-alert", `Đã cập nhật ${updated.code} - ${updated.name}.`, "success");
            }
            closeModal();
            await loadCategoriesAndItems();
            await loadProducts();
        } catch (err) {
            renderFieldErrors(err.fields);
            showAlert("modal-alert", err.detail || err.message, "error");
        }
    }

    // 6. Xử lý nút Sửa / Ẩn / Mở bán / Xóa trên bảng
    async function handleTableClick(event) {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;
        const action = btn.dataset.action;
        const code = btn.dataset.code;

        if (action === "edit") {
            await openEditModal(code);
            return;
        }

        if (action === "hide" || action === "show") {
            const nextActive = action === "show";
            try {
                await window.apiRequest(`/admin/products/${code}/status`, {
                    method: "PATCH",
                    body: { isActive: nextActive }
                });
                showAlert(
                    "global-alert",
                    nextActive
                        ? `Đã mở bán lại ${code}.`
                        : `Đã ẩn (ngừng bán) ${code}. Dữ liệu đơn hàng cũ vẫn được bảo toàn.`,
                    "success"
                );
                await loadProducts();
            } catch (err) {
                showAlert("global-alert", err.detail || err.message, "error");
            }
            return;
        }

        if (action === "delete") {
            if (!confirm(`Xóa vĩnh viễn ${code}? (Nếu đã có đơn hàng, giỏ hàng hoặc đánh giá, hệ thống sẽ tự chặn và yêu cầu dùng chức năng Ẩn).`)) {
                return;
            }
            try {
                await window.apiRequest(`/admin/products/${code}`, { method: "DELETE" });
                showAlert("global-alert", `Đã xóa vĩnh viễn ${code}.`, "success");
                await loadProducts();
            } catch (err) {
                showAlert("global-alert", err.detail || err.message, "error");
            }
        }
    }

    // Khởi tạo trang
    document.addEventListener("DOMContentLoaded", async () => {
        const ok = await ensureAdminAccess();
        if (!ok) return;

        await loadCategoriesAndItems();
        await loadProducts();

        document.getElementById("type-tabs").addEventListener("click", (e) => {
            const tab = e.target.closest(".tab-btn");
            if (!tab) return;
            document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
            tab.classList.add("active");
            currentType = tab.dataset.type;
            loadProducts();
        });

        document.getElementById("btn-search").addEventListener("click", loadProducts);
        document.getElementById("filter-status").addEventListener("change", loadProducts);
        document.getElementById("filter-category").addEventListener("change", loadProducts);
        document.getElementById("btn-open-create").addEventListener("click", openCreateModal);
        document.getElementById("btn-close-modal").addEventListener("click", closeModal);
        document.getElementById("btn-add-component").addEventListener("click", () => addComponentRow());
        document.getElementById("product-form").addEventListener("submit", handleFormSubmit);
        document.getElementById("products-tbody").addEventListener("click", handleTableClick);
    });
})();