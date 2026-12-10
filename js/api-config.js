// Sắp Tết: Local mặc định khi mở từ localhost/127.0.0.1; chuyển sang Render bằng ?backend=render
(function () {
    const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
    let useLocal = isLocal;
    if (isLocal) {
        try {
            const mode = new URLSearchParams(location.search).get("backend");
            if (mode === "local" || mode === "render") sessionStorage.setItem("sapTetBackendMode", mode);
            const saved = sessionStorage.getItem("sapTetBackendMode");
            if (saved === "render") useLocal = false;
        } catch (_) {}
    }
    window.API_CONFIG = Object.freeze({
        BASE_URL: useLocal ? "http://" + location.hostname + ":8080/api" : "https://saptet-api.onrender.com/api"
    });
})();