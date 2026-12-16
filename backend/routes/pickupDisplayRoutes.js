
const express = require("express");
const router = express.Router();

const {
    getPublicPickupOrders
} = require("../controllers/pickupDisplayController");

// Public route: customers do not need to log in
router.get("/:display_key", getPublicPickupOrders);

module.exports = router;
