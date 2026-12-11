
const db = require("../config/db");
const { randomUUID } = require("crypto");

// Create a new dine-in order
const createOrder = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        // 1. Only WAITER can create dine-in orders
        if (req.user.role !== "WAITER") {
            return res.status(403).json({
                success: false,
                message: "Only waiters can create dine-in orders."
            });
        }

        // 2. Get trusted information from the login token
        const businessId = req.businessId;
        const waiterId = req.user.id;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        // 3. Get information from Postman
        const {
            customer_id,
            restaurant_table_id,
            order_type,
            items,
            notes
        } = req.body;

        // 4. Validate required information
        const tableId = Number(restaurant_table_id);

        if (
            !Number.isInteger(tableId) ||
            tableId <= 0 ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid table ID and at least one order item are required."
            });
        }

        if (order_type !== "DINE_IN") {
            return res.status(400).json({
                success: false,
                message: "Currently, only DINE_IN orders are supported."
            });
        }

        if (notes !== undefined && notes !== null &&
            typeof notes !== "string") {
            return res.status(400).json({
                success: false,
                message: "Notes must be text."
            });
        }

        // 5. Validate optional customer
        let customerId = null;

        if (customer_id !== undefined && customer_id !== null &&
            customer_id !== "") {

            customerId = Number(customer_id);

            if (!Number.isInteger(customerId) || customerId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid customer ID."
                });
            }
        }

        // 6. Connect to database
        connection = await db.getConnection();

        // 7. Start transaction
        await connection.beginTransaction();
        transactionStarted = true;

        // 8. Check and lock the restaurant table
        const [tables] = await connection.execute(
            `SELECT id, status
             FROM restaurant_tables
             WHERE id = ?
             AND business_id = ?
             FOR UPDATE`,
            [tableId, businessId]
        );

        if (tables.length === 0) {
            const error = new Error("Restaurant table not found.");
            error.statusCode = 404;
            throw error;
        }

        if (tables[0].status !== "AVAILABLE") {
            const error = new Error("This table is not available.");
            error.statusCode = 400;
            throw error;
        }

        // 9. Check customer belongs to this business
        if (customerId !== null) {
            const [customers] = await connection.execute(
                `SELECT id
                 FROM users
                 WHERE id = ?
                 AND business_id = ?
                 AND role = 'CUSTOMER'
                 AND status = 'ACTIVE'`,
                [customerId, businessId]
            );

            if (customers.length === 0) {
                const error = new Error(
                    "Customer not found or not active in this business."
                );
                error.statusCode = 400;
                throw error;
            }
        }

        // 10. Validate products and calculate prices
        let subtotalCents = 0;
        const orderItems = [];

        for (const item of items) {
            const productId = Number(item.product_id);
            const quantity = Number(item.quantity);

            if (
                !Number.isInteger(productId) || productId <= 0 ||
                !Number.isInteger(quantity) || quantity <= 0
            ) {
                const error = new Error(
                    "Each item needs a valid product ID and quantity."
                );
                error.statusCode = 400;
                throw error;
            }

            const [products] = await connection.execute(
                `SELECT id, product_name, price
                 FROM products
                 WHERE id = ?
                 AND business_id = ?
                 AND status = 'AVAILABLE'`,
                [productId, businessId]
            );

            if (products.length === 0) {
                const error = new Error(
                    `Product ${productId} is unavailable or not found.`
                );
                error.statusCode = 400;
                throw error;
            }

            const unitPrice = Number(products[0].price);
            const itemSubtotal = Number(
                (unitPrice * quantity).toFixed(2)
            );

            subtotalCents += Math.round(itemSubtotal * 100);

            orderItems.push({
                product_id: productId,
                product_name: products[0].product_name,
                quantity,
                unit_price: unitPrice,
                subtotal: itemSubtotal
            });
        }

        // 11. Calculate order total
        const subtotal = subtotalCents / 100;
        const taxAmount = 0;
        const totalAmount = subtotal + taxAmount;

        // 12. Generate a unique order number
        const orderNumber =
            `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;

        // 13. Insert the main order
        const [orderResult] = await connection.execute(
            `INSERT INTO orders
             (
                business_id,
                order_number,
                customer_id,
                waiter_id,
                restaurant_table_id,
                order_type,
                order_status,
                payment_status,
                subtotal,
                tax_amount,
                total_amount,
                notes
             )
             VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?, ?, ?, ?)`,
            [
                businessId,
                orderNumber,
                customerId,
                waiterId,
                tableId,
                order_type,
                subtotal,
                taxAmount,
                totalAmount,
                notes || null
            ]
        );

        const orderId = orderResult.insertId;

        // 14. Insert each order item
        for (const item of orderItems) {
            await connection.execute(
                `INSERT INTO order_items
                 (
                    order_id,
                    business_id,
                    product_id,
                    quantity,
                    unit_price,
                    subtotal
                 )
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    orderId,
                    businessId,
                    item.product_id,
                    item.quantity,
                    item.unit_price,
                    item.subtotal
                ]
            );
        }

        // 15. Mark table as occupied
        await connection.execute(
            `UPDATE restaurant_tables
             SET status = 'OCCUPIED'
             WHERE id = ?
             AND business_id = ?`,
            [tableId, businessId]
        );

        // 16. Save all database changes
        await connection.commit();
        transactionStarted = false;

        // 17. Send successful response
        return res.status(201).json({
            success: true,
            message: "Order created successfully.",
            data: {
                order_id: orderId,
                order_number: orderNumber,
                business_id: businessId,
                waiter_id: waiterId,
                customer_id: customerId,
                restaurant_table_id: tableId,
                order_type,
                order_status: "PENDING",
                payment_status: "UNPAID",
                subtotal,
                tax_amount: taxAmount,
                total_amount: totalAmount,
                items: orderItems
            }
        });

    } catch (error) {
        // Roll back only if a transaction was started
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create order error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to create order."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

module.exports = {
    createOrder
};
