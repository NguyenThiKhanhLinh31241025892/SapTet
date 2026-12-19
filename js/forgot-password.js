(function () {
    "use strict";

    // Dùng chung window.apiRequest từ api-client.js (có fallback fetch nếu gọi độc lập)
    const AUTH_ENDPOINTS = {
        forgotPassword: "/auth/forgot-password",
        verifyOtp: "/auth/verify-otp",
        resetPassword: "/auth/reset-password"
    };

    const state = {
        email: "",
        resetToken: "",
        otpVerified: false,
        countdownSeconds: 60,
        timerId: null
    };

    // Elements
    const step1El = document.getElementById("fp-step-1");
    const step2El = document.getElementById("fp-step-2");
    const step3El = document.getElementById("fp-step-3");
    const successEl = document.getElementById("fp-success");
    const stepPills = document.querySelectorAll("[data-step-indicator]");

    const emailForm = document.getElementById("fp-email-form");
    const emailInput = document.getElementById("fp-email");
    const emailError = document.getElementById("fp-email-error");
    const sendBtn = document.getElementById("fp-send-btn");
    const emailDisplay = document.getElementById("fp-email-display");

    const otpForm = document.getElementById("fp-otp-form");
    const otpBoxes = Array.from(document.querySelectorAll(".auth-otp-box"));
    const otpError = document.getElementById("fp-otp-error");
    const verifyBtn = document.getElementById("fp-verify-btn");
    const resendBtn = document.getElementById("fp-resend-btn");
    const countdownTextEl = document.getElementById("fp-countdown-text");
    const changeEmailBtn = document.getElementById("fp-change-email-btn");

    const resetForm = document.getElementById("fp-reset-form");
    const newPassInput = document.getElementById("fp-new-password");
    const confirmPassInput = document.getElementById("fp-confirm-password");
    const newPassError = document.getElementById("fp-new-password-error");
    const confirmPassError = document.getElementById("fp-confirm-password-error");
    const resetBtn = document.getElementById("fp-reset-btn");

    function setLoading(button, isLoading) {
        if (!button) return;
        button.disabled = isLoading;
        button.classList.toggle("is-loading", isLoading);
    }

    function setFieldError(input, errorEl, message) {
        if (input) input.classList.toggle("is-invalid", Boolean(message));
        if (errorEl) errorEl.textContent = message || "";
    }

    function goToStep(stepNumber) {
        // Bảo vệ luồng: chỉ cho mở bước 3 khi đã xác minh OTP thành công
        if (stepNumber === 3 && !state.otpVerified) {
            goToStep(2);
            return;
        }

        step1El.hidden = stepNumber !== 1;
        step2El.hidden = stepNumber !== 2;
        step3El.hidden = stepNumber !== 3;
        successEl.hidden = stepNumber !== 4;

        stepPills.forEach((pill) => {
            const idx = Number(pill.dataset.stepIndicator);
            pill.classList.toggle("is-active", idx === stepNumber);
            pill.classList.toggle("is-done", idx < stepNumber);
        });
    }

    async function postJson(endpoint, payload) {
        if (typeof window.apiRequest === "function") {
            const data = await window.apiRequest(endpoint, {
                method: "POST",
                body: payload
            });
            return data || {};
        }

        const apiBase = (window.API_CONFIG && window.API_CONFIG.BASE_URL) || "http://127.0.0.1:8080/api";
        const res = await fetch(`${apiBase}${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(payload)
        });

        const result = await res.json().catch(() => ({}));
        if (!res.ok || !result.success) {
            const err = new Error(result.message || "Có lỗi xảy ra. Vui lòng thử lại.");
            err.status = res.status;
            err.code = result.error && result.error.code;
            throw err;
        }
        return result.data || {};
    }

    // Đếm ngược gửi lại OTP sau 60s
    function startCountdown(seconds = 60) {
        clearInterval(state.timerId);
        state.countdownSeconds = seconds;
        resendBtn.disabled = true;
        countdownTextEl.innerHTML = `Gửi lại mã sau <strong id="fp-timer">${state.countdownSeconds}</strong>s`;

        state.timerId = setInterval(() => {
            state.countdownSeconds -= 1;
            const currentTimer = document.getElementById("fp-timer");
            if (state.countdownSeconds > 0) {
                if (currentTimer) currentTimer.textContent = String(state.countdownSeconds);
            } else {
                clearInterval(state.timerId);
                resendBtn.disabled = false;
                countdownTextEl.textContent = "Chưa nhận được mã?";
            }
        }, 1000);
    }

    function clearOtpInputs() {
        otpBoxes.forEach((box) => {
            box.value = "";
            box.classList.remove("is-invalid");
        });
        setFieldError(null, otpError, "");
    }

    function getOtpValue() {
        return otpBoxes.map((box) => box.value.trim()).join("");
    }

    // Xử lý 6 ô OTP: nhập số tự nhảy ô, Backspace lùi ô, Paste 6 số tự điền
    otpBoxes.forEach((box, index) => {
        box.addEventListener("input", (e) => {
            const digit = e.target.value.replace(/\D/g, "").slice(-1);
            e.target.value = digit;
            setFieldError(null, otpError, "");
            otpBoxes.forEach((b) => b.classList.remove("is-invalid"));

            if (digit && index < otpBoxes.length - 1) {
                otpBoxes[index + 1].focus();
            }
        });

        box.addEventListener("keydown", (e) => {
            if (e.key === "Backspace" && !box.value && index > 0) {
                otpBoxes[index - 1].focus();
            }
        });

        box.addEventListener("paste", (e) => {
            e.preventDefault();
            const pasted = (e.clipboardData || window.clipboardData)
                .getData("text")
                .replace(/\D/g, "")
                .slice(0, 6);
            if (!pasted) return;

            pasted.split("").forEach((char, idx) => {
                if (otpBoxes[idx]) otpBoxes[idx].value = char;
            });
            const nextIndex = Math.min(pasted.length, otpBoxes.length - 1);
            otpBoxes[nextIndex].focus();
        });
    });

    // Nút ẩn/hiện mật khẩu
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const target = document.getElementById(btn.dataset.togglePassword);
            if (!target) return;
            const isPwd = target.type === "password";
            target.type = isPwd ? "text" : "password";
            btn.setAttribute("aria-label", isPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu");
        });
    });

    // BƯỚC 1: Gửi yêu cầu OTP qua email
    emailForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setFieldError(emailInput, emailError, "Vui lòng nhập địa chỉ email hợp lệ.");
            emailInput.focus();
            return;
        }

        setFieldError(emailInput, emailError, "");
        setLoading(sendBtn, true);

        try {
            await postJson(AUTH_ENDPOINTS.forgotPassword, { email });
            state.email = email;
            state.otpVerified = false;
            state.resetToken = "";

            emailDisplay.textContent = email;
            clearOtpInputs();
            goToStep(2);
            startCountdown(60);
            otpBoxes[0].focus();
        } catch (err) {
            setFieldError(emailInput, emailError, err.message);
        } finally {
            setLoading(sendBtn, false);
        }
    });

    // Gửi lại OTP sau 60s
    resendBtn.addEventListener("click", async () => {
        if (resendBtn.disabled || !state.email) return;
        resendBtn.disabled = true;
        setFieldError(null, otpError, "");

        try {
            await postJson(AUTH_ENDPOINTS.forgotPassword, { email: state.email });
            clearOtpInputs();
            startCountdown(60);
            otpBoxes[0].focus();
        } catch (err) {
            setFieldError(null, otpError, err.message);
            resendBtn.disabled = false;
        }
    });

    // Quay lại đổi email
    changeEmailBtn.addEventListener("click", () => {
        clearInterval(state.timerId);
        state.otpVerified = false;
        state.resetToken = "";
        goToStep(1);
        emailInput.focus();
    });

    // BƯỚC 2: Xác minh mã OTP 6 chữ số
    otpForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const otp = getOtpValue();

        if (otp.length !== 6) {
            otpBoxes.forEach((b) => {
                if (!b.value) b.classList.add("is-invalid");
            });
            setFieldError(null, otpError, "Vui lòng nhập đủ 6 chữ số mã OTP.");
            return;
        }

        setFieldError(null, otpError, "");
        setLoading(verifyBtn, true);

        try {
            const data = await postJson(AUTH_ENDPOINTS.verifyOtp, {
                email: state.email,
                otp
            });

            // Chỉ chuyển bước khi backend cấp reset token hợp lệ.
            if (typeof data.resetToken !== "string" || !/^[a-f0-9]{64}$/.test(data.resetToken)) {
                throw new Error("Không nhận được phiên đặt lại mật khẩu. Vui lòng thử lại.");
            }
            state.resetToken = data.resetToken;
            state.otpVerified = true;
            clearInterval(state.timerId);
            goToStep(3);
            newPassInput.focus();
        } catch (err) {
            otpBoxes.forEach((b) => b.classList.add("is-invalid"));
            setFieldError(null, otpError, err.message || "Mã OTP không chính xác hoặc đã hết hạn.");
        } finally {
            setLoading(verifyBtn, false);
        }
    });

    // BƯỚC 3: Đặt mật khẩu mới
    resetForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.otpVerified || !state.resetToken) {
            goToStep(2);
            return;
        }

        const newPassword = newPassInput.value;
        const confirmPassword = confirmPassInput.value;
        let hasError = false;

        setFieldError(newPassInput, newPassError, "");
        setFieldError(confirmPassInput, confirmPassError, "");

        if (newPassword.length < 12 || new TextEncoder().encode(newPassword).length > 72) {
            setFieldError(newPassInput, newPassError, "Mật khẩu mới cần ít nhất 12 ký tự và không quá 72 byte.");
            hasError = true;
        }

        if (confirmPassword !== newPassword) {
            setFieldError(confirmPassInput, confirmPassError, "Mật khẩu nhập lại không khớp.");
            hasError = true;
        }

        if (hasError) return;

        setLoading(resetBtn, true);

        try {
            await postJson(AUTH_ENDPOINTS.resetPassword, {
                email: state.email,
                newPassword,
                resetToken: state.resetToken
            });
            state.otpVerified = false;
            state.resetToken = "";
            newPassInput.value = "";
            confirmPassInput.value = "";
            goToStep(4);

            // Tự động chuyển về trang đăng nhập sau 2.5 giây
            setTimeout(() => {
                window.location.href = "login.html";
            }, 2500);
        } catch (err) {
            if (err.code === "INVALID_RESET_TOKEN") {
                state.otpVerified = false;
                state.resetToken = "";
                clearOtpInputs();
                goToStep(2);
                resendBtn.disabled = false;
                countdownTextEl.textContent = "Yêu cầu mã mới để tiếp tục.";
                setFieldError(null, otpError, err.message);
            } else {
                setFieldError(confirmPassInput, confirmPassError, err.message);
            }
        } finally {
            setLoading(resetBtn, false);
        }
    });
})();