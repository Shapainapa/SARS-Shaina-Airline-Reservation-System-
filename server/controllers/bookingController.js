const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Flight = require("../models/Flight");

// CREATE BOOKING
exports.createBooking = async (req, res) => {
  let reservedFlights = [];

  try {
    const {
      flight,
      returnFlight,
      tripType = "one-way",
      passengerCount,
      passengers,
    } = req.body;

    // Validate required fields
    if (!flight || !passengerCount || !passengers) {
      return res.status(400).json({
        success: false,
        message: "Flight, passenger count, and passenger details are required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(flight)) {
      return res.status(400).json({
        success: false,
        message: "Invalid outbound flight ID.",
      });
    }

    if (
      !Number.isInteger(passengerCount) ||
      passengerCount < 1 ||
      passengerCount > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Passenger count must be between 1 and 10.",
      });
    }

    if (!Array.isArray(passengers) || passengers.length !== passengerCount) {
      return res.status(400).json({
        success: false,
        message: "Passenger details must match the passenger count.",
      });
    }

    for (const passenger of passengers) {
      if (
        !passenger.fullName ||
        typeof passenger.fullName !== "string" ||
        !Number.isFinite(Number(passenger.age)) ||
        Number(passenger.age) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Each passenger needs a valid full name and age.",
        });
      }
    }

    if (!["one-way", "round-trip"].includes(tripType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid trip type.",
      });
    }

    if (tripType === "round-trip") {
      if (!returnFlight || !mongoose.Types.ObjectId.isValid(returnFlight)) {
        return res.status(400).json({
          success: false,
          message: "A valid return flight is required.",
        });
      }

      if (String(flight) === String(returnFlight)) {
        return res.status(400).json({
          success: false,
          message: "Outbound and return flights must be different.",
        });
      }
    } else if (returnFlight) {
      return res.status(400).json({
        success: false,
        message: "One-way bookings cannot include a return flight.",
      });
    }

    // Check that the outbound flight exists and is available.
    const outbound = await Flight.findById(flight);

    if (!outbound || outbound.status !== "Scheduled") {
      return res.status(404).json({
        success: false,
        message: "Outbound flight is unavailable.",
      });
    }

    let inbound = null;

    if (tripType === "round-trip") {
      inbound = await Flight.findById(returnFlight);

      if (!inbound || inbound.status !== "Scheduled") {
        return res.status(404).json({
          success: false,
          message: "Return flight is unavailable.",
        });
      }

      if (inbound.departureDate <= outbound.departureDate) {
        return res.status(400).json({
          success: false,
          message: "Return flight must depart after the outbound flight.",
        });
      }

      if (outbound.originCode !== inbound.destinationCode ||
          outbound.destinationCode !== inbound.originCode) {
        return res.status(400).json({
          success: false,
          message: "Return flight must follow the reverse route.",
        });
      }
    }

    // Reserve outbound seats atomically.
    const reservedOutbound = await Flight.findOneAndUpdate(
      {
        _id: flight,
        status: "Scheduled",
        availableSeats: { $gte: passengerCount },
      },
      {
        $inc: { availableSeats: -passengerCount },
      },
      { new: true }
    );

    if (!reservedOutbound) {
      return res.status(409).json({
        success: false,
        message: "Not enough seats are available on the outbound flight.",
      });
    }

    reservedFlights.push({
      id: reservedOutbound._id,
      count: passengerCount,
    });

    // Reserve return seats if this is a round trip.
    if (inbound) {
      const reservedInbound = await Flight.findOneAndUpdate(
        {
          _id: returnFlight,
          status: "Scheduled",
          availableSeats: { $gte: passengerCount },
        },
        {
          $inc: { availableSeats: -passengerCount },
        },
        { new: true }
      );

      if (!reservedInbound) {
        throw new Error("Not enough seats are available on the return flight.");
      }

      reservedFlights.push({
        id: reservedInbound._id,
        count: passengerCount,
      });
    }

    const totalAmount =
      (outbound.price + (inbound ? inbound.price : 0)) * passengerCount;

    const booking = await Booking.create({
      user: req.user._id,
      flight: outbound._id,
      returnFlight: inbound ? inbound._id : null,
      tripType,
      passengerCount,
      passengers,
      totalAmount,
      bookingStatus: "Pending",
    });

    return res.status(201).json({
      success: true,
      message: "Booking created. Please proceed to payment.",
      booking,
    });
  } catch (error) {
    // Restore reserved seats if booking creation fails.
    for (const reserved of reservedFlights) {
      await Flight.findByIdAndUpdate(reserved.id, {
        $inc: { availableSeats: reserved.count },
      });
    }

    console.error("Create booking error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to create booking.",
    });
  }
};

// GET MY BOOKINGS
exports.getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("flight")
      .populate("returnFlight")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve bookings.",
    });
  }
};

// GET ONE OF MY BOOKINGS
exports.getMyBookingById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id,
    })
      .populate("flight")
      .populate("returnFlight");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    return res.status(200).json({
      success: true,
      booking,
    });
  } catch (error) {
    console.error("Get booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve booking.",
    });
  }
};

// CANCEL MY PENDING BOOKING
exports.cancelBooking = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
        bookingStatus: "Pending",
      },
      {
        $set: { bookingStatus: "Cancelled" },
      },
      { new: true }
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Pending booking not found or it has already been processed.",
      });
    }

    // Release the reserved seats.
    await Flight.findByIdAndUpdate(booking.flight, {
      $inc: { availableSeats: booking.passengerCount },
    });

    if (booking.returnFlight) {
      await Flight.findByIdAndUpdate(booking.returnFlight, {
        $inc: { availableSeats: booking.passengerCount },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Booking cancelled and reserved seats released.",
      booking,
    });
  } catch (error) {
    console.error("Cancel booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel booking.",
    });
  }
};
