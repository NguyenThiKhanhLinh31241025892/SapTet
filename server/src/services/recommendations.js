
const { listProducts } = require("./products");

// Gợi ý món lẻ theo ngân sách còn lại
async function getRecommendations(remainingBudget) {
    if (remainingBudget === 0) {
        return {
            remainingBudget,
            count: 0,
            items: []
        };
    }

    // Tái sử dụng Product Service hiện tại
    const result = await listProducts({
        type: "item",
        max_price: remainingBudget,
        in_stock: true,
        sort: "price_desc",
        page: 1,
        limit: 6
    });

    return {
        remainingBudget,
        count: result.items.length,
        items: result.items
    };
}

module.exports = {
    getRecommendations
};
