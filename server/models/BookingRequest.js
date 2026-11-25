const mongoose = require("mongoose");

const bookingRequestSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    requestType: {
      type: String,
      enum: ["Cancellation", "Rescheduling"],
      required: true,
    },

    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    requestedFlight: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flight",
      default: null,
    },

    requestStatus: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },

    refundStatus: {
      type: String,
      enum: [
        "Not Applicable",
        "Pending",
        "Processing",
        "Refunded",
        "Not Eligible",
      ],
      default: "Not Applicable",
    },

    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    fareDifference: {
      type: Number,
      default: 0,
    },

    paymentAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["Not Required", "Pending", "Paid"],
      default: "Not Required",
    },
    completedAt: { type: Date, default: null },

    adminNote: {
      type: String,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "bookingrequests",
  }
);

module.exports = mongoose.model(
  "BookingRequest",
  bookingRequestSchema
);