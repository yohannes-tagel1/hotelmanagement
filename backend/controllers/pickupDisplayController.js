
const db = require("../config/db");

// PUBLIC: Get today's takeaway orders for one business
const getPublicPickupOrders = async (req, res) => {
    try {
        const { display_key } = req.params;

        if (!display_key || !/^[a-f0-9]{64}$/i.test(display_key)) {
            return res.status(401).json({
                success: false,
                message: "Invalid display access key."
            });
        }

        // Verify the public display key
        const [businesses] = await db.query(
            `SELECT business_id
             FROM business_pickup_display_keys
             WHERE display_key = ?
             AND is_active = 1
             LIMIT 1`,
            [display_key]
        );

        if (businesses.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid or inactive display access key."
            });
        }

        const businessId = businesses[0].business_id;

        // Use Ethiopia's business date
        const businessDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Addis_Ababa",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());

        // Retrieve only public pickup information
        const [orders] = await db.query(
            `SELECT
                pickup_queue_number,
                CASE
                    WHEN order_status = 'COMPLETED' THEN 'COLLECTED'
                    WHEN order_status = 'READY' THEN 'READY'
                    WHEN order_status = 'PREPARING' THEN 'PREPARING'
                    ELSE 'RECEIVED'
                END AS display_status
             FROM orders
             WHERE business_id = ?
             AND order_type = 'TAKEAWAY'
             AND pickup_date = ?
             AND order_status != 'CANCELLED'
             AND payment_status = 'PAID'
             ORDER BY pickup_queue_number ASC`,
            [businessId, businessDate]
        );

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders.map(order => ({
                queue_number: String(order.pickup_queue_number).padStart(3, "0"),
                status: order.display_status
            }))
        });

    } catch (error) {
        console.error("Public pickup display error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pickup orders."
        });
    }
};

module.exports = {
    getPublicPickupOrders
};
