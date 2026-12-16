
const express = require("express");
const router = express.Router();

const {
    getReadyOrders,
    confirmFoodHandover,
    confirmTakeawayCollection
} = require("../controllers/waiterController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

router.use(protect, requireBusiness, checkSubscription);

// View READY dine-in orders
router.get(
    "/ready-orders",
    checkPermission("view_ready_orders"),
    getReadyOrders
);

// Confirm DINE_IN handover
router.put(
    "/orders/:id/confirm-handover",
    checkPermission("confirm_order_delivery"),
    confirmFoodHandover
);

// Confirm TAKEAWAY customer collection
router.put(
    "/orders/:id/confirm-takeaway-collection",
    checkPermission("confirm_takeaway_collection"),
    confirmTakeawayCollection
);

module.exports = router;
