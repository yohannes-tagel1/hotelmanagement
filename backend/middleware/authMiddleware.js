// This middleware will protect private API routes. It checks whether a user has a valid JWT token.
// What does it do?
// 1. Checks the Authorization header.
// 2. Gets the JWT token.
// 3. Verifies the token.
// 4. Identifies the logged-in user.
// 5. Allows access to the protected route.

const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please log in."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
};

module.exports = { protect };
