// What does this controller do?
// - Checks required information.
// - Validates the business type.
// - Checks whether the email already exists.
// - Saves the new business in MySQL.
// Security note: This is only the business-record creation stage. It does not yet create an owner account or activate a trial. We'll implement those together using a database transaction so they succeed or roll back as one operation.



const db = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const registerBusiness = async (req, res) => {
    const {
        business_name,
        business_type,
        owner_name,
        email,
        phone,
        address,
        city,
        password
    } = req.body;

    // 1. Validate required fields
    if (
        !business_name ||
        !business_type ||
        !owner_name ||
        !email ||
        !password
    ) {
        return res.status(400).json({
            success: false,
            message: "Please provide all required fields."
        });
    }

    // 2. Validate business type
    const allowedTypes = [
        "HOTEL",
        "RESTAURANT",
        "SUPERMARKET",
        "BUTIC"
    ];

    if (!allowedTypes.includes(business_type)) {
        return res.status(400).json({
            success: false,
            message: "Invalid business type."
        });
    }

    // 3. Validate password
    if (password.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Password must contain at least 8 characters."
        });
    }

    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        const normalizedEmail = email.trim().toLowerCase();

        // Hash the owner's password
        const passwordHash = await bcrypt.hash(password, 12);

        // Start database transaction
        await connection.beginTransaction();
        transactionStarted = true;

        // 4. Check whether business email already exists
        const [existingBusiness] = await connection.query(
            "SELECT id FROM businesses WHERE email = ? LIMIT 1",
            [normalizedEmail]
        );

        if (existingBusiness.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "Business email already exists."
            });
        }

        // 5. Check whether owner email already exists
        const [existingUser] = await connection.query(
            "SELECT id FROM users WHERE email = ? LIMIT 1",
            [normalizedEmail]
        );

        if (existingUser.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: "Owner email already exists."
            });
        }

        // 6. Find active Starter plan
        const [plans] = await connection.query(
            `SELECT id FROM subscription_plans
             WHERE plan_name = ? AND status = ?
             LIMIT 1`,
            ["Starter", "ACTIVE"]
        );

        if (plans.length === 0) {
            throw new Error("Active Starter plan not found.");
        }

        const starterPlanId = plans[0].id;

        // 7. Create business
        const [businessResult] = await connection.query(
            `INSERT INTO businesses
            (business_name, business_type, owner_name, email,
             phone, address, city)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                business_name,
                business_type,
                owner_name,
                normalizedEmail,
                phone || null,
                address || null,
                city || null
            ]
        );

        const businessId = businessResult.insertId;

        // 8. Create owner account
        const [userResult] = await connection.query(
            `INSERT INTO users
            (business_id, full_name, email, phone, password_hash, role)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                owner_name,
                normalizedEmail,
                phone || null,
                passwordHash,
                "BUSINESS_ADMIN"
            ]
        );

        const ownerUserId = userResult.insertId;

        // 9. Activate 7-day free trial
        await connection.query(
            `INSERT INTO business_subscriptions
            (business_id, plan_id, subscription_status,
             trial_start, trial_end)
            VALUES (?, ?, 'TRIAL', NOW(),
                    DATE_ADD(NOW(), INTERVAL 7 DAY))`,
            [businessId, starterPlanId]
        );

        // 10. Save all operations
        await connection.commit();
        transactionStarted = false;
        // 11. Generate JWT token for business owner
const token = jwt.sign(
    {
        id: ownerUserId,
        business_id: businessId,
        role: "BUSINESS_ADMIN"
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
);

        return res.status(201).json({
    success: true,
    message: "Business registered successfully. Your 7-day free trial has started.",

    token: token,

    user: {
        id: ownerUserId,
        full_name: owner_name,
        email: normalizedEmail,
        business_id: businessId,
        role: "BUSINESS_ADMIN"
    },

    business: {
        id: businessId,
        business_name: business_name,
        business_type: business_type
    },

    subscription: {
        status: "TRIAL",
        trial_days: 7
    }
});

    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }

        console.error("Business registration error:", error.message);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This email is already registered."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Business registration failed."
        });

    } finally {
        connection.release();
    }
};



const getBusinessProfile = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [rows] = await db.query(
            `SELECT
                id,
                business_name,
                business_type,
                owner_name,
                email,
                phone,
                address,
                city,
                status,
                created_at
             FROM businesses
             WHERE id = ?
             LIMIT 1`,
            [businessId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Business not found."
            });
        }

        return res.status(200).json({
            success: true,
            business: rows[0]
        });

    } catch (error) {
        console.error("Get business profile error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve business profile."
        });
    }
};


const getDashboardSummary = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [rows] = await db.query(
            `SELECT
                (
                    SELECT COUNT(*)
                    FROM orders
                    WHERE business_id = ?
                    AND order_status != 'CANCELLED'
                ) AS total_orders,

                (
                    SELECT COALESCE(SUM(amount), 0)
                    FROM payments
                    WHERE business_id = ?
                    AND payment_status = 'VERIFIED'
                ) AS total_revenue,

                (
                    SELECT COUNT(DISTINCT customer_id)
                    FROM orders
                    WHERE business_id = ?
                    AND customer_id IS NOT NULL
                ) AS total_customers,

                (
                    SELECT COUNT(*)
                    FROM products
                    WHERE business_id = ?
                ) AS total_products
            `,
            [
                businessId,
                businessId,
                businessId,
                businessId
            ]
        );

        return res.status(200).json({
            success: true,
            dashboard: rows[0]
        });

    } catch (error) {
        console.error("Dashboard summary error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve dashboard summary."
        });
    }
};





module.exports = {
    registerBusiness,
    getBusinessProfile,
    getDashboardSummary
};

