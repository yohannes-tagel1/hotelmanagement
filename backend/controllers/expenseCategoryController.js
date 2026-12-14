const db = require("../config/db");

// 1. Get all expense categories for the logged-in business
const getAllExpenseCategories = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [categories] = await db.query(
            `SELECT *
             FROM expense_categories
             WHERE business_id = ?
             ORDER BY id DESC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        });

    } catch (error) {
        console.error("Get expense categories error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve expense categories."
        });
    }
};


// 2. Create a new expense category
const createExpenseCategory = async (req, res) => {
    try {
        const businessId = req.businessId;



        const { category_name, description } = req.body;

        if (!category_name || !category_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const [existing] = await db.query(
            `SELECT id
             FROM expense_categories
             WHERE business_id = ?
             AND LOWER(category_name) = LOWER(?)`,
            [businessId, category_name.trim()]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This expense category already exists."
            });
        }

        const [result] = await db.query(
            `INSERT INTO expense_categories
             (business_id, category_name, description)
             VALUES (?, ?, ?)`,
            [
                businessId,
                category_name.trim(),
                description || null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Expense category created successfully.",
            categoryId: result.insertId
        });

    } catch (error) {
        console.error("Create expense category error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create expense category."
        });
    }
};


// 3. Update an expense category
const updateExpenseCategory = async (req, res) => {
    try {
        const businessId = req.businessId;
        const categoryId = req.params.id;

        const { category_name, description } = req.body;

        if (!category_name || !category_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const [existing] = await db.query(
            `SELECT id
             FROM expense_categories
             WHERE id = ?
             AND business_id = ?`,
            [categoryId, businessId]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense category not found."
            });
        }

        const [duplicate] = await db.query(
            `SELECT id
             FROM expense_categories
             WHERE business_id = ?
             AND LOWER(category_name) = LOWER(?)
             AND id != ?`,
            [businessId, category_name.trim(), categoryId]
        );

        if (duplicate.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Another category already uses this name."
            });
        }

        await db.query(
            `UPDATE expense_categories
             SET category_name = ?, description = ?
             WHERE id = ?
             AND business_id = ?`,
            [
                category_name.trim(),
                description || null,
                categoryId,
                businessId
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Expense category updated successfully."
        });

    } catch (error) {
        console.error("Update expense category error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update expense category."
        });
    }
};


// 4. Activate or deactivate an expense category
const updateExpenseCategoryStatus = async (req, res) => {
    try {
        const businessId = req.businessId;
        const categoryId = req.params.id;

        const { status } = req.body;

        if (!["ACTIVE", "INACTIVE"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be ACTIVE or INACTIVE."
            });
        }

        const [result] = await db.query(
            `UPDATE expense_categories
             SET status = ?
             WHERE id = ?
             AND business_id = ?`,
            [status, categoryId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense category not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: `Expense category ${status.toLowerCase()} successfully.`
        });

    } catch (error) {
        console.error("Update expense category status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update category status."
        });
    }
};


module.exports = {
    getAllExpenseCategories,
    createExpenseCategory,
    updateExpenseCategory,
    updateExpenseCategoryStatus
};