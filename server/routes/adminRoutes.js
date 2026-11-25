const express = require("express");
const router = express.Router();

const {
  getAllBookings,
  getBookingDetails,
  getDashboardStats,
  cancelBookingByAdmin,
  getAllPassengers,
  getPassengerDetails,
  getReportsAnalytics
} = require("../controllers/adminController");

const {
  getAllBookingRequests,
  reviewBookingRequest,
  completeRefund,
} = require("../controllers/bookingRequestController");

const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// All routes require administrator authentication
router.use(protect);
router.use(adminOnly);

// DASHBOARD
router.get("/dashboard", getDashboardStats);

// BOOKING MANAGEMENT
router.get("/bookings", getAllBookings);
router.get("/bookings/:id", getBookingDetails);
router.patch(
  "/bookings/:id/cancel",
  cancelBookingByAdmin
);

// PASSENGER MANAGEMENT
router.get("/passengers", getAllPassengers);
router.get(
  "/passengers/:id",
  getPassengerDetails
);

// REPORTS AND ANALYTICS
router.get(
  "/reports",
  getReportsAnalytics
);

router.get("/booking-requests", getAllBookingRequests);

router.patch(
  "/booking-requests/:id/review",
  reviewBookingRequest
);

router.patch(
  "/booking-requests/:id/refund",
  completeRefund
);
module.exports = router;
