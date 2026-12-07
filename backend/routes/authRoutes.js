// Now let's connect the authentication controller to API routes.


const express = require("express");

const router = express.Router();

const {
    register,
    login
} = require("../controllers/authController");

// Registration route
router.post("/register", register);

// Login route
router.post("/login", login);

module.exports = router;
