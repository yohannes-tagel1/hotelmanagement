
const db = require("../config/db");

// CHEF: View paid orders waiting for preparation
const getApprovedOrders = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        // Get orders whose payments are verified
        const [orders] = await db.execute(
            `SELECT
                o.id AS order_id,
                o.order_number,
                o.order_type,
                o.order_status,
                o.payment_status,
                o.total_amount,
                o.restaurant_table_id,
                o.created_at,
                u.full_name AS waiter_name
             FROM orders o
             LEFT JOIN users u
                ON u.id = o.waiter_id
             WHERE o.business_id = ?
             AND o.payment_status = 'PAID'
             AND o.order_status IN ('PENDING', 'CONFIRMED', 'PREPARING')
             ORDER BY o.created_at ASC`,
            [businessId]
        );

        // Get products for each order
        for (const order of orders) {
            const [items] = await db.execute(
                `SELECT
                    oi.product_id,
                    p.product_name,
                    oi.quantity,
                    oi.unit_price,
                    oi.subtotal,
                    oi.notes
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
        console.error("Get approved orders error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve approved orders."
        });
    }
};


// CHEF: Start preparing an order
const startPreparingOrder = async (req, res) => {
    try {
        const businessId = req.businessId;
        const orderId = Number(req.params.id);

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const [result] = await db.execute(
            `UPDATE orders
             SET order_status = 'PREPARING'
             WHERE id = ?
             AND business_id = ?
             AND payment_status = 'PAID'
             AND order_status IN ('PENDING', 'CONFIRMED')`,
            [orderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "Order not found, unpaid, or not ready for preparation."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order preparation started successfully.",
            order_id: orderId,
            order_status: "PREPARING"
        });

    } catch (error) {
        console.error("Start preparation error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to start order preparation."
        });
    }
};


// CHEF: Mark an order as READY
const markOrderReady = async (req, res) => {
    try {
        const businessId = req.businessId;
        const orderId = Number(req.params.id);

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const [result] = await db.execute(
            `UPDATE orders
             SET order_status = 'READY'
             WHERE id = ?
             AND business_id = ?
             AND payment_status = 'PAID'
             AND order_status = 'PREPARING'`,
            [orderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "Order must be paid and preparing before it can be marked ready."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order marked as READY successfully.",
            order_id: orderId,
            order_status: "READY"
        });

    } catch (error) {
        console.error("Mark order ready error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to mark order ready."
        });
    }
};


module.exports = {
    getApprovedOrders,
    startPreparingOrder,
    markOrderReady
};
