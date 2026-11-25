require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const app = express();

// ==========================================
// CORS CONFIGURATION
// ==========================================
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// ==========================================
// BODY PARSER
// Supports Base64 profile pictures
// ==========================================
app.use(express.json({ limit: "3mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "3mb",
  })
);

// ==========================================
// API ROUTES
// ==========================================

// Authentication
app.use("/api/auth", require("./routes/authRoutes"));

// Flights
app.use("/api/flights", require("./routes/flightRoutes"));

// Bookings
app.use("/api/bookings", require("./routes/bookingRoutes"));

// Booking cancellation and rescheduling requests
app.use(
  "/api/booking-requests",
  require("./routes/bookingRequestRoutes")
);

// Payments
app.use("/api/payments", require("./routes/paymentRoutes"));

// Admin
app.use("/api/admin", require("./routes/adminRoutes"));

// ==========================================
// API WELCOME ROUTE
// ==========================================
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Shaina Airline Reservation System API!",
  });
});

// ==========================================
// 404 ROUTE
// ==========================================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found.",
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
  console.error("Server error:", err);

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Uploaded data is too large.",
    });
  }

  return res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error.",
  });
});

// ==========================================
// START SERVER
// ==========================================
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log("=================================");
      console.log("SHAINA AIRLINE RESERVATION SYSTEM");
      console.log("=================================");
      console.log(`Server running at http://localhost:${PORT}`);
      console.log("MongoDB connection successful!");
      console.log("API routes are ready.");
      console.log("=================================");
    });

  } catch (error) {
    console.error(
      "Unable to start server:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
