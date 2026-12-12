// Why this is important
// - It only retrieves staff from the logged-in business.
// - It does not expose password hashes.
// - It excludes ordinary customers.
// - It includes employee roles and account status.


const db = require("../config/db");

const bcrypt = require("bcrypt");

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

// Create a new staff member
const createStaff = async (req, res) => {
    try {
        const { full_name, email, phone, password, role } = req.body;

        // Validate required fields
        if (!full_name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields."
            });
        }

        // Only allow these staff roles
        const allowedRoles = [
            "CASHIER",
            "WAITER",
            "CHEF",
            "DELIVERY_RIDER"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid staff role."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check if email already exists
        const [existingUser] = await db.query(
            "SELECT id FROM users WHERE email = ? LIMIT 1",
            [normalizedEmail]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered."
            });
        }

        // Encrypt password
        const passwordHash = await bcrypt.hash(password, 12);

        // Get business ID from authenticated admin
        const businessId = req.businessId;

        // Insert staff member
        const [result] = await db.query(
            `INSERT INTO users
            (business_id, full_name, email, phone, password_hash, role)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                full_name.trim(),
                normalizedEmail,
                phone || null,
                passwordHash,
                role
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Staff member created successfully.",
            staff_id: result.insertId
        });

    } catch (error) {
        console.error("Create staff error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create staff member."
        });
    }
};

// Update staff information
const updateStaff = async (req, res) => {
    try {
        const staffId = req.params.id;
        const { full_name, phone, role } = req.body;

        const allowedRoles = [
            "CASHIER",
            "WAITER",
            "CHEF",
            "DELIVERY_RIDER"
        ];

        // Check if at least one field is provided
        if (
            full_name === undefined &&
            phone === undefined &&
            role === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide information to update."
            });
        }

        if (full_name !== undefined && !full_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Full name cannot be empty."
            });
        }

        if (role !== undefined && !allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid staff role."
            });
        }

        // Check staff belongs to this business
        const [staff] = await db.query(
            `SELECT id FROM users
             WHERE id = ?
             AND business_id = ?
             AND role IN ('CASHIER', 'WAITER', 'CHEF', 'DELIVERY_RIDER')`,
            [staffId, req.businessId]
        );

        if (staff.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Staff member not found."
            });
        }

        // Update only provided fields
        const fields = [];
        const values = [];

        if (full_name !== undefined) {
            fields.push("full_name = ?");
            values.push(full_name.trim());
        }

        if (phone !== undefined) {
            fields.push("phone = ?");
            values.push(phone || null);
        }

        if (role !== undefined) {
            fields.push("role = ?");
            values.push(role);
        }

        values.push(staffId, req.businessId);

        await db.query(
            `UPDATE users
             SET ${fields.join(", ")}
             WHERE id = ? AND business_id = ?`,
            values
        );

        return res.status(200).json({
            success: true,
            message: "Staff information updated successfully."
        });

    } catch (error) {
        console.error("Update staff error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update staff information."
        });
    }
};



// Reset a staff member's password
const resetStaffPassword = async (req, res) => {
    try {
        const staffId = req.params.id;
        const { new_password } = req.body;

        if (!new_password || new_password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters."
            });
        }

        // Check that the staff member belongs to this business
        const [staff] = await db.query(
            `SELECT id FROM users
             WHERE id = ?
             AND business_id = ?
             AND role IN (
                'CASHIER',
                'WAITER',
                'CHEF',
                'DELIVERY_RIDER'
             )`,
            [staffId, req.businessId]
        );

        if (staff.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Staff member not found."
            });
        }

        // Hash the new password
        const passwordHash = await bcrypt.hash(new_password, 12);

        await db.query(
            `UPDATE users
             SET password_hash = ?
             WHERE id = ? AND business_id = ?`,
            [passwordHash, staffId, req.businessId]
        );

        return res.status(200).json({
            success: true,
            message: "Staff password reset successfully."
        });

    } catch (error) {
        console.error("Reset staff password error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to reset staff password."
        });
    }
};


// Deactivate a staff member
const deactivateStaff = async (req, res) => {
    try {
        const staffId = req.params.id;

        const [result] = await db.query(
            `UPDATE users
             SET status = 'INACTIVE'
             WHERE id = ?
             AND business_id = ?
             AND role IN (
                'CASHIER',
                'WAITER',
                'CHEF',
                'DELIVERY_RIDER'
             )
             AND status = 'ACTIVE'`,
            [staffId, req.businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Active staff member not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Staff member deactivated successfully."
        });

    } catch (error) {
        console.error("Deactivate staff error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to deactivate staff member."
        });
    }
};

// Reactivate a staff member
const activateStaff = async (req, res) => {
    try {
        const staffId = req.params.id;

        const [result] = await db.query(
            `UPDATE users
             SET status = 'ACTIVE'
             WHERE id = ?
             AND business_id = ?
             AND role IN (
                'CASHIER',
                'WAITER',
                'CHEF',
                'DELIVERY_RIDER'
             )
             AND status = 'INACTIVE'`,
            [staffId, req.businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Inactive staff member not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Staff member reactivated successfully."
        });

    } catch (error) {
        console.error("Activate staff error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to reactivate staff member."
        });
    }
};


module.exports = {
    getAllStaff,
    createStaff,
    updateStaff,
    deactivateStaff,
    activateStaff,
    resetStaffPassword
};