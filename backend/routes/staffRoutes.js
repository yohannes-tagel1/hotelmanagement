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
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all staff members
router.get(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    getAllStaff
);

// Create staff member
router.post(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    createStaff
);

// Update staff member
router.put(
    "/:id",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    updateStaff
);

// Deactivate staff member
router.patch(
    "/:id/deactivate",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    deactivateStaff
);

// Activate staff member
router.patch(
    "/:id/activate",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    activateStaff
);

// Reset staff password
router.patch(
    "/:id/reset-password",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_users"),
    resetStaffPassword
);

module.exports = router;
