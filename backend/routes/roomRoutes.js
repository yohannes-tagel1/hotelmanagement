
const express = require("express");
const router = express.Router();

const {
    getAllRooms,
    createRoom,
    updateRoom,
    deactivateRoom,
    reactivateRoom
} = require("../controllers/roomController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all rooms
router.get(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_bookings"),
    getAllRooms
);

// Create a new room
router.post(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_bookings"),
    createRoom
);

// Update a hotel room
router.put(
    "/:id",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_bookings"),
    updateRoom
);

// Reactivate a hotel room
router.put(
    "/:id/reactivate",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_bookings"),
    reactivateRoom
);

// Deactivate a hotel room
router.put(
    "/:id/deactivate",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_bookings"),
    deactivateRoom
);

module.exports = router;
