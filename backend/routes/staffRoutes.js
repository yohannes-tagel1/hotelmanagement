// What each middleware does
// 1. protect — verifies the JWT token.
// 2. requireBusiness — identifies the logged-in business.
// 3. checkPermission — checks manage_users.
// 4. getAllStaff — retrieves employees from that business.


const express = require("express");
const router = express.Router();

const {
    getAllStaff,
    createStaff,
    updateStaff,
    deactivateStaff,
    activateStaff,
    resetStaffPassword
} = require("../controllers/staffController");
const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all staff members
router.get(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    getAllStaff
);

router.post(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    createStaff
);

router.put(
    "/:id",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    updateStaff
);

router.patch(
    "/:id/deactivate",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    deactivateStaff
);

// Activate staff
router.patch(
    "/:id/activate",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    activateStaff
);
// BUSINESS ADMIN: Reset a staff member's password
router.patch(
    "/:id/reset-password",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    resetStaffPassword
);


module.exports = router;
