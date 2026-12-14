
const express = require("express");
const router = express.Router();

const {
    getUnpaidOrders,
    recordPayment,
    getPendingPayments,
    verifyPayment,
    recordRoomBookingPayment,
    verifyRoomBookingPayment,
    getPendingRoomBookingPayments
} = require("../controllers/paymentController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All restaurant and room-booking payment routes
// require authentication, business access, and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// CASHIER: View unpaid orders
router.get(
    "/unpaid-orders",
    checkPermission("view_orders"),
    getUnpaidOrders
);

// CASHIER: Record payment
router.post(
    "/record",
    checkPermission("record_payments"),
    recordPayment
);

// CASHIER: View pending digital payments
router.get(
    "/pending-payments",
    checkPermission("verify_payments"),
    getPendingPayments
);

// CASHIER: Approve or reject payment
router.put(
    "/:id/verify",
    checkPermission("verify_payments"),
    verifyPayment
);

// ROOM BOOKING PAYMENTS
router.post(
    "/room-bookings/record",
    recordRoomBookingPayment
);

router.put(
    "/room-bookings/:id/verify",
    checkPermission("verify_payments"),
    verifyRoomBookingPayment
);

// CASHIER: View pending room booking payments
router.get(
    "/room-bookings/pending-payments",
    checkPermission("verify_payments"),
    getPendingRoomBookingPayments
);

module.exports = router;
