const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const BookingRequest = require("../models/BookingRequest");
const Flight = require("../models/Flight");
const Payment = require("../models/Payment");

// PASSENGER: SUBMIT A REQUEST
exports.createBookingRequest = async (req, res) => {
  try {
    const { requestType, reason, requestedFlight } = req.body;
    const { bookingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    if (!["Cancellation", "Rescheduling"].includes(requestType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request type.",
      });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a reason for your request.",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id,
    }).populate("flight returnFlight");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    if (booking.bookingStatus !== "Confirmed") {
      return res.status(400).json({
        success: false,
        message: "Only confirmed bookings can be modified.",
      });
    }

    if (
      booking.flight.departureDate <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "Requests are not allowed for past flights.",
      });
    }

    const existingRequest = await BookingRequest.findOne({
      booking: booking._id,
      $or: [
        { requestStatus: "Pending" },
        { paymentStatus: "Pending" },
      ],
    });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "You already have a pending request for this booking.",
      });
    }

    let targetFlight = null;

    if (requestType === "Rescheduling") {
      if (
        !requestedFlight ||
        !mongoose.Types.ObjectId.isValid(requestedFlight)
      ) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid new flight.",
        });
      }

      if (String(requestedFlight) === String(booking.flight._id)) {
        return res.status(400).json({
          success: false,
          message: "Please select a different flight.",
        });
      }

      targetFlight = await Flight.findById(requestedFlight);

      if (!targetFlight || targetFlight.status !== "Scheduled") {
        return res.status(400).json({
          success: false,
          message: "The selected flight is unavailable.",
        });
      }

      if (
        targetFlight.originCode !== booking.flight.originCode ||
        targetFlight.destinationCode !== booking.flight.destinationCode
      ) {
        return res.status(400).json({
          success: false,
          message: "Please select a flight with the same route.",
        });
      }

      if (targetFlight.departureDate <= new Date()) {
        return res.status(400).json({
          success: false,
          message: "The selected flight must be in the future.",
        });
      }

      if (targetFlight.availableSeats < booking.passengerCount) {
        return res.status(409).json({
          success: false,
          message: "Not enough seats are available on the selected flight.",
        });
      }
    }

    const request = await BookingRequest.create({
      booking: booking._id,
      user: req.user._id,
      requestType,
      reason: reason.trim(),
      requestedFlight: targetFlight?._id || null,
    });

    return res.status(201).json({
      success: true,
      message: "Your request has been submitted for admin approval.",
      request,
    });
  } catch (error) {
    console.error("Create booking request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your request.",
    });
  }
};

// PASSENGER: GET AVAILABLE FLIGHTS FOR RESCHEDULING
exports.getAvailableRescheduleFlights = async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) return res.status(400).json({ success: false, message: "Invalid booking ID." });

    const booking = await Booking.findOne({ _id: bookingId, user: req.user._id }).populate("flight");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found." });
    if (booking.bookingStatus !== "Confirmed" || !booking.flight) return res.status(400).json({ success: false, message: "Only confirmed bookings can be rescheduled." });
    if (new Date(booking.flight.departureDate) <= new Date()) return res.status(400).json({ success: false, message: "This flight has already departed." });

    const flights = await Flight.find({
      _id: { $ne: booking.flight._id },
      status: "Scheduled",
      originCode: booking.flight.originCode,
      destinationCode: booking.flight.destinationCode,
      departureDate: { $gt: new Date() },
      availableSeats: { $gte: Number(booking.passengerCount || 1) },
    }).sort({ departureDate: 1, departureTime: 1 }).lean();

    return res.status(200).json({ success: true, count: flights.length, flights });
  } catch (error) {
    console.error("Get reschedule flights error:", error);
    return res.status(500).json({ success: false, message: "Unable to load available replacement flights." });
  }
};

// PASSENGER: VIEW MY REQUESTS
exports.getMyBookingRequests = async (req, res) => {
  try {
    const requests = await BookingRequest.find({
      user: req.user._id,
    })
      .populate({
        path: "booking",
        populate: ["flight", "returnFlight"],
      })
      .populate("requestedFlight")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Get passenger requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your requests.",
    });
  }
};

// ADMIN: VIEW ALL REQUESTS
exports.getAllBookingRequests = async (req, res) => {
  try {
    const requests = await BookingRequest.find()
      .populate("user", "fullName email")
      .populate({
        path: "booking",
        populate: ["flight", "returnFlight"],
      })
      .populate("requestedFlight")
      .populate("reviewedBy", "fullName")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Get all requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve booking requests.",
    });
  }
};

// ADMIN: APPROVE OR REJECT REQUEST
exports.reviewBookingRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { decision, adminNote = "" } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID.",
      });
    }

    if (!["Approved", "Rejected"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be Approved or Rejected.",
      });
    }

    const request = await BookingRequest.findOne({
      _id: id,
      requestStatus: "Pending",
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Pending request not found.",
      });
    }

    const booking = await Booking.findById(request.booking);

    if (!booking || booking.bookingStatus !== "Confirmed") {
      return res.status(400).json({
        success: false,
        message: "The booking is no longer eligible for modification.",
      });
    }

    // REJECT REQUEST
    if (decision === "Rejected") {
      request.requestStatus = "Rejected";
      request.adminNote = adminNote;
      request.reviewedBy = req.user._id;
      request.reviewedAt = new Date();

      await request.save();

      return res.status(200).json({
        success: true,
        message: "Booking request rejected.",
        request,
      });
    }

    // APPROVE CANCELLATION
    if (request.requestType === "Cancellation") {
      const oldFlight = await Flight.findById(booking.flight);
      const returnFlight = booking.returnFlight
        ? await Flight.findById(booking.returnFlight)
        : null;

      const successfulPayments = await Payment.find({
        booking: booking._id,
        paymentStatus: "Successful",
      });

      const paidAmount = successfulPayments.reduce(
        (sum, payment) => sum + payment.amount,
        0
      );

      booking.bookingStatus = "Cancelled";
      await booking.save();

      if (oldFlight) {
        await Flight.findByIdAndUpdate(oldFlight._id, {
          $inc: { availableSeats: booking.passengerCount },
        });
      }

      if (returnFlight) {
        await Flight.findByIdAndUpdate(returnFlight._id, {
          $inc: { availableSeats: booking.passengerCount },
        });
      }

      request.refundAmount = paidAmount;
      request.refundStatus =
        paidAmount > 0 ? "Pending" : "Not Eligible";
    }

    // APPROVE RESCHEDULING: if extra fare is due, wait for passenger payment
    // before changing the booking or moving seat inventory.
    if (request.requestType === "Rescheduling") {
      const oldFlight = await Flight.findById(booking.flight);
      const newFlight = await Flight.findById(request.requestedFlight);

      if (!oldFlight || !newFlight) {
        return res.status(400).json({ success: false, message: "Original or requested flight could not be found." });
      }

      if (newFlight.status !== "Scheduled" || newFlight.departureDate <= new Date()) {
        return res.status(400).json({ success: false, message: "The requested flight is no longer available." });
      }

      if (newFlight.availableSeats < booking.passengerCount) {
        return res.status(409).json({ success: false, message: "The requested flight no longer has enough seats." });
      }

      const returnFlight = booking.returnFlight
        ? await Flight.findById(booking.returnFlight)
        : null;
      const oldTotal = Number(booking.totalAmount || 0);
      const newTotal = (Number(newFlight.price || 0) + Number(returnFlight?.price || 0)) * Number(booking.passengerCount || 1);
      request.fareDifference = newTotal - oldTotal;

      if (request.fareDifference > 0) {
        request.paymentAmount = request.fareDifference;
        request.paymentStatus = "Pending";
        // Do not change the original booking until the passenger pays.
      } else {
        const reserved = await Flight.findOneAndUpdate(
          { _id: newFlight._id, status: "Scheduled", departureDate: { $gt: new Date() }, availableSeats: { $gte: booking.passengerCount } },
          { $inc: { availableSeats: -booking.passengerCount } },
          { new: true }
        );
        if (!reserved) return res.status(409).json({ success: false, message: "The replacement flight no longer has enough seats." });

        booking.flight = newFlight._id;
        booking.totalAmount = newTotal;
        await booking.save();
        await Flight.findByIdAndUpdate(oldFlight._id, { $inc: { availableSeats: booking.passengerCount } });

        request.paymentAmount = 0;
        request.paymentStatus = "Not Required";
        request.completedAt = new Date();
        if (request.fareDifference < 0) {
          request.refundAmount = Math.abs(request.fareDifference);
          request.refundStatus = "Pending";
        }
      }
    }

    request.requestStatus = "Approved";
    request.adminNote = adminNote;
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();

    await request.save();

    return res.status(200).json({
      success: true,
      message:
        request.requestType === "Cancellation"
          ? "Cancellation approved. Refund eligibility has been recorded."
          : request.paymentStatus === "Pending"
            ? "Rescheduling approved. Passenger payment is required before the booking is changed."
            : "Rescheduling approved. Booking details have been updated.",
      request,
      booking,
    });
  } catch (error) {
    console.error("Review booking request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process booking request.",
    });
  }
};

// PASSENGER: PAY AN APPROVED RESCHEDULING FARE DIFFERENCE (DEMO PAYMENT)
exports.payRescheduleFee = async (req, res) => {
  try {
    const { requestId, paymentMethod = "Demo Card", demoResult = "success" } = req.body;
    if (!mongoose.Types.ObjectId.isValid(requestId)) return res.status(400).json({ success: false, message: "Invalid request ID." });
    if (!["Demo Card", "Demo E-Wallet", "Demo Bank Transfer"].includes(paymentMethod)) return res.status(400).json({ success: false, message: "Invalid payment method." });
    if (demoResult !== "success") return res.status(400).json({ success: false, message: "Demo payment was not successful." });

    const request = await BookingRequest.findOne({ _id: requestId, user: req.user._id, requestType: "Rescheduling", requestStatus: "Approved", paymentStatus: "Pending" });
    if (!request) return res.status(404).json({ success: false, message: "No rescheduling fee is currently due for this request." });

    const booking = await Booking.findOne({ _id: request.booking, user: req.user._id, bookingStatus: "Confirmed" });
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found." });

    const newFlight = await Flight.findById(request.requestedFlight);
    const oldFlight = await Flight.findById(booking.flight);
    if (!newFlight || !oldFlight || newFlight.status !== "Scheduled" || newFlight.departureDate <= new Date()) {
      return res.status(409).json({ success: false, message: "The replacement flight is no longer available." });
    }

    const successfulExisting = await Payment.findOne({ bookingRequest: request._id, paymentStatus: "Successful" });
    if (successfulExisting) return res.status(409).json({ success: false, message: "This rescheduling fee has already been paid." });

    const reserved = await Flight.findOneAndUpdate(
      { _id: newFlight._id, status: "Scheduled", departureDate: { $gt: new Date() }, availableSeats: { $gte: booking.passengerCount } },
      { $inc: { availableSeats: -booking.passengerCount } },
      { new: true }
    );
    if (!reserved) return res.status(409).json({ success: false, message: "The replacement flight no longer has enough seats." });

    let payment;
    try {
      payment = await Payment.create({ booking: booking._id, bookingRequest: request._id, user: req.user._id, paymentType: "Reschedule Fee", paymentMethod, amount: request.paymentAmount, paymentStatus: "Successful", paymentDate: new Date(), transactionReference: "SARS-PAY-" + require("crypto").randomBytes(6).toString("hex").toUpperCase() });
      booking.flight = newFlight._id;
      booking.totalAmount = Number(booking.totalAmount || 0) + Number(request.paymentAmount || 0);
      await booking.save();
      await Flight.findByIdAndUpdate(oldFlight._id, { $inc: { availableSeats: booking.passengerCount } });
      request.paymentStatus = "Paid";
      request.completedAt = new Date();
      await request.save();
    } catch (err) {
      await Flight.findByIdAndUpdate(newFlight._id, { $inc: { availableSeats: booking.passengerCount } });
      throw err;
    }

    return res.status(200).json({ success: true, message: "Rescheduling fee paid. Your new flight is now confirmed.", payment, booking, request });
  } catch (error) {
    console.error("Reschedule fee payment error:", error);
    return res.status(500).json({ success: false, message: "Unable to process rescheduling fee payment." });
  }
};

// ADMIN: MARK REFUND AS COMPLETED
exports.completeRefund = async (req, res) => {
  try {
    const { id } = req.params;

    const request = await BookingRequest.findById(id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Booking request not found.",
      });
    }

    if (
      request.requestStatus !== "Approved" ||
      request.refundStatus !== "Pending" ||
      request.refundAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "This request is not eligible for refund completion.",
      });
    }

    // For a full cancellation refund, update the demo payment ledger.
    if (request.requestType === "Cancellation") {
      await Payment.updateMany(
        {
          booking: request.booking,
          paymentStatus: "Successful",
        },
        {
          $set: { paymentStatus: "Refunded" },
        }
      );
    }

    request.refundStatus = "Refunded";
    await request.save();

    return res.status(200).json({
      success: true,
      message:
        "Refund marked as completed in the demo system. No real money was transferred.",
      request,
    });
  } catch (error) {
    console.error("Complete refund error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete refund.",
    });
  }
};