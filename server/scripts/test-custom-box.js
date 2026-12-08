// server/scripts/test-custom-box.js
// Chạy:  cd server && npm run test:custom-box
// Cần: MySQL đã nạp schema.sql + seed.sql + vouchers.sql + shipping.sql, và server/.env đúng.
// Phần A: test số của hàm tính giá (không cần DB).
// Phần B: test với MySQL thật (giá/tồn/sức chứa/thiệp/voucher/ship/giỏ/đơn).
// Các test sửa dữ liệu đều chạy trong transaction rồi ROLLBACK -> không làm bẩn DB.
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const assert = require("node:assert/strict");
const { getPool, closeDatabase } = require("../db");
const box = require("../src/services/custom-box");
const { quoteCart } = require("../src/services/pricing");
const cart = require("../src/services/cart.service");

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        passed += 1;
        console.log(`  ✓ ${name}`);
    } catch (err) {
        failed += 1;
        console.log(`  ✗ ${name}\n      ${err.message}`);
    }
}

// Kỳ vọng lỗi: đúng mã lỗi nghiệp vụ
async function expectCode(promise, code) {
    try {
        await promise;
    } catch (err) {
        assert.equal(err.code, code, `mong đợi lỗi ${code}, nhận ${err.code}: ${err.message}`);
        return;
    }
    assert.fail(`mong đợi lỗi ${code} nhưng không có lỗi`);
}

// Chạy fn trong transaction rồi ROLLBACK
async function inRollback(fn) {
    const conn = await getPool().getConnection();
    try {
        await conn.beginTransaction();
        return await fn(conn);
    } finally {
        await conn.rollback();
        conn.release();
    }
}

async function main() {
    // ================= PHẦN A: hàm thuần =================
    console.log("\nA. Hàm tính giá (không cần DB)");

    await test("Hộp 400.000 + 2×55.000 + 1×30.000 + thiệp 15.000 = 555.000", () => {
        const r = box.calculateCustomBoxPrice({
            boxPrice: 400000,
            items: [{ unitPrice: 55000, quantity: 2 }, { unitPrice: 30000, quantity: 1 }],
            cardPrice: 15000,
            quantity: 1
        });
        assert.equal(r.itemsTotal, 140000);
        assert.equal(r.unitPrice, 555000);
        assert.equal(r.lineTotal, 555000);
    });
    await test("Nhân số hộp: 3 hộp × 555.000 = 1.665.000", () => {
        const r = box.calculateCustomBoxPrice({
            boxPrice: 400000,
            items: [{ unitPrice: 55000, quantity: 2 }, { unitPrice: 30000, quantity: 1 }],
            cardPrice: 15000,
            quantity: 3
        });
        assert.equal(r.lineTotal, 1665000);
    });
    await test("Không thiệp: không cộng tiền thiệp", () => {
        const r = box.calculateCustomBoxPrice({ boxPrice: 120000, items: [{ unitPrice: 10000, quantity: 1 }], quantity: 1 });
        assert.equal(r.unitPrice, 130000);
    });
    await test("Chuẩn hóa: gộp món trùng mã, thiệp rỗng -> null", () => {
        const n = box.normalizeConfig({
            boxId: "GB-001",
            items: [{ id: "SP-001", quantity: 1 }, { id: "SP-001", quantity: 2 }],
            cardMessage: "   "
        });
        assert.deepEqual(n.itemRefs, [{ ref: "SP-001", quantity: 3 }]);
        assert.equal(n.cardMessage, null);
    });
    await test("Chuẩn hóa: số lượng 1.5 / 0 / -1 / 100 / 'abc' bị từ chối", () => {
        for (const q of [1.5, 0, -1, 100, "abc", null]) {
            assert.throws(
                () => box.normalizeConfig({ boxId: "GB-001", items: [{ id: "SP-001", quantity: q }] }),
                (e) => e.code === "INVALID_QUANTITY",
                `quantity=${q}`
            );
        }
    });
    await test("Lời chúc 250 ký tự được, 251 ký tự bị từ chối (đếm ký tự Unicode)", () => {
        assert.equal(box.readCardMessage("ă".repeat(250)).length, 250);
        assert.throws(() => box.readCardMessage("ă".repeat(251)), (e) => e.code === "CARD_MESSAGE_TOO_LONG");
    });

    // ================= PHẦN B: MySQL thật =================
    console.log("\nB. Với MySQL thật");
    const pool = getPool();

    // Lấy dữ liệu thật để TỰ TÍNH kỳ vọng (không hard-code giá)
    const [[gb1]] = await pool.query("SELECT * FROM GiftBoxes WHERE box_code = 'GB-001'");
    const [prods] = await pool.query(
        "SELECT * FROM Products WHERE category <> 'Thiệp' AND is_active = 1 AND stock >= 10 ORDER BY product_id LIMIT 3");
    const [[card]] = await pool.query("SELECT * FROM Products WHERE category = 'Thiệp' AND is_active = 1 ORDER BY product_id LIMIT 1");
    assert.ok(gb1 && prods.length === 3 && card, "Thiếu dữ liệu seed (GiftBoxes/Products/Thiệp) - hãy nạp lại seed.sql");
    const [p1, p2, p3] = prods;
    const price = (r) => Math.round(Number(r.price));

    const cfg = (extra = {}) => ({
        boxId: gb1.box_code,
        items: [{ id: p1.product_code, quantity: 2 }, { id: p2.product_code, quantity: 1 }],
        ...extra
    });

    await test("Giá hộp = vỏ + món + thiệp, đúng bằng giá trong MySQL", async () => {
        const r = await box.resolveCustomBox(pool, cfg({ cardId: card.product_code, cardMessage: "Chúc mừng năm mới" }));
        const expected = price(gb1) + 2 * price(p1) + price(p2) + price(card);
        assert.equal(r.unitPrice, expected);
        assert.equal(r.lineTotal, expected);
        assert.equal(r.slotsUsed, 3);
        assert.equal(r.card.code, card.product_code);
        assert.equal(r.cardMessage, "Chúc mừng năm mới");
    });
    await test("KHÔNG TIN GIÁ FE: price/total/unitPrice giả bị bỏ qua", async () => {
        const fake = cfg({
            price: 1, total: 1, unitPrice: 1, lineTotal: 1,
            box: { price: 1 }
        });
        fake.items[0].price = 1;
        fake.items[0].unitPrice = 1;
        const r = await box.resolveCustomBox(pool, fake);
        assert.equal(r.unitPrice, price(gb1) + 2 * price(p1) + price(p2));
    });
    await test("Nhân theo số hộp (quantity = 2)", async () => {
        const r = await box.resolveCustomBox(pool, cfg({ quantity: 2 }));
        assert.equal(r.lineTotal, 2 * (price(gb1) + 2 * price(p1) + price(p2)));
    });
    await test("Tra theo ID số cũng ra cùng giá như tra theo mã", async () => {
        const a = await box.resolveCustomBox(pool, cfg());
        const b = await box.resolveCustomBox(pool, {
            boxId: gb1.giftbox_id,
            items: [{ id: p1.product_id, quantity: 2 }, { id: p2.product_id, quantity: 1 }]
        });
        assert.equal(a.unitPrice, b.unitPrice);
        assert.equal(a.configHash, b.configHash);
    });
    await test("Hash cấu hình không phụ thuộc thứ tự món", async () => {
        const a = await box.resolveCustomBox(pool, cfg());
        const b = await box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [{ id: p2.product_code, quantity: 1 }, { id: p1.product_code, quantity: 2 }] });
        assert.equal(a.configHash, b.configHash);
    });
    await test("Khác thiệp/lời chúc -> hash khác (không gộp nhầm)", async () => {
        const a = await box.resolveCustomBox(pool, cfg());
        const b = await box.resolveCustomBox(pool, cfg({ cardId: card.product_code, cardMessage: "A" }));
        const c = await box.resolveCustomBox(pool, cfg({ cardId: card.product_code, cardMessage: "B" }));
        assert.notEqual(a.configHash, b.configHash);
        assert.notEqual(b.configHash, c.configHash);
    });

    // --- kiểm lỗi ---
    await test("Vỏ hộp không tồn tại -> BOX_NOT_FOUND (404)", () =>
        expectCode(box.resolveCustomBox(pool, cfg({ boxId: "GB-999" })), "BOX_NOT_FOUND"));
    await test("Món không tồn tại -> ITEM_NOT_FOUND", () =>
        expectCode(box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [{ id: "SP-9999", quantity: 1 }] }), "ITEM_NOT_FOUND"));
    await test("Hộp rỗng -> EMPTY_BOX", () =>
        expectCode(box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [] }), "EMPTY_BOX"));
    await test("Số lượng 0 / âm / thập phân -> INVALID_QUANTITY", async () => {
        for (const q of [0, -3, 2.5]) {
            await expectCode(box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [{ id: p1.product_code, quantity: q }] }), "INVALID_QUANTITY");
        }
    });
    await test(`Vượt sức chứa (${gb1.capacity_slots} ô) -> CAPACITY_EXCEEDED`, () =>
        expectCode(box.resolveCustomBox(pool, {
            boxId: gb1.box_code,
            items: [{ id: p1.product_code, quantity: gb1.capacity_slots }, { id: p2.product_code, quantity: 1 }]
        }), "CAPACITY_EXCEEDED"));
    await test("Đúng bằng sức chứa thì được", async () => {
        const r = await box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [{ id: p1.product_code, quantity: gb1.capacity_slots }] });
        assert.equal(r.slotsUsed, gb1.capacity_slots);
    });
    await test("Bỏ thiệp vào hộp như một món -> ITEM_IS_CARD", () =>
        expectCode(box.resolveCustomBox(pool, { boxId: gb1.box_code, items: [{ id: card.product_code, quantity: 1 }] }), "ITEM_IS_CARD"));
    await test("Dùng món thường làm thiệp -> CARD_NOT_FOUND", () =>
        expectCode(box.resolveCustomBox(pool, cfg({ cardId: p3.product_code })), "CARD_NOT_FOUND"));
    await test("Có lời chúc nhưng không chọn thiệp -> CARD_REQUIRED", () =>
        expectCode(box.resolveCustomBox(pool, cfg({ cardMessage: "Chúc Tết" })), "CARD_REQUIRED"));
    await test("Lời chúc 251 ký tự -> CARD_MESSAGE_TOO_LONG", () =>
        expectCode(box.resolveCustomBox(pool, cfg({ cardId: card.product_code, cardMessage: "x".repeat(251) })), "CARD_MESSAGE_TOO_LONG"));

    await test("Hết tồn kho món -> OUT_OF_STOCK (giả lập trong transaction)", () =>
        inRollback(async (conn) => {
            await conn.query("UPDATE Products SET stock = 1 WHERE product_id = ?", [p1.product_id]);
            await expectCode(box.resolveCustomBox(conn, cfg()), "OUT_OF_STOCK"); // cần 2, còn 1
        }));
    await test("Hết vỏ hộp -> OUT_OF_STOCK", () =>
        inRollback(async (conn) => {
            await conn.query("UPDATE GiftBoxes SET stock = 0 WHERE giftbox_id = ?", [gb1.giftbox_id]);
            await expectCode(box.resolveCustomBox(conn, cfg()), "OUT_OF_STOCK");
        }));
    await test("Món bị ẩn (is_active = 0) -> ITEM_NOT_FOUND", () =>
        inRollback(async (conn) => {
            await conn.query("UPDATE Products SET is_active = 0 WHERE product_id = ?", [p1.product_id]);
            await expectCode(box.resolveCustomBox(conn, cfg()), "ITEM_NOT_FOUND");
        }));
    await test("Giá DB đổi -> báo giá đổi theo (server luôn đọc giá mới)", () =>
        inRollback(async (conn) => {
            await conn.query("UPDATE Products SET price = price + 1000 WHERE product_id = ?", [p1.product_id]);
            const r = await box.resolveCustomBox(conn, cfg());
            assert.equal(r.unitPrice, price(gb1) + 2 * (price(p1) + 1000) + price(p2));
        }));

    // --- báo giá cả giỏ: voucher + ship ---
    console.log("\nC. Báo giá giỏ hàng: voucher + ship + tồn kho gộp");
    const subtotal1 = price(gb1) + 2 * price(p1) + price(p2);

    await test("Giỏ 1 hộp, không voucher/ship: total = subtotal", async () => {
        const q = await quoteCart({ items: [{ type: "custom", ...cfg() }] });
        assert.equal(q.subtotal, subtotal1);
        assert.equal(q.discountAmount, 0);
        assert.equal(q.shipping, null);
        assert.equal(q.total, subtotal1);
    });
    await test("Voucher TET10 (10%, tối đa 150.000) + ship HCM", async () => {
        const q = await quoteCart({
            items: [{ type: "custom", ...cfg() }],
            voucherCode: "TET10",
            province: "TP. Hồ Chí Minh"
        });
        const discount = Math.min(Math.floor(subtotal1 * 0.1), 150000);
        assert.equal(q.voucher.valid, true);
        assert.equal(q.discountAmount, discount);
        const [[ship]] = await pool.query("SELECT fee, free_ship_threshold FROM ShippingFees WHERE province = 'TP. Hồ Chí Minh'");
        const fee = subtotal1 >= ship.free_ship_threshold ? 0 : ship.fee; // ngưỡng freeship tính trước voucher
        assert.equal(q.shippingFee, fee);
        assert.equal(q.total, subtotal1 - discount + fee);
    });
    await test("Voucher sai -> voucher.valid=false, giỏ vẫn báo giá", async () => {
        const q = await quoteCart({ items: [{ type: "custom", ...cfg() }], voucherCode: "KHONGCO" });
        assert.equal(q.voucher.valid, false);
        assert.equal(q.total, subtotal1);
    });
    await test("Tỉnh chưa hỗ trợ ship -> AREA_NOT_SUPPORTED", () =>
        expectCode(quoteCart({ items: [{ type: "custom", ...cfg() }], province: "Cao Bằng" }), "AREA_NOT_SUPPORTED"));
    await test("Giá FE gửi kèm ở dòng giỏ bị bỏ qua", async () => {
        const q = await quoteCart({ items: [{ type: "custom", ...cfg(), unitPrice: 1, lineTotal: 1 }], total: 1 });
        assert.equal(q.total, subtotal1);
    });
    await test("Nhiều dòng cùng món: kiểm tồn GỘP (mỗi dòng đủ, cộng lại thì thiếu)", () =>
        inRollback(async (conn) => {
            await conn.query("UPDATE Products SET stock = 5 WHERE product_id = ?", [p1.product_id]);
            // mỗi dòng cần 2 -> 3 dòng cần 6 > 5
            const lines = [1, 2, 3].map(() => ({ type: "custom", boxId: gb1.box_code, items: [{ id: p1.product_code, quantity: 2 }] }));
            await expectCode(quoteCart({ items: lines }, conn), "OUT_OF_STOCK");
        }));
    await test("Combo/món lẻ + thiệp gắn kèm được tính tiền thiệp", async () => {
        const q = await quoteCart({ items: [{ type: "product", id: p3.product_code, quantity: 2, cardId: card.product_code, cardMessage: "Tết" }] });
        assert.equal(q.subtotal, 2 * (price(p3) + price(card)));
    });
    await test("ID dạng số không kèm type -> AMBIGUOUS_ID", () =>
        expectCode(quoteCart({ items: [{ id: 1, quantity: 1 }] }), "AMBIGUOUS_ID"));

    // --- giỏ hàng Customer trong MySQL ---
    console.log("\nD. Giỏ hàng Customer (MySQL) – hộp tự phối + thiệp");
    const [users] = await pool.query("SELECT user_id FROM Users ORDER BY user_id LIMIT 2");
    assert.ok(users.length === 2, "Cần ít nhất 2 user demo trong seed.sql");
    const [uA, uB] = users.map((u) => u.user_id);
    const withCard = () => ({ type: "custom", ...cfg({ cardId: card.product_code, cardMessage: "Vạn sự như ý" }) });

    try {
        await test("Thêm hộp custom -> giỏ có 1 dòng, giá = giá server, có thiệp + lời chúc", async () => {
            const c = await cart.addItemToCart(uA, withCard());
            assert.equal(c.items.length, 1);
            const line = c.items[0];
            assert.equal(line.type, "custom");
            assert.equal(line.unit_price, subtotal1 + price(card));
            assert.equal(line.cardMessage, "Vạn sự như ý");
            assert.equal(line.items.length, 2);
            assert.equal(c.subtotal, subtotal1 + price(card));
        });
        await test("Thêm lại cùng cấu hình (đảo thứ tự món) -> GỘP, số lượng 2, vẫn 1 dòng", async () => {
            const again = withCard();
            again.items.reverse();
            const c = await cart.addItemToCart(uA, again);
            assert.equal(c.items.length, 1);
            assert.equal(c.items[0].quantity, 2);
            assert.equal(c.subtotal, 2 * (subtotal1 + price(card)));
        });
        await test("Cấu hình khác lời chúc -> dòng riêng", async () => {
            const other = withCard();
            other.cardMessage = "Lời chúc khác";
            const c = await cart.addItemToCart(uA, other);
            assert.equal(c.items.length, 2);
        });
        await test("GiftBoxes KHÔNG bị thêm bản ghi rác (vẫn 3 vỏ hộp)", async () => {
            const [[n]] = await pool.query("SELECT COUNT(*) AS n FROM GiftBoxes");
            assert.equal(n.n, 3);
        });
        await test("Giá hiển thị trong giỏ đổi theo giá DB mới", () =>
            inRollback(async () => {
                // dùng pool riêng của service nên đổi thật rồi hoàn lại
                const before = (await cart.getCartByUserId(uA)).subtotal;
                await pool.query("UPDATE Products SET price = price + 1000 WHERE product_id = ?", [p1.product_id]);
                try {
                    const after = (await cart.getCartByUserId(uA)).subtotal;
                    // p1 có 2 đơn vị/hộp; 2 hộp ở dòng 1 + 1 hộp ở dòng 2 = 3 hộp -> +6000
                    assert.equal(after - before, 6000);
                } finally {
                    await pool.query("UPDATE Products SET price = price - 1000 WHERE product_id = ?", [p1.product_id]);
                }
            }));
        await test("Tăng số lượng vượt tồn kho -> 409", async () => {
            const c = await cart.getCartByUserId(uA);
            await assert.rejects(
                () => cart.updateItemQuantity(uA, c.items[0].cart_item_id, 99),
                (e) => e.statusCode === 409
            );
        });
        await test("User khác không sửa/xóa được dòng giỏ của người khác (IDOR) -> 404", async () => {
            const c = await cart.getCartByUserId(uA);
            const id = c.items[0].cart_item_id;
            await assert.rejects(() => cart.updateItemQuantity(uB, id, 1), (e) => e.statusCode === 404);
            await assert.rejects(() => cart.removeCartItem(uB, id), (e) => e.statusCode === 404);
        });
        await test("Gửi giá giả khi thêm vào giỏ -> vẫn tính giá server", async () => {
            await cart.removeCartItem(uA, (await cart.getCartByUserId(uA)).items[0].cart_item_id);
            const c = await cart.addItemToCart(uA, { ...cfg(), type: "custom", unitPrice: 1, price: 1 });
            const ours = c.items.find((i) => !i.cardId);
            assert.equal(ours.unit_price, subtotal1);
        });

        // --- Cart -> Order -> Admin ---
        console.log("\nE. Lưu xuyên Cart → Order → Admin");
        await test("Chốt đơn: ảnh chụp hộp/món/thiệp/lời chúc lưu được và Admin đọc lại đúng", () =>
            inRollback(async (conn) => {
                const resolved = await box.resolveCustomBox(conn, withCard());
                const [o] = await conn.query(
                    "INSERT INTO Orders (user_id, total_amount, discount_amount, status) VALUES (?, ?, 0, 'Chờ xác nhận')",
                    [uA, resolved.lineTotal]);
                await box.snapshotToOrder(conn, o.insertId, resolved);

                // Đổi giá sau khi đặt: đơn cũ KHÔNG được đổi theo
                await conn.query("UPDATE Products SET price = price + 5000 WHERE product_id = ?", [p1.product_id]);

                const details = await box.getOrderCustomBoxDetails(conn, o.insertId);
                assert.equal(details.length, 1);
                const d = details[0];
                assert.equal(d.box.code, gb1.box_code);
                assert.equal(d.items.length, 2);
                assert.equal(d.items.find((i) => i.code === p1.product_code).unitPrice, price(p1)); // giá lúc đặt
                assert.equal(d.card.code, card.product_code);
                assert.equal(d.cardMessage, "Vạn sự như ý");
                assert.equal(d.unitPrice, resolved.unitPrice);
                assert.equal(d.lineTotal, resolved.lineTotal);
            }));
    } finally {
        // dọn giỏ test
        await pool.query("DELETE FROM Carts WHERE user_id IN (?, ?)", [uA, uB]);
    }

    console.log(`\nKết quả: ${passed} đạt, ${failed} lỗi.`);
    await closeDatabase();
    process.exit(failed ? 1 : 0);
}

main().catch(async (err) => {
    console.error("\nTest dừng vì lỗi:", err.message);
    try { await closeDatabase(); } catch { /* bỏ qua */ }
    process.exit(1);
});
