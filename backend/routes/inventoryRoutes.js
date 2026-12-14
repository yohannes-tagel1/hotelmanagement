
const express = require("express");
const router = express.Router();

const {
    getAllInventoryItems,
    createInventoryItem,
    updateInventoryItem,
    updateInventoryStatus,
    recordStockTransaction,
    getInventoryTransactions
} = require("../controllers/inventoryController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// View all inventory items
router.get(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    getAllInventoryItems
);

// Create inventory item
router.post(
    "/",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    createInventoryItem
);

// Update inventory item
router.put(
    "/:id",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    updateInventoryItem
);

// Activate or deactivate inventory item
router.patch(
    "/:id/status",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    updateInventoryStatus
);

// Record stock transaction
router.post(
    "/:id/transactions",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    recordStockTransaction
);

// View inventory transaction history
router.get(
    "/:id/transactions",
    protect,
    requireBusiness,
    checkSubscription,
    checkPermission("manage_inventory"),
    getInventoryTransactions
);

module.exports = router;
