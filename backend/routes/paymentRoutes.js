
const express = require("express");
const router = express.Router();

const {
    getUnpaidOrders,
    recordPayment,
    getPendingPayments,
    verifyPayment
} = require("../controllers/paymentController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// CASHIER: View unpaid orders
router.get(
    "/unpaid-orders",
    protect,
    requireBusiness,
    checkPermission("view_orders"),
    getUnpaidOrders
);

// CASHIER: Record payment
router.post(
    "/record",
    protect,
    requireBusiness,
    checkPermission("record_payments"),
    recordPayment
);

// CASHIER: View pending digital payments
router.get(
    "/pending-payments",
    protect,
    requireBusiness,
    checkPermission("verify_payments"),
    getPendingPayments
);

// CASHIER: Approve or reject payment
router.put(
    "/:id/verify",
    protect,
    requireBusiness,
    checkPermission("verify_payments"),
    verifyPayment
);

module.exports = router;
