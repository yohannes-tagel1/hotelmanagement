// Build role-based authorization
// Now we will control what each user can access.

// For example:
// - SUPER_ADMIN: manages the SaaS platform.
// - BUSINESS_ADMIN: manages their own hotel or restaurant.
// - CASHIER: manages payments.
// - WAITER: manages customer orders.
// - CHEF: manages food preparation.
// - CUSTOMER: views and places orders.
// - DELIVERY_RIDER: manages deliveries


const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user || !req.user.role) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this resource."
            });
        }

        next();
    };
};

module.exports = authorizeRoles;



// What does this code do?
// - 401: User is not authenticated.
// - 403: User is logged in but does not have permission.
// - next(): Allows an authorized user to continue.
