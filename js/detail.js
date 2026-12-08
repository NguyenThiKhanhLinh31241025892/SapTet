// BƯỚC 4 - Hiển thị chi tiết combo hộp quà Tết phối sẵn từ Backend API.
// Nguồn dữ liệu: GET /api/products/:code (qua window.apiRequest)
"use strict";

(function () {
  const params = new URLSearchParams(window.location.search);
  const productId = params.get("id");

  const detailView = document.querySelector("#detail-view");
  const notFoundView = document.querySelector("#detail-not-found");
  const errorMessage = document.querySelector("#detail-error-message");
  const breadcrumbName = document.querySelector("#detail-breadcrumb-name");
  const imageElement = document.querySelector("#detail-image");
  const idElement = document.querySelector("#detail-id");
  const nameElement = document.querySelector("#detail-name");
  const categoryElement = document.querySelector("#detail-category");
  const priceElement = document.querySelector("#detail-price");
  const descriptionElement = document.querySelector("#detail-description");
  const addButton = document.querySelector("#detail-add-button");
  const statusElement = document.querySelector("#detail-status");

  function formatVND(price) {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0
    }).format(price);
  }

  function resolveImageURL(rawUrl) {
    if (!rawUrl) return "images/logo-sap-tet.png";
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return rawUrl.replace(/^\/+/, "");
  }

  function showNotFound(message) {
    if (detailView) detailView.hidden = true;
    if (notFoundView) notFoundView.hidden = false;
    if (errorMessage) errorMessage.textContent = message;
    document.title = "Không tìm thấy hộp quà | Sắp Tết";
  }

  function showStatus(message, type) {
    if (!statusElement) return;
    statusElement.textContent = message;
    statusElement.dataset.state = type || "info";
  }

  async function loadDetailFromAPI() {
    if (!productId) {
      showNotFound("Đường dẫn chưa có mã combo. Vui lòng chọn một hộp quà từ trang danh sách.");
      return;
    }

    if (typeof window.apiRequest !== "function") {
      showNotFound("Chưa nạp được cấu hình kết nối API (api-client.js).");
      return;
    }

    try {
      const data = await window.apiRequest(`/products/${encodeURIComponent(productId)}`);
      const product = data?.product || data;

      if (!product) {
        showNotFound(`Không tìm thấy sản phẩm có mã "${productId}".`);
        return;
      }

      const code = String(product.code || product.id || productId);

      imageElement.src = resolveImageURL(product.imageUrl || product.image);
      imageElement.alt = product.name;
      idElement.textContent = code;
      nameElement.textContent = product.name;
      categoryElement.textContent = product.category || "Hộp quà Tết phối sẵn";
      priceElement.textContent = formatVND(Number(product.price || 0));
      descriptionElement.textContent = product.description || "";
      breadcrumbName.textContent = product.name;

      document.title = `${product.name} | Sắp Tết`;
      const metaDescription = document.querySelector('meta[name="description"]');
      if (metaDescription) {
        metaDescription.setAttribute("content", `${product.name} - ${product.description || ""}`);
      }

      detailView.hidden = false;
      if (window.SapTetRecentlyViewed) {
        window.SapTetRecentlyViewed.record({
          id: code,
          name: product.name,
          price: product.price,
          image: product.imageUrl || product.image,
          category: product.category || "Hộp quà Tết"
        });
      }
      if (window.SapTetUI && typeof window.SapTetUI.reveal === "function") {
        window.SapTetUI.reveal(detailView);
      }

      addButton.addEventListener("click", function () {
        if (typeof addToCart !== "function") {
          showStatus(
            "Nút đã sẵn sàng kết nối. Chức năng giỏ hàng chưa được tích hợp trong project hiện tại.",
            "warning"
          );
          return;
        }

        try {
          const added = addToCart(code);
          if (added) {
            if (window.SapTetUI && typeof window.SapTetUI.toast === "function") {
              window.SapTetUI.toast({ message: `Đã thêm ${product.name} vào giỏ hàng.`, type: "success" });
              showStatus("", "success");
            } else {
              showStatus(`Đã thêm ${product.name} vào giỏ hàng. Nhấn biểu tượng giỏ hàng trên thanh điều hướng để xem.`, "success");
            }
          } else if (window.SapTetUI && typeof window.SapTetUI.toast === "function") {
            showStatus("", "error");
            window.SapTetUI.toast({ message: "Không thể thêm combo vào giỏ hàng. Vui lòng thử lại.", type: "error" });
          } else {
            showStatus("Không thể thêm combo vào giỏ hàng. Vui lòng thử lại.", "error");
          }
        } catch (error) {
          showStatus("Chưa thể thêm hộp quà vào giỏ. Vui lòng thử lại.", "error");
          console.error("Lỗi khi gọi addToCart:", error);
        }
      });
    } catch (error) {
      console.error("Lỗi khi gọi API chi tiết sản phẩm:", error);
      showNotFound(error.message || `Không tìm thấy sản phẩm có mã "${productId}".`);
    }
  }

  loadDetailFromAPI();
})();