const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createBooking,
  getMyBookings,
  getMyBookingById,
  cancelBooking,
} = require("../controllers/bookingController");

// All booking routes require passenger authentication.
router.use(protect);

router.post("/", createBooking);
router.get("/my-bookings", getMyBookings);
router.get("/:id", getMyBookingById);
router.patch("/:id/cancel", cancelBooking);

module.exports = router;
