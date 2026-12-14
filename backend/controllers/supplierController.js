
const db = require("../config/db");

// GET ALL SUPPLIERS — BUSINESS SCOPED
const getAllSuppliers = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [suppliers] = await db.query(
            `SELECT *
             FROM suppliers
             WHERE business_id = ?
             ORDER BY supplier_name ASC`,
            [businessId]
        );

        res.status(200).json({
            success: true,
            count: suppliers.length,
            data: suppliers
        });
    } catch (error) {
        console.error("Get suppliers error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve suppliers."
        });
    }
};


// CREATE SUPPLIER
const createSupplier = async (req, res) => {
    try {
        const businessId = req.businessId;

        const {
            supplier_name,
            contact_person,
            phone,
            email,
            address
        } = req.body;

        if (!supplier_name || !supplier_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Supplier name is required."
            });
        }

        const [result] = await db.query(
            `INSERT INTO suppliers
             (business_id, supplier_name, contact_person,
              phone, email, address)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                supplier_name.trim(),
                contact_person || null,
                phone || null,
                email || null,
                address || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Supplier created successfully.",
            supplierId: result.insertId
        });
    } catch (error) {
        console.error("Create supplier error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create supplier."
        });
    }
};


// UPDATE SUPPLIER
const updateSupplier = async (req, res) => {
    try {
        const businessId = req.businessId;
        const { id } = req.params;

        const {
            supplier_name,
            contact_person,
            phone,
            email,
            address
        } = req.body;

        if (!supplier_name || !supplier_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Supplier name is required."
            });
        }

        const [result] = await db.query(
            `UPDATE suppliers
             SET supplier_name = ?,
                 contact_person = ?,
                 phone = ?,
                 email = ?,
                 address = ?
             WHERE id = ? AND business_id = ?`,
            [
                supplier_name.trim(),
                contact_person || null,
                phone || null,
                email || null,
                address || null,
                id,
                businessId
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Supplier updated successfully."
        });
    } catch (error) {
        console.error("Update supplier error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update supplier."
        });
    }
};


// ACTIVATE / DEACTIVATE SUPPLIER
const updateSupplierStatus = async (req, res) => {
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
            `UPDATE suppliers
             SET status = ?
             WHERE id = ? AND business_id = ?`,
            [status, id, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found."
            });
        }

        res.status(200).json({
            success: true,
            message: `Supplier ${status.toLowerCase()} successfully.`
        });
    } catch (error) {
        console.error("Supplier status error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update supplier status."
        });
    }
};


module.exports = {
    getAllSuppliers,
    createSupplier,
    updateSupplier,
    updateSupplierStatus
};
