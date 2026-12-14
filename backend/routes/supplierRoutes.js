
const express = require("express");
const router = express.Router();

const {
    getAllSuppliers,
    createSupplier,
    updateSupplier,
    updateSupplierStatus
} = require("../controllers/supplierController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all suppliers
router.get(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_suppliers"),
    getAllSuppliers
);

// Create supplier
router.post(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_suppliers"),
    createSupplier
);

// Update supplier
router.put(
    "/:id",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_suppliers"),
    updateSupplier
);

// Activate or deactivate supplier
router.patch(
    "/:id/status",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_suppliers"),
    updateSupplierStatus
);

module.exports = router;
