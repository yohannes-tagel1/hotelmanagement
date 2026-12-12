
const db = require("../config/db");
const crypto = require("crypto");

// BUSINESS ADMIN: View all room bookings
const getAllBookings = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [bookings] = await db.query(
            `SELECT
                rb.id,
                rb.booking_reference,
                rb.room_id,
                hr.room_number,
                rb.customer_id,
                u.full_name AS customer_name,
                rb.check_in,
                rb.check_out,
                rb.number_of_guests,
                rb.price_per_night,
                rb.total_amount,
                rb.booking_status,
                rb.payment_status,
                rb.special_requests,
                rb.created_at
            FROM room_bookings rb
            JOIN hotel_rooms hr
                ON hr.id = rb.room_id
            JOIN users u
                ON u.id = rb.customer_id
            WHERE rb.business_id = ?
            ORDER BY rb.created_at DESC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: bookings.length,
            data: bookings
        });

    } catch (error) {
        console.error("Get room bookings error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve room bookings."
        });
    }
};


 // CUSTOMER: Create a room booking
const createBooking = async (req, res) => {
    let connection;

    try {
        const businessId = req.businessId;
        const customerId = req.user.id;

        const {
            room_id,
            check_in,
            check_out,
            number_of_guests = 1,
            special_requests
        } = req.body;

        // 1. Check customer role
        if (req.user.role !== "CUSTOMER") {
            return res.status(403).json({
                success: false,
                message: "Only customers can create room bookings."
            });
        }

        // 2. Validate required fields
        if (!room_id || !check_in || !check_out) {
            return res.status(400).json({
                success: false,
                message: "Room, check-in and check-out dates are required."
            });
        }

        // 3. Validate dates
        const validDate = (date) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            !Number.isNaN(Date.parse(date)) &&
            new Date(`${date}T00:00:00Z`)
                .toISOString().slice(0, 10) === date;

        if (!validDate(check_in) || !validDate(check_out)) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid dates in YYYY-MM-DD format."
            });
        }

        if (check_out <= check_in) {
            return res.status(400).json({
                success: false,
                message: "Check-out must be after check-in."
            });
        }

        if (!Number.isInteger(Number(number_of_guests)) ||
            Number(number_of_guests) < 1) {
            return res.status(400).json({
                success: false,
                message: "Number of guests must be a positive integer."
            });
        }

        // 4. Start database transaction
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 5. Find and lock the room
        const [rooms] = await connection.query(
            `SELECT id, price_per_night, capacity, room_status
             FROM hotel_rooms
             WHERE id = ? AND business_id = ?
             FOR UPDATE`,
            [room_id, businessId]
        );

        if (rooms.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: "Room not found in this business."
            });
        }

        const room = rooms[0];

        if (room.room_status !== "AVAILABLE") {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "This room is not available for booking."
            });
        }

        // 6. Check room capacity
        if (Number(number_of_guests) > room.capacity) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Number of guests exceeds room capacity."
            });
        }

        // 7. Check overlapping bookings
        const [conflicts] = await connection.query(
            `SELECT id
             FROM room_bookings
             WHERE room_id = ?
             AND business_id = ?
             AND booking_status != 'CANCELLED'
             AND check_in < ?
             AND check_out > ?
             LIMIT 1`,
            [room_id, businessId, check_out, check_in]
        );

        if (conflicts.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: "This room is already booked for these dates."
            });
        }

        // 8. Calculate booking price
        const checkInDate = new Date(`${check_in}T00:00:00Z`);
        const checkOutDate = new Date(`${check_out}T00:00:00Z`);

        const nights = Math.round(
            (checkOutDate - checkInDate) / (1000 * 60 * 60 * 24)
        );

        const pricePerNight = Number(room.price_per_night);
        const totalAmount = nights * pricePerNight;

        // 9. Generate booking reference
        const bookingReference =
            `RB-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

        // 10. Save booking
        const [result] = await connection.query(
            `INSERT INTO room_bookings (
                business_id,
                room_id,
                customer_id,
                booking_reference,
                check_in,
                check_out,
                number_of_guests,
                price_per_night,
                total_amount,
                booking_status,
                payment_status,
                special_requests
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'UNPAID', ?)`,
            [
                businessId,
                room_id,
                customerId,
                bookingReference,
                check_in,
                check_out,
                number_of_guests,
                pricePerNight,
                totalAmount,
                special_requests || null
            ]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Room booking created successfully.",
            data: {
                booking_id: result.insertId,
                booking_reference: bookingReference,
                total_nights: nights,
                total_amount: totalAmount,
                booking_status: "PENDING",
                payment_status: "UNPAID"
            }
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Create room booking error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create room booking."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// CUSTOMER: Cancel their own room booking
const cancelBooking = async (req, res) => {
    try {
        const businessId = req.businessId;
        const customerId = req.user.id;
        const bookingId = req.params.id;

        const [bookings] = await db.query(
            `SELECT id, booking_status, payment_status
             FROM room_bookings
             WHERE id = ?
             AND business_id = ?
             AND customer_id = ?
             LIMIT 1`,
            [bookingId, businessId, customerId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const booking = bookings[0];

        if (booking.booking_status === "CANCELLED") {
            return res.status(400).json({
                success: false,
                message: "This booking is already cancelled."
            });
        }

        if (
            booking.booking_status === "CHECKED_IN" ||
            booking.booking_status === "CHECKED_OUT"
        ) {
            return res.status(400).json({
                success: false,
                message: "This booking cannot be cancelled."
            });
        }

        if (booking.payment_status === "PAID") {
            return res.status(400).json({
                success: false,
                message: "A paid booking requires an authorized refund process before cancellation."
            });
        }

        await db.query(
            `UPDATE room_bookings
             SET booking_status = 'CANCELLED'
             WHERE id = ?
             AND business_id = ?
             AND customer_id = ?`,
            [bookingId, businessId, customerId]
        );

        return res.status(200).json({
            success: true,
            message: "Room booking cancelled successfully."
        });

    } catch (error) {
        console.error("Cancel room booking error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to cancel room booking."
        });
    }
};


// BUSINESS ADMIN: Confirm a room booking
const confirmBooking = async (req, res) => {
    try {
        const businessId = req.businessId;
        const bookingId = req.params.id;

        const [bookings] = await db.query(
            `SELECT id, booking_status, payment_status
             FROM room_bookings
             WHERE id = ? AND business_id = ?
             LIMIT 1`,
            [bookingId, businessId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const booking = bookings[0];

        if (booking.booking_status !== "PENDING") {
            return res.status(400).json({
                success: false,
                message: "Only pending bookings can be confirmed."
            });
        }

        await db.query(
            `UPDATE room_bookings
             SET booking_status = 'CONFIRMED'
             WHERE id = ? AND business_id = ?`,
            [bookingId, businessId]
        );

        return res.status(200).json({
            success: true,
            message: "Room booking confirmed successfully.",
            payment_status: booking.payment_status
        });

    } catch (error) {
        console.error("Confirm room booking error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to confirm room booking."
        });
    }
};


// BUSINESS ADMIN: Check in a customer
const checkInBooking = async (req, res) => {
    try {
        const businessId = req.businessId;
        const bookingId = req.params.id;

        const [bookings] = await db.query(
            `SELECT id, room_id, booking_status, payment_status,
                    check_in, check_out
             FROM room_bookings
             WHERE id = ? AND business_id = ?
             LIMIT 1`,
            [bookingId, businessId]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const booking = bookings[0];

        if (booking.booking_status !== "CONFIRMED") {
            return res.status(400).json({
                success: false,
                message: "Only confirmed bookings can be checked in."
            });
        }

        if (booking.payment_status !== "PAID") {
            return res.status(400).json({
                success: false,
                message: "Customer must complete payment before check-in."
            });
        }

        const [result] = await db.query(
            `UPDATE room_bookings
             SET booking_status = 'CHECKED_IN'
             WHERE id = ?
             AND business_id = ?
             AND booking_status = 'CONFIRMED'`,
            [bookingId, businessId]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                success: false,
                message: "Booking status changed. Please refresh and try again."
            });
        }

        await db.query(
            `UPDATE hotel_rooms
             SET room_status = 'OCCUPIED'
             WHERE id = ? AND business_id = ?`,
            [booking.room_id, businessId]
        );

        return res.status(200).json({
            success: true,
            message: "Customer checked in successfully."
        });

    } catch (error) {
        console.error("Room check-in error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to check in customer."
        });
    }
};


// BUSINESS ADMIN: Check out a customer
const checkOutBooking = async (req, res) => {
    let connection;

    try {
        const businessId = req.businessId;
        const bookingId = req.params.id;

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [bookings] = await connection.query(
            `SELECT id, room_id, booking_status
             FROM room_bookings
             WHERE id = ? AND business_id = ?
             FOR UPDATE`,
            [bookingId, businessId]
        );

        if (bookings.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const booking = bookings[0];

        if (booking.booking_status !== "CHECKED_IN") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only checked-in customers can check out."
            });
        }

        await connection.query(
            `UPDATE room_bookings
             SET booking_status = 'CHECKED_OUT'
             WHERE id = ? AND business_id = ?`,
            [bookingId, businessId]
        );

        await connection.query(
            `UPDATE hotel_rooms
             SET room_status = 'AVAILABLE'
             WHERE id = ? AND business_id = ?
             AND room_status = 'OCCUPIED'`,
            [booking.room_id, businessId]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Customer checked out successfully."
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Room check-out error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to check out customer."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};



// CUSTOMER: View their own room bookings
const getMyBookings = async (req, res) => {
    try {
        const businessId = req.businessId;
        const customerId = req.user.id;

        const [bookings] = await db.query(
            `SELECT
                rb.id,
                rb.booking_reference,
                rb.room_id,
                hr.room_number,
                hr.room_type,
                rb.check_in,
                rb.check_out,
                rb.number_of_guests,
                rb.price_per_night,
                rb.total_amount,
                rb.booking_status,
                rb.payment_status,
                rb.special_requests,
                rb.created_at
             FROM room_bookings rb
             JOIN hotel_rooms hr
                ON hr.id = rb.room_id
                AND hr.business_id = rb.business_id
             WHERE rb.business_id = ?
             AND rb.customer_id = ?
             ORDER BY rb.created_at DESC`,
            [businessId, customerId]
        );

        return res.status(200).json({
            success: true,
            count: bookings.length,
            data: bookings
        });

    } catch (error) {
        console.error("Get customer bookings error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve your room bookings."
        });
    }
};






module.exports = {
    getAllBookings,
    createBooking,
    cancelBooking,
    confirmBooking,
    checkInBooking,
    checkOutBooking,
    getMyBookings
};

