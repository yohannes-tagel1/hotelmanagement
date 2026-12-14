

// This function only creates a pending payment request. It does not activate a subscription. We will implement activation only after Super Admin verification.

const db = require("../config/db");

// ========================================
// 1. GET ACTIVE SUBSCRIPTION PLANS
// ========================================
const getSubscriptionPlans = async (req, res) => {
    try {
        const [plans] = await db.query(
            `SELECT
                id,
                plan_name,
                daily_price,
                monthly_price,
                yearly_price,
                max_users,
                max_branches,
                description
             FROM subscription_plans
             WHERE status = 'ACTIVE'
             ORDER BY id ASC`
        );

        return res.status(200).json({
            success: true,
            count: plans.length,
            data: plans
        });

    } catch (error) {
        console.error("Get subscription plans error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve subscription plans."
        });
    }
};

// ========================================
// 2. REQUEST SUBSCRIPTION PAYMENT
// ========================================
const requestSubscriptionPayment = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const businessId = req.user.business_id;
        const {
            plan_id,
            billing_cycle,
            duration_days,
            payment_method,
            transaction_reference
        } = req.body;

        // Check business account
        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business account required."
            });
        }

        // Validate required fields
        if (!plan_id || !billing_cycle || !payment_method) {
            return res.status(400).json({
                success: false,
                message: "Plan, billing cycle and payment method are required."
            });
        }

        const allowedCycles = ["DAILY", "MONTHLY", "YEARLY"];

        const allowedMethods = [
            "TELEBIRR",
            "BANK_TRANSFER",
            "CASH",
            "CHAPA"
        ];

        if (!allowedCycles.includes(billing_cycle)) {
            return res.status(400).json({
                success: false,
                message: "Invalid billing cycle."
            });
        }

        if (!allowedMethods.includes(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (
            billing_cycle === "DAILY" &&
            (
                !Number.isInteger(Number(duration_days)) ||
                Number(duration_days) < 1 ||
                Number(duration_days) > 365
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Daily subscription duration must be between 1 and 365 days."
            });
        }

        if (
            payment_method !== "CASH" &&
            payment_method !== "CHAPA" &&
            !transaction_reference
        ) {
            return res.status(400).json({
                success: false,
                message: "Transaction reference is required."
            });
        }

        await connection.beginTransaction();

        // Find active subscription plan
        const [plans] = await connection.query(
            `SELECT *
             FROM subscription_plans
             WHERE id = ?
             AND status = 'ACTIVE'
             FOR UPDATE`,
            [plan_id]
        );

        if (plans.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Subscription plan not found or inactive."
            });
        }

        const plan = plans[0];

        // Calculate payment amount
        let amount = 0;

        if (billing_cycle === "DAILY") {
            amount = Number(plan.daily_price) * Number(duration_days);
        } else if (billing_cycle === "MONTHLY") {
            amount = Number(plan.monthly_price);
        } else if (billing_cycle === "YEARLY") {
            amount = Number(plan.yearly_price);
        }

        if (!Number.isFinite(amount) || amount <= 0) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Invalid subscription price."
            });
        }

        // Find business subscription
        const [subscriptions] = await connection.query(
            `SELECT *
             FROM business_subscriptions
             WHERE business_id = ?
             FOR UPDATE`,
            [businessId]
        );

        if (subscriptions.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Business subscription not found."
            });
        }

        const subscription = subscriptions[0];

        // Prevent multiple pending payments
        const [pendingPayments] = await connection.query(
            `SELECT id
             FROM subscription_payments
             WHERE business_subscription_id = ?
             AND payment_status = 'PENDING'
             LIMIT 1`,
            [subscription.id]
        );

        if (pendingPayments.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "You already have a pending subscription payment."
            });
        }

        // Save payment request
        const [result] = await connection.query(
            `INSERT INTO subscription_payments (
                business_subscription_id,
                requested_plan_id,
                billing_cycle,
                duration_days,
                amount,
                payment_method,
                transaction_reference,
                payment_status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
            [
                subscription.id,
                plan.id,
                billing_cycle,
                billing_cycle === "DAILY" ? Number(duration_days) : null,
                amount,
                payment_method,
                transaction_reference || null
            ]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Subscription payment request submitted successfully. Waiting for Super Admin verification.",
            data: {
                payment_id: result.insertId,
                plan_name: plan.plan_name,
                billing_cycle,
                duration_days:
                    billing_cycle === "DAILY"
                        ? Number(duration_days)
                        : null,
                amount,
                payment_method,
                payment_status: "PENDING"
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error("Request subscription payment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit subscription payment request."
        });

    } finally {
        connection.release();
    }
};


// ========================================
// 3. GET PENDING SUBSCRIPTION PAYMENTS
// SUPER_ADMIN ONLY
// ========================================
const getPendingSubscriptionPayments = async (req, res) => {
    try {
        const [payments] = await db.query(
            `SELECT
                sp.id AS payment_id,
                sp.business_subscription_id,
                sp.requested_plan_id,
                sp.billing_cycle,
                sp.duration_days,
                sp.amount,
                sp.payment_method,
                sp.transaction_reference,
                sp.payment_status,
                sp.payment_date,

                bs.business_id,
                bs.subscription_status,

                b.business_name,
                b.owner_name,
                b.email,

                p.plan_name

             FROM subscription_payments sp

             JOIN business_subscriptions bs
                ON bs.id = sp.business_subscription_id

             JOIN businesses b
                ON b.id = bs.business_id

             JOIN subscription_plans p
                ON p.id = sp.requested_plan_id

             WHERE sp.payment_status = 'PENDING'

             ORDER BY sp.payment_date ASC`
        );

        return res.status(200).json({
            success: true,
            count: payments.length,
            data: payments
        });

    } catch (error) {
        console.error("Get pending subscription payments error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending subscription payments."
        });
    }
};
// 3. GET PENDING SUBSCRIPTION PAYMENTS


// 4. VERIFY SUBSCRIPTION PAYMENT (SUPER ADMIN ONLY)
const verifySubscriptionPayment = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const paymentId = Number(req.params.id);
        const { decision } = req.body;

        if (!Number.isInteger(paymentId) || paymentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID."
            });
        }

        if (!["APPROVE", "REJECT"].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: "Decision must be APPROVE or REJECT."
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        // Find and lock the payment
        const [payments] = await connection.query(
            `SELECT *
             FROM subscription_payments
             WHERE id = ?
             FOR UPDATE`,
            [paymentId]
        );

        if (payments.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Subscription payment not found."
            });
        }

        const payment = payments[0];

        if (payment.payment_status !== "PENDING") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "This payment has already been processed."
            });
        }

        // REJECT PAYMENT
        if (decision === "REJECT") {
            await connection.query(
                `UPDATE subscription_payments
                 SET payment_status = 'REJECTED',
                     verified_at = NOW()
                 WHERE id = ?`,
                [paymentId]
            );

            await connection.commit();
            transactionStarted = false;

            return res.status(200).json({
                success: true,
                message: "Subscription payment rejected successfully.",
                data: {
                    payment_id: paymentId,
                    payment_status: "REJECTED"
                }
            });
        }

        // APPROVE PAYMENT
        if (
            !payment.requested_plan_id ||
            !["DAILY", "MONTHLY", "YEARLY"].includes(payment.billing_cycle)
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "This payment does not contain valid subscription details."
            });
        }

        // Lock the business subscription
        const [subscriptions] = await connection.query(
            `SELECT *
             FROM business_subscriptions
             WHERE id = ?
             FOR UPDATE`,
            [payment.business_subscription_id]
        );

        if (subscriptions.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: "Business subscription not found."
            });
        }

        const subscription = subscriptions[0];

        // Determine the new subscription start date.
        // Preserve remaining paid time or free trial time.
        const [dates] = await connection.query(
            `SELECT
                CASE
                    WHEN subscription_status = 'ACTIVE'
                         AND subscription_end > NOW()
                    THEN subscription_end

                    WHEN subscription_status = 'TRIAL'
                         AND trial_end > NOW()
                    THEN trial_end

                    ELSE NOW()
                END AS start_date
             FROM business_subscriptions
             WHERE id = ?`,
            [subscription.id]
        );

        const startDate = dates[0].start_date;

        let duration;
        let intervalUnit;

        if (payment.billing_cycle === "DAILY") {
            duration = Number(payment.duration_days);
            intervalUnit = "DAY";

            if (
                !Number.isInteger(duration) ||
                duration < 1 ||
                duration > 365
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: "Invalid daily subscription duration."
                });
            }
        } else if (payment.billing_cycle === "MONTHLY") {
            duration = 1;
            intervalUnit = "MONTH";
        } else {
            duration = 1;
            intervalUnit = "YEAR";
        }

        // Update subscription dates and selected plan
        const [subscriptionResult] = await connection.query(
            `UPDATE business_subscriptions
             SET plan_id = ?,
                 subscription_status = 'ACTIVE',
                 subscription_start = ?,
                 subscription_end = DATE_ADD(?, INTERVAL ? ${intervalUnit})
             WHERE id = ?`,
            [
                payment.requested_plan_id,
                startDate,
                startDate,
                duration,
                subscription.id
            ]
        );

        if (subscriptionResult.affectedRows !== 1) {
            throw new Error("Failed to activate the business subscription.");
        }

        // Mark payment as verified
        await connection.query(
            `UPDATE subscription_payments
             SET payment_status = 'VERIFIED',
                 verified_at = NOW()
             WHERE id = ?`,
            [paymentId]
        );

        await connection.commit();
        transactionStarted = false;

        // Return the updated subscription dates
        const [updatedSubscriptions] = await db.query(
            `SELECT
                bs.id AS subscription_id,
                bs.business_id,
                bs.subscription_status,
                bs.subscription_start,
                bs.subscription_end,
                p.plan_name
             FROM business_subscriptions bs
             JOIN subscription_plans p ON p.id = bs.plan_id
             WHERE bs.id = ?`,
            [subscription.id]
        );

        return res.status(200).json({
            success: true,
            message: "Subscription payment verified and subscription activated successfully.",
            data: {
                payment_id: paymentId,
                payment_status: "VERIFIED",
                subscription: updatedSubscriptions[0]
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Verify subscription payment error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to verify subscription payment."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


 // 5. GET CURRENT BUSINESS SUBSCRIPTION
const getMySubscription = async (req, res) => {
    try {
        const businessId = req.user.business_id;

        if (!businessId) {
            return res.status(403).json({
                success: false,
                message: "Business account required."
            });
        }

        const [subscriptions] = await db.query(
            `SELECT
                bs.id AS subscription_id,
                bs.business_id,
                bs.plan_id,
                sp.plan_name,
                sp.daily_price,
                sp.monthly_price,
                sp.yearly_price,
                sp.max_users,
                sp.max_branches,
                bs.subscription_status,
                bs.trial_start,
                bs.trial_end,
                bs.subscription_start,
                bs.subscription_end
             FROM business_subscriptions bs
             JOIN subscription_plans sp ON sp.id = bs.plan_id
             WHERE bs.business_id = ?
             ORDER BY bs.id DESC
             LIMIT 1`,
            [businessId]
        );

        if (subscriptions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No subscription found for this business."
            });
        }

        return res.status(200).json({
            success: true,
            data: subscriptions[0]
        });

    } catch (error) {
        console.error("Get current subscription error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve current subscription."
        });
    }
};



module.exports = {
    getSubscriptionPlans,
    requestSubscriptionPayment,
    getPendingSubscriptionPayments,
    verifySubscriptionPayment,
    getMySubscription
};
