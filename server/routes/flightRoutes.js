
const express = require("express");
const router = express.Router();

const flightController = require("../controllers/flightController");

// Admin authentication and authorization
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// ==========================================
// ADMIN FLIGHT MANAGEMENT
// ==========================================

// Get all flights for Admin Dashboard
router.get(
  "/admin/all",
  protect,
  adminOnly,
  flightController.getAllFlightsForAdmin
);

// Add a new flight
router.post(
  "/",
  protect,
  adminOnly,
  flightController.createFlight
);

// Get a single flight
router.get(
  "/:id",
  flightController.getFlightById
);

// Update an existing flight
router.put(
  "/:id",
  protect,
  adminOnly,
  flightController.updateFlight
);

// Delete a flight
router.delete(
  "/:id",
  protect,
  adminOnly,
  flightController.deleteFlight
);

// ==========================================
// PASSENGER FLIGHT SEARCH
// GET /api/flights
// ==========================================

router.get(
  "/",
  flightController.getFlights
);

module.exports = router;
