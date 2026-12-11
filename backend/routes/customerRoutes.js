
const express = require("express");
const router = express.Router();

const {
    getMyOrders,
    trackMyOrder,
    addMyAddress,
    createCustomerOrder
} = require("../controllers/customerController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// CUSTOMER: View all their orders
router.get(
    "/my-orders",
    protect,
    requireBusiness,
    checkPermission("view_orders"),
    getMyOrders
);

// CUSTOMER: Track one specific order
router.get(
    "/my-orders/:id",
    protect,
    requireBusiness,
    checkPermission("view_orders"),
    trackMyOrder
);

// CUSTOMER: Save delivery address
router.post(
    "/addresses",
    protect,
    requireBusiness,
    checkPermission("submit_orders"),
    addMyAddress
);

// CUSTOMER: Create delivery order
router.post(
    "/orders",
    protect,
    requireBusiness,
    checkPermission("submit_orders"),
    createCustomerOrder
);

module.exports = router;
