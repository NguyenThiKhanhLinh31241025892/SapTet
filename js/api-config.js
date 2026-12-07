// Cấu hình API dùng chung - Sắp Tết

(function () {

    // Đổi thành true khi cần test Backend local
    const USE_LOCAL_BACKEND = false;

    const isLocal = [
        "localhost",
        "127.0.0.1"
    ].includes(window.location.hostname);

    const LOCAL_API =
        "http://127.0.0.1:8080/api";

    const RENDER_API =
        "https://saptet-api.onrender.com/api";

    window.API_CONFIG = Object.freeze({
        BASE_URL: isLocal && USE_LOCAL_BACKEND
            ? LOCAL_API
            : RENDER_API
    });

})();