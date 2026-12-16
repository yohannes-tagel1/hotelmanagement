
const db = require("../config/db");

// ============================================
// CHEF: VIEW PAID ORDERS FOR KITCHEN DISPLAY
// ============================================
const getApprovedOrders = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        // Get all paid orders waiting for preparation
        // PREPARING orders appear first.
        // Other orders are arranged by oldest first.
        const [orders] = await db.execute(
            `SELECT
                o.id AS order_id,
                o.order_number,
                o.order_type,
                o.order_status,
                o.payment_status,
                o.total_amount,
                o.restaurant_table_id,
                o.pickup_queue_number,
                o.pickup_date,
                o.created_at,
                o.ready_at,

                TIMESTAMPDIFF(
                    MINUTE,
                    o.created_at,
                    NOW()
                ) AS waiting_minutes,

                u.full_name AS waiter_name

             FROM orders o

             LEFT JOIN users u
                ON u.id = o.waiter_id

             WHERE o.business_id = ?
             AND o.payment_status = 'PAID'
             AND o.order_status IN (
                'PENDING',
                'CONFIRMED',
                'PREPARING'
             )

             ORDER BY
                CASE
                    WHEN o.order_status = 'PREPARING' THEN 0
                    ELSE 1
                END ASC,
                o.created_at ASC`,
            [businessId]
        );

        // If there are no kitchen orders
        if (orders.length === 0) {
            return res.status(200).json({
                success: true,
                count: 0,
                data: []
            });
        }

        // Get all order items in one query
        const orderIds = orders.map(order => order.order_id);

        const placeholders = orderIds.map(() => "?").join(",");

        const [items] = await db.execute(
            `SELECT
                oi.order_id,
                oi.product_id,
                p.product_name,
                oi.quantity,
                oi.unit_price,
                oi.subtotal,
                oi.notes,

                COALESCE(
                    p.preparation_time_minutes,
                    c.preparation_time_minutes,
                    10
                ) AS preparation_time_minutes,

                CASE
                    WHEN p.preparation_time_minutes IS NOT NULL
                    THEN 'PRODUCT'
                    ELSE 'CATEGORY'
                END AS preparation_time_source

             FROM order_items oi

             JOIN products p
                ON p.id = oi.product_id
                AND p.business_id = oi.business_id

             LEFT JOIN categories c
                ON c.id = p.category_id
                AND c.business_id = p.business_id

             WHERE oi.business_id = ?
             AND oi.order_id IN (${placeholders})

             ORDER BY oi.order_id ASC`,
            [businessId, ...orderIds]
        );

        // Attach items and preparation estimates to each order
        for (const order of orders) {

            order.items = items.filter(
                item => item.order_id === order.order_id
            );

            let estimatedPreparationMinutes = 0;

            for (const item of order.items) {

                const preparationTime = Number(
                    item.preparation_time_minutes
                );

                const quantity = Number(item.quantity);

                // Estimated preparation workload for this item
                item.estimated_prep_minutes =
                    preparationTime * quantity;

                estimatedPreparationMinutes +=
                    item.estimated_prep_minutes;
            }

            // Total estimated preparation workload
            order.estimated_prep_minutes =
                estimatedPreparationMinutes;

            // Simple kitchen priority classification
            if (order.order_status === "PREPARING") {
                order.kitchen_priority = "IN_PROGRESS";
            } else {
                order.kitchen_priority = "WAITING";
            }
        }

        return res.status(200).json({
            success: true,
            count: orders.length,
            message: "Kitchen orders retrieved successfully.",
            data: orders
        });

    } catch (error) {
        console.error(
            "Get approved orders error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve kitchen orders."
        });
    }
};


// ============================================
// CHEF: START PREPARING AN ORDER
// ============================================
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

        if (!Number.isSafeInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        // Only paid orders can enter preparation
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
                message:
                    "Order not found, unpaid, or not ready for preparation."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order preparation started successfully.",
            order_id: orderId,
            order_status: "PREPARING"
        });

    } catch (error) {
        console.error(
            "Start preparation error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to start order preparation."
        });
    }
};


// ============================================
// CHEF: MARK AN ORDER AS READY
// ============================================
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

        if (!Number.isSafeInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        // Record when the kitchen finishes preparing the order
        const [result] = await db.execute(
            `UPDATE orders
             SET
                order_status = 'READY',
                ready_at = NOW()
             WHERE id = ?
             AND business_id = ?
             AND payment_status = 'PAID'
             AND order_status = 'PREPARING'`,
            [orderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message:
                    "Order must be paid and preparing before it can be marked ready."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order marked as READY successfully.",
            order_id: orderId,
            order_status: "READY"
        });

    } catch (error) {
        console.error(
            "Mark order ready error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to mark order ready."
        });
    }
};


// ============================================
// EXPORT CONTROLLERS
// ============================================
module.exports = {
    getApprovedOrders,
    startPreparingOrder,
    markOrderReady
};
