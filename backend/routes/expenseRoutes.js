
const express = require("express");
const router = express.Router();

const {
    getAllExpenses,
    createExpense,
    getExpenseById,
    updateExpense,
    deleteExpense
} = require("../controllers/expenseController");

const { protect } = require("../middleware/authMiddleware");
const requireBusiness = require("../middleware/businessMiddleware");
const checkSubscription = require("../middleware/subscriptionMiddleware");
const checkPermission = require("../middleware/permissionMiddleware");

// All expense routes require authentication, business access,
// and an active subscription.
router.use(
    protect,
    requireBusiness,
    checkSubscription
);

// 1. Get all expenses (supports date and category filters)
router.get(
    "/",
    checkPermission("manage_expenses"),
    getAllExpenses
);

// 2. Record a new expense
router.post(
    "/",
    checkPermission("manage_expenses"),
    createExpense
);

// 3. Get one expense
router.get(
    "/:id",
    checkPermission("manage_expenses"),
    getExpenseById
);

// 4. Update an expense
router.put(
    "/:id",
    checkPermission("manage_expenses"),
    updateExpense
);

// 5. Delete an expense
router.delete(
    "/:id",
    checkPermission("manage_expenses"),
    deleteExpense
);

module.exports = router;
