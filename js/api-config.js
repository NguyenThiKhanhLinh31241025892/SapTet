// Cấu hình API dùng chung - Sắp Tết

(function () {
    const isLocal = [
        "localhost",
        "127.0.0.1"
    ].includes(window.location.hostname);

    window.API_CONFIG = Object.freeze({
        BASE_URL: isLocal
            ? "http://127.0.0.1:3001/api"
            : "/api"
    });
})();