
const express = require("express");
const router = express.Router();

const {
    getAllBookings,
    createBooking,
    cancelBooking,
    confirmBooking,
    checkInBooking,
    checkOutBooking,
    getMyBookings
} = require("../controllers/roomBookingController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");
// BUSINESS ADMIN: View all room bookings
router.get(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    getAllBookings
);

// CUSTOMER: Create a room booking
router.post(
    "/",
    protect,
    requireBusiness,
    createBooking
);

// CUSTOMER: View their own bookings
router.get(
    "/my-bookings",
    protect,
    requireBusiness,
    getMyBookings
);
// CUSTOMER: Cancel their own booking
router.put(
    "/:id/cancel",
    protect,
    requireBusiness,
    cancelBooking
);
// BUSINESS ADMIN: Confirm a room booking
router.put(
    "/:id/confirm",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    confirmBooking
);

// BUSINESS ADMIN: Check in a customer
router.put(
    "/:id/check-in",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    checkInBooking
);

// BUSINESS ADMIN: Check out a customer
router.put(
    "/:id/check-out",
    protect,
    requireBusiness,
    checkPermission("manage_bookings"),
    checkOutBooking
);

module.exports = router;