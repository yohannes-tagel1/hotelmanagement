// The backend checks:
// 1. Who is logged in?
// 2. What is their role?
// 3. Does that role have manage_users permission?
// 4. If yes, allow the request.
// 5. If no, return 403 Forbidden.
// Important: This middleware checks role permissions globally. We will still enforce business_id isolation so one business cannot manage another business's employees.


const db = require("../config/db");

const checkPermission = (permissionKey) => {
    return async (req, res, next) => {
        try {
            // Check authenticated user
            if (!req.user || !req.user.role) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required."
                });
            }

            // Check permission from database
            const [rows] = await db.query(
                `SELECT p.id
                 FROM permissions p
                 JOIN role_permissions rp
                    ON p.id = rp.permission_id
                 WHERE rp.role = ?
                 AND p.permission_key = ?
                 LIMIT 1`,
                [req.user.role, permissionKey]
            );

            // Permission not found
            if (rows.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: "You do not have permission to perform this action."
                });
            }

            // Permission granted
            next();

        } catch (error) {
            console.error("Permission check error:", error.message);

            return res.status(500).json({
                success: false,
                message: "Failed to verify permission."
            });
        }
    };
};

module.exports = checkPermission;
