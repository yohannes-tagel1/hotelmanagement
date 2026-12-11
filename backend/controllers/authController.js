// This file handles the actual registration and login logic.

// It will:
// - Register new users.
// - Hash passwords using bcrypt.
// - Check login credentials.
// - Generate JWT authentication tokens.

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const {
    findUserByEmail,
    createUser
} = require("../models/userModel");

// REGISTER USER
const register = async (req, res) => {
    try {
      const {
    business_id,
    full_name,
    email,
    phone,
    password
    } = req.body;
    const role = "CUSTOMER";
//     This means public registration cannot create administrators, cashiers, waiters, chefs, or delivery riders.
// Those accounts will be created through authorized business-management workflows later

        if (!full_name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields."
            });
        }

        const existingUser = await findUserByEmail(email);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already exists."
            });
        }

        const password_hash = await bcrypt.hash(password, 12);

        const userId = await createUser({
            business_id,
            full_name,
            email,
            phone,
            password_hash,
            role
        });

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            userId
        });

    } catch (error) {
        console.error("Registration error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Registration failed."
        });
    }
};

// LOGIN USER
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = await findUserByEmail(email);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }
        // Check account status
if (user.status !== "ACTIVE") {
    return res.status(403).json({
        success: false,
        message: "Your account is inactive or suspended. Please contact your administrator."
    });
}

        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                business_id: user.business_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                business_id: user.business_id
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
};

module.exports = {
    register,
    login
};
