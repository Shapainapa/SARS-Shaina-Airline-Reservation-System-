const Flight = require("../models/Flight");
const Booking = require("../models/Booking");

// ==========================================
// PHILIPPINE DATE HELPERS
// ==========================================

const getPhilippineDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year").value;
  const month = parts.find((p) => p.type === "month").value;
  const day = parts.find((p) => p.type === "day").value;

  return `${year}-${month}-${day}`;
};

const isValidDateString = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

// MongoDB Date range for a Philippine calendar day.
const getManilaDateRange = (dateString) => {
  const [year, month, day] = dateString.split("-").map(Number);

  const start = new Date(
    Date.UTC(year, month - 1, day) - 8 * 60 * 60 * 1000
  );

  const end = new Date(
    start.getTime() + 24 * 60 * 60 * 1000
  );

  return {
    $gte: start,
    $lt: end,
  };
};

// ==========================================
// SEARCH HELPERS
// ==========================================

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getPagination = (query, maxLimit = 500) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Number(query.limit) || 100)
  );

  return { page, limit };
};

// ==========================================
// PASSENGER: GET /api/flights
// Only upcoming scheduled flights with enough seats.
// ==========================================

exports.getFlights = async (req, res) => {
  try {
    const {
      originCode,
      destinationCode,
      origin,
      destination,
      departureDate,
    } = req.query;

    const passengerCount = Number(req.query.passengers || 1);
    const { page, limit } = getPagination(req.query, 50);

    if (
      !Number.isInteger(passengerCount) ||
      passengerCount < 1 ||
      passengerCount > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Passengers must be between 1 and 10.",
      });
    }

    if (
      departureDate &&
      !isValidDateString(departureDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid departure date. Use YYYY-MM-DD.",
      });
    }

    const isBrowseMode =
      !originCode &&
      !destinationCode &&
      !origin &&
      !destination &&
      !departureDate;

    const today = getPhilippineDate();

    const filter = {
      status: /^scheduled$/i,
      availableSeats: { $gte: passengerCount },
      departureDate: departureDate
        ? getManilaDateRange(departureDate)
        : {
            $gte: getManilaDateRange(today).$gte,
          },
    };

    // Origin can match airport code or city.
    const requestedOrigin = originCode || origin;

    if (requestedOrigin) {
      const expression = new RegExp(
        `^${escapeRegex(requestedOrigin.trim())}$`,
        "i"
      );

      filter.$and = filter.$and || [];

      filter.$and.push({
        $or: [
          { originCode: expression },
          { origin: expression },
        ],
      });
    }

    // Destination can match airport code or city.
    const requestedDestination =
      destinationCode || destination;

    if (requestedDestination) {
      const expression = new RegExp(
        `^${escapeRegex(requestedDestination.trim())}$`,
        "i"
      );

      filter.$and = filter.$and || [];

      filter.$and.push({
        $or: [
          { destinationCode: expression },
          { destination: expression },
        ],
      });
    }

    const total = await Flight.countDocuments(filter);

    let flights = [];

    if (isBrowseMode) {
      const sampleSize = Math.min(total, page * limit);

      if (sampleSize > 0) {
        const sampledFlights = await Flight.aggregate([
          { $match: filter },
          { $sample: { size: sampleSize } },
        ]);

        flights = sampledFlights.slice(
          (page - 1) * limit,
          page * limit
        );
      }
    } else {
      flights = await Flight.find(filter)
        .sort({
          departureDate: 1,
          departureTime: 1,
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    }

    return res.status(200).json({
      success: true,
      mode: isBrowseMode ? "random" : "search",
      count: flights.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      flights,
    });
  } catch (error) {
    console.error("Get flights error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve available flights.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// ==========================================
// GET SINGLE FLIGHT
// GET /api/flights/:id
// ==========================================

exports.getFlightById = async (req, res) => {
  try {
    const flight = await Flight.findById(req.params.id);

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found.",
      });
    }

    return res.status(200).json({
      success: true,
      flight,
    });
  } catch (error) {
    console.error("Get flight by ID error:", error);

    return res.status(400).json({
      success: false,
      message: "Invalid flight ID.",
    });
  }
};

// ==========================================
// ADMIN: CREATE FLIGHT
// POST /api/flights
// ==========================================

exports.createFlight = async (req, res) => {
  try {
    const flight = await Flight.create(req.body);
    const today = getPhilippineDate();

    if (
      !isValidDateString(req.body.departureDate) ||
      req.body.departureDate < today
    ) {
      return res.status(400).json({
        success: false,
        message: "Flight date cannot be in the past.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Flight created successfully.",
      flight,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Flight number already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Create flight error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create flight.",
    });
  }
};

// ==========================================
// ADMIN: UPDATE FLIGHT
// PUT /api/flights/:id
// ==========================================

exports.updateFlight = async (req, res) => {
  try {
    const allowedFields = [
      "flightNumber",
      "airline",
      "origin",
      "originCode",
      "destination",
      "destinationCode",
      "departureDate",
      "departureTime",
      "arrivalTime",
      "price",
      "availableSeats",
      "status",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    const flight = await Flight.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Flight updated successfully.",
      flight,
    });
  } catch (error) {
    console.error("Update flight error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to update flight.",
    });
  }
};

// ==========================================
// ADMIN: DELETE FLIGHT
// DELETE /api/flights/:id
// A flight with bookings cannot be deleted.
// ==========================================

exports.deleteFlight = async (req, res) => {
  try {
    const flight = await Flight.findById(req.params.id);

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found.",
      });
    }

    const hasBookings = await Booking.exists({
      $or: [
        { flight: flight._id },
        { returnFlight: flight._id },
      ],
    });

    if (hasBookings) {
      return res.status(409).json({
        success: false,
        message:
          "This flight cannot be deleted because booking records are associated with it.",
      });
    }

    await flight.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Flight deleted successfully.",
    });
  } catch (error) {
    console.error("Delete flight error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete flight.",
    });
  }
};

// ==========================================
// ADMIN: GET /api/flights/admin/all
//
// Supports server-side search:
// ?search=SA101
// ?search=MNL
// ?status=Scheduled
//
// Search checks ALL matching MongoDB records,
// not just the first 50 loaded in the browser.
// ==========================================

exports.getAllFlightsForAdmin = async (req, res) => {
  try {
    const { page, limit } = getPagination(
      req.query,
      500
    );

    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "").trim();

    const filter = {};

    if (search) {
      const expression = new RegExp(
        escapeRegex(search),
        "i"
      );

      filter.$or = [
        { flightNumber: expression },
        { airline: expression },
        { origin: expression },
        { originCode: expression },
        { destination: expression },
        { destinationCode: expression },
      ];
    }

    if (status && status !== "All") {
      filter.status = status;
    }

    const [flights, total] = await Promise.all([
      Flight.find(filter)
        .sort({
          departureDate: 1,
          departureTime: 1,
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Flight.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: flights.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      flights,
    });
  } catch (error) {
    console.error("Admin get flights error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve flight records.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};
