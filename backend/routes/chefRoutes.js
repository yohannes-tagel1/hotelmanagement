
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
const checkPermission = require("../middleware/permissionMiddleware");

// CHEF: View paid orders
router.get(
    "/approved-orders",
    protect,
    requireBusiness,
    checkPermission("view_approved_orders"),
    getApprovedOrders
);

// CHEF: Start preparing an order
router.put(
    "/orders/:id/prepare",
    protect,
    requireBusiness,
    checkPermission("prepare_food"),
    startPreparingOrder
);

// CHEF: Mark an order as READY
router.put(
    "/orders/:id/ready",
    protect,
    requireBusiness,
    checkPermission("mark_food_ready"),
    markOrderReady
);

module.exports = router;
