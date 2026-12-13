(() => {
    "use strict";

    // 1. Ánh xạ mã sản phẩm với mô hình 3D
    
const PRODUCT_MODELS = {
    "CB-001": {
        src: "assets/3d/boxes/box-1.glb",
        poster: "images/combo-khoi-xuan.webp"
    },

    "CB-002": {
        src: "assets/3d/boxes/box-2.glb",
        poster: "images/combo-an-khang.png"
    },

    "CB-003": {
        src: "assets/3d/boxes/box-3.glb",
        poster: "images/combo-thinh-vuong.webp"
    },

    "CB-004": {
        src: "assets/3d/boxes/box-4.glb",
        poster: "images/combo-tra-xuan.webp"
    },

    "CB-005": {
        src: "assets/3d/boxes/box-5.glb",
        poster: "images/combo-[ten-san-pham-5].png"
    },

    "CB-006": {
        src: "assets/3d/boxes/box-6.glb",
        poster: "images/combo-[ten-san-pham-6].png"
    }
};


    // 2. Cấu hình Model Viewer
    const MODEL_VIEWER_URL =
        "https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js";

    const DEFAULT_ORBIT = "0deg 45deg 105%";

    // 3. Lấy các thành phần HTML
    const productCode =
        document.getElementById("detail-id");

    const imageFrame =
        document.getElementById("detail-image-frame");

    const panel =
        document.getElementById("product-3d-panel");

    const container =
        document.getElementById("product-3d-container");

    const controls =
        document.getElementById("product-3d-controls");

    const toggleButton =
        document.getElementById("product-3d-toggle");

    const resetButton =
        document.getElementById("product-3d-reset");

    const status =
        document.getElementById("product-3d-status");

    if (
        !productCode || !imageFrame || !panel ||
        !container || !controls || !toggleButton ||
        !resetButton || !status
    ) {
        console.warn("3D Viewer: Thiếu thành phần HTML.");
        return;
    }

    // 4. Quản lý trạng thái
    let viewer = null;
    let currentModel = null;
    let currentCode = null;
    let is3DMode = false;
    let libraryPromise = null;
    let requestId = 0;

    // 5. Dynamic Import
    // Chỉ tải thư viện khi khách nhấn Xem 3D
    async function loadModelViewer() {

        if (customElements.get("model-viewer")) {
            return;
        }

        if (!libraryPromise) {
            libraryPromise = import(MODEL_VIEWER_URL)
                .catch(error => {
                    libraryPromise = null;
                    throw error;
                });
        }

        await libraryPromise;

        await customElements.whenDefined(
            "model-viewer"
        );
    }

    // 6. Quay lại chế độ ảnh 2D
    function show2D() {

        requestId++;

        panel.hidden = true;
        imageFrame.hidden = false;

        is3DMode = false;

        toggleButton.disabled = false;
        toggleButton.textContent = "Xem mô hình 3D";

        toggleButton.setAttribute(
            "aria-expanded", "false"
        );

        status.textContent = "";
    }

    // 7. Khởi tạo mô hình 3D
    function createViewer(model) {

        const element =
            document.createElement("model-viewer");

        element.setAttribute(
            "alt",
            "Mô hình 3D hộp quà Sắp Tết"
        );

        element.setAttribute("poster", model.poster);

        // Điều khiển camera
        element.setAttribute("camera-controls", "");
        element.setAttribute("touch-action", "none");
        element.setAttribute("disable-pan", "");

        // Lazy Loading
        element.setAttribute("loading", "lazy");
        element.setAttribute("reveal", "auto");

        // Góc nhìn ban đầu
        element.setAttribute(
            "camera-orbit", DEFAULT_ORBIT
        );

        // Cho phép xem mặt trên và mặt dưới
        element.setAttribute(
            "min-camera-orbit", "auto 0deg auto"
        );

        element.setAttribute(
            "max-camera-orbit", "auto 180deg auto"
        );

        // Điều chỉnh hiển thị
        element.setAttribute("shadow-intensity", "0");
        element.setAttribute("exposure", "1");

        element.setAttribute(
            "interaction-prompt", "none"
        );

        // Sự kiện tải thành công
        element.addEventListener("load", () => {

            if (viewer !== element) return;

            status.textContent = "";
            resetButton.disabled = false;

            console.log(
                "[3D] Model loaded:",
                model.src
            );
        });

        // Sự kiện tải thất bại
        element.addEventListener("error", error => {

            if (viewer !== element) return;

            console.error("[3D] Model error:", error);

            element.remove();
            viewer = null;

            show2D();

            status.textContent =
                "Không thể tải mô hình 3D. Vui lòng thử lại.";
        });

        resetButton.disabled = true;

        return element;
    }

    // 8. Hiển thị chế độ 3D
    async function show3D() {

        if (!currentModel) return;

        const activeRequest = ++requestId;

        toggleButton.disabled = true;

        status.textContent =
            "Đang tải mô hình 3D...";

        try {

            // Chỉ tải thư viện khi cần
            await loadModelViewer();

            if (activeRequest !== requestId) return;

            imageFrame.hidden = true;
            panel.hidden = false;

            is3DMode = true;

            toggleButton.textContent =
                "Quay lại ảnh 2D";

            toggleButton.setAttribute(
                "aria-expanded", "true"
            );

            // Chỉ tạo và tải một mô hình
            if (!viewer) {

                viewer = createViewer(currentModel);

                viewer.setAttribute(
                    "src", currentModel.src
                );

                container.replaceChildren(viewer);

            } else if (viewer.loaded) {

                status.textContent = "";
            }

        } catch (error) {

            if (activeRequest !== requestId) return;

            console.error(
                "[3D] Viewer error:", error
            );

            show2D();

            status.textContent =
                "Không tải được trình xem 3D.";

        } finally {

            if (activeRequest === requestId) {
                toggleButton.disabled = false;
            }
        }
    }

    // 9. Nút chuyển đổi 2D và 3D
    toggleButton.addEventListener("click", () => {

        if (is3DMode) {
            show2D();
        } else {
            show3D();
        }
    });

    // 10. Đặt lại góc nhìn
    resetButton.addEventListener("click", () => {

        if (!viewer || !viewer.loaded) return;

        viewer.cameraOrbit = DEFAULT_ORBIT;
        viewer.fieldOfView = "auto";

        viewer.jumpCameraToGoal();
    });

    // 11. Xác định sản phẩm đang hiển thị
    function initializeProduct() {

        const code = productCode.textContent
            .trim()
            .toUpperCase();

        if (code === currentCode) return;

        currentCode = code;

        show2D();

        if (viewer) {
            viewer.remove();
            viewer = null;
        }

        currentModel =
            Object.hasOwn(PRODUCT_MODELS, code)
                ? PRODUCT_MODELS[code]
                : null;

        // Chỉ hiện nút nếu sản phẩm có GLB
        controls.hidden = !currentModel;

        if (currentModel) {

            console.log(
                "[3D] Product supported:", code
            );
        }
    }

    // 12. Theo dõi dữ liệu sản phẩm từ API
    const observer = new MutationObserver(
        initializeProduct
    );

    observer.observe(productCode, {
        childList: true,
        characterData: true,
        subtree: true
    });

    initializeProduct();

})();
