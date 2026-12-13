const { getPool } = require("../../db");

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 12000);
const MAX_CONTEXT_ITEMS = 24;

function formatVnd(amount) {
    return `${Number(amount || 0).toLocaleString("vi-VN")}đ`;
}

function buildFilterUrl({ maxBudget, recipient, isVegetarian, type }) {
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    if (maxBudget) params.set("max_price", String(maxBudget));
    if (recipient) params.set("recipient", recipient);
    if (isVegetarian) params.set("vegetarian", "1");
    const qs = params.toString();
    return qs ? `products.html?${qs}` : "products.html";
}

function extractIntentHints(message) {
    const text = String(message || "").toLowerCase();

    // Nhận diện ngân sách (VD: "500k", "500.000", "1 triệu", "1tr5")
    let maxBudget = null;
    const trieMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)(?:\s*(\d+))?/);
    if (trieMatch) {
        const major = parseFloat(trieMatch[1].replace(",", "."));
        const minor = trieMatch[2] ? parseFloat(`0.${trieMatch[2]}`) : 0;
        maxBudget = Math.round((major + minor) * 1_000_000);
    } else {
        const kMatch = text.match(/(\d{2,4})\s*(?:k|nghìn|ngàn)\b/);
        if (kMatch) {
            maxBudget = parseInt(kMatch[1], 10) * 1000;
        } else {
            const vndMatch = text.match(/(\d{1,3}(?:[.,]\d{3})+)/);
            if (vndMatch) {
                maxBudget = parseInt(vndMatch[1].replace(/[.,]/g, ""), 10);
            }
        }
    }

    // Nhận diện đối tượng người nhận
    let recipient = null;
    if (/(bố|mẹ|ba|má|ông|bà|gia đình|người thân|nhà)/.test(text)) {
        recipient = "Gia đình";
    } else if (/(sếp|đối tác|doanh nghiệp|công ty|khách hàng|biếu)/.test(text)) {
        recipient = "Đối tác";
    } else if (/(bạn bè|đồng nghiệp|người yêu|thầy|cô)/.test(text)) {
        recipient = "Bạn bè";
    }

    const isVegetarian = /(chay|ăn chay|thuần chay)/.test(text);
    const preferCombo = /(combo|hộp quà|giỏ quà|set quà)/.test(text);

    return { maxBudget, recipient, isVegetarian, preferCombo };
}

/**
 * Lấy danh sách Combos và Products đang hoạt động & còn hàng từ MySQL
 */
async function fetchAvailableCatalog() {
    const pool = getPool();

    const [comboRows] = await pool.query(
        `SELECT
            combo_id AS id,
            combo_code AS code,
            'combo' AS item_type,
            name,
            description,
            price,
            discount_percent,
            stock,
            category,
            taste,
            recipient,
            is_vegetarian,
            image_url
         FROM Combos
         WHERE is_active = 1 AND stock > 0
         ORDER BY price ASC`
    );

    const [productRows] = await pool.query(
        `SELECT
            product_id AS id,
            product_code AS code,
            'item' AS item_type,
            name,
            description,
            price,
            NULL AS discount_percent,
            stock,
            category,
            taste,
            recipient,
            is_vegetarian,
            image_url
         FROM Products
         WHERE is_active = 1 AND stock > 0 AND (category IS NULL OR category <> 'Thiệp')
         ORDER BY price ASC`
    );

    const normalize = (row) => {
        const rawPrice = Number(row.price || 0);
        const discount = Number(row.discount_percent || 0);
        const finalPrice = discount > 0
            ? Math.round(rawPrice * (1 - discount / 100))
            : rawPrice;

        return {
            id: Number(row.id),
            code: String(row.code),
            type: row.item_type,
            name: String(row.name),
            description: row.description ? String(row.description) : "",
            price: finalPrice,
            originalPrice: rawPrice,
            stock: Number(row.stock),
            category: row.category || "",
            taste: row.taste || "",
            recipient: row.recipient || "",
            isVegetarian: Boolean(row.is_vegetarian),
            imageUrl: row.image_url || "",
            detailUrl: `product-detail.html?code=${encodeURIComponent(row.code)}`
        };
    };

    const allItems = [
        ...comboRows.map(normalize),
        ...productRows.map(normalize)
    ];

    const byCode = new Map();
    for (const item of allItems) {
        byCode.set(item.code.toUpperCase(), item);
    }

    return { allItems, byCode };
}

/**
 * Giới hạn context gửi cho Gemini dựa trên ngân sách / nhu cầu khách hỏi
 */
function selectContextItems(allItems, hints) {
    let candidates = [...allItems];

    if (hints.isVegetarian) {
        const veg = candidates.filter((i) => i.isVegetarian);
        if (veg.length > 0) candidates = veg;
    }

    if (hints.maxBudget) {
        const withinBudget = candidates.filter((i) => i.price <= hints.maxBudget);
        if (withinBudget.length > 0) {
            candidates = withinBudget;
        }
    }

    // Ưu tiên combo lên trước nếu khách hỏi hộp/combo quà Tết
    candidates.sort((a, b) => {
        if (hints.preferCombo && a.type !== b.type) {
            return a.type === "combo" ? -1 : 1;
        }
        return a.price - b.price;
    });

    return candidates.slice(0, MAX_CONTEXT_ITEMS);
}

function buildSystemInstruction(contextItems) {
    const compactCatalog = contextItems.map((item) => ({
        code: item.code,
        type: item.type,
        name: item.name,
        price: item.price,
        stock: item.stock,
        recipient: item.recipient,
        taste: item.taste,
        vegetarian: item.isVegetarian,
        desc: item.description.slice(0, 90)
    }));

    return [
        "Bạn là trợ lý tư vấn quà Tết của cửa hàng Sắp Tết.",
        "NGUYÊN TẮC BẮT BUỘC:",
        "1. Chỉ tư vấn dựa trên danh sách sản phẩm CÒN HÀNG dưới đây. Tuyệt đối KHÔNG bịa mã sản phẩm, tên hoặc giá ngoài danh sách.",
        "2. Không hỏi, lưu trữ hay tiết lộ thông tin cá nhân nhạy cảm (SĐT, địa chỉ, email, mật khẩu, API key).",
        "3. Tư vấn ngắn gọn, lịch sự, ấm áp không khí Tết Việt, gợi ý tối đa 3-4 sản phẩm phù hợp nhất với ngân sách và người nhận.",
        "4. Nếu không có sản phẩm nào khớp ngân sách/tiêu chí của khách, hãy nói rõ và đặt noMatch=true.",
        "5. Trả về DUY NHẤT một JSON hợp lệ theo đúng cấu trúc:",
        '{"reply":"Câu trả lời tư vấn tự nhiên bằng tiếng Việt","recommendedCodes":["CB-001"],"noMatch":false}',
        "",
        `DANH SÁCH SẢN PHẨM CÒN HÀNG (JSON): ${JSON.stringify(compactCatalog)}`
    ].join("\n");
}

async function callGeminiWithTimeout({ systemInstruction, message, history }) {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
        const err = new Error("GEMINI_API_KEY is not configured");
        err.code = "GEMINI_NOT_CONFIGURED";
        throw err;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const contents = [];
    if (Array.isArray(history)) {
        // Chỉ giữ tối đa 4 lượt hội thoại gần nhất để tiết kiệm token
        for (const turn of history.slice(-4)) {
            if (!turn || typeof turn.text !== "string" || !turn.text.trim()) continue;
            contents.push({
                role: turn.role === "model" ? "model" : "user",
                parts: [{ text: turn.text.trim().slice(0, 400) }]
            });
        }
    }

    contents.push({
        role: "user",
        parts: [{ text: message }]
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
                systemInstruction: {
                    parts: [{ text: systemInstruction }]
                },
                contents,
                generationConfig: {
                    temperature: 0.4,
                    maxOutputTokens: 500,
                    responseMimeType: "application/json"
                }
            })
        });

        if (response.status === 429) {
            const err = new Error("Gemini rate limit exceeded");
            err.code = "GEMINI_RATE_LIMIT";
            err.status = 429;
            throw err;
        }

        if (!response.ok) {
            const err = new Error(`Gemini upstream error: ${response.status}`);
            err.code = "GEMINI_UPSTREAM_ERROR";
            err.status = response.status;
            throw err;
        }

        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
        return JSON.parse(cleaned);
    } catch (err) {
        if (err.name === "AbortError") {
            const timeoutErr = new Error("Gemini request timed out");
            timeoutErr.code = "GEMINI_TIMEOUT";
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * Fallback thông minh trực tiếp từ MySQL khi Gemini lỗi, quá tải 429 hoặc chưa cấu hình key
 */
function buildSqlFallbackResponse(allItems, hints, reasonCode) {
    const filterUrl = buildFilterUrl(hints);
    let matched = allItems.filter((item) => {
        if (hints.maxBudget && item.price > hints.maxBudget) return false;
        if (hints.isVegetarian && !item.isVegetarian) return false;
        if (hints.recipient && item.recipient && !item.recipient.toLowerCase().includes(hints.recipient.toLowerCase())) {
            return false;
        }
        return true;
    });

    if (matched.length === 0) {
        return {
            reply: "Hiện tại Sắp Tết chưa tìm thấy sản phẩm còn hàng khớp hoàn toàn với tiêu chí bạn nêu. Bạn có thể xem thêm toàn bộ danh mục và tùy chỉnh bộ lọc để chọn món ưng ý nhé!",
            recommendations: [],
            fallback: true,
            fallbackReason: reasonCode || "NO_MATCH",
            filterUrl
        };
    }

    const picked = matched.slice(0, 3);
    const lines = picked.map((item) => `• ${item.name} (${item.code}) – ${formatVnd(item.price)} (còn ${item.stock})`);

    return {
        reply: `Hệ thống gợi ý nhanh cho bạn các sản phẩm còn hàng phù hợp từ kho Sắp Tết:\n${lines.join("\n")}\nBạn có thể bấm vào từng sản phẩm để xem chi tiết hoặc dùng bộ lọc để xem thêm nhé!`,
        recommendations: picked,
        fallback: true,
        fallbackReason: reasonCode || "FALLBACK_CATALOG",
        filterUrl
    };
}

/**
 * Hàm xử lý chính cho POST /api/chatbot
 */
async function generateChatbotAdvice({ message, history }) {
    const hints = extractIntentHints(message);
    const filterUrl = buildFilterUrl(hints);

    // 1. Lấy dữ liệu thật từ MySQL (chỉ lấy món đang bán & còn hàng)
    const { allItems, byCode } = await fetchAvailableCatalog();

    if (allItems.length === 0) {
        return {
            reply: "Hiện tại các sản phẩm quà Tết đang được cập nhật tồn kho. Bạn vui lòng quay lại sau hoặc xem danh mục sản phẩm tại bộ lọc nhé!",
            recommendations: [],
            fallback: true,
            fallbackReason: "OUT_OF_STOCK",
            filterUrl: "products.html"
        };
    }

    // Kiểm tra trước trường hợp ngân sách quá thấp so với mọi sản phẩm trong kho
    const minPriceInStore = Math.min(...allItems.map((i) => i.price));
    if (hints.maxBudget && hints.maxBudget < minPriceInStore) {
        return {
            reply: `Hiện sản phẩm còn hàng có mức giá thấp nhất tại Sắp Tết là ${formatVnd(minPriceInStore)}, chưa có sản phẩm dưới ${formatVnd(hints.maxBudget)}. Bạn có thể xem toàn bộ sản phẩm và điều chỉnh mức giá tại bộ lọc nhé!`,
            recommendations: [],
            fallback: false,
            filterUrl: buildFilterUrl({ ...hints, maxBudget: null })
        };
    }

    // 2. Giới hạn context gửi lên Gemini
    const contextItems = selectContextItems(allItems, hints);
    const systemInstruction = buildSystemInstruction(contextItems);

    try {
        const aiResult = await callGeminiWithTimeout({
            systemInstruction,
            message,
            history
        });

        // 3. Server hậu kiểm (Post-validation): đối chiếu lại từng code/ID, giá và tồn kho thật trong MySQL
        const rawCodes = Array.isArray(aiResult.recommendedCodes) ? aiResult.recommendedCodes : [];
        const verifiedItems = [];
        const seenCodes = new Set();

        for (const rawCode of rawCodes) {
            const normalizedCode = String(rawCode || "").trim().toUpperCase();
            if (!normalizedCode || seenCodes.has(normalizedCode)) continue;

            const realItem = byCode.get(normalizedCode);
            // Chỉ giữ lại sản phẩm thực sự tồn tại trong MySQL và còn tồn kho > 0
            if (realItem && realItem.stock > 0) {
                seenCodes.add(normalizedCode);
                verifiedItems.push(realItem);
            }
        }

        const replyText = typeof aiResult.reply === "string" && aiResult.reply.trim()
            ? aiResult.reply.trim()
            : "Dưới đây là một số gợi ý quà Tết phù hợp dành cho bạn:";

        if (verifiedItems.length === 0) {
            return {
                reply: `${replyText}\nBạn có thể nhấn vào bộ lọc bên dưới để xem thêm các sản phẩm còn hàng phù hợp nhé!`,
                recommendations: [],
                fallback: false,
                filterUrl
            };
        }

        return {
            reply: replyText,
            recommendations: verifiedItems,
            fallback: false,
            filterUrl
        };
    } catch (err) {
        // Log mã lỗi nội bộ an toàn (không bao giờ in API key)
        console.warn("Chatbot Gemini fallback triggered:", err.code || "UNKNOWN");
        return buildSqlFallbackResponse(allItems, hints, err.code);
    }
}

module.exports = {
    generateChatbotAdvice
};