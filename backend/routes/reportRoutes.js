
const express = require("express");
const router = express.Router();

const {
    getFinancialReport,
    getInventoryReport
} = require("../controllers/reportController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All report routes require authentication and business access
router.use(protect, requireBusiness);

// 1. Daily, weekly and monthly financial reports
router.get(
    "/financial",
    checkPermission("view_reports"),
    getFinancialReport
);

// 2. Inventory summary and low-stock alerts
router.get(
    "/inventory",
    checkPermission("view_reports"),
    getInventoryReport
);

module.exports = router;
