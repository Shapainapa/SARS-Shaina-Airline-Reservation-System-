const mongoose = require("mongoose");
const crypto = require("crypto");

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      unique: true,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    flight: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flight",
      required: true,
    },

    returnFlight: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flight",
      default: null,
    },

    tripType: {
      type: String,
      enum: ["one-way", "round-trip"],
      default: "one-way",
    },

    passengerCount: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      validate: {
        validator: Number.isInteger,
        message: "Passenger count must be a whole number",
      },
    },

    passengers: [
      {
        fullName: {
          type: String,
          required: true,
          trim: true,
        },

        age: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    bookingStatus: {
      type: String,
      enum: ["Pending", "Confirmed", "Cancelled"],
      default: "Pending",
    },
  },
  {
    timestamps: true,
    collection: "bookings",
  }
);

bookingSchema.pre("validate", function () {
  if (!this.bookingReference) {
    this.bookingReference =
      "SARS-" + crypto.randomBytes(4).toString("hex").toUpperCase();
  }

  if (this.tripType === "round-trip" && !this.returnFlight) {
    this.invalidate(
      "returnFlight",
      "A return flight is required for round-trip bookings."
    );
  }

  if (this.tripType === "one-way" && this.returnFlight) {
    this.invalidate(
      "returnFlight",
      "One-way bookings cannot have a return flight."
    );
  }

  if (
    this.passengers &&
    this.passengerCount !== this.passengers.length
  ) {
    this.invalidate(
      "passengers",
      "Passenger details must match the passenger count."
    );
  }
});

module.exports = mongoose.model("Booking", bookingSchema);