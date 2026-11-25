require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Flight = require("../models/Flight");
const User = require("../models/User");
const Booking = require("../models/Booking");

// ==========================================
// CONFIGURATION
// ==========================================

const START_DATE = "2026-11-25";
const END_DATE = "2027-06-02";

const FLIGHT_PREFIX = "PH3";
const AIRLINE_NAME = "Shaina Airlines";

const DEPARTURE_TIMES = [
  "06:00", // Morning
  "00:00", // Midnight
  "18:00", // Evening
];

const SEATS_PER_FLIGHT = 100;
const CHUNK_SIZE = 1000;

// ==========================================
// 15 PHILIPPINE AIRPORTS
// ==========================================

const AIRPORTS = [
  {
    name: "Manila",
    code: "MNL",
    region: "Luzon",
    basePrice: 2400,
  },
  {
    name: "Cebu",
    code: "CEB",
    region: "Visayas",
    basePrice: 2500,
  },
  {
    name: "Clark",
    code: "CRK",
    region: "Luzon",
    basePrice: 2300,
  },
  {
    name: "Davao",
    code: "DVO",
    region: "Mindanao",
    basePrice: 3300,
  },
  {
    name: "Iloilo",
    code: "ILO",
    region: "Visayas",
    basePrice: 2700,
  },
  {
    name: "Kalibo",
    code: "KLO",
    region: "Visayas",
    basePrice: 3100,
  },
  {
    name: "Puerto Princesa",
    code: "PPS",
    region: "Luzon",
    basePrice: 3000,
  },
  {
    name: "Bohol-Panglao",
    code: "TAG",
    region: "Visayas",
    basePrice: 2800,
  },
  {
    name: "Cagayan de Oro",
    code: "CGY",
    region: "Mindanao",
    basePrice: 3200,
  },
  {
    name: "Zamboanga",
    code: "ZAM",
    region: "Mindanao",
    basePrice: 3500,
  },
  {
    name: "General Santos",
    code: "GES",
    region: "Mindanao",
    basePrice: 3500,
  },
  {
    name: "Tacloban",
    code: "TAC",
    region: "Visayas",
    basePrice: 2900,
  },
  {
    name: "Bacolod",
    code: "BCD",
    region: "Visayas",
    basePrice: 2700,
  },
  {
    name: "Laoag",
    code: "LAO",
    region: "Luzon",
    basePrice: 3200,
  },
  {
    name: "Roxas",
    code: "RXS",
    region: "Visayas",
    basePrice: 3000,
  },
];

// ==========================================
// DATABASE CONNECTION
// ==========================================

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error(
      "MONGO_URI is missing from server/.env."
    );
  }

  await mongoose.connect(process.env.MONGO_URI);

  console.log("Connected to SARS MongoDB.");
};

// ==========================================
// CREATE ADMIN IF NOT EXISTING
// ==========================================

const createAdmin = async () => {
  const email = process.env.ADMIN_EMAIL
    ?.toLowerCase()
    .trim();

  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error(
      "Configure ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters)."
    );
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new Error(
        "The configured admin email belongs to a non-admin account."
      );
    }

    console.log("Administrator already exists.");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await User.create({
    fullName: "System Administrator",
    email,
    password: hashedPassword,
    role: "admin",
    isActive: true,
  });

  console.log("Administrator account created.");
};

// ==========================================
// BUILD ALL DIRECTED ROUTES
// ==========================================

const getFlightDuration = (origin, destination) => {
  const regionMinutes = {
    Luzon: 65,
    Visayas: 80,
    Mindanao: 105,
  };

  const regionBase =
    origin.region === destination.region
      ? regionMinutes[origin.region]
      : Math.max(
          regionMinutes[origin.region],
          regionMinutes[destination.region]
        );

  const codeValue = (
    origin.code + destination.code
  )
    .split("")
    .reduce(
      (sum, character) =>
        sum + character.charCodeAt(0),
      0
    );

  return regionBase + (codeValue % 25);
};

const buildRoutes = () => {
  const routes = [];

  for (const origin of AIRPORTS) {
    for (const destination of AIRPORTS) {
      if (origin.code === destination.code) {
        continue;
      }

      routes.push({
        origin: origin.name,
        originCode: origin.code,
        destination: destination.name,
        destinationCode: destination.code,

        duration: getFlightDuration(
          origin,
          destination
        ),

        price: Math.round(
          (origin.basePrice + destination.basePrice) / 2
        ),
      });
    }
  }

  return routes;
};

// ==========================================
// DATE AND TIME HELPERS
// ==========================================

const pad2 = (value) =>
  String(value).padStart(2, "0");

const addMinutes = (time, minutes) => {
  const [hours, mins] = time
    .split(":")
    .map(Number);

  const totalMinutes =
    hours * 60 + mins + minutes;

  const arrivalHours =
    Math.floor(totalMinutes / 60) % 24;

  const arrivalMinutes = totalMinutes % 60;

  return (
    `${pad2(arrivalHours)}:` +
    `${pad2(arrivalMinutes)}`
  );
};

// Philippine local calendar date.
// 04:00 UTC corresponds to 12:00 noon in PH.

const createDepartureDate = (
  year,
  monthIndex,
  day
) => {
  return new Date(
    Date.UTC(year, monthIndex, day, 4, 0, 0)
  );
};

// ==========================================
// GENERATE FLIGHTS
// ==========================================

const generateFlights = () => {
  if (AIRPORTS.length !== 15) {
    throw new Error(
      `Expected 15 airports, found ${AIRPORTS.length}.`
    );
  }

  const codes = AIRPORTS.map(
    (airport) => airport.code
  );

  if (new Set(codes).size !== 15) {
    throw new Error(
      "Duplicate airport codes detected."
    );
  }

  const routes = buildRoutes();

  if (routes.length !== 210) {
    throw new Error(
      `Expected 210 routes, found ${routes.length}.`
    );
  }

  const [startYear, startMonth, startDay] =
    START_DATE.split("-").map(Number);

  const [endYear, endMonth, endDay] =
    END_DATE.split("-").map(Number);

  const start = new Date(
    Date.UTC(startYear, startMonth - 1, startDay)
  );

  const end = new Date(
    Date.UTC(endYear, endMonth - 1, endDay)
  );

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    throw new Error("Invalid seed date range.");
  }

  const flights = [];

  for (
    const currentDate = new Date(start);
    currentDate <= end;
    currentDate.setUTCDate(
      currentDate.getUTCDate() + 1
    )
  ) {
    const year = currentDate.getUTCFullYear();

    const month = pad2(
      currentDate.getUTCMonth() + 1
    );

    const day = pad2(
      currentDate.getUTCDate()
    );

    const dateCode =
      `${String(year).slice(-2)}${month}${day}`;

    const departureDate = createDepartureDate(
      year,
      currentDate.getUTCMonth(),
      currentDate.getUTCDate()
    );

    routes.forEach((route, routeIndex) => {
      DEPARTURE_TIMES.forEach(
        (departureTime, timeIndex) => {
          const sequence =
            routeIndex * DEPARTURE_TIMES.length +
            timeIndex +
            1;

          const flightNumber =
            `${FLIGHT_PREFIX}${dateCode}` +
            `${String(sequence).padStart(4, "0")}`;

          const dailyVariation =
            (currentDate.getUTCDate() % 7) * 50;

          const timeVariation =
            timeIndex * 150;

          flights.push({
            flightNumber,
            airline: AIRLINE_NAME,

            origin: route.origin,
            originCode: route.originCode,

            destination: route.destination,
            destinationCode: route.destinationCode,

            departureDate,
            departureTime,

            arrivalTime: addMinutes(
              departureTime,
              route.duration
            ),

            price:
              route.price +
              dailyVariation +
              timeVariation,

            availableSeats: SEATS_PER_FLIGHT,
            status: "Scheduled",
          });
        }
      );
    });
  }

  const expectedCount =
    210 *
    DEPARTURE_TIMES.length *
    190;

  if (flights.length !== expectedCount) {
    throw new Error(
      `Expected ${expectedCount} flights, generated ${flights.length}.`
    );
  }

  return { flights, routes };
};

// ==========================================
// CLEAN OLD GENERATED FLIGHTS SAFELY
// ==========================================

const removeUnusedOldFlights = async () => {
  // Keep all flight records referenced by bookings,
  // including outbound and return flights.

  const outboundReferences =
    await Booking.distinct("flight");

  const returnReferences =
    await Booking.distinct("returnFlight");

  const referencedIds = [
    ...outboundReferences,
    ...returnReferences,
  ]
    .filter(Boolean)
    .map((id) => id.toString());

  const oldFlightFilter = {
    flightNumber: {
      $regex: /^(SHA|S30|PH15)/i,
    },
    _id: {
      $nin: referencedIds,
    },
  };

  const result = await Flight.deleteMany(
    oldFlightFilter
  );

  console.log(
    `Removed ${result.deletedCount || 0} unused old generated flights.`
  );

  console.log(
    `Preserved ${referencedIds.length} flight references from bookings.`
  );
};

// ==========================================
// SAVE FLIGHTS IN BATCHES
// ==========================================

const createFlights = async () => {
  const { flights, routes } = generateFlights();

  console.log("");
  console.log("Preparing PH15 flight records...");
  console.log(`Generated: ${flights.length}`);

  for (
    let index = 0;
    index < flights.length;
    index += CHUNK_SIZE
  ) {
    const chunk = flights.slice(
      index,
      index + CHUNK_SIZE
    );

    const operations = chunk.map((flight) => ({
      updateOne: {
        filter: {
          flightNumber: flight.flightNumber,
        },

        // Do not reset seats on already-created flights.
        update: {
          $setOnInsert: flight,
        },

        upsert: true,
      },
    }));

    await Flight.bulkWrite(
      operations,
      {
        ordered: false,
      }
    );

    console.log(
      `Saved ${Math.min(
        index + CHUNK_SIZE,
        flights.length
      )} / ${flights.length}`
    );
  }

  const savedCount = await Flight.countDocuments({
    flightNumber: {
      $regex: /^PH3/i,
    },
  });

  console.log("");
  console.log("========== FLIGHT SEED SUMMARY ==========");
  console.log(`Airports: ${AIRPORTS.length}`);
  console.log(`Directed routes: ${routes.length}`);
  console.log(
    `Departures per route/day: ${DEPARTURE_TIMES.length}`
  );
  console.log(
    `Flights per day: ${routes.length * DEPARTURE_TIMES.length}`
  );
  console.log("Days covered: 190");
  console.log(`Generated flights: ${flights.length}`);
  console.log(`Saved PH15 flights: ${savedCount}`);
  console.log(`Start: ${START_DATE}`);
  console.log(`End: ${END_DATE}`);
  console.log("=========================================");
};

// ==========================================
// MAIN
// ==========================================

const seedDatabase = async () => {
  try {
    await connectDB();

    await createAdmin();

    // Only old generated records not referenced by
    // existing bookings are removed.
    await removeUnusedOldFlights();

    await createFlights();

    console.log("");
    console.log("SARS DATABASE SEEDING COMPLETED!");
    console.log("15 Philippine airports are active.");
    console.log("One-way and round-trip routes are generated.");
  } catch (error) {
    console.error(
      "DATABASE SEEDING FAILED:",
      error
    );

    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

seedDatabase();
