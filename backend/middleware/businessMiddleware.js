// Business-level data isolation
// Our next goal is to ensure that Business 1 cannot access Business 2's private information.

// For example:
// - Hotel A can see only its own orders.
// - Hotel B can see only its own orders.
// - SUPER_ADMIN can manage the platform.

const requireBusiness = (req, res, next) => {
    // SUPER_ADMIN can manage the whole platform
    if (req.user.role === "SUPER_ADMIN") {
        return next();
    }

    // Other users must belong to a business
    if (!req.user.business_id) {
        return res.status(403).json({
            success: false,
            message: "You are not assigned to a business."
        });
    }

    // Get business ID from the verified JWT
    req.businessId = req.user.business_id;

    next();
};

module.exports = requireBusiness;


// busines a  yerasun bcha new accses yemiyadergew  yemilewn   sra new ezi wust yemiseraw