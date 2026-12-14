
const express = require("express");
const router = express.Router();

// Controllers
const {
    getApprovedOrders,
    startPreparingOrder,
    markOrderReady
} = require("../controllers/chefController");

// Middleware
const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All Chef routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// CHEF: View paid orders
router.get(
    "/approved-orders",
    checkPermission("view_approved_orders"),
    getApprovedOrders
);

// CHEF: Start preparing an order
router.put(
    "/orders/:id/prepare",
    checkPermission("prepare_food"),
    startPreparingOrder
);

// CHEF: Mark an order as READY
router.put(
    "/orders/:id/ready",
    checkPermission("mark_food_ready"),
    markOrderReady
);

module.exports = router;
