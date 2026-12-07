
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const billRoutes = require("./routes/billRoutes");

require("dotenv").config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api/bills", billRoutes);

// Test Route
app.get("/", (req, res) => {
    res.send("EquiSplit Backend is Running!");
});

// Server Configuration
const PORT = process.env.PORT || 5000;

// Connect Database and Start Server
async function startServer() {
    try {
        
        console.log("Connecting to MongoDB...");
        console.log("MONGO_URI loaded:", Boolean(process.env.MONGO_URI));

        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("MongoDB Connected Successfully!");

        app.listen(PORT, () => {
            console.log(`EquiSplit server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
    }
}

startServer();
