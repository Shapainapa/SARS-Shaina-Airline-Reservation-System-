const mongoose = require("mongoose");

const flightSchema = new mongoose.Schema(
  {
    flightNumber: {
      type: String,
      required: [true, "Flight number is required"],
      unique: true,
      uppercase: true,
      trim: true,
    },

    airline: {
      type: String,
      default: "Shaina Airlines",
      trim: true,
    },

    origin: {
      type: String,
      required: [true, "Origin is required"],
      trim: true,
    },

    originCode: {
      type: String,
      required: [true, "Origin airport code is required"],
      uppercase: true,
      trim: true,
    },

    destination: {
      type: String,
      required: [true, "Destination is required"],
      trim: true,
    },

    destinationCode: {
      type: String,
      required: [true, "Destination airport code is required"],
      uppercase: true,
      trim: true,
    },

    departureDate: {
      type: Date,
      required: [true, "Departure date is required"],
    },

    departureTime: {
      type: String,
      required: [true, "Departure time is required"],
    },

    arrivalTime: {
      type: String,
      required: [true, "Arrival time is required"],
    },

    price: {
      type: Number,
      required: [true, "Ticket price is required"],
      min: 0,
    },

    availableSeats: {
      type: Number,
      required: true,
      min: 0,
      default: 100,
      validate: {
        validator: Number.isInteger,
        message: "Available seats must be a whole number",
      },
    },

    status: {
      type: String,
      enum: ["Scheduled", "Delayed", "Cancelled", "Completed"],
      default: "Scheduled",
    },
  },
  {
    timestamps: true,
    collection: "flights",
  }
);

// Prevent flights from having the same origin and destination.
flightSchema.pre("validate", function () {
  if (
    this.originCode &&
    this.destinationCode &&
    this.originCode === this.destinationCode
  ) {
    this.invalidate(
      "destinationCode",
      "Origin and destination must be different."
    );
  }
});

// Index frequently searched fields.
flightSchema.index({
  status: 1,
  originCode: 1,
  destinationCode: 1,
  departureDate: 1,
  departureTime: 1,
});

module.exports = mongoose.model("Flight", flightSchema);