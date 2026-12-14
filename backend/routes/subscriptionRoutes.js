
const express = require("express");
const router = express.Router();

const {
    getSubscriptionPlans,
    requestSubscriptionPayment,
    getPendingSubscriptionPayments,
    verifySubscriptionPayment,
    getMySubscription
} = require("../controllers/subscriptionController");


const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// View active subscription plans
router.get("/plans", protect, getSubscriptionPlans);

// Business Admin requests subscription payment
router.post(
    "/request-payment",
    protect,
    requireBusiness,
    authorizeRoles("BUSINESS_ADMIN"),
    requestSubscriptionPayment
);

// SUPER_ADMIN views pending subscription payments
router.get(
    "/pending-payments",
    protect,
    authorizeRoles("SUPER_ADMIN"),
    getPendingSubscriptionPayments
);

// SUPER_ADMIN verifies subscription payments
router.put(
    "/:id/verify",
    protect,
    authorizeRoles("SUPER_ADMIN"),
    verifySubscriptionPayment
);


// BUSINESS_ADMIN views their current subscription
router.get(
    "/my-subscription",
    protect,
    requireBusiness,
    authorizeRoles("BUSINESS_ADMIN"),
    getMySubscription
);
module.exports = router;
