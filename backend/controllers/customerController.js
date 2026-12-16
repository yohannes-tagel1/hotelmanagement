
const db = require("../config/db");

// CUSTOMER: View only their own orders
const getMyOrders = async (req, res) => {
    try {
        const customerId = req.user.id;
        const businessId = req.businessId;

        const [orders] = await db.query(
            `SELECT
                id,
                order_number,
                order_type,
                order_status,
                payment_status,
                subtotal,
                tax_amount,
                total_amount,
                notes,
                created_at
             FROM orders
             WHERE customer_id = ?
             AND business_id = ?
             ORDER BY created_at DESC`,
            [customerId, businessId]
        );

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });

    } catch (error) {
        console.error("Get customer orders error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve your orders."
        });
    }
};


// CUSTOMER: Track one of their own orders

 // CUSTOMER: Track their own order and delivery
const trackMyOrder = async (req, res) => {
    try {
        const customerId = req.user.id;
        const businessId = req.businessId;
        const orderId = req.params.id;

        const [orders] = await db.query(
            `SELECT
                o.id,
                o.order_number,
                o.order_type,
                o.order_status,
                o.payment_status,
                o.total_amount,
                o.created_at,

                d.id AS delivery_id,
                d.delivery_status,
                d.assigned_at,
                d.accepted_at,
                d.picked_up_at,
                d.delivered_at,

                a.full_address,
                a.city,
                a.phone AS delivery_phone,

                rider.full_name AS rider_name,
                rider.phone AS rider_phone

             FROM orders o

             LEFT JOIN deliveries d
                ON d.order_id = o.id
                AND d.business_id = o.business_id

             LEFT JOIN customer_addresses a
                ON a.id = d.delivery_address_id

             LEFT JOIN users rider
                ON rider.id = d.rider_id

             WHERE o.id = ?
             AND o.customer_id = ?
             AND o.business_id = ?

             LIMIT 1`,
            [orderId, customerId, businessId]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order tracking information retrieved successfully.",
            data: orders[0]
        });

    } catch (error) {
        console.error("Track customer order error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to track your order."
        });
    }
};


// CUSTOMER: Save a delivery address
const addMyAddress = async (req, res) => {
    try {
        const customerId = req.user.id;
        const businessId = req.businessId;

        const {
            address_label,
            full_address,
            city,
            phone
        } = req.body;

        if (!full_address || !phone) {
            return res.status(400).json({
                success: false,
                message: "Full address and phone are required."
            });
        }

        const [result] = await db.query(
            `INSERT INTO customer_addresses
             (customer_id, business_id, address_label, full_address, city, phone)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                customerId,
                businessId,
                address_label || "Home",
                full_address,
                city || null,
                phone
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Delivery address saved successfully.",
            address_id: result.insertId
        });

    } catch (error) {
        console.error("Add customer address error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to save delivery address."
        });
    }
};


const { randomUUID } = require("crypto");

// CUSTOMER: Create a delivery order
const createCustomerOrder = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        // Only customers can create customer delivery orders
        if (req.user.role !== "CUSTOMER") {
            return res.status(403).json({
                success: false,
                message: "Only customers can create delivery orders."
            });
        }

        const customerId = req.user.id;
        const businessId = req.businessId;

        const { address_id, items, notes } = req.body;

        if (
            !Number.isInteger(Number(address_id)) ||
            Number(address_id) <= 0 ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid address and at least one item are required."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Verify that this address belongs to this customer
        const [addresses] = await connection.execute(
            `SELECT id
             FROM customer_addresses
             WHERE id = ?
             AND customer_id = ?
             AND business_id = ?`,
            [address_id, customerId, businessId]
        );

        if (addresses.length === 0) {
            const error = new Error("Delivery address not found.");
            error.statusCode = 404;
            throw error;
        }

        let subtotalCents = 0;
        const orderItems = [];

        // Validate products and calculate prices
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
                quantity,
                unit_price: unitPrice,
                subtotal: itemSubtotal
            });
        }

        const subtotal = subtotalCents / 100;
        const taxAmount = 0;
        const totalAmount = subtotal + taxAmount;

        const orderNumber =
            `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;

        // Create delivery order
        const [orderResult] = await connection.execute(
    `INSERT INTO orders
     (
        business_id,
        order_number,
        customer_id,
        waiter_id,
        restaurant_table_id,
        delivery_address_id,
        order_type,
        order_status,
        payment_status,
        subtotal,
        tax_amount,
        total_amount,
        notes
     )
     VALUES (?, ?, ?, NULL, NULL, ?, 'DELIVERY',
             'PENDING', 'UNPAID', ?, ?, ?, ?)`,
    [
        businessId,
        orderNumber,
        customerId,
        address_id,
        subtotal,
        taxAmount,
        totalAmount,
        notes || null
    ]
);






        const orderId = orderResult.insertId;

        // Save order items
        // Save order items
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

// Create ONE delivery record for this order
await connection.execute(
    `INSERT INTO deliveries
     (
        business_id,
        order_id,
        customer_id,
        rider_id,
        delivery_address_id,
        delivery_status
     )
     VALUES (?, ?, ?, NULL, ?, 'ASSIGNED')`,
    [
        businessId,
        orderId,
        customerId,
        address_id
    ]
);

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Delivery order created successfully.",
            data: {
                order_id: orderId,
                order_number: orderNumber,
                order_type: "DELIVERY",
                order_status: "PENDING",
                payment_status: "UNPAID",
                total_amount: totalAmount,
                address_id: Number(address_id),
                items: orderItems
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create customer order error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to create delivery order."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};



// CUSTOMER: Create a takeaway order with a daily business queue number
const createTakeawayOrder = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        if (req.user.role !== "CUSTOMER") {
            return res.status(403).json({
                success: false,
                message: "Only customers can create takeaway orders."
            });
        }

        const customerId = req.user.id;
        const businessId = req.businessId;
        const { items, notes } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one order item is required."
            });
        }

        // Get today's date in Ethiopia's timezone.
        const dateParts = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Africa/Addis_Ababa",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).formatToParts(new Date());

        const dateValues = {};
        for (const part of dateParts) {
            dateValues[part.type] = part.value;
        }

        const pickupDate =
            `${dateValues.year}-${dateValues.month}-${dateValues.day}`;

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        let subtotalCents = 0;
        const orderItems = [];

        // Validate products and calculate prices on the server.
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
                quantity,
                unit_price: unitPrice,
                subtotal: itemSubtotal
            });
        }

        const subtotal = subtotalCents / 100;
        const taxAmount = 0;
        const totalAmount = subtotal + taxAmount;

        // Create the daily sequence row if it does not exist.
        // The unique business_id + queue_date index prevents duplicates.
        await connection.execute(
            `INSERT INTO takeaway_queue_sequences
                (business_id, queue_date, last_number)
             VALUES (?, ?, 0)
             ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
            [businessId, pickupDate]
        );

        // Lock this business's daily sequence during number generation.
        const [sequences] = await connection.execute(
            `SELECT id, last_number
             FROM takeaway_queue_sequences
             WHERE business_id = ?
             AND queue_date = ?
             FOR UPDATE`,
            [businessId, pickupDate]
        );

        const queueNumber = Number(sequences[0].last_number) + 1;

        await connection.execute(
            `UPDATE takeaway_queue_sequences
             SET last_number = ?
             WHERE id = ?`,
            [queueNumber, sequences[0].id]
        );

        const orderNumber =
            `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;

        // Create TAKEAWAY order.
        const [orderResult] = await connection.execute(
            `INSERT INTO orders
             (
                business_id,
                order_number,
                customer_id,
                waiter_id,
                restaurant_table_id,
                delivery_address_id,
                order_type,
                order_status,
                payment_status,
                subtotal,
                tax_amount,
                total_amount,
                notes,
                pickup_queue_number,
                pickup_date
             )
             VALUES (?, ?, ?, NULL, NULL, NULL, 'TAKEAWAY',
                     'PENDING', 'UNPAID', ?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                orderNumber,
                customerId,
                subtotal,
                taxAmount,
                totalAmount,
                notes || null,
                queueNumber,
                pickupDate
            ]
        );

        const orderId = orderResult.insertId;

        // Save order items.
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

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Takeaway order created successfully.",
            data: {
                order_id: orderId,
                order_number: orderNumber,
                order_type: "TAKEAWAY",
                queue_number: String(queueNumber).padStart(3, "0"),
                pickup_date: pickupDate,
                order_status: "PENDING",
                payment_status: "UNPAID",
                total_amount: totalAmount,
                items: orderItems
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Create takeaway order error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to create takeaway order."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};




module.exports = {
    getMyOrders,
    trackMyOrder,
    addMyAddress,
    createCustomerOrder,
    createTakeawayOrder
};