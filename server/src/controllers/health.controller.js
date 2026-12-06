const {
    checkDatabase
} = require("../../db");

// Kiểm tra Express Server
function getHealth(req, res) {
    res.status(200).json({
        success: true,
        message: "Sap Tet API is running",
        data: {
            server: "connected"
        }
    });
}

// Kiểm tra kết nối MySQL
async function getDatabaseHealth(req, res) {
    try {
        const connected = await checkDatabase();

        if (!connected) {
            return res.status(503).json({
                success: false,
                message: "Database unavailable",
                error: {
                    code: "DATABASE_UNAVAILABLE"
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: "MySQL connection successful",
            data: {
                database: "connected"
            }
        });

    } catch (error) {
        console.error(
            "Database health check:",
            error.code || "UNKNOWN_ERROR"
        );

        return res.status(503).json({
            success: false,
            message: "Database unavailable",
            error: {
                code: "DATABASE_UNAVAILABLE"
            }
        });
    }
}

module.exports = {
    getHealth,
    getDatabaseHealth
};