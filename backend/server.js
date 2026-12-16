
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { protect } = require("./middleware/authMiddleware");
//hulumn chcek madregi nachew endet endemiser logic
const authRoutes = require("./routes/authRoutes");
const authorizeRoles = require("./middleware/roleMiddleware");
const requireBusiness = require("./middleware/businessMiddleware");
const businessRoutes = require("./routes/businessRoutes");
const staffRoutes = require("./routes/staffRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const chefRoutes = require("./routes/chefRoutes");
const waiterRoutes = require("./routes/waiterRoutes");
const customerRoutes = require("./routes/customerRoutes");
const deliveryRiderRoutes = require("./routes/deliveryRiderRoutes");

const roomRoutes = require("./routes/roomRoutes");
const roomBookingRoutes = require("./routes/roomBookingRoutes");

const inventoryRoutes = require("./routes/inventoryRoutes");
const supplierRoutes = require("./routes/supplierRoutes");
const purchaseRoutes = require("./routes/purchaseRoutes");
const expenseCategoryRoutes = require("./routes/expenseCategoryRoutes");
const expenseRoutes = require("./routes/expenseRoutes");
const reportRoutes = require("./routes/reportRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const startSubscriptionCron = require("./jobs/subscriptionCron");
const pickupDisplayRoutes = require("./routes/pickupDisplayRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Main route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Smart Hotel and Restaurant SaaS Backend is running!"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);
// Business routes
app.use("/api/business", businessRoutes);
// Staff routes
app.use("/api/staff", staffRoutes);

app.use("/api/payments", paymentRoutes);


app.use("/api/orders", orderRoutes);

app.use("/api/customer", customerRoutes);

app.use("/api/chef", chefRoutes);

app.use("/api/rider", deliveryRiderRoutes);

app.use("/api/waiter", waiterRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/suppliers", supplierRoutes);

app.use("/api/room-bookings", roomBookingRoutes);

app.use("/api/inventory", inventoryRoutes);
app.use("/api/purchases", purchaseRoutes);
app.use("/api/expense-categories", expenseCategoryRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/public/pickup-display", pickupDisplayRoutes);








// Start server
const PORT = process.env.PORT || 5000;

// elay peast yaderegnew   autenticaion  ezi gar new yemimetaw

app.get("/api/auth/profile", protect, (req, res) => {
    res.json({
        success: true,
        message: "You are authenticated!",
        user: req.user
    });
});

// Customer-only test route
app.get(
    "/api/test/customer",
    protect,
    authorizeRoles("CUSTOMER"),
    (req, res) => {
        res.json({
            success: true,
            message: "Customer access granted!"
        });
    }
);

// Business admin-only test route
app.get(
    "/api/test/admin",
    protect,
    authorizeRoles("BUSINESS_ADMIN", "SUPER_ADMIN"),
    (req, res) => {
        res.json({
            success: true,
            message: "Admin access granted!"
        });
    }
);

app.get(
    "/api/business/profile",
    protect,
    requireBusiness,
    (req, res) => {
        res.json({
            success: true,
            message: "Business access granted!",
            business_id: req.businessId
        });
    }
);


app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // Start automatic subscription expiration checks
    startSubscriptionCron();
});
