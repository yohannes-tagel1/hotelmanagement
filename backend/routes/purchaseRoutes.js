
const express = require("express");
const router = express.Router();

const {
    getAllPurchaseOrders,
    getPurchaseOrderById,
    createPurchaseOrder,
    addPurchaseOrderItem,
    markPurchaseOrderOrdered,
    receivePurchaseOrder,
    cancelPurchaseOrder,
    getPurchaseHistory
} = require("../controllers/purchaseController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All purchase routes require authentication,
// business access, and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// 1. Get purchase history
router.get(
    "/history",
    checkPermission("manage_purchases"),
    getPurchaseHistory
);

// 2. Get all purchase orders
router.get(
    "/",
    checkPermission("manage_purchases"),
    getAllPurchaseOrders
);

// 3. Create purchase order
router.post(
    "/",
    checkPermission("manage_purchases"),
    createPurchaseOrder
);

// 4. Get purchase order details
router.get(
    "/:id",
    checkPermission("manage_purchases"),
    getPurchaseOrderById
);

// 5. Add item to purchase order
router.post(
    "/:id/items",
    checkPermission("manage_purchases"),
    addPurchaseOrderItem
);

// 6. Mark purchase order as ordered
router.patch(
    "/:id/order",
    checkPermission("manage_purchases"),
    markPurchaseOrderOrdered
);

// 7. Receive purchase and update inventory
router.post(
    "/:id/receive",
    checkPermission("manage_purchases"),
    receivePurchaseOrder
);

// 8. Cancel purchase order
router.patch(
    "/:id/cancel",
    checkPermission("manage_purchases"),
    cancelPurchaseOrder
);

module.exports = router;
