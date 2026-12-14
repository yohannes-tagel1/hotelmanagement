
const express = require("express");
const router = express.Router();

const {
    getReadyOrders,
    confirmFoodHandover
} = require("../controllers/waiterController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All Waiter routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// WAITER: View ready orders
router.get(
    "/ready-orders",
    checkPermission("view_ready_orders"),
    getReadyOrders
);

// WAITER: Confirm food handover
router.put(
    "/orders/:id/confirm-handover",
    checkPermission("confirm_order_delivery"),
    confirmFoodHandover
);

module.exports = router;
