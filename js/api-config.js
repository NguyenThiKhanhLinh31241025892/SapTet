// Sắp Tết: Render mặc định; chọn local riêng cho tab đang phát triển.
(function () {
    const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
    let useLocal = false;
    if (isLocal) {
        try {
            const mode = new URLSearchParams(location.search).get("backend");
            if (mode === "local" || mode === "render") sessionStorage.setItem("sapTetBackendMode", mode);
            useLocal = sessionStorage.getItem("sapTetBackendMode") === "local";
        } catch (_) {}
    }
    window.API_CONFIG = Object.freeze({
        BASE_URL: useLocal ? "http://" + location.hostname + ":8080/api" : "https://saptet-api.onrender.com/api"
    });
})();
