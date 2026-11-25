const mongoose = require("mongoose");
const crypto = require("crypto");

const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const BookingRequest = require("../models/BookingRequest");

const allowedMethods = [
  "Demo Card",
  "Demo E-Wallet",
  "Demo Bank Transfer",
];

const generateTransactionReference = () => {
  return (
    "SARS-PAY-" +
    crypto.randomBytes(6).toString("hex").toUpperCase()
  );
};

// ==========================================
// PROCESS SIMULATED FLIGHT BOOKING PAYMENT
// ==========================================
exports.processPayment = async (req, res) => {
  let payment = null;
  let bookingConfirmed = false;

  try {
    const {
      bookingId,
      paymentMethod,
      demoResult = "success",
    } = req.body;

    // Validate required fields.
    if (!bookingId || !paymentMethod) {
      return res.status(400).json({
        success: false,
        message: "Booking ID and payment method are required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid demo payment method.",
      });
    }

    if (!["success", "failed"].includes(demoResult)) {
      return res.status(400).json({
        success: false,
        message: "Invalid demo payment result.",
      });
    }

    // Find the booking belonging to the logged-in passenger.
    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found or does not belong to this account.",
      });
    }

    // Only pending bookings can be paid.
    if (booking.bookingStatus !== "Pending") {
      return res.status(409).json({
        success: false,
        message: "Only pending bookings can be paid.",
      });
    }

    // Prevent another pending or successful booking payment.
    // The null condition also matches older records where
    // paymentType was not explicitly saved.
    const existingPayment = await Payment.findOne({
      booking: booking._id,
      user: req.user._id,
      paymentType: { $in: ["Booking", null] },
      paymentStatus: { $in: ["Pending", "Successful"] },
    });

    if (existingPayment) {
      return res.status(409).json({
        success: false,
        message:
          existingPayment.paymentStatus === "Successful"
            ? "This booking has already been paid."
            : "A payment attempt for this booking is already pending.",
        payment: existingPayment,
      });
    }

    // Always use the amount stored in the booking.
    const amount = Number(booking.totalAmount);

    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking amount.",
      });
    }

    // Create the payment record as Pending first.
    payment = await Payment.create({
      booking: booking._id,
      bookingRequest: null,
      paymentType: "Booking",
      user: req.user._id,
      paymentMethod,
      amount,
      paymentStatus: "Pending",
      paymentDate: null,
    });

    // Simulate a failed payment.
    if (demoResult === "failed") {
      payment.paymentStatus = "Failed";
      payment.transactionReference =
        generateTransactionReference();

      await payment.save();

      return res.status(200).json({
        success: true,
        message: "Simulated payment failed. You may try again.",
        payment,
        bookingStatus: booking.bookingStatus,
      });
    }

    // Confirm only if the booking is still Pending.
    // This prevents two simultaneous payment requests from
    // successfully confirming the same booking.
    const confirmedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        user: req.user._id,
        bookingStatus: "Pending",
      },
      {
        $set: {
          bookingStatus: "Confirmed",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!confirmedBooking) {
      payment.paymentStatus = "Failed";
      payment.transactionReference =
        generateTransactionReference();

      await payment.save();

      return res.status(409).json({
        success: false,
        message: "This booking has already been processed.",
      });
    }

    bookingConfirmed = true;

    // Mark the payment successful only after booking confirmation.
    payment.paymentStatus = "Successful";
    payment.paymentDate = new Date();
    payment.transactionReference =
      generateTransactionReference();

    await payment.save();

    return res.status(200).json({
      success: true,
      message: "Payment successful! Your booking is confirmed.",
      payment,
      booking: {
        id: confirmedBooking._id,
        bookingReference: confirmedBooking.bookingReference,
        bookingStatus: confirmedBooking.bookingStatus,
      },
    });
  } catch (error) {
    console.error("Payment processing error:", error);

    // Compensating rollback if payment saving fails after
    // the booking was confirmed.
    if (bookingConfirmed && payment) {
      try {
        await Booking.findOneAndUpdate(
          {
            _id: payment.booking,
            user: req.user._id,
            bookingStatus: "Confirmed",
          },
          {
            $set: {
              bookingStatus: "Pending",
            },
          }
        );

        payment.paymentStatus = "Failed";
        payment.transactionReference =
          payment.transactionReference ||
          generateTransactionReference();

        await payment.save();
      } catch (rollbackError) {
        console.error(
          "Payment rollback error:",
          rollbackError
        );
      }
    } else if (payment) {
      // Do not leave an incomplete payment as Pending
      // when the processing operation has failed.
      try {
        payment.paymentStatus = "Failed";
        payment.transactionReference =
          payment.transactionReference ||
          generateTransactionReference();

        await payment.save();
      } catch (saveError) {
        console.error(
          "Unable to mark payment as failed:",
          saveError
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: "Unable to process simulated payment.",
    });
  }
};

// ==========================================
// GET MY PAYMENTS
// ==========================================
exports.getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({
      user: req.user._id,
    })
      .populate("booking")
      .sort({
        createdAt: -1,
      });

    // Add a display-only indicator for payments whose
    // referenced booking document no longer exists.
    const paymentResults = payments.map((payment) => {
      const paymentObject = payment.toObject();

      paymentObject.bookingRecordExists =
        Boolean(paymentObject.booking);

      return paymentObject;
    });

    return res.status(200).json({
      success: true,
      count: paymentResults.length,
      payments: paymentResults,
    });
  } catch (error) {
    console.error("Get payments error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment records.",
    });
  }
};

// ==========================================
// GET SINGLE PAYMENT
// ==========================================
exports.getMyPaymentById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID.",
      });
    }

    const payment = await Payment.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate("booking");

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found.",
      });
    }

    const paymentObject = payment.toObject();

    paymentObject.bookingRecordExists =
      Boolean(paymentObject.booking);

    return res.status(200).json({
      success: true,
      payment: paymentObject,
    });
  } catch (error) {
    console.error("Get payment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve payment.",
    });
  }
};

// ==========================================
// PAY APPROVED RESCHEDULING FEE
// Keep the existing booking-request workflow.
// ==========================================
exports.payRescheduleFee =
  require("./bookingRequestController").payRescheduleFee;
