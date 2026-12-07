// This file connects your business controller to the API.


const express = require("express");
const router = express.Router();

const {
    registerBusiness,
    getBusinessProfile,
    getDashboardSummary
} = require("../controllers/businessController");


const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");

// Public business registration
router.post("/register", registerBusiness);

// Protected business profile
router.get("/profile", protect, requireBusiness, getBusinessProfile);

router.get("/dashboard", protect, requireBusiness, getDashboardSummary);



module.exports = router;
