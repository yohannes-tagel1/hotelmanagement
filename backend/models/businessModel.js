
const db = require("../config/db");

// Find business by ID
const findBusinessById = async (id) => {
    const [rows] = await db.query(
        "SELECT * FROM businesses WHERE id = ? LIMIT 1",
        [id]
    );

    return rows[0];
};

// Find business by email
const findBusinessByEmail = async (email) => {
    const [rows] = await db.query(
        "SELECT * FROM businesses WHERE email = ? LIMIT 1",
        [email]
    );

    return rows[0];
};

// Create a new business
const createBusiness = async (businessData) => {
    const {
        business_name,
        business_type,
        owner_name,
        email,
        phone,
        address,
        city
    } = businessData;

    const [result] = await db.query(
        `INSERT INTO businesses
        (business_name, business_type, owner_name, email, phone, address, city)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            business_name,
            business_type,
            owner_name,
            email,
            phone || null,
            address || null,
            city || null
        ]
    );

    return result.insertId;
};

module.exports = {
    findBusinessById,
    findBusinessByEmail,
    createBusiness
};
