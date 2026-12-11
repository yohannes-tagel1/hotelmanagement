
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
const checkPermission = require("../middleware/permissionMiddleware");

// RIDER: View assigned deliveries
router.get(
    "/assigned",
    protect,
    requireBusiness,
    checkPermission("view_assigned_deliveries"),
    getAssignedDeliveries
);


// RIDER: Confirm delivery pickup
router.put(
    "/:id/pickup",
    protect,
    requireBusiness,
    checkPermission("update_delivery_status"),
    pickupDelivery
);


// RIDER: Mark delivery as in transit
router.put(
    "/:id/in-transit",
    protect,
    requireBusiness,
    checkPermission("update_delivery_status"),
    startDelivery
);

// RIDER: Accept an assigned delivery
router.put(
    "/:id/accept",
    protect,
    requireBusiness,
    checkPermission("update_delivery_status"),
    acceptDelivery
);


// RIDER: Confirm successful delivery
router.put(
    "/:id/complete",
    protect,
    requireBusiness,
    checkPermission("confirm_delivery"),
    completeDelivery
);

module.exports = router;
