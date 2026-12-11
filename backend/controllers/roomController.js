
const db = require("../config/db");

// BUSINESS ADMIN: View all rooms belonging to their business
const getAllRooms = async (req, res) => {
    try {
        const businessId = req.businessId;

        const [rooms] = await db.query(
            `SELECT
                id,
                room_number,
                room_type,
                description,
                price_per_night,
                capacity,
                room_status,
                created_at
             FROM hotel_rooms
             WHERE business_id = ?
             ORDER BY room_number ASC`,
            [businessId]
        );

        return res.status(200).json({
            success: true,
            count: rooms.length,
            data: rooms
        });

    } catch (error) {
        console.error("Get hotel rooms error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve hotel rooms."
        });
    }
};


// BUSINESS ADMIN: Create a new hotel room
const createRoom = async (req, res) => {
    try {
        const businessId = req.businessId;

        const {
            room_number,
            room_type,
            description,
            price_per_night,
            capacity
        } = req.body;

        if (
            !room_number ||
            !room_type ||
            price_per_night === undefined ||
            price_per_night === null
        ) {
            return res.status(400).json({
                success: false,
                message: "Room number, room type, and price are required."
            });
        }

        const allowedRoomTypes = [
            "SINGLE",
            "DOUBLE",
            "TWIN",
            "DELUXE",
            "SUITE"
        ];

        if (!allowedRoomTypes.includes(room_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room type."
            });
        }

        if (
            !Number.isFinite(Number(price_per_night)) ||
            Number(price_per_night) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Price must be greater than zero."
            });
        }

        const roomCapacity = capacity === undefined ? 1 : Number(capacity);

        if (!Number.isInteger(roomCapacity) || roomCapacity < 1) {
            return res.status(400).json({
                success: false,
                message: "Capacity must be a positive whole number."
            });
        }

        const [existingRooms] = await db.query(
            `SELECT id FROM hotel_rooms
             WHERE business_id = ? AND room_number = ?
             LIMIT 1`,
            [businessId, room_number]
        );

        if (existingRooms.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This room number already exists."
            });
        }

        const [result] = await db.query(
            `INSERT INTO hotel_rooms (
                business_id,
                room_number,
                room_type,
                description,
                price_per_night,
                capacity
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
                businessId,
                room_number,
                room_type,
                description || null,
                Number(price_per_night),
                roomCapacity
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Hotel room created successfully.",
            room_id: result.insertId
        });

    } catch (error) {
        console.error("Create hotel room error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create hotel room."
        });
    }
};


// BUSINESS ADMIN: Update a hotel room
const updateRoom = async (req, res) => {
    try {
        const businessId = req.businessId;
        const roomId = req.params.id;

        const {
            room_number,
            room_type,
            description,
            price_per_night,
            capacity,
            room_status
        } = req.body;

        // Check whether the room belongs to this business
        const [rooms] = await db.query(
            `SELECT id FROM hotel_rooms
             WHERE id = ? AND business_id = ?
             LIMIT 1`,
            [roomId, businessId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found."
            });
        }

        const allowedRoomTypes = [
            "SINGLE", "DOUBLE", "TWIN", "DELUXE", "SUITE"
        ];

        const allowedStatuses = [
            "AVAILABLE", "OCCUPIED", "MAINTENANCE", "INACTIVE"
        ];

        if (room_type && !allowedRoomTypes.includes(room_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room type."
            });
        }

        if (room_status && !allowedStatuses.includes(room_status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid room status."
            });
        }

        if (
            price_per_night !== undefined &&
            (!Number.isFinite(Number(price_per_night)) ||
             Number(price_per_night) <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Price must be greater than zero."
            });
        }

        if (
            capacity !== undefined &&
            (!Number.isInteger(Number(capacity)) ||
             Number(capacity) < 1)
        ) {
            return res.status(400).json({
                success: false,
                message: "Capacity must be a positive whole number."
            });
        }

        if (room_number !== undefined) {
            const [duplicates] = await db.query(
                `SELECT id FROM hotel_rooms
                 WHERE business_id = ?
                 AND room_number = ?
                 AND id != ?
                 LIMIT 1`,
                [businessId, room_number, roomId]
            );

            if (duplicates.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "This room number already exists."
                });
            }
        }

        await db.query(
            `UPDATE hotel_rooms
             SET
                room_number = COALESCE(?, room_number),
                room_type = COALESCE(?, room_type),
                description = COALESCE(?, description),
                price_per_night = COALESCE(?, price_per_night),
                capacity = COALESCE(?, capacity),
                room_status = COALESCE(?, room_status)
             WHERE id = ? AND business_id = ?`,
            [
                room_number ?? null,
                room_type ?? null,
                description ?? null,
                price_per_night ?? null,
                capacity ?? null,
                room_status ?? null,
                roomId,
                businessId
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Hotel room updated successfully."
        });

    } catch (error) {
        console.error("Update hotel room error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update hotel room."
        });
    }
};



// BUSINESS ADMIN: Deactivate a hotel room
const deactivateRoom = async (req, res) => {
    try {
        const businessId = req.businessId;
        const roomId = req.params.id;

        const [rooms] = await db.query(
            `SELECT id, room_status
             FROM hotel_rooms
             WHERE id = ? AND business_id = ?
             LIMIT 1`,
            [roomId, businessId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found."
            });
        }

        if (rooms[0].room_status === "OCCUPIED") {
            return res.status(400).json({
                success: false,
                message: "Cannot deactivate an occupied room."
            });
        }

        await db.query(
            `UPDATE hotel_rooms
             SET room_status = 'INACTIVE'
             WHERE id = ? AND business_id = ?`,
            [roomId, businessId]
        );

        return res.status(200).json({
            success: true,
            message: "Hotel room deactivated successfully."
        });

    } catch (error) {
        console.error("Deactivate room error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to deactivate hotel room."
        });
    }
};

// BUSINESS ADMIN: Reactivate a hotel room
const reactivateRoom = async (req, res) => {
    try {
        const businessId = req.businessId;
        const roomId = req.params.id;

        const [rooms] = await db.query(
            `SELECT id, room_status
             FROM hotel_rooms
             WHERE id = ? AND business_id = ?
             LIMIT 1`,
            [roomId, businessId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found."
            });
        }

        if (rooms[0].room_status !== "INACTIVE") {
            return res.status(400).json({
                success: false,
                message: "Only inactive rooms can be reactivated."
            });
        }

        await db.query(
            `UPDATE hotel_rooms
             SET room_status = 'AVAILABLE'
             WHERE id = ? AND business_id = ?`,
            [roomId, businessId]
        );

        return res.status(200).json({
            success: true,
            message: "Hotel room reactivated successfully."
        });

    } catch (error) {
        console.error("Reactivate room error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to reactivate hotel room."
        });
    }
};





module.exports = {
    getAllRooms,
    createRoom,
    updateRoom,
    deactivateRoom,
    reactivateRoom
};