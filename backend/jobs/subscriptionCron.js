
const cron = require("node-cron");
const db = require("../config/db");

// Check and expire subscriptions
const expireSubscriptions = async () => {
    try {
        const [result] = await db.query(
            `UPDATE business_subscriptions
             SET subscription_status = 'EXPIRED'
             WHERE
                (
                    subscription_status = 'TRIAL'
                    AND trial_end <= NOW()
                )
                OR
                (
                    subscription_status = 'ACTIVE'
                    AND subscription_end IS NOT NULL
                    AND subscription_end <= NOW()
                )`
        );

        if (result.affectedRows > 0) {
            console.log(
                `${result.affectedRows} subscription(s) expired.`
            );
        }

    } catch (error) {
        console.error("Subscription expiration error:", error);
    }
};

// Start automatic expiration checks
const startSubscriptionCron = () => {
    // Check once when the server starts
    expireSubscriptions();

    // Then check every five minutes
    cron.schedule(
        "*/5 * * * *",
        expireSubscriptions,
        {
            timezone: "Africa/Addis_Ababa"
        }
    );

    console.log("Subscription expiration scheduler started.");
};

module.exports = startSubscriptionCron;



// - Backend server started.
// - Subscription scheduler started.
// - One expired subscription was automatically detected and updated.

// 1 question  My New Hotel's paid subscription starts on December 15 and expires on December 16. Its original trial was preserved