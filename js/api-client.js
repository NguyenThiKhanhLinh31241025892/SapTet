// API Client dùng chung - Sắp Tết

(function () {
    let csrfToken = null;

    async function apiRequest(endpoint, options = {}) {
        const method = (options.method || "GET")
            .toUpperCase();

        if (
            typeof endpoint !== "string" ||
            !endpoint.startsWith("/") ||
            endpoint.startsWith("//")
        ) {
            throw new Error("Invalid API endpoint");
        }

        // Tránh lặp /api/api trong URL
        const route = endpoint.startsWith("/api/")
            ? endpoint.slice(4)
            : endpoint;

        const url = window.API_CONFIG.BASE_URL + route;

        const headers = {
            Accept: "application/json"
        };

        if (typeof options.orderToken === "string" && /^[a-f0-9]{64}$/i.test(options.orderToken)) {
            headers["X-Order-Token"] = options.orderToken;
        }

        const changesData = ![
            "GET", "HEAD", "OPTIONS"
        ].includes(method);

        if (changesData && csrfToken) {
            headers["X-CSRF-Token"] = csrfToken;
        }

        const config = {
            method,
            headers,
            credentials: "include",
            cache: "no-store"
        };

        if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            config.body = JSON.stringify(options.body);
        }

        let response;


        try {
            response = await fetch(url, config);

        } catch (cause) {

            // Ghi lại thông tin phục vụ debug
            console.error("[SAP TET API] Network Error", {
                requestURL: url,
                frontendOrigin: window.location.origin,
                errorMessage: cause?.message || String(cause),
                suggestion:
                    "Kiểm tra API URL, CORS và trạng thái Backend Render."
            });

            const error = new Error(
                "Không thể kết nối đến máy chủ. " +
                "Vui lòng kiểm tra kết nối API hoặc thử lại sau."
            );

            error.code = "NETWORK_ERROR";
            error.cause = cause;
            error.requestUrl = url;

            throw error;
        }


        const result = await response.json()
            .catch(() => null);

        if (!response.ok || !result || !result.success) {
            const error = new Error(
                result?.message ||
                "Yêu cầu không thành công."
            );

            error.status = response.status;
            error.code =
                result?.error?.code || "API_ERROR";
            // Trong api-client.js (ngay dưới dòng error.code = result?.error?.code || "API_ERROR";)
            error.detail = result?.error?.detail || null;
            error.fields = result?.error?.fields || null;

            if (response.status === 401) {
                csrfToken = null;
            }

            throw error;
        }

        // Lấy CSRF token từ API đăng nhập hoặc kiểm tra phiên
        if (
            ["/auth/login", "/auth/me"].includes(route) &&
            result.data?.csrfToken
        ) {
            csrfToken = result.data.csrfToken;
        }

        if (route === "/auth/logout") {
            csrfToken = null;
        }

        return result.data;
    }

    window.apiRequest = apiRequest;
})();