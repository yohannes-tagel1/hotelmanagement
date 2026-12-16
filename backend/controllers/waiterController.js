
const db = require("../config/db");

// WAITER: View orders that are READY
const getReadyOrders = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        const [orders] = await db.query(
            `SELECT
                o.id AS order_id,
                o.order_number,
                o.order_type,
                o.order_status,
                o.payment_status,
                o.total_amount,
                o.restaurant_table_id,
                o.pickup_queue_number,
                o.created_at,
                u.full_name AS waiter_name
             FROM orders o
             LEFT JOIN users u
                ON u.id = o.waiter_id
             WHERE o.business_id = ?
             AND o.order_status = 'READY'
             AND o.payment_status = 'PAID'
             AND o.order_type = 'DINE_IN'
             ORDER BY o.created_at ASC`,
            [businessId]
        );

        for (const order of orders) {
            const [items] = await db.query(
                `SELECT
                    oi.product_id,
                    p.product_name,
                    oi.quantity,
                    oi.unit_price,
                    oi.subtotal
                 FROM order_items oi
                 JOIN products p
                    ON p.id = oi.product_id
                 WHERE oi.order_id = ?
                 AND oi.business_id = ?`,
                [order.order_id, businessId]
            );

            order.items = items;
        }

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });

    } catch (error) {
        console.error("Get ready orders error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve ready orders."
        });
    }
};


// WAITER: Confirm DINE_IN food handover only
const confirmFoodHandover = async (req, res) => {
    try {
        const businessId = req.businessId;
        const orderId = req.params.id;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (!orderId || isNaN(Number(orderId))) {
            return res.status(400).json({
                success: false,
                message: "Valid order ID is required."
            });
        }

        const [result] = await db.query(
            `UPDATE orders
             SET order_status = 'COMPLETED'
             WHERE id = ?
             AND business_id = ?
             AND order_type = 'DINE_IN'
             AND order_status = 'READY'
             AND payment_status = 'PAID'`,
            [orderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "Dine-in order not found, not paid, or not ready for handover."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Dine-in food handover confirmed successfully.",
            order_id: Number(orderId),
            order_status: "COMPLETED"
        });

    } catch (error) {
        console.error("Confirm food handover error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm food handover."
        });
    }
};


// STAFF: Confirm TAKEAWAY customer collection
const confirmTakeawayCollection = async (req, res) => {
    try {
        const businessId = req.businessId;
        const orderId = req.params.id;
        const staffId = req.user.id;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (!orderId || isNaN(Number(orderId))) {
            return res.status(400).json({
                success: false,
                message: "Valid order ID is required."
            });
        }

        const [result] = await db.query(
            `UPDATE orders
             SET order_status = 'COMPLETED',
                 collected_at = NOW(),
                 collected_by = ?
             WHERE id = ?
             AND business_id = ?
             AND order_type = 'TAKEAWAY'
             AND order_status = 'READY'
             AND payment_status = 'PAID'
             AND collected_at IS NULL`,
            [staffId, orderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "Takeaway order not found, not paid, not ready, or already collected."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Takeaway collection confirmed successfully.",
            order_id: Number(orderId),
            order_status: "COMPLETED"
        });

    } catch (error) {
        console.error("Confirm takeaway collection error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm takeaway collection."
        });
    }
};


module.exports = {
    getReadyOrders,
    confirmFoodHandover,
    confirmTakeawayCollection
};
