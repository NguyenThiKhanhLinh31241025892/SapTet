// server/src/controllers/cart.controller.js
const cartService = require("../services/cart.service");

function handleControllerError(res, err) {
    const status = err.statusCode || err.status || 500;
    if (status >= 400 && status < 500) {
        return res.status(status).json({
            success: false,
            message: err.message
        });
    }
    console.error("Cart API Error:", err);
    return res.status(500).json({
        success: false,
        message: "Lỗi hệ thống khi xử lý giỏ hàng."
    });
}

async function getCart(req, res) {
    try {
        const data = await cartService.getCartByUserId(req.user.user_id);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleControllerError(res, err);
    }
}

async function addItem(req, res) {
    try {
        const data = await cartService.addItemToCart(req.user.user_id, req.body);
        return res.status(201).json({ success: true, data });
    } catch (err) {
        return handleControllerError(res, err);
    }
}

async function updateQuantity(req, res) {
    try {
        const data = await cartService.updateItemQuantity(
            req.user.user_id,
            req.params.id,
            req.body?.quantity
        );
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleControllerError(res, err);
    }
}

async function removeItem(req, res) {
    try {
        const data = await cartService.removeCartItem(req.user.user_id, req.params.id);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleControllerError(res, err);
    }
}

async function syncCart(req, res) {
    try {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        const data = await cartService.syncGuestCart(req.user.user_id, items);
        return res.status(200).json({ success: true, data });
    } catch (err) {
        return handleControllerError(res, err);
    }
}

module.exports = {
    getCart,
    addItem,
    updateQuantity,
    removeItem,
    syncCart
};