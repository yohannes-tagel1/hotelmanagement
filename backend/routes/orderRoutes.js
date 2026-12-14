
const express = require("express");
const router = express.Router();

const { createOrder } = require("../controllers/orderController");
const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// WAITER creates an order
router.post(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("submit_orders"),
    createOrder
);

module.exports = router;
