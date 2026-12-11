
const db = require("../config/db");

// RIDER: View deliveries assigned to the logged-in rider
const getAssignedDeliveries = async (req, res) => {
    try {
        const riderId = req.user.id;
        const businessId = req.businessId;

        const [deliveries] = await db.query(
            `SELECT
                d.id AS delivery_id,
                d.order_id,
                o.order_number,
                d.delivery_status,
                d.delivery_address_id,
                a.full_address,
                a.city,
                a.phone AS delivery_phone,
                u.full_name AS customer_name,
                u.phone AS customer_phone,
                o.total_amount,
                d.assigned_at,
                d.created_at
             FROM deliveries d
             JOIN orders o
                ON o.id = d.order_id
             JOIN customer_addresses a
                ON a.id = d.delivery_address_id
             JOIN users u
                ON u.id = d.customer_id
             WHERE d.rider_id = ?
             AND d.business_id = ?
             ORDER BY d.created_at DESC`,
            [riderId, businessId]
        );

        return res.status(200).json({
            success: true,
            count: deliveries.length,
            data: deliveries
        });

    } catch (error) {
        console.error("Get assigned deliveries error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve assigned deliveries."
        });
    }
};




// RIDER: Accept an assigned delivery
const acceptDelivery = async (req, res) => {
    try {
        const riderId = req.user.id;
        const businessId = req.businessId;
        const deliveryId = req.params.id;

        const [result] = await db.query(
            `UPDATE deliveries
             SET delivery_status = 'ACCEPTED',
                 accepted_at = CURRENT_TIMESTAMP
             WHERE id = ?
             AND rider_id = ?
             AND business_id = ?
             AND delivery_status = 'ASSIGNED'`,
            [deliveryId, riderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery not found, not assigned to you, or already accepted."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Delivery accepted successfully."
        });

    } catch (error) {
        console.error("Accept delivery error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to accept delivery."
        });
    }
};


// RIDER: Confirm pickup of an accepted delivery
const pickupDelivery = async (req, res) => {
    try {
        const riderId = req.user.id;
        const businessId = req.businessId;
        const deliveryId = req.params.id;

        const [result] = await db.query(
            `UPDATE deliveries
             SET delivery_status = 'PICKED_UP',
                 picked_up_at = CURRENT_TIMESTAMP
             WHERE id = ?
             AND rider_id = ?
             AND business_id = ?
             AND delivery_status = 'ACCEPTED'`,
            [deliveryId, riderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery not found, not assigned to you, or not yet accepted."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Delivery pickup confirmed successfully."
        });

    } catch (error) {
        console.error("Pickup delivery error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm delivery pickup."
        });
    }
};



 // RIDER: Mark delivery as in transit
const startDelivery = async (req, res) => {
    try {
        const riderId = req.user.id;
        const businessId = req.businessId;
        const deliveryId = req.params.id;

        const [result] = await db.query(
            `UPDATE deliveries
             SET delivery_status = 'IN_TRANSIT'
             WHERE id = ?
             AND rider_id = ?
             AND business_id = ?
             AND delivery_status = 'PICKED_UP'`,
            [deliveryId, riderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery not found, not assigned to you, or not yet picked up."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Delivery is now in transit."
        });

    } catch (error) {
        console.error("Start delivery error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update delivery status."
        });
    }
};



 // RIDER: Confirm successful delivery
const completeDelivery = async (req, res) => {
    try {
        const riderId = req.user.id;
        const businessId = req.businessId;
        const deliveryId = req.params.id;

        const [result] = await db.query(
            `UPDATE deliveries
             SET delivery_status = 'DELIVERED',
                 delivered_at = CURRENT_TIMESTAMP
             WHERE id = ?
             AND rider_id = ?
             AND business_id = ?
             AND delivery_status = 'IN_TRANSIT'`,
            [deliveryId, riderId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery not found, not assigned to you, or not in transit."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Delivery completed successfully."
        });

    } catch (error) {
        console.error("Complete delivery error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to complete delivery."
        });
    }
};






module.exports = {
    getAssignedDeliveries,
    acceptDelivery,
    pickupDelivery,
    completeDelivery,
    startDelivery
};