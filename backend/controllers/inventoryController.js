
const db = require("../config/db");

// BUSINESS ADMIN / AUTHORIZED STAFF: View all inventory items
const getAllInventoryItems = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [items] = await db.query(
            `SELECT *
             FROM inventory_items
             WHERE business_id = ?
             ORDER BY item_name ASC`,
            [businessId]
        );

        res.status(200).json({
            success: true,
            count: items.length,
            data: items
        });
    } catch (error) {
        console.error("Get inventory error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to retrieve inventory items."
        });
    }
};


// CREATE INVENTORY ITEM
const createInventoryItem = async (req, res) => {
    try {
        const businessId = req.businessId;

        const {
            item_name,
            description,
            unit,
            current_quantity,
            minimum_quantity,
            unit_cost
        } = req.body;

        const validUnits = [
            "KG", "GRAM", "LITRE", "ML",
            "PIECE", "BOTTLE", "PACK", "BOX"
        ];

        if (!item_name || !unit || !validUnits.includes(unit)) {
            return res.status(400).json({
                success: false,
                message: "Valid item name and unit are required."
            });
        }

        const quantity = Number(current_quantity ?? 0);
        const minimum = Number(minimum_quantity ?? 0);
        const cost = Number(unit_cost ?? 0);

        if (
            !Number.isFinite(quantity) ||
            !Number.isFinite(minimum) ||
            !Number.isFinite(cost) ||
            quantity < 0 || minimum < 0 || cost < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Quantities and cost must be non-negative numbers."
            });
        }

        // Start with zero stock. Initial stock must use STOCK_IN.
        if (quantity !== 0) {
            return res.status(400).json({
                success: false,
                message: "Create the item with zero stock, then use STOCK_IN to add stock."
            });
        }

        const [result] = await db.query(
            `INSERT INTO inventory_items
             (business_id, item_name, description, unit,
              current_quantity, minimum_quantity, unit_cost)
             VALUES (?, ?, ?, ?, 0, ?, ?)`,
            [
                businessId,
                item_name.trim(),
                description || null,
                unit,
                minimum,
                cost
            ]
        );

        res.status(201).json({
            success: true,
            message: "Inventory item created successfully.",
            itemId: result.insertId
        });
    } catch (error) {
        console.error("Create inventory error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to create inventory item."
        });
    }
};


// UPDATE INVENTORY ITEM DETAILS
const updateInventoryItem = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const {
            item_name,
            description,
            unit,
            minimum_quantity,
            unit_cost
        } = req.body;

        const validUnits = [
            "KG", "GRAM", "LITRE", "ML",
            "PIECE", "BOTTLE", "PACK", "BOX"
        ];

        if (
            !item_name ||
            !validUnits.includes(unit) ||
            !Number.isFinite(Number(minimum_quantity)) ||
            !Number.isFinite(Number(unit_cost)) ||
            Number(minimum_quantity) < 0 ||
            Number(unit_cost) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide valid inventory details."
            });
        }

        const [result] = await db.query(
            `UPDATE inventory_items
             SET item_name = ?,
                 description = ?,
                 unit = ?,
                 minimum_quantity = ?,
                 unit_cost = ?
             WHERE id = ? AND business_id = ?`,
            [
                item_name.trim(),
                description || null,
                unit,
                Number(minimum_quantity),
                Number(unit_cost),
                id,
                businessId
            ]
        );

        if (result.affectedRows === 0) {
            const [items] = await db.query(
                `SELECT id FROM inventory_items
                 WHERE id = ? AND business_id = ?`,
                [id, businessId]
            );

            if (items.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Inventory item not found."
                });
            }
        }

        res.status(200).json({
            success: true,
            message: "Inventory item updated successfully."
        });
    } catch (error) {
        console.error("Update inventory error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update inventory item."
        });
    }
};


// ACTIVATE OR DEACTIVATE INVENTORY ITEM
const updateInventoryStatus = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;
        const { status } = req.body;

        if (!["ACTIVE", "INACTIVE"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be ACTIVE or INACTIVE."
            });
        }

        const [result] = await db.query(
            `UPDATE inventory_items
             SET status = ?
             WHERE id = ? AND business_id = ?`,
            [status, id, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found."
            });
        }

        res.status(200).json({
            success: true,
            message: `Inventory item ${status.toLowerCase()} successfully.`
        });
    } catch (error) {
        console.error("Update inventory status error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update inventory status."
        });
    }
};


// STOCK IN / STOCK OUT / ADJUSTMENT
const recordStockTransaction = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const businessId = req.businessId;
        const performedBy = req.user.id;
        const { id } = req.params;

        const {
            transaction_type,
            quantity,
            unit_cost,
            notes
        } = req.body;

        const validTypes = ["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"];
        const amount = Number(quantity);
        const cost = unit_cost === undefined ? null : Number(unit_cost);

        if (
            !validTypes.includes(transaction_type) ||
            !Number.isFinite(amount) ||
            amount <= 0 ||
            (cost !== null && (!Number.isFinite(cost) || cost < 0))
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid transaction type, positive quantity and valid unit cost."
            });
        }

        await connection.beginTransaction();

        const [items] = await connection.query(
            `SELECT id, current_quantity, status
             FROM inventory_items
             WHERE id = ? AND business_id = ?
             FOR UPDATE`,
            [id, businessId]
        );

        if (items.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: "Inventory item not found."
            });
        }

        const item = items[0];

        if (item.status !== "ACTIVE") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Cannot change stock of an inactive item."
            });
        }

        const current = Number(item.current_quantity);
        let newQuantity;

        if (transaction_type === "STOCK_IN") {
            newQuantity = current + amount;
        } else if (transaction_type === "STOCK_OUT") {
            newQuantity = current - amount;
        } else {
            // ADJUSTMENT sets stock to the actual counted quantity.
            newQuantity = amount;
        }

        if (newQuantity < 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Insufficient stock. Stock cannot become negative.",
                current_quantity: current
            });
        }

        await connection.query(
            `UPDATE inventory_items
             SET current_quantity = ?,
                 unit_cost = COALESCE(?, unit_cost)
             WHERE id = ? AND business_id = ?`,
            [newQuantity, cost, id, businessId]
        );

        await connection.query(
            `INSERT INTO inventory_transactions
             (business_id, inventory_item_id, transaction_type,
              quantity, unit_cost, notes, performed_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                id,
                transaction_type,
                amount,
                cost,
                notes || null,
                performedBy
            ]
        );

        await connection.commit();

        res.status(200).json({
            success: true,
            message: "Stock transaction recorded successfully.",
            data: {
                item_id: Number(id),
                transaction_type,
                previous_quantity: current,
                transaction_quantity: amount,
                current_quantity: newQuantity
            }
        });
    } catch (error) {
        await connection.rollback();

        console.error("Stock transaction error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to record stock transaction."
        });
    } finally {
        connection.release();
    }
};


// VIEW TRANSACTION HISTORY
const getInventoryTransactions = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const [items] = await db.query(
            `SELECT id
             FROM inventory_items
             WHERE id = ? AND business_id = ?`,
            [id, businessId]
        );

        if (items.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found."
            });
        }

        const [transactions] = await db.query(
            `SELECT
                t.id,
                t.inventory_item_id,
                i.item_name,
                t.transaction_type,
                t.quantity,
                t.unit_cost,
                t.notes,
                t.performed_by,
                u.full_name AS performed_by_name,
                t.created_at
             FROM inventory_transactions t
             JOIN inventory_items i
                ON i.id = t.inventory_item_id
                AND i.business_id = t.business_id
             LEFT JOIN users u
                ON u.id = t.performed_by
             WHERE t.business_id = ?
             AND t.inventory_item_id = ?
             ORDER BY t.created_at DESC, t.id DESC`,
            [businessId, id]
        );

        res.status(200).json({
            success: true,
            count: transactions.length,
            data: transactions
        });
    } catch (error) {
        console.error("Inventory history error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to retrieve inventory history."
        });
    }
};


module.exports = {
    getAllInventoryItems,
    createInventoryItem,
    updateInventoryItem,
    updateInventoryStatus,
    recordStockTransaction,
    getInventoryTransactions
};
