
const express = require("express");
const router = express.Router();

const {
    getAllExpenseCategories,
    createExpenseCategory,
    updateExpenseCategory,
    updateExpenseCategoryStatus
} = require("../controllers/expenseCategoryController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// 1. Get all expense categories
router.get(
    "/",
    checkPermission("manage_expenses"),
    getAllExpenseCategories
);

// 2. Create expense category
router.post(
    "/",
    checkPermission("manage_expenses"),
    createExpenseCategory
);

// 3. Update expense category
router.put(
    "/:id",
    checkPermission("manage_expenses"),
    updateExpenseCategory
);

// 4. Activate or deactivate category
router.patch(
    "/:id/status",
    checkPermission("manage_expenses"),
    updateExpenseCategoryStatus
);

module.exports = router;
