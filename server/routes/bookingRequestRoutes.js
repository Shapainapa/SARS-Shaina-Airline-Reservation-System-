const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createBookingRequest,
  getMyBookingRequests,
  getAvailableRescheduleFlights,
} = require("../controllers/bookingRequestController");

// Protect all passenger routes
router.use(protect);

// Get passenger's own booking requests
router.get("/my-requests", getMyBookingRequests);

// Get available flights for rescheduling
router.get(
  "/:bookingId/available-flights",
  getAvailableRescheduleFlights
);

// Submit cancellation or rescheduling request
router.post(
  "/:bookingId",
  createBookingRequest
);

module.exports = router;
