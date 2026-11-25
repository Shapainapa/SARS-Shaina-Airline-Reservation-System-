const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },

    bookingRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BookingRequest",
      default: null,
    },

    paymentType: {
      type: String,
      enum: ["Booking", "Reschedule Fee"],
      default: "Booking",
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: ["Demo Card", "Demo E-Wallet", "Demo Bank Transfer"],
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    paymentStatus: {
      type: String,
      enum: ["Pending", "Successful", "Failed", "Refunded"],
      default: "Pending",
    },

    paymentDate: {
      type: Date,
      default: null,
    },

    transactionReference: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  {
    timestamps: true,
    // Keep the existing live collection. The plural `payments` collection
    // is not used by this model and should not be treated as the source of truth.
    collection: "payment",
  }
);

module.exports = mongoose.model("Payment", paymentSchema);