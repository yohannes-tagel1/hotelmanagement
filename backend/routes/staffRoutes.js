// What each middleware does
// 1. protect — verifies the JWT token.
// 2. requireBusiness — identifies the logged-in business.
// 3. checkPermission — checks manage_users.
// 4. getAllStaff — retrieves employees from that business.


const express = require("express");
const router = express.Router();

const { getAllStaff } = require("../controllers/staffController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all staff members
router.get(
    "/",
    protect,
    requireBusiness,
    checkPermission("manage_users"),
    getAllStaff
);

module.exports = router;
