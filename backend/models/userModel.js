// This file communicates with your MySQL users table
// It will help us:
// - Find a user by email.
// - Find a user by ID.
// - Create a new user.
// - Support login and registration.


const db = require("../config/db");

// Find user by email
const findUserByEmail = async (email) => {
    const [rows] = await db.query(
        "SELECT * FROM users WHERE email = ? LIMIT 1",
        [email]
    );

    return rows[0];
};

// Find user by ID
const findUserById = async (id) => {
    const [rows] = await db.query(
        "SELECT * FROM users WHERE id = ? LIMIT 1",
        [id]
    );

    return rows[0];
};

// Create new user
const createUser = async (userData) => {
    const {
        business_id,
        full_name,
        email,
        phone,
        password_hash,
        role
    } = userData;

    const [result] = await db.query(
        `INSERT INTO users
        (business_id, full_name, email, phone, password_hash, role)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
            business_id,
            full_name,
            email,
            phone,
            password_hash,
            role
        ]
    );

    return result.insertId;
};

module.exports = {
    findUserByEmail,
    findUserById,
    createUser
};
