
const express = require("express");
const router = express.Router();

const {
    getMyOrders,
    trackMyOrder,
    addMyAddress,
    createCustomerOrder,
    createTakeawayOrder
} = require("../controllers/customerController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All Customer routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// CUSTOMER: View all their orders
router.get(
    "/my-orders",
    checkPermission("view_orders"),
    getMyOrders
);

// CUSTOMER: Track one specific order
router.get(
    "/my-orders/:id",
    checkPermission("view_orders"),
    trackMyOrder
);

// CUSTOMER: Save delivery address
router.post(
    "/addresses",
    checkPermission("submit_orders"),
    addMyAddress
);

// CUSTOMER: Create delivery order
router.post(
    "/orders",
    checkPermission("submit_orders"),
    createCustomerOrder
);

// CUSTOMER: Create takeaway order
router.post(
    "/takeaway-orders",
    checkPermission("submit_orders"),
    createTakeawayOrder
);

module.exports = router;
