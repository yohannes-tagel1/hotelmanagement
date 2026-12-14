
const db = require("../config/db");

const checkSubscription = async (req, res, next) => {
    try {
        // SUPER_ADMIN always has access
        if (req.user && req.user.role === "SUPER_ADMIN") {
            return next();
        }

        const businessId = req.businessId || req.user.business_id;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business account required."
            });
        }

        const [subscriptions] = await db.query(
            `SELECT
                subscription_status,
                trial_end,
                subscription_start,
                subscription_end,
                (trial_end > NOW()) AS trial_is_valid,
                (
                    subscription_start IS NOT NULL
                    AND subscription_end IS NOT NULL
                    AND subscription_start <= NOW()
                    AND subscription_end > NOW()
                ) AS paid_period_is_valid
             FROM business_subscriptions
             WHERE business_id = ?
             ORDER BY id DESC
             LIMIT 1`,
            [businessId]
        );

        if (subscriptions.length === 0) {
            return res.status(403).json({
                success: false,
                message: "No subscription found for this business."
            });
        }

        const subscription = subscriptions[0];

        // Allow valid free trial only for TRIAL or ACTIVE subscriptions
        if (
            ["TRIAL", "ACTIVE"].includes(subscription.subscription_status) &&
            Number(subscription.trial_is_valid) === 1
        ) {
            return next();
        }

        // Allow access during a valid paid subscription
        if (
            subscription.subscription_status === "ACTIVE" &&
            Number(subscription.paid_period_is_valid) === 1
        ) {
            return next();
        }

        return res.status(403).json({
            success: false,
            message: "Your subscription has expired or is not currently active. Please renew your subscription."
        });

    } catch (error) {
        console.error("Subscription middleware error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to verify subscription status."
        });
    }
};

module.exports = checkSubscription;
