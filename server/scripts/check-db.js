const {
    getPool,
    checkDatabase,
    closeDatabase
} = require("../db");

async function main() {
    try {
        const connected = await checkDatabase();

        if (!connected) {
            throw new Error("Connection failed");
        }

        console.log("PASS: SELECT 1");

        const [info] = await getPool().query(`
            SELECT
                VERSION() AS mysql_version,
                DATABASE() AS database_name
        `);

        console.table(info);

        // Chỉ đọc sản phẩm khi STT 35 đã sẵn sàng
        if (process.argv.includes("--products")) {
            const [products] = await getPool().query(`
                SELECT
                    product_id,
                    name,
                    price,
                    stock
                FROM Products
                WHERE is_active = TRUE
                LIMIT 1
            `);

            if (products.length === 0) {
                console.log(
                    "No active products found"
                );
                process.exitCode = 1;
            } else {
                console.table(products);
                console.log(
                    "PASS: Product read from MySQL"
                );
            }
        }

    } catch (error) {
        console.error(
            "FAIL:",
            error.code || "DATABASE_CHECK_FAILED"
        );

        process.exitCode = 1;

    } finally {
        await closeDatabase();
    }
}

main();