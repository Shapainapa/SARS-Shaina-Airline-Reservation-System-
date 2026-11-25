const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Flight = require("../models/Flight");
const User = require("../models/User");

// ==========================================
// HELPER: GET UNIQUE PAID BOOKINGS
// Only existing Confirmed bookings with at
// least one Successful payment are included.
// One booking is counted only once.
// ==========================================
const getValidPaidBookings = async () => {
  return Payment.aggregate([
    {
      $match: {
        paymentStatus: "Successful",
      },
    },
    {
      $lookup: {
        from: "bookings",
        localField: "booking",
        foreignField: "_id",
        as: "bookingRecord",
      },
    },
    {
      $unwind: "$bookingRecord",
    },
    {
      $match: {
        "bookingRecord.bookingStatus": "Confirmed",
      },
    },
    {
      $sort: {
        paymentDate: 1,
        createdAt: 1,
      },
    },
    {
      $group: {
        _id: "$booking",
        totalAmount: {
          $first: { $ifNull: ["$amount", "$bookingRecord.totalAmount"] },
        },
        paymentDate: {
          $first: {
            $ifNull: ["$paymentDate", "$createdAt"],
          },
        },
      },
    },
  ]);
};

// ==========================================
// GET ALL BOOKINGS
// ==========================================
const getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate("user", "fullName email")
      .populate("flight")
      .populate("returnFlight")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get all bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve bookings.",
    });
  }
};

// ==========================================
// GET BOOKING DETAILS
// ==========================================
const getBookingDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findById(id)
      .populate("user", "fullName email")
      .populate("flight")
      .populate("returnFlight");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const payments = await Payment.find({
      booking: booking._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      booking,
      payments,
    });
  } catch (error) {
    console.error("Get booking details error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve booking details.",
    });
  }
};

// ==========================================
// DASHBOARD STATISTICS
// ==========================================
const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalFlights,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      validPaidBookings,
    ] = await Promise.all([
      User.countDocuments({ role: "passenger" }),
      Flight.countDocuments(),
      Booking.countDocuments(),
      Booking.countDocuments({
        bookingStatus: "Pending",
      }),
      Booking.countDocuments({
        bookingStatus: "Confirmed",
      }),
      Booking.countDocuments({
        bookingStatus: "Cancelled",
      }),
      getValidPaidBookings(),
    ]);

    const totalRevenue = validPaidBookings.reduce(
      (sum, booking) =>
        sum + Number(booking.totalAmount || 0),
      0
    );

    const successfulPaymentRecords = await Payment.find({
      paymentStatus: "Successful",
    })
      .populate("user", "fullName email")
      .populate({
        path: "booking",
        select: "bookingReference bookingStatus totalAmount",
        match: { bookingStatus: "Confirmed" },
      })
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(50)
      .lean();

    const confirmedPaymentRecords = successfulPaymentRecords.filter(
      (payment) => payment.booking
    );

    return res.status(200).json({
      success: true,
      statistics: {
        totalUsers,
        totalFlights,
        totalBookings,
        pendingBookings,
        confirmedBookings,
        cancelledBookings,
        successfulPayments: validPaidBookings.length,
        totalRevenue,
      },
      successfulPaymentRecords: confirmedPaymentRecords,
    });
  } catch (error) {
    console.error("Dashboard statistics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve dashboard statistics.",
    });
  }
};

// ==========================================
// CANCEL BOOKING BY ADMIN
// ==========================================
const cancelBookingByAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await Booking.findOneAndUpdate(
      {
        _id: id,
        bookingStatus: {
          $in: ["Pending", "Confirmed"],
        },
      },
      {
        $set: {
          bookingStatus: "Cancelled",
        },
      },
      {
        new: true,
      }
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found or already cancelled.",
      });
    }

    // Restore outbound seats.
    await Flight.findByIdAndUpdate(
      booking.flight,
      {
        $inc: {
          availableSeats: booking.passengerCount,
        },
      }
    );

    // Restore return seats for round trips.
    if (booking.returnFlight) {
      await Flight.findByIdAndUpdate(
        booking.returnFlight,
        {
          $inc: {
            availableSeats: booking.passengerCount,
          },
        }
      );
    }

    // Mark successful payments as refunded.
    await Payment.updateMany(
      {
        booking: booking._id,
        paymentStatus: "Successful",
      },
      {
        $set: {
          paymentStatus: "Refunded",
        },
      }
    );

    // Mark pending payments as failed.
    await Payment.updateMany(
      {
        booking: booking._id,
        paymentStatus: "Pending",
      },
      {
        $set: {
          paymentStatus: "Failed",
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully.",
      booking,
    });
  } catch (error) {
    console.error("Admin cancel booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel booking.",
    });
  }
};

// ==========================================
// GET ALL PASSENGERS
// ==========================================
const getAllPassengers = async (req, res) => {
  try {
    const {
      search = "",
      status = "all",
      sort = "newest",
    } = req.query;

    const filter = {
      role: "passenger",
    };

    if (status === "active") {
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    }

    if (search.trim()) {
      const searchRegex = new RegExp(
        search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );

      filter.$or = [
        { fullName: searchRegex },
        { email: searchRegex },
      ];
    }

    const sortOption =
      sort === "oldest"
        ? { createdAt: 1 }
        : { createdAt: -1 };

    const passengers = await User.find(filter)
      .select("fullName email role isActive createdAt")
      .sort(sortOption)
      .lean();

    const passengerIds = passengers.map(
      (passenger) => passenger._id
    );

    const bookingCounts = await Booking.aggregate([
      {
        $match: {
          user: {
            $in: passengerIds,
          },
        },
      },
      {
        $group: {
          _id: "$user",
          totalBookings: {
            $sum: 1,
          },
        },
      },
    ]);

    const countMap = new Map(
      bookingCounts.map((item) => [
        String(item._id),
        item.totalBookings,
      ])
    );

    const result = passengers.map((passenger) => ({
      ...passenger,
      totalBookings:
        countMap.get(String(passenger._id)) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      passengers: result,
    });
  } catch (error) {
    console.error("Passenger retrieval error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve passengers.",
    });
  }
};

// ==========================================
// GET PASSENGER DETAILS AND BOOKING HISTORY
// ==========================================
const getPassengerDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid passenger ID.",
      });
    }

    const passenger = await User.findOne({
      _id: id,
      role: "passenger",
    }).select("fullName email role isActive createdAt");

    if (!passenger) {
      return res.status(404).json({
        success: false,
        message: "Passenger not found.",
      });
    }

    const bookings = await Booking.find({
      user: passenger._id,
    })
      .populate("flight")
      .populate("returnFlight")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      passenger,
      bookings,
    });
  } catch (error) {
    console.error("Passenger details error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve passenger details.",
    });
  }
};

// ==========================================
// REPORTS AND ANALYTICS
// ==========================================
const getReportsAnalytics = async (req, res) => {
  try {
    const [
      totalPassengers,
      totalFlights,
      totalBookings,
      confirmedBookings,
      pendingBookings,
      cancelledBookings,
      validPaidBookings,
      pendingPayments,
      refundedPayments,
    ] = await Promise.all([
      User.countDocuments({
        role: "passenger",
      }),

      Flight.countDocuments(),

      Booking.countDocuments(),

      Booking.countDocuments({
        bookingStatus: "Confirmed",
      }),

      Booking.countDocuments({
        bookingStatus: "Pending",
      }),

      Booking.countDocuments({
        bookingStatus: "Cancelled",
      }),

      getValidPaidBookings(),

      Payment.countDocuments({
        paymentStatus: "Pending",
      }),

      Payment.countDocuments({
        paymentStatus: "Refunded",
      }),
    ]);

    // Revenue comes from unique confirmed bookings.
    const totalRevenue = validPaidBookings.reduce(
      (sum, booking) =>
        sum + Number(booking.totalAmount || 0),
      0
    );

    // ======================================
    // MONTHLY REVENUE
    // ======================================
    const monthlyMap = new Map();

    validPaidBookings.forEach((booking) => {
      if (!booking.paymentDate) return;

      const date = new Date(booking.paymentDate);

      if (Number.isNaN(date.getTime())) return;

      const year = date.getFullYear();
      const month = String(
        date.getMonth() + 1
      ).padStart(2, "0");

      const key = `${year}-${month}`;

      monthlyMap.set(
        key,
        (monthlyMap.get(key) || 0) +
          Number(booking.totalAmount || 0)
      );
    });

    const monthlyRevenue = Array.from(
      monthlyMap.entries()
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({
        month,
        revenue,
      }));

    // ======================================
    // POPULAR FLIGHT ROUTES
    // ======================================
    const popularRoutes = await Booking.aggregate([
      {
        $match: {
          bookingStatus: {
            $in: ["Confirmed", "Pending"],
          },
        },
      },
      {
        $lookup: {
          from: "flights",
          localField: "flight",
          foreignField: "_id",
          as: "flightInfo",
        },
      },
      {
        $unwind: "$flightInfo",
      },
      {
        $group: {
          _id: {
            origin: "$flightInfo.origin",
            destination: "$flightInfo.destination",
          },
          bookings: {
            $sum: 1,
          },
        },
      },
      {
        $sort: {
          bookings: -1,
        },
      },
      {
        $limit: 5,
      },
    ]);

    return res.status(200).json({
      success: true,
      analytics: {
        totalPassengers,
        totalFlights,
        totalBookings,
        confirmedBookings,
        pendingBookings,
        cancelledBookings,

        // Same unique-booking count as dashboard overview.
        successfulPayments: validPaidBookings.length,

        pendingPayments,
        refundedPayments,
        totalRevenue,
        monthlyRevenue,
        popularRoutes,
      },
    });
  } catch (error) {
    console.error("Analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate reports and analytics.",
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================
module.exports = {
  getAllBookings,
  getBookingDetails,
  getDashboardStats,
  cancelBookingByAdmin,
  getAllPassengers,
  getPassengerDetails,
  getReportsAnalytics,
};