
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
const checkPermission = require("../middleware/permissionMiddleware");

// View all rooms
router.get(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    getAllRooms
);


// Create a new room
router.post(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    createRoom
);

// BUSINESS ADMIN: Update a hotel room
router.put(
    "/:id",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    updateRoom
);


// BUSINESS ADMIN: Reactivate a hotel room
router.put(
    "/:id/reactivate",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    reactivateRoom
);
// BUSINESS ADMIN: Deactivate a hotel room
router.put(
    "/:id/deactivate",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    deactivateRoom
);


module.exports = router;
