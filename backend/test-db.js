const db = require("./config/db");

async function testConnection() {
    try {
        const [rows] = await db.query("SHOW TABLES");

        console.log("Database connected successfully!");
        console.log("Total tables:", rows.length);
        console.log("Database tables:");

        rows.forEach((row) => {
            console.log(Object.values(row)[0]);
        });

    } catch (error) {
        console.error("Database test failed:", error.message);
    } finally {
        await db.end();
    }
}

testConnection();