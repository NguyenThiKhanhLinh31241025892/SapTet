// Gửi email qua HTTPS (không yêu cầu thêm npm package hoặc SMTP port).
function isConfigured() {
    return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.PASSWORD_RESET_FROM?.trim());
}

async function sendOtp(email, otp) {
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: process.env.PASSWORD_RESET_FROM,
            to: [email],
            subject: "Sắp Tết – Mã xác minh đặt lại mật khẩu",
            text: `Mã xác minh của bạn: ${otp}\n\nMã có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.\nNếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.\n\nSắp Tết`
        }),
        signal: AbortSignal.timeout(10000)
    });
    // Không ghi response body, địa chỉ email, OTP hoặc API key vào log.
    if (!response.ok) throw new Error("MAIL_DELIVERY_FAILED");
}

module.exports = { isConfigured, sendOtp };
