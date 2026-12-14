
const db = require("../config/db");

// 1. Get all expenses for the logged-in business
const getAllExpenses = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { start_date, end_date, category_id } = req.query;

        let sql = `
            SELECT
                e.*,
                ec.category_name,
                u.full_name AS recorded_by_name
            FROM expenses e
            JOIN expense_categories ec
                ON ec.id = e.expense_category_id
                AND ec.business_id = e.business_id
            LEFT JOIN users u ON u.id = e.recorded_by
            WHERE e.business_id = ?
        `;

        const params = [businessId];

        if (start_date) {
            sql += " AND e.expense_date >= ?";
            params.push(start_date);
        }

        if (end_date) {
            sql += " AND e.expense_date <= ?";
            params.push(end_date);
        }

        if (category_id) {
            sql += " AND e.expense_category_id = ?";
            params.push(category_id);
        }

        sql += " ORDER BY e.expense_date DESC, e.id DESC";

        const [expenses] = await db.query(sql, params);

        const totalAmount = expenses.reduce(
            (total, expense) => total + Number(expense.amount),
            0
        );

        return res.status(200).json({
            success: true,
            count: expenses.length,
            totalAmount: Number(totalAmount.toFixed(2)),
            data: expenses
        });

    } catch (error) {
        console.error("Get expenses error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve expenses."
        });
    }
};


// 2. Record a new expense
const createExpense = async (req, res) => {
    try {
        const businessId = req.businessId;
        const userId = req.user.id;

        const {
            expense_category_id,
            expense_title,
            amount,
            payment_method,
            expense_date,
            reference_number,
            description
        } = req.body;

        const allowedMethods = [
            "CASH",
            "TELEBIRR",
            "BANK_TRANSFER",
            "OTHER"
        ];

        if (
            !expense_category_id ||
            !expense_title ||
            !expense_title.trim() ||
            amount === undefined ||
            !expense_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Category, title, amount and expense date are required."
            });
        }

        const numericAmount = Number(amount);

        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Amount must be a positive number."
            });
        }

        const method = payment_method || "CASH";

        if (!allowedMethods.includes(method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(expense_date) ||
            Number.isNaN(Date.parse(`${expense_date}T00:00:00Z`)) ||
            new Date(`${expense_date}T00:00:00Z`).toISOString().slice(0, 10) !== expense_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Expense date must be a valid YYYY-MM-DD date."
            });
        }

        const [categories] = await db.query(
            `SELECT id
             FROM expense_categories
             WHERE id = ?
             AND business_id = ?
             AND status = 'ACTIVE'`,
            [expense_category_id, businessId]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active expense category not found in your business."
            });
        }

        const [result] = await db.query(
            `INSERT INTO expenses (
                business_id,
                expense_category_id,
                expense_title,
                amount,
                payment_method,
                expense_date,
                reference_number,
                description,
                recorded_by
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                expense_category_id,
                expense_title.trim(),
                numericAmount.toFixed(2),
                method,
                expense_date,
                reference_number || null,
                description || null,
                userId
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Expense recorded successfully.",
            expenseId: result.insertId
        });

    } catch (error) {
        console.error("Create expense error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to record expense."
        });
    }
};


// 3. Get one expense by ID
const getExpenseById = async (req, res) => {
    try {
        const businessId = req.businessId;
        const expenseId = req.params.id;

        const [expenses] = await db.query(
            `SELECT
                e.*,
                ec.category_name,
                u.full_name AS recorded_by_name
             FROM expenses e
             JOIN expense_categories ec
                ON ec.id = e.expense_category_id
                AND ec.business_id = e.business_id
             LEFT JOIN users u ON u.id = e.recorded_by
             WHERE e.id = ?
             AND e.business_id = ?`,
            [expenseId, businessId]
        );

        if (expenses.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: expenses[0]
        });

    } catch (error) {
        console.error("Get expense error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve expense."
        });
    }
};


// 4. Update an expense
const updateExpense = async (req, res) => {
    try {
        const businessId = req.businessId;
        const expenseId = req.params.id;

        const {
            expense_category_id,
            expense_title,
            amount,
            payment_method,
            expense_date,
            reference_number,
            description
        } = req.body;

        const [existing] = await db.query(
            `SELECT id
             FROM expenses
             WHERE id = ?
             AND business_id = ?`,
            [expenseId, businessId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense not found."
            });
        }

        if (
            !expense_category_id ||
            !expense_title ||
            !expense_title.trim() ||
            amount === undefined ||
            !expense_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Category, title, amount and expense date are required."
            });
        }

        const numericAmount = Number(amount);

        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Amount must be a positive number."
            });
        }

        const allowedMethods = [
            "CASH",
            "TELEBIRR",
            "BANK_TRANSFER",
            "OTHER"
        ];

        const method = payment_method || "CASH";

        if (!allowedMethods.includes(method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(expense_date) ||
            Number.isNaN(Date.parse(`${expense_date}T00:00:00Z`)) ||
            new Date(`${expense_date}T00:00:00Z`).toISOString().slice(0, 10) !== expense_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Expense date must be a valid YYYY-MM-DD date."
            });
        }

        const [categories] = await db.query(
            `SELECT id
             FROM expense_categories
             WHERE id = ?
             AND business_id = ?
             AND status = 'ACTIVE'`,
            [expense_category_id, businessId]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active expense category not found in your business."
            });
        }

        await db.query(
            `UPDATE expenses
             SET expense_category_id = ?,
                 expense_title = ?,
                 amount = ?,
                 payment_method = ?,
                 expense_date = ?,
                 reference_number = ?,
                 description = ?
             WHERE id = ?
             AND business_id = ?`,
            [
                expense_category_id,
                expense_title.trim(),
                numericAmount.toFixed(2),
                method,
                expense_date,
                reference_number || null,
                description || null,
                expenseId,
                businessId
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Expense updated successfully."
        });

    } catch (error) {
        console.error("Update expense error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update expense."
        });
    }
};


// 5. Delete an expense
const deleteExpense = async (req, res) => {
    try {
        const businessId = req.businessId;
        const expenseId = req.params.id;

        const [result] = await db.query(
            `DELETE FROM expenses
             WHERE id = ?
             AND business_id = ?`,
            [expenseId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Expense deleted successfully."
        });

    } catch (error) {
        console.error("Delete expense error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete expense."
        });
    }
};


module.exports = {
    getAllExpenses,
    createExpense,
    getExpenseById,
    updateExpense,
    deleteExpense
};
