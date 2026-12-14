
// What this controller does
// 1. Calculates restaurant revenue from verified restaurant payments.
// 2. Calculates room revenue from verified room payments.
// 3. Calculates expenses for the selected dates.
// 4. Calculates profit.
// 5. Shows inventory quantities and stock value.
// 6. Identifies low-stock items.
// 7. Keeps all reports restricted to the logged-in business.



const db = require("../config/db");

// 1. DAILY, WEEKLY OR MONTHLY FINANCIAL REPORT
const getFinancialReport = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { start_date, end_date } = req.query;

        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business context is required."
            });
        }

        if (!start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "Start date and end date are required."
            });
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        const isValidDate = (date) =>
            datePattern.test(date) &&
            !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
            new Date(`${date}T00:00:00Z`)
                .toISOString()
                .slice(0, 10) === date;

        if (!isValidDate(start_date) || !isValidDate(end_date) ||
            start_date > end_date) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid dates in YYYY-MM-DD format."
            });
        }

        // Restaurant revenue
        const [restaurantRows] = await db.query(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM payments
             WHERE business_id = ?
             AND order_id IS NOT NULL
             AND payment_status = 'VERIFIED'
             AND verified_at >= ?
             AND verified_at < DATE_ADD(?, INTERVAL 1 DAY)`,
            [
                businessId,
                `${start_date} 00:00:00`,
                `${end_date} 00:00:00`
            ]
        );

        // Room booking revenue
        const [roomRows] = await db.query(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM payments
             WHERE business_id = ?
             AND booking_id IS NOT NULL
             AND payment_status = 'VERIFIED'
             AND verified_at >= ?
             AND verified_at < DATE_ADD(?, INTERVAL 1 DAY)`,
            [
                businessId,
                `${start_date} 00:00:00`,
                `${end_date} 00:00:00`
            ]
        );

        // Business expenses
        const [expenseRows] = await db.query(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM expenses
             WHERE business_id = ?
             AND expense_date BETWEEN ? AND ?`,
            [businessId, start_date, end_date]
        );

        const restaurantRevenue = Number(restaurantRows[0].total);
        const roomRevenue = Number(roomRows[0].total);
        const totalRevenue = restaurantRevenue + roomRevenue;
        const totalExpenses = Number(expenseRows[0].total);

        return res.status(200).json({
            success: true,
            period: {
                start_date,
                end_date
            },
            data: {
                restaurantRevenue,
                roomRevenue,
                totalRevenue,
                totalExpenses,
                profit: Number((totalRevenue - totalExpenses).toFixed(2))
            }
        });

    } catch (error) {
        console.error("Financial report error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate financial report."
        });
    }
};


// 2. INVENTORY SUMMARY AND LOW STOCK ALERTS
const getInventoryReport = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(400).json({
                success: false,
                message: "Business context is required."
            });
        }

        const [items] = await db.query(
            `SELECT
                id,
                item_name,
                unit,
                current_quantity,
                minimum_quantity,
                unit_cost,
                (current_quantity * unit_cost) AS stock_value,
                status,
                CASE
                    WHEN current_quantity <= minimum_quantity
                    THEN 'LOW STOCK'
                    ELSE 'NORMAL'
                END AS stock_alert
             FROM inventory_items
             WHERE business_id = ?
             ORDER BY item_name ASC`,
            [businessId]
        );

        const lowStockItems = items.filter(
            item => item.stock_alert === "LOW STOCK"
        );

        const totalStockValue = items.reduce(
            (total, item) => total + Number(item.stock_value),
            0
        );

        return res.status(200).json({
            success: true,
            count: items.length,
            lowStockCount: lowStockItems.length,
            totalStockValue: Number(totalStockValue.toFixed(2)),
            lowStockItems,
            data: items
        });

    } catch (error) {
        console.error("Inventory report error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate inventory report."
        });
    }
};


module.exports = {
    getFinancialReport,
    getInventoryReport
};
