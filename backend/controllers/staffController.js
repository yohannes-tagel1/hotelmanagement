// Why this is important
// - It only retrieves staff from the logged-in business.
// - It does not expose password hashes.
// - It excludes ordinary customers.
// - It includes employee roles and account status.


const db = require("../config/db");

// Get all staff members
const getAllStaff = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [staff] = await db.query(
            `SELECT
                id,
                full_name,
                email,
                phone,
                role,
                status,
                created_at
             FROM users
             WHERE business_id = ?
             AND role IN (
                'BUSINESS_ADMIN',
                'CASHIER',
                'WAITER',
                'CHEF',
                'DELIVERY_RIDER'
             )
             ORDER BY created_at DESC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            total_staff: staff.length,
            staff: staff
        });

    } catch (error) {
        console.error("Get staff error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve staff."
        });
    }
};

module.exports = {
    getAllStaff
};
