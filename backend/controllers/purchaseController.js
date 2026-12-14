// Great! Let's build the Purchase Management controller.

// This controller will handle purchase orders, purchase items, automatic total calculations, and receiving stock into inventory.

// Important: When a purchase is received, the system will increase inventory quantities and create STOCK_IN transaction records in the same database transaction. This prevents stock from being updated only partially.


const db = require("../config/db");
const crypto = require("crypto");

// HELPER: Recalculate purchase order total
const recalculateTotal = async (connection, purchaseOrderId) => {
    await connection.query(
        `UPDATE purchase_orders
         SET total_amount = (
             SELECT COALESCE(SUM(subtotal), 0)
             FROM purchase_order_items
             WHERE purchase_order_id = ?
         )
         WHERE id = ?`,
        [purchaseOrderId, purchaseOrderId]
    );
};


// 1. GET ALL PURCHASE ORDERS
const getAllPurchaseOrders = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [orders] = await db.query(
            `SELECT
                po.*,
                s.supplier_name
             FROM purchase_orders po
             JOIN suppliers s ON s.id = po.supplier_id
             WHERE po.business_id = ?
             ORDER BY po.created_at DESC`,
            [businessId]
        );

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        console.error("Get purchase orders error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve purchase orders."
        });
    }
};


// 2. GET ONE PURCHASE ORDER WITH ITS ITEMS
const getPurchaseOrderById = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const [orders] = await db.query(
            `SELECT
                po.*,
                s.supplier_name,
                s.contact_person,
                s.phone,
                s.email
             FROM purchase_orders po
             JOIN suppliers s ON s.id = po.supplier_id
             WHERE po.id = ? AND po.business_id = ?`,
            [id, businessId]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Purchase order not found."
            });
        }

        const [items] = await db.query(
            `SELECT
                poi.*,
                i.item_name,
                i.unit
             FROM purchase_order_items poi
             JOIN inventory_items i
                ON i.id = poi.inventory_item_id
             WHERE poi.purchase_order_id = ?`,
            [id]
        );

        res.status(200).json({
            success: true,
            data: {
                ...orders[0],
                items
            }
        });
    } catch (error) {
        console.error("Get purchase order details error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve purchase order details."
        });
    }
};


// 3. CREATE PURCHASE ORDER
const createPurchaseOrder = async (req, res) => {
    try {
        const businessId = req.businessId;

        const {
            supplier_id,
            order_date,
            expected_delivery_date,
            notes
        } = req.body;

        if (!supplier_id) {
            return res.status(400).json({
                success: false,
                message: "Supplier ID is required."
            });
        }

        const [suppliers] = await db.query(
            `SELECT id
             FROM suppliers
             WHERE id = ?
             AND business_id = ?
             AND status = 'ACTIVE'`,
            [supplier_id, businessId]
        );

        if (suppliers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Active supplier not found."
            });
        }

        const orderNumber =
            `PO-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

        const [result] = await db.query(
            `INSERT INTO purchase_orders
             (
                business_id,
                supplier_id,
                purchase_order_number,
                order_date,
                expected_delivery_date,
                total_amount,
                order_status,
                payment_status,
                notes
             )
             VALUES (?, ?, ?, COALESCE(?, CURRENT_DATE), ?, 0, 'DRAFT', 'UNPAID', ?)`,
            [
                businessId,
                supplier_id,
                orderNumber,
                order_date || null,
                expected_delivery_date || null,
                notes || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Purchase order created successfully.",
            purchaseOrderId: result.insertId,
            purchaseOrderNumber: orderNumber
        });
    } catch (error) {
        console.error("Create purchase order error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create purchase order."
        });
    }
};


// 4. ADD INVENTORY ITEM TO PURCHASE ORDER
const addPurchaseOrderItem = async (req, res) => {
    let connection;

    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const {
            inventory_item_id,
            quantity,
            unit_cost,
            notes
        } = req.body;

        if (
            !inventory_item_id ||
            !Number.isFinite(Number(quantity)) ||
            Number(quantity) <= 0 ||
            !Number.isFinite(Number(unit_cost)) ||
            Number(unit_cost) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid inventory item, positive quantity and non-negative unit cost."
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [orders] = await connection.query(
            `SELECT id, order_status
             FROM purchase_orders
             WHERE id = ? AND business_id = ?
             FOR UPDATE`,
            [id, businessId]
        );

        if (orders.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Purchase order not found."
            });
        }

        if (orders[0].order_status !== "DRAFT") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Items can only be added to DRAFT purchase orders."
            });
        }

        const [inventory] = await connection.query(
            `SELECT id
             FROM inventory_items
             WHERE id = ?
             AND business_id = ?
             AND status = 'ACTIVE'`,
            [inventory_item_id, businessId]
        );

        if (inventory.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Active inventory item not found."
            });
        }

        const subtotal = Number(
            (Number(quantity) * Number(unit_cost)).toFixed(2)
        );

        await connection.query(
            `INSERT INTO purchase_order_items
             (
                purchase_order_id,
                inventory_item_id,
                quantity,
                unit_cost,
                subtotal,
                notes
             )
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                id,
                inventory_item_id,
                quantity,
                unit_cost,
                subtotal,
                notes || null
            ]
        );

        await recalculateTotal(connection, id);

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Item added to purchase order successfully.",
            subtotal
        });
    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Add purchase item error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to add purchase order item."
        });
    } finally {
        if (connection) connection.release();
    }
};


// 5. MARK PURCHASE ORDER AS ORDERED
const markPurchaseOrderOrdered = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const [orders] = await db.query(
            `SELECT
                po.id,
                po.order_status,
                COUNT(poi.id) AS item_count
             FROM purchase_orders po
             LEFT JOIN purchase_order_items poi
                ON poi.purchase_order_id = po.id
             WHERE po.id = ? AND po.business_id = ?
             GROUP BY po.id`,
            [id, businessId]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Purchase order not found."
            });
        }

        if (orders[0].order_status !== "DRAFT") {
            return res.status(400).json({
                success: false,
                message: "Only DRAFT purchase orders can be ordered."
            });
        }

        if (Number(orders[0].item_count) === 0) {
            return res.status(400).json({
                success: false,
                message: "Add at least one item before ordering."
            });
        }

        await db.query(
            `UPDATE purchase_orders
             SET order_status = 'ORDERED'
             WHERE id = ? AND business_id = ?`,
            [id, businessId]
        );

        res.status(200).json({
            success: true,
            message: "Purchase order marked as ORDERED."
        });
    } catch (error) {
        console.error("Mark purchase order error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update purchase order."
        });
    }
};


// 6. RECEIVE PURCHASE AND UPDATE INVENTORY
const receivePurchaseOrder = async (req, res) => {
    let connection;

    try {
        const businessId = req.businessId;
        const { id } = req.params;

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [orders] = await connection.query(
            `SELECT id, order_status
             FROM purchase_orders
             WHERE id = ? AND business_id = ?
             FOR UPDATE`,
            [id, businessId]
        );

        if (orders.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Purchase order not found."
            });
        }

        if (orders[0].order_status !== "ORDERED") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only ORDERED purchase orders can be received."
            });
        }

        const [items] = await connection.query(
            `SELECT
                inventory_item_id,
                quantity,
                unit_cost,
                notes
             FROM purchase_order_items
             WHERE purchase_order_id = ?`,
            [id]
        );

        if (items.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "This purchase order has no items."
            });
        }

        for (const item of items) {
            const [inventory] = await connection.query(
                `SELECT id, current_quantity, unit_cost
                 FROM inventory_items
                 WHERE id = ? AND business_id = ?
                 AND status = 'ACTIVE'
                 FOR UPDATE`,
                [item.inventory_item_id, businessId]
            );

            if (inventory.length === 0) {
                throw new Error(
                    `Inventory item ${item.inventory_item_id} is unavailable.`
                );
            }

            const oldQuantity = Number(inventory[0].current_quantity);
            const oldCost = Number(inventory[0].unit_cost);
            const receivedQuantity = Number(item.quantity);
            const receivedCost = Number(item.unit_cost);

            const newQuantity = Number(
                (oldQuantity + receivedQuantity).toFixed(2)
            );

            // Calculate weighted average inventory cost
            const newUnitCost = newQuantity > 0
                ? Number(
                    (
                        (oldQuantity * oldCost) +
                        (receivedQuantity * receivedCost)
                    ).toFixed(2) / newQuantity
                )
                : receivedCost;

            await connection.query(
                `UPDATE inventory_items
                 SET current_quantity = ?,
                     unit_cost = ?
                 WHERE id = ? AND business_id = ?`,
                [
                    newQuantity,
                    newUnitCost,
                    item.inventory_item_id,
                    businessId
                ]
            );

            // Record stock movement
            await connection.query(
                `INSERT INTO inventory_transactions
                 (
                    business_id,
                    inventory_item_id,
                    transaction_type,
                    quantity,
                    unit_cost,
                    notes,
                    performed_by
                 )
                 VALUES (?, ?, 'STOCK_IN', ?, ?, ?, ?)`,
                [
                    businessId,
                    item.inventory_item_id,
                    receivedQuantity,
                    receivedCost,
                    `Received from purchase order #${id}. ${item.notes || ""}`,
                    req.user.id
                ]
            );
        }

        await connection.query(
            `UPDATE purchase_orders
             SET order_status = 'RECEIVED'
             WHERE id = ? AND business_id = ?`,
            [id, businessId]
        );

        await connection.commit();

        res.status(200).json({
            success: true,
            message: "Purchase received successfully. Inventory updated."
        });
    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Receive purchase error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to receive purchase order."
        });
    } finally {
        if (connection) connection.release();
    }
};


// 7. CANCEL PURCHASE ORDER
const cancelPurchaseOrder = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const [result] = await db.query(
            `UPDATE purchase_orders
             SET order_status = 'CANCELLED'
             WHERE id = ?
             AND business_id = ?
             AND order_status IN ('DRAFT', 'ORDERED')`,
            [id, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "Purchase order not found or cannot be cancelled."
            });
        }

        res.status(200).json({
            success: true,
            message: "Purchase order cancelled successfully."
        });
    } catch (error) {
        console.error("Cancel purchase order error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to cancel purchase order."
        });
    }
};


// 8. GET PURCHASE HISTORY
const getPurchaseHistory = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [history] = await db.query(
            `SELECT
                po.id,
                po.purchase_order_number,
                po.order_date,
                po.total_amount,
                po.payment_status,
                po.order_status,
                s.supplier_name
             FROM purchase_orders po
             JOIN suppliers s ON s.id = po.supplier_id
             WHERE po.business_id = ?
             AND po.order_status = 'RECEIVED'
             ORDER BY po.created_at DESC`,
            [businessId]
        );

        res.status(200).json({
            success: true,
            count: history.length,
            data: history
        });
    } catch (error) {
        console.error("Purchase history error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve purchase history."
        });
    }
};


module.exports = {
    getAllPurchaseOrders,
    getPurchaseOrderById,
    createPurchaseOrder,
    addPurchaseOrderItem,
    markPurchaseOrderOrdered,
    receivePurchaseOrder,
    cancelPurchaseOrder,
    getPurchaseHistory
};
