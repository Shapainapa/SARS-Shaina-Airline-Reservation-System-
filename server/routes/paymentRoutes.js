const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  processPayment,
  getMyPayments,
  getMyPaymentById,
  payRescheduleFee,
} = require("../controllers/paymentController");

// All payment endpoints require login.
router.use(protect);

router.post("/process", processPayment);
router.post("/reschedule-fee", payRescheduleFee);
router.get("/my-payments", getMyPayments);
router.get("/:id", getMyPaymentById);

module.exports = router;
