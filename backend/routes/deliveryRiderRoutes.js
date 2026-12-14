
const express = require("express");
const router = express.Router();

const {
    getAssignedDeliveries,
    acceptDelivery,
    pickupDelivery,
    startDelivery,
    completeDelivery
} = require("../controllers/deliveryRiderController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All Rider routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// RIDER: View assigned deliveries
router.get(
    "/assigned",
    checkPermission("view_assigned_deliveries"),
    getAssignedDeliveries
);

// RIDER: Confirm delivery pickup
router.put(
    "/:id/pickup",
    checkPermission("update_delivery_status"),
    pickupDelivery
);

// RIDER: Mark delivery as in transit
router.put(
    "/:id/in-transit",
    checkPermission("update_delivery_status"),
    startDelivery
);

// RIDER: Accept an assigned delivery
router.put(
    "/:id/accept",
    checkPermission("update_delivery_status"),
    acceptDelivery
);

// RIDER: Confirm successful delivery
router.put(
    "/:id/complete",
    checkPermission("confirm_delivery"),
    completeDelivery
);

module.exports = router;
