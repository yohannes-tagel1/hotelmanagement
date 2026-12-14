
const db = require("../config/db");

// CASHIER: View unpaid orders
const getUnpaidOrders = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        const [orders] = await db.execute(
            `SELECT
                o.id AS order_id,
                o.order_number,
                o.order_type,
                o.order_status,
                o.payment_status,
                o.total_amount,
                o.restaurant_table_id,
                o.created_at,
                u.full_name AS waiter_name
             FROM orders o
             LEFT JOIN users u
                ON u.id = o.waiter_id
             WHERE o.business_id = ?
             AND o.payment_status = 'UNPAID'
             ORDER BY o.created_at ASC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });

    } catch (error) {
        console.error("Get unpaid orders error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve unpaid orders."
        });
    }
};



// CASHIER: View pending digital payments
const getPendingPayments = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        const [payments] = await db.execute(
            `SELECT
                p.id AS payment_id,
                p.order_id,
                o.order_number,
                p.amount,
                p.payment_method,
                p.transaction_reference,
                p.payment_status,
                p.received_by,
                p.created_at
             FROM payments p
             JOIN orders o
                ON o.id = p.order_id
                AND o.business_id = p.business_id
             WHERE p.business_id = ?
             AND p.payment_status = 'PENDING'
             ORDER BY p.created_at ASC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: payments.length,
            data: payments
        });

    } catch (error) {
        console.error("Get pending payments error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending payments."
        });
    }
};


// CASHIER: Record payment
const recordPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const cashierId = req.user.id;
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        const {
            order_id,
            amount,
            payment_method,
            transaction_reference
        } = req.body;

        const orderId = Number(order_id);
        const paymentAmount = Number(amount);

        // Validate order ID and amount
        if (
            !Number.isInteger(orderId) || orderId <= 0 ||
            !Number.isFinite(paymentAmount) || paymentAmount <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid order ID and payment amount are required."
            });
        }

        // Validate payment method
        const allowedMethods = [
                "CASH",
                "TELEBIRR",
                "BANK_TRANSFER",
                "CHAPA",
                "OTHER"
            ];

        if (!allowedMethods.includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        // Digital payments require a transaction reference
        if (
            payment_method !== "CASH" &&
            (typeof transaction_reference !== "string" ||
             !transaction_reference.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Transaction reference is required for digital payments."
            });
        }

        connection = await db.getConnection();

        // Start transaction
        await connection.beginTransaction();
        transactionStarted = true;

        // Find and lock order
        const [orders] = await connection.execute(
            `SELECT id, total_amount, payment_status
             FROM orders
             WHERE id = ?
             AND business_id = ?
             FOR UPDATE`,
            [orderId, businessId]
        );

        if (orders.length === 0) {
            const error = new Error("Order not found.");
            error.statusCode = 404;
            throw error;
        }

        const order = orders[0];

        // Prevent duplicate payment attempts while paid or pending
        if (
            order.payment_status === "PAID" ||
            order.payment_status === "PENDING"
        ) {
            const error = new Error(
                "This order is already paid or has a pending payment."
            );
            error.statusCode = 400;
            throw error;
        }

        // Check payment amount
        const expectedAmount = Number(order.total_amount);

        if (
            Math.round(paymentAmount * 100) !==
            Math.round(expectedAmount * 100)
        ) {
            const error = new Error(
                "Payment amount must match the order total."
            );
            error.statusCode = 400;
            throw error;
        }

        // CASH = automatically verified
        // DIGITAL = pending verification
        const paymentStatus =
            payment_method === "CASH" ? "VERIFIED" : "PENDING";

        const paymentDate = new Date();

        // Insert payment
        const [paymentResult] = await connection.execute(
            `INSERT INTO payments
             (
                order_id,
                business_id,
                amount,
                payment_method,
                transaction_reference,
                payment_status,
                received_by,
                paid_at,
                verified_at
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                orderId,
                businessId,
                paymentAmount,
                payment_method,
                transaction_reference
                    ? transaction_reference.trim()
                    : null,
                paymentStatus,
                cashierId,
                paymentStatus === "VERIFIED" ? paymentDate : null,
                paymentStatus === "VERIFIED" ? paymentDate : null
            ]
        );

        // Update order payment status
        await connection.execute(
            `UPDATE orders
             SET payment_status = ?
             WHERE id = ?
             AND business_id = ?`,
            [
                paymentStatus === "VERIFIED" ? "PAID" : "PENDING",
                orderId,
                businessId
            ]
        );

        // Commit transaction
        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Payment recorded successfully.",
            data: {
                payment_id: paymentResult.insertId,
                order_id: orderId,
                amount: paymentAmount,
                payment_method,
                payment_status: paymentStatus,
                order_payment_status:
                    paymentStatus === "VERIFIED" ? "PAID" : "PENDING"
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        console.error("Record payment error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to record payment."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// CASHIER: Verify or reject digital payment
const verifyPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const businessId = req.businessId;
        const cashierId = req.user.id;
        const paymentId = Number(req.params.id);

        const { action } = req.body;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (!Number.isInteger(paymentId) || paymentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid payment ID is required."
            });
        }

        if (!["APPROVE", "REJECT"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Action must be APPROVE or REJECT."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Find and lock payment and order
        const [payments] = await connection.execute(
            `SELECT
                p.id,
                p.order_id,
                p.payment_status,
                o.payment_status AS order_payment_status
             FROM payments p
             JOIN orders o
                ON o.id = p.order_id
                AND o.business_id = p.business_id
             WHERE p.id = ?
             AND p.business_id = ?
             FOR UPDATE`,
            [paymentId, businessId]
        );

        if (payments.length === 0) {
            const error = new Error("Payment not found.");
            error.statusCode = 404;
            throw error;
        }

        const payment = payments[0];

        if (payment.payment_status !== "PENDING") {
            const error = new Error(
                "This payment has already been processed."
            );
            error.statusCode = 400;
            throw error;
        }

        // Approve payment
        if (action === "APPROVE") {
            await connection.execute(
                `UPDATE payments
                 SET payment_status = 'VERIFIED',
                     verified_at = NOW()
                 WHERE id = ?
                 AND business_id = ?`,
                [paymentId, businessId]
            );

            await connection.execute(
                `UPDATE orders
                 SET payment_status = 'PAID'
                 WHERE id = ?
                 AND business_id = ?
                 AND payment_status = 'PENDING'`,
                [payment.order_id, businessId]
            );
        }

        // Reject payment
        if (action === "REJECT") {
            await connection.execute(
                `UPDATE payments
                 SET payment_status = 'REJECTED'
                 WHERE id = ?
                 AND business_id = ?`,
                [paymentId, businessId]
            );

            await connection.execute(
                `UPDATE orders
                 SET payment_status = 'UNPAID'
                 WHERE id = ?
                 AND business_id = ?
                 AND payment_status = 'PENDING'`,
                [payment.order_id, businessId]
            );
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: action === "APPROVE"
                ? "Payment verified successfully."
                : "Payment rejected successfully.",
            payment_id: paymentId,
            order_id: payment.order_id,
            payment_status: action === "APPROVE"
                ? "VERIFIED"
                : "REJECTED",
            order_payment_status: action === "APPROVE"
                ? "PAID"
                : "UNPAID",
            verified_by: cashierId
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        console.error("Verify payment error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to process payment verification."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};
//////

// CUSTOMER: Pay for a hotel room booking

const recordRoomBookingPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const customerId = req.user.id;
        const businessId = req.businessId;

        const {
            booking_id,
            amount,
            payment_method,
            transaction_reference
        } = req.body;

        const bookingId = Number(booking_id);
        const paymentAmount = Number(amount);

        if (req.user.role !== "CUSTOMER") {
            return res.status(403).json({
                success: false,
                message: "Only customers can submit room booking payments."
            });
        }

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        if (
            !Number.isInteger(bookingId) ||
            bookingId <= 0 ||
            !Number.isFinite(paymentAmount) ||
            paymentAmount <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid booking ID and payment amount are required."
            });
        }

        const allowedMethods = [
            "CASH",
            "TELEBIRR",
            "BANK_TRANSFER",
            "CHAPA",
            "OTHER"
        ];

        if (!allowedMethods.includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (
            payment_method !== "CASH" &&
            (typeof transaction_reference !== "string" ||
             !transaction_reference.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Transaction reference is required."
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [bookings] = await connection.execute(
            `SELECT id, total_amount, payment_status, booking_status
             FROM room_bookings
             WHERE id = ?
             AND business_id = ?
             AND customer_id = ?
             FOR UPDATE`,
            [bookingId, businessId, customerId]
        );

        if (bookings.length === 0) {
            const error = new Error("Booking not found.");
            error.statusCode = 404;
            throw error;
        }

        const booking = bookings[0];

        if (
            booking.booking_status === "CANCELLED" ||
            booking.booking_status === "CHECKED_OUT"
        ) {
            const error = new Error(
                "Payment is not allowed for this booking."
            );
            error.statusCode = 400;
            throw error;
        }

        if (booking.payment_status === "PAID") {
            const error = new Error("This booking is already paid.");
            error.statusCode = 400;
            throw error;
        }

        if (
            booking.payment_status === "PENDING" ||
            booking.payment_status === "REFUNDED"
        ) {
            const error = new Error(
                "This booking cannot accept another payment at this time."
            );
            error.statusCode = 400;
            throw error;
        }

        const expectedAmount = Number(booking.total_amount);

        if (
            Math.round(paymentAmount * 100) !==
            Math.round(expectedAmount * 100)
        ) {
            const error = new Error(
                "Payment amount must match the booking total."
            );
            error.statusCode = 400;
            throw error;
        }

        const paymentStatus = "PENDING";

        const [paymentResult] = await connection.execute(
            `INSERT INTO payments
             (
                order_id,
                booking_id,
                business_id,
                amount,
                payment_method,
                transaction_reference,
                payment_status,
                received_by,
                paid_at,
                verified_at
             )
             VALUES (NULL, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL)`,
            [
                bookingId,
                businessId,
                paymentAmount,
                payment_method,
                transaction_reference
                    ? transaction_reference.trim()
                    : null,
                paymentStatus
            ]
        );

        await connection.execute(
            `UPDATE room_bookings
             SET payment_status = 'PENDING'
             WHERE id = ?
             AND business_id = ?
             AND customer_id = ?`,
            [bookingId, businessId, customerId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Room booking payment submitted. Waiting for cashier verification.",
            data: {
                payment_id: paymentResult.insertId,
                booking_id: bookingId,
                amount: paymentAmount,
                payment_method,
                payment_status: "PENDING",
                booking_payment_status: "PENDING"
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        console.error("Room booking payment error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to record room booking payment."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


 // CASHIER: View pending room booking payments
const getPendingRoomBookingPayments = async (req, res) => {
    try {
        const businessId = req.businessId;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business information is missing."
            });
        }

        const [payments] = await db.execute(
            `SELECT
                p.id AS payment_id,
                p.booking_id,
                b.booking_reference,
                u.full_name AS customer_name,
                r.room_number,
                b.check_in,
                b.check_out,
                p.amount,
                p.payment_method,
                p.transaction_reference,
                p.payment_status,
                p.created_at
             FROM payments p
             JOIN room_bookings b
                ON b.id = p.booking_id
                AND b.business_id = p.business_id
             JOIN users u
                ON u.id = b.customer_id
                AND u.business_id = b.business_id
             JOIN hotel_rooms r
                ON r.id = b.room_id
                AND r.business_id = b.business_id
             WHERE p.business_id = ?
             AND p.booking_id IS NOT NULL
             AND p.payment_status = 'PENDING'
             ORDER BY p.created_at ASC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: payments.length,
            data: payments
        });

    } catch (error) {
        console.error(
            "Get pending room booking payments error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending room booking payments."
        });
    }
};


const verifyRoomBookingPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const cashierId = req.user.id;
        const businessId = req.businessId;
        const paymentId = Number(req.params.id);
        const { decision } = req.body;

        if (
            !Number.isInteger(paymentId) ||
            paymentId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid payment ID is required."
            });
        }

        if (!["APPROVE", "REJECT"].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be APPROVE or REJECT."
            });
        }

        if (!["CASHIER", "BUSINESS_ADMIN"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Only cashier or business admin can verify payments."
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [payments] = await connection.execute(
            `SELECT id, booking_id, payment_status
             FROM payments
             WHERE id = ?
             AND business_id = ?
             AND booking_id IS NOT NULL
             FOR UPDATE`,
            [paymentId, businessId]
        );

        if (payments.length === 0) {
            const error = new Error("Room booking payment not found.");
            error.statusCode = 404;
            throw error;
        }

        const payment = payments[0];

        if (payment.payment_status !== "PENDING") {
            const error = new Error(
                "This payment has already been processed."
            );
            error.statusCode = 400;
            throw error;
        }

        const [bookings] = await connection.execute(
            `SELECT id, payment_status, booking_status
             FROM room_bookings
             WHERE id = ?
             AND business_id = ?
             FOR UPDATE`,
            [payment.booking_id, businessId]
        );

        if (bookings.length === 0) {
            const error = new Error("Room booking not found.");
            error.statusCode = 404;
            throw error;
        }

        const booking = bookings[0];

        if (
            booking.booking_status === "CANCELLED" ||
            booking.booking_status === "CHECKED_OUT"
        ) {
            const error = new Error(
                "This booking cannot receive payment verification."
            );
            error.statusCode = 400;
            throw error;
        }

        const newPaymentStatus =
            decision === "APPROVE" ? "VERIFIED" : "REJECTED";

        const newBookingStatus =
            decision === "APPROVE" ? "PAID" : "UNPAID";

        await connection.execute(
            `UPDATE payments
             SET payment_status = ?,
                 received_by = ?,
                 verified_at = NOW(),
                 paid_at = CASE
                     WHEN ? = 'VERIFIED' THEN NOW()
                     ELSE NULL
                 END
             WHERE id = ?
             AND business_id = ?`,
            [
                newPaymentStatus,
                cashierId,
                newPaymentStatus,
                paymentId,
                businessId
            ]
        );

        await connection.execute(
            `UPDATE room_bookings
             SET payment_status = ?
             WHERE id = ?
             AND business_id = ?`,
            [
                newBookingStatus,
                payment.booking_id,
                businessId
            ]
        );

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: decision === "APPROVE"
                ? "Payment verified. Booking is now PAID."
                : "Payment rejected. Booking is now UNPAID.",
            data: {
                payment_id: paymentId,
                booking_id: payment.booking_id,
                payment_status: newPaymentStatus,
                booking_payment_status: newBookingStatus
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
            transactionStarted = false;
        }

        console.error("Room booking verification error:", error.message);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to verify room booking payment."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};









module.exports = {
    getUnpaidOrders,
    recordPayment,
    getPendingPayments,
    verifyPayment,
    recordRoomBookingPayment,
    verifyRoomBookingPayment,
    getPendingRoomBookingPayments
};