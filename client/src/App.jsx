import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import html2canvas from "html2canvas";

import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Compass,
  Download,
  Luggage,
  MapPin,
  Menu,
  Plane,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  UserRound,
  LogOut,
  LayoutDashboard,
  Ticket,
  LockKeyhole,
  Mail,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from "lucide-react";

import "./App.css";
import AdminDashboard from "./AdminDashboard";
import PassengerDashboard from "./PassengerDashboard";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const PHILIPPINE_AIRPORTS = [
  { name: "Manila", code: "MNL" },
  { name: "Cebu", code: "CEB" },
  { name: "Clark", code: "CRK" },
  { name: "Davao", code: "DVO" },
  { name: "Iloilo", code: "ILO" },
  { name: "Kalibo", code: "KLO" },
  { name: "Puerto Princesa", code: "PPS" },
  { name: "Bohol-Panglao", code: "TAG" },
  { name: "Cagayan de Oro", code: "CGY" },
  { name: "Zamboanga", code: "ZAM" },
  { name: "General Santos", code: "GES" },
  { name: "Tacloban", code: "TAC" },
  { name: "Bacolod", code: "BCD" },
  { name: "Laoag", code: "LAO" },
  { name: "Roxas", code: "RXS" },
];

const api = axios.create({
  baseURL: API_URL,
  timeout: 60000, // Allow slower MongoDB-backed requests to complete.
});

// =====================================================
// HELPER FUNCTIONS
// =====================================================

function formatDate(date) {
  if (!date) return "Date not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Date not available";
  }

  return new Intl.DateTimeFormat("en-PH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(parsed);
}

function getFlightSchedule(departureTime) {
  const schedules = {
    "06:00": { label: "Morning Flight", period: "morning" },
    "00:00": { label: "Midnight Flight", period: "midnight" },
    "18:00": { label: "Evening Flight", period: "evening" },
  };

  return schedules[departureTime] || {
    label: "Scheduled Flight",
    period: "other",
  };
}

function formatCurrency(amount) {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getLocalDate(date) {
  if (!date) return "";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(parsed);
}

function normalizeAge(value) {
  const age = Number(value);

  if (
    value === "" ||
    value === null ||
    value === undefined ||
    !Number.isInteger(age) ||
    age < 1 ||
    age > 120
  ) {
    return null;
  }

  return age;
}

function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.message ||
    "Something went wrong. Please try again."
  );
}

function getPassengers(count) {
  return Array.from({ length: Number(count) }, () => ({
    fullName: "",
    age: "",
  }));
}

function ReceiptSectionTitle({ children }) {
  return (
    <h3 className="receipt-section-title">
      {children}
    </h3>
  );
}

function ReceiptRow({ label, value }) {
  return (
    <div className="receipt-row">
      <span>{label}</span>
      <strong>{value ?? "Not available"}</strong>
    </div>
  );
}

// =====================================================
// CUSTOM AIRPORT AND CALENDAR PICKERS
// =====================================================

function AirportPicker({ id, label, value, onChange, placeholder, airports, excludeCode }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = airports.find((airport) => airport.code === value);
  const filtered = airports.filter((airport) =>
    airport.code !== excludeCode &&
    `${airport.name} ${airport.code}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className={`airport-picker ${open ? "is-open" : ""}`}>
      <button
        id={id}
        type="button"
        className="airport-picker-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { setOpen((current) => !current); setQuery(""); }}
      >
        <span className="airport-picker-value">
          <strong>{selected ? selected.name : placeholder}</strong>
          <small>{selected ? `Philippines · ${selected.code}` : "Choose an airport"}</small>
        </span>
        <ChevronDown size={17} />
      </button>
      {open && (
        <div className="airport-picker-menu">
          <div className="airport-picker-search">
            <Search size={16} />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search city or airport code" />
          </div>
          <div className="airport-picker-options" role="listbox" aria-label={label}>
            {filtered.map((airport) => (
              <button
                type="button"
                role="option"
                aria-selected={value === airport.code}
                className={`airport-picker-option ${value === airport.code ? "selected" : ""}`}
                key={airport.code}
                onClick={() => { onChange(airport.code); setOpen(false); setQuery(""); }}
              >
                <span className="airport-option-pin"><MapPin size={16} /></span>
                <span className="airport-option-name"><strong>{airport.name}</strong><small>{airport.code} · Philippines</small></span>
                <span className="airport-option-code">{airport.code}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="airport-picker-empty">No matching airport found.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function CalendarPicker({ id, label, value, onChange, min }) {
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(`${value}T12:00:00`) : (min ? new Date(`${min}T12:00:00`) : new Date());
  const [month, setMonth] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const today = new Date();
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (firstDay + 6) % 7;
  const monthLabel = month.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  const minDate = min ? new Date(`${min}T00:00:00`) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const selectedLabel = value ? new Date(`${value}T12:00:00`).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "Select date";
  const dateKey = (year, monthIndex, day) => `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return (
    <div className={`calendar-picker ${open ? "is-open" : ""}`}>
      <button id={id} type="button" className="calendar-picker-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <span><strong>{selectedLabel}</strong><small>{value ? label : "Choose travel date"}</small></span>
        <CalendarDays size={18} />
      </button>
      {open && (
        <div className="calendar-picker-popover" role="dialog" aria-label={`${label} calendar`}>
          <div className="calendar-picker-heading">
            <div><small>{label}</small><strong>{monthLabel}</strong></div>
            <div className="calendar-month-controls">
              <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} disabled={month.getFullYear() === minDate.getFullYear() && month.getMonth() <= minDate.getMonth()}><ChevronLeft size={17} /></button>
              <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="calendar-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-days">
            {Array.from({ length: offset }, (_, index) => <span className="calendar-empty" key={`empty-${index}`} />)}
            {Array.from({ length: daysInMonth }, (_, index) => {
              const day = index + 1;
              const key = dateKey(month.getFullYear(), month.getMonth(), day);
              const disabled = new Date(`${key}T00:00:00`) < minDate;
              const selected = value === key;
              const isToday = key === dateKey(today.getFullYear(), today.getMonth(), today.getDate());
              return <button key={key} type="button" disabled={disabled} className={`${selected ? "selected" : ""} ${isToday ? "today" : ""}`} onClick={() => { onChange(key); setOpen(false); }}>{day}</button>;
            })}
          </div>
          <div className="calendar-picker-footer"><span>All times are local</span><button type="button" onClick={() => { const now = new Date(); const key = dateKey(now.getFullYear(), now.getMonth(), now.getDate()); if (new Date(`${key}T00:00:00`) >= minDate) { onChange(key); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setOpen(false); } }}>Today</button></div>
        </div>
      )}
    </div>
  );
}

// =====================================================
// MAIN APPLICATION
// =====================================================

function App() {
  // ---------------------------------------------------
  // NAVIGATION
  // ---------------------------------------------------

  const [screen, setScreen] = useState("home");

  // ---------------------------------------------------
  // FLIGHTS
  // ---------------------------------------------------

  const [flights, setFlights] = useState([]);
  const [returnFlights, setReturnFlights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [tripType, setTripType] = useState("round-trip");

  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const [departureDate, setDepartureDate] = useState("");
  const [returnDate, setReturnDate] = useState("");

  const [passengers, setPassengers] = useState("1");
  const [searched, setSearched] = useState(false);

  const [selectedFlight, setSelectedFlight] = useState(null);
  const [selectedReturnFlight, setSelectedReturnFlight] =
    useState(null);

  const [returnSelectionMode, setReturnSelectionMode] =
    useState(false);

  // ---------------------------------------------------
  // AUTHENTICATION
  // ---------------------------------------------------

  const [token, setToken] = useState(
    () => localStorage.getItem("sars_token") || ""
  );

  const [user, setUser] = useState(null);

  const [authLoading, setAuthLoading] = useState(false);

  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);

  const [registerForm, setRegisterForm] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  // ---------------------------------------------------
  // BOOKING
  // ---------------------------------------------------

  const [passengerDetails, setPassengerDetails] = useState([
    { fullName: "", age: "" },
  ]);

  const [bookingLoading, setBookingLoading] = useState(false);

  const [currentBooking, setCurrentBooking] = useState(null);

  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [bookingRequests, setBookingRequests] = useState([]);
  const [cancellingBookingId, setCancellingBookingId] = useState("");

  // ---------------------------------------------------
  // PAYMENT
  // ---------------------------------------------------

  const [paymentMethod, setPaymentMethod] = useState("Demo Card");

  const [paymentLoading, setPaymentLoading] = useState(false);

  const [paymentResult, setPaymentResult] = useState(null);

  // ---------------------------------------------------
  // NOTIFICATIONS
  // ---------------------------------------------------

  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // ---------------------------------------------------
  // AUTHENTICATED API
  // ---------------------------------------------------

  const authApi = (authToken = token) => {
    return axios.create({
      baseURL: API_URL,
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });
  };


  // =====================================================
  // RESTORE LOGIN SESSION AND PASSENGER BOOKINGS
  // =====================================================

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      if (!token) {
        setUser(null);
        setBookings([]);
        setPayments([]);
        setBookingRequests([]);
        return;
      }

      try {
        const client = authApi(token);

        // Restore the logged-in user.
        const userResponse = await client.get("/auth/me");

        if (!active) return;

        const restoredUser = userResponse.data.user;

        setUser(restoredUser);

        // Load saved bookings for passenger accounts.
        if (restoredUser?.role === "passenger") {
          const bookingResponse = await client.get(
            "/bookings/my-bookings"
          );

          if (!active) return;

          setBookings(
            Array.isArray(bookingResponse.data.bookings)
              ? bookingResponse.data.bookings
              : []
          );

          const [paymentResult, requestResult] = await Promise.allSettled([
            client.get("/payments/my-payments"),
            client.get("/booking-requests/my-requests"),
          ]);
          if (!active) return;
          setPayments(paymentResult.status === "fulfilled" ? (paymentResult.value.data.payments || []) : []);
          setBookingRequests(requestResult.status === "fulfilled" ? (requestResult.value.data.requests || []) : []);
        } else {
          setBookings([]);
          setPayments([]);
          setBookingRequests([]);
        }

      } catch (error) {
        console.error(
          "Session restoration error:",
          error.response?.data || error
        );

        if (!active) return;

        // Clear only invalid or expired sessions.
        if (
          error.response?.status === 401 ||
          error.response?.status === 403
        ) {
          localStorage.removeItem("sars_token");

          setToken("");
          setUser(null);
          setBookings([]);
          setPayments([]);
          setBookingRequests([]);
        }

      }
    };

    restoreSession();

    return () => {
      active = false;
    };

  }, [token]);
  
  // =====================================================
  // LOAD RANDOM AVAILABLE FLIGHTS ON HOMEPAGE
  // =====================================================

  useEffect(() => {
    let active = true;

    const loadRandomAvailableFlights = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await axios.get(
          `${API_URL}/flights`,
          {
            params: {
              page: 1,
              limit: 50,
              passengers: 1,
            },
            headers: {
              "Cache-Control": "no-cache",
            },
          }
        );

        if (!active) return;

        const receivedFlights = Array.isArray(
          response.data?.flights
        )
          ? response.data.flights
          : Array.isArray(response.data?.data?.flights)
            ? response.data.data.flights
            : [];

        if (!Array.isArray(receivedFlights)) {
          throw new Error(
            "Invalid flight data received from the server."
          );
        }

        setFlights(receivedFlights);

        setReturnFlights([]);

        setSearched(false);

        setError("");

        console.log(
          "Random available flights:",
          receivedFlights.length
        );

      } catch (err) {
        if (!active) return;

        console.error(
          "Initial flight loading error:",
          err.response?.data || err
        );

        setFlights([]);

        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load available flights."
        );

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadRandomAvailableFlights();

    return () => {
      active = false;
    };

  }, []);


// =====================================================
// AUTOMATICALLY REFRESH PASSENGER FLIGHT AVAILABILITY
// Refresh every 10 seconds so different accounts see
// updated seat availability from MongoDB.
// =====================================================

useEffect(() => {
  if (!["home", "dashboard"].includes(screen)) {
    return;
  }

  const refreshAvailableFlights = async () => {
    try {
      // If the passenger already searched for a route,
      // refresh the same search results.
      if (searched && origin && destination && departureDate) {
        const outboundResponse = await api.get("/flights", {
          params: {
            originCode: origin,
            destinationCode: destination,
            departureDate,
            passengers,
            page: 1,
            limit: 50,
          },
          headers: {
            "Cache-Control": "no-cache",
          },
        });

        setFlights(outboundResponse.data.flights || []);

        if (tripType === "round-trip" && returnDate) {
          const returnResponse = await api.get("/flights", {
            params: {
              originCode: destination,
              destinationCode: origin,
              departureDate: returnDate,
              passengers,
              page: 1,
              limit: 50,
            },
            headers: {
              "Cache-Control": "no-cache",
            },
          });

          setReturnFlights(
            returnResponse.data.flights || []
          );
        }

        return;
      }

      // Otherwise refresh the homepage flight list.
      const response = await api.get("/flights", {
        params: {
          page: 1,
          limit: 50,
          passengers: 1,
        },
        headers: {
          "Cache-Control": "no-cache",
        },
      });

      setFlights(response.data.flights || []);

    } catch (error) {
      console.error(
        "Automatic flight refresh error:",
        error.response?.data || error
      );
    }
  };

  const timer = setInterval(
    refreshAvailableFlights,
    10000
  );

  return () => clearInterval(timer);

}, [
  screen,
  searched,
  origin,
  destination,
  departureDate,
  returnDate,
  passengers,
  tripType,
]);



// =====================================================
// FILTERED FLIGHT DATA
// =====================================================

// Flights are already filtered by the backend
// when the passenger searches for a route and date.
const filteredFlights = useMemo(() => {
  return Array.isArray(flights) ? flights : [];
}, [flights]);

const filteredReturnFlights = useMemo(() => {
  return Array.isArray(returnFlights) ? returnFlights : [];
}, [returnFlights]);

// Select which flight list should be displayed.
const displayedFlights = returnSelectionMode
  ? filteredReturnFlights
  : filteredFlights;

  // =====================================================
  // NAVIGATION FUNCTIONS
  // =====================================================

  const goTo = (nextScreen) => {
    setFormError("");
    setFormSuccess("");

    setScreen(nextScreen);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const loadRandomAvailableFlights = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/flights", {
        params: { page: 1, limit: 50, passengers: 1, refresh: Date.now() },
        headers: { "Cache-Control": "no-cache" },
      });
      const randomFlights = Array.isArray(response.data?.flights)
        ? response.data.flights
        : [];
      setFlights(randomFlights);
      setReturnFlights([]);
      setSearched(false);
      setReturnSelectionMode(false);
      setSelectedFlight(null);
      setSelectedReturnFlight(null);
      setError("");
    } catch (err) {
      console.error("Unable to reload random flights:", err);
      setFlights([]);
      setError(err.response?.data?.message || err.message || "Unable to load available flights.");
    } finally {
      setLoading(false);
    }
  };

  const handleClearSearch = async () => {
    setOrigin("");
    setDestination("");
    setDepartureDate("");
    setReturnDate("");
    setPassengers("1");
    setTripType("round-trip");
    setSearched(false);
    setSelectedFlight(null);
    setSelectedReturnFlight(null);
    setReturnSelectionMode(false);
    setFormError("");
    setFormSuccess("");
    await loadRandomAvailableFlights();
  };

  const resetFlightSearchForAccount = async () => {
    setOrigin("");
    setDestination("");
    setDepartureDate("");
    setReturnDate("");
    setPassengers("1");
    setTripType("round-trip");
    setSearched(false);
    setSelectedFlight(null);
    setSelectedReturnFlight(null);
    setReturnSelectionMode(false);
    setReturnFlights([]);
    setFormError("");
    setFormSuccess("");
    await loadRandomAvailableFlights();
  };

  const swapLocations = () => {
    setOrigin(destination);
    setDestination(origin);

    setSelectedFlight(null);
    setSelectedReturnFlight(null);
    setReturnSelectionMode(false);
  };

  // =====================================================
  // FLIGHT SEARCH
  // =====================================================

  const handleSearch = async (event) => {
    event.preventDefault();

    setFormError("");
    setFormSuccess("");
    setError("");

    setSearched(false);
    setFlights([]);
    setReturnFlights([]);

    setSelectedFlight(null);
    setSelectedReturnFlight(null);
    setReturnSelectionMode(false);

    if (!origin || !destination) {
      setFormError(
        "Please select your departure and destination."
      );
      return;
    }

    if (origin === destination) {
      setFormError(
        "Departure and destination cannot be the same."
      );
      return;
    }

    if (!departureDate) {
      setFormError("Please select a departure date.");
      return;
    }

    if (departureDate < getLocalDate(new Date())) {
      setFormError(
        "Departure date cannot be in the past."
      );
      return;
    }

    if (tripType === "round-trip") {
      if (!returnDate) {
        setFormError("Please select a return date.");
        return;
      }

      if (returnDate < departureDate) {
        setFormError(
          "Return date cannot be earlier than departure date."
        );
        return;
      }
    }

    setLoading(true);

    try {
      const outboundRequest = api.get("/flights", {
        params: {
          originCode: origin,
          destinationCode: destination,
          departureDate,
          passengers,
          page: 1,
          limit: 50,
        },
      });

      let outboundResponse;
      let returnResponse = null;

      if (tripType === "round-trip") {
        const returnRequest = api.get("/flights", {
          params: {
            originCode: destination,
            destinationCode: origin,
            departureDate: returnDate,
            passengers,
            page: 1,
            limit: 50,
          },
        });

        [outboundResponse, returnResponse] =
          await Promise.all([
            outboundRequest,
            returnRequest,
          ]);
      } else {
        outboundResponse = await outboundRequest;
      }

      setFlights(
        outboundResponse.data.flights || []
      );

      setReturnFlights(
        returnResponse?.data?.flights || []
      );

      setSearched(true);

      document
        .getElementById("flight-results")
        ?.scrollIntoView({
          behavior: "smooth",
        });
    } catch (err) {
      console.error("Flight search error:", err);

      setError(getErrorMessage(err));

      setFormError(
        "Unable to retrieve flights. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // SELECT FLIGHTS
  // =====================================================

  const proceedToBooking = (
    outboundFlight,
    returnFlight = null
  ) => {
    setSelectedFlight(outboundFlight);
    setSelectedReturnFlight(returnFlight);

    if (!token || !user) {
      setFormSuccess(
        "Please create an account or sign in to continue with your booking."
      );

      goTo("register");

      return;
    }

    setPassengerDetails(getPassengers(passengers));

    goTo("booking");
  };

  const handleSelectFlight = (flight) => {
    if (tripType === "round-trip" && !returnSelectionMode) {
      setSelectedFlight(flight);

      setReturnSelectionMode(true);

      setFormError("");

      setFormSuccess(
        "Outbound flight selected. Now select your return flight."
      );

      setTimeout(() => {
        document
          .getElementById("flight-results")
          ?.scrollIntoView({
            behavior: "smooth",
          });
      }, 100);

      return;
    }

    if (tripType === "round-trip" && returnSelectionMode) {
      setSelectedReturnFlight(flight);

      proceedToBooking(selectedFlight, flight);

      return;
    }

    proceedToBooking(flight);
  };

  // =====================================================
  // REGISTER
  // =====================================================

  const handleRegister = async (event) => {
    event.preventDefault();

    setFormError("");
    setFormSuccess("");

    if (!registerForm.fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }

    if (registerForm.password.length < 8) {
      setFormError(
        "Password must be at least 8 characters."
      );
      return;
    }

    if (
      registerForm.password !==
      registerForm.confirmPassword
    ) {
      setFormError("Passwords do not match.");
      return;
    }

    try {
      setAuthLoading(true);

      const email = registerForm.email
        .trim()
        .toLowerCase();

      await api.post("/auth/register", {
        fullName: registerForm.fullName.trim(),
        email,
        password: registerForm.password,
      });

      const loginResponse = await api.post("/auth/login", {
        email,
        password: registerForm.password,
      });

      const newToken = loginResponse.data.token;
      const newUser = loginResponse.data.user;

      if (!newToken) {
        throw new Error(
          "Registration succeeded, but no login token was returned."
        );
      }

      localStorage.setItem("sars_token", newToken);

      setToken(newToken);
      setUser(newUser || null);



      setRegisterForm({
        fullName: "",
        email: "",
        password: "",
        confirmPassword: "",
      });

      if (selectedFlight) {
        setPassengerDetails(getPassengers(passengers));
        goTo("booking");
      } else {
        goTo("dashboard");
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  // =====================================================
  // LOGIN
  // =====================================================

  const handleLogin = async (event) => {
    event.preventDefault();

    setFormError("");
    setFormSuccess("");

    try {
      setAuthLoading(true);

      const response = await api.post(
        "/auth/login",
        {
          email: loginForm.email.trim().toLowerCase(),
          password: loginForm.password,
        },
        { timeout: 0 } // Do not abort login while MongoDB is responding.
      );

      const newToken = response.data.token;
      const newUser = response.data.user;

      if (!newToken) {
        throw new Error(
          "Login response did not include an authentication token."
        );
      }

      localStorage.setItem("sars_token", newToken);

      setToken(newToken);
      setUser(newUser || null);

      // Clear the previous account's route/search state before showing flights.
      await resetFlightSearchForAccount();
      setBookings([]);
      setPayments([]);
      setBookingRequests([]);

      setLoginForm({
        email: "",
        password: "",
      });
      setShowPassword(false);

      if (newUser?.role === "admin") {
        goTo("dashboard");
        return;
      }

      if (selectedFlight) {
        setPassengerDetails(getPassengers(passengers));
        goTo("booking");
      } else {
        goTo("dashboard");
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setAuthLoading(false);
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout = () => {
    localStorage.removeItem("sars_token");

    setToken("");
    setUser(null);

    setBookings([]);
    setPayments([]);
    setBookingRequests([]);

    setSelectedFlight(null);
    setSelectedReturnFlight(null);

    setCurrentBooking(null);
    setPaymentResult(null);

    setPassengerDetails(getPassengers(1));

    setReturnSelectionMode(false);
    setOrigin("");
    setDestination("");
    setDepartureDate("");
    setReturnDate("");
    setPassengers("1");
    setSearched(false);
    setFlights([]);
    setReturnFlights([]);

    goTo("home");
    loadRandomAvailableFlights();
  };

  // =====================================================
  // CANCEL PASSENGER BOOKING
  // =====================================================

  const handleCancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this pending booking?"
    );

    if (!confirmed) return;

    try {
      setCancellingBookingId(bookingId);
      setFormError("");
      setFormSuccess("");

      const response = await authApi().patch(
        `/bookings/${bookingId}/cancel`
      );

      setBookings((currentBookings) =>
        currentBookings.map((booking) =>
          booking._id === bookingId
            ? {
                ...booking,
                bookingStatus:
                  response.data.booking?.bookingStatus || "Cancelled",
              }
            : booking
        )
      );

      setFormSuccess(
        response.data.message || "Booking cancelled successfully."
      );

      if (searched && origin && destination && departureDate) {
        try {
          const outboundRefresh = api.get("/flights", {
            params: {
              originCode: origin,
              destinationCode: destination,
              departureDate,
              passengers,
              page: 1,
              limit: 50,
            },
          });

          const requests = [outboundRefresh];

          if (tripType === "round-trip" && returnDate) {
            requests.push(
              api.get("/flights", {
                params: {
                  originCode: destination,
                  destinationCode: origin,
                  departureDate: returnDate,
                  passengers,
                  page: 1,
                  limit: 50,
                },
              })
            );
          }

          const refreshedFlights = await Promise.all(requests);

          setFlights(refreshedFlights[0].data.flights || []);

          setReturnFlights(
            refreshedFlights[1]?.data?.flights || []
          );
        } catch (refreshError) {
          console.error(
            "Unable to refresh flights after cancellation:",
            refreshError
          );
        }
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setCancellingBookingId("");
    }
  };

  // =====================================================
  // BOOKING REQUEST
  // =====================================================

  const handleBookingRequest = async ({
    bookingId,
    requestType,
    reason,
    requestedFlight,
  }) => {
    try {
      setFormError("");
      setFormSuccess("");

      const response = await authApi().post(
        `/booking-requests/${bookingId}`,
        {
          requestType,
          reason,
          requestedFlight: requestedFlight || null,
        }
      );

      setFormSuccess(
        response.data.message ||
          "Your request has been submitted."
      );

      await refreshPassengerRecords();
      return true;
    } catch (err) {
      setFormError(getErrorMessage(err));
      return false;
    }
  };

  // Refresh persistent passenger transactions and request notifications.
  const refreshPassengerRecords = useCallback(async () => {
    const client = authApi();
    const [bookingResult, paymentResult, requestResult] = await Promise.all([
      client.get("/bookings/my-bookings"),
      client.get("/payments/my-payments"),
      client.get("/booking-requests/my-requests"),
    ]);
    setBookings(bookingResult.data.bookings || []);
    setPayments(paymentResult.data.payments || []);
    setBookingRequests(requestResult.data.requests || []);
  }, [token]);

  const handlePayRescheduleFee = async (requestId, selectedPaymentMethod = "Demo Card") => {
    try {
      setFormError("");
      setFormSuccess("");
      const response = await authApi().post("/payments/reschedule-fee", {
        requestId,
        paymentMethod: selectedPaymentMethod,
        demoResult: "success",
      });
      setFormSuccess(response.data.message || "Rescheduling fee paid successfully.");
      await refreshPassengerRecords();
      return true;
    } catch (error) {
      setFormError(getErrorMessage(error));
      return false;
    }
  };

  // =====================================================
  // UPDATE PASSENGER DETAILS
  // =====================================================

  const updatePassenger = (index, field, value) => {
    setPassengerDetails((current) =>
      current.map((passenger, i) =>
        i === index
          ? {
              ...passenger,
              [field]: value,
            }
          : passenger
      )
    );
  };

  // =====================================================
  // CREATE BOOKING
  // =====================================================

  const handleBooking = async (event) => {
    event.preventDefault();

    setFormError("");
    setFormSuccess("");

    if (!token) {
      goTo("login");
      return;
    }

    if (!selectedFlight) {
      setFormError("Please select a flight first.");
      return;
    }

    if (
      tripType === "round-trip" &&
      !selectedReturnFlight
    ) {
      setFormError("Please select your return flight.");
      return;
    }

    const validatedPassengers = passengerDetails.map(
      (passenger) => ({
        fullName: passenger.fullName.trim(),
        age: normalizeAge(passenger.age),
      })
    );

    const incomplete = validatedPassengers.some(
      (passenger) =>
        !passenger.fullName ||
        passenger.age === null
    );

    if (incomplete) {
      setFormError(
        "Please provide a full name and a valid age (1–120) for every passenger."
      );
      return;
    }

    if (
      validatedPassengers.length !== Number(passengers)
    ) {
      setFormError(
        "Passenger count does not match the selected number of passengers."
      );
      return;
    }

    try {
      setBookingLoading(true);

      const outboundPrice = Number(selectedFlight.price);

      const returnPrice =
        tripType === "round-trip"
          ? Number(selectedReturnFlight.price)
          : 0;

      if (
        !Number.isFinite(outboundPrice) ||
        outboundPrice < 0 ||
        !Number.isFinite(returnPrice) ||
        returnPrice < 0
      ) {
        throw new Error("Invalid flight price.");
      }

      const totalAmount =
        (outboundPrice + returnPrice) *
        validatedPassengers.length;

      const bookingPayload = {
        flight: selectedFlight._id,

        returnFlight:
          tripType === "round-trip"
            ? selectedReturnFlight._id
            : null,

        tripType,

        passengerCount: validatedPassengers.length,

        passengers: validatedPassengers,

        totalAmount,
      };

      console.log(
        "BOOKING PAYLOAD:",
        bookingPayload
      );

      const response = await authApi().post(
        "/bookings",
        bookingPayload
      );

      const newBooking = response.data.booking;

      if (!newBooking?._id) {
        throw new Error(
          "Booking was created, but its details were not returned."
        );
      }

      const savedPassengers = validatedPassengers.map(
        (passenger) => ({
          fullName: passenger.fullName,
          age: passenger.age,
        })
      );

      const completeBooking = {
        ...newBooking,
        flight: selectedFlight,
        returnFlight:
          tripType === "round-trip"
            ? selectedReturnFlight
            : null,
        tripType,
        passengerCount: savedPassengers.length,
        passengers: savedPassengers,
        totalAmount,
      };

      // Display the newly created booking immediately.
      setCurrentBooking(completeBooking);

      // Keep the passenger booking list updated.
      setBookings((currentBookings) => [
        completeBooking,
        ...currentBookings.filter(
          (booking) => booking._id !== completeBooking._id
        ),
      ]);

      setPaymentMethod("Demo Card");
      setPaymentResult(null);

      goTo("payment");
    } catch (err) {
      console.error("Booking error:", err);
      setFormError(getErrorMessage(err));
    } finally {
      setBookingLoading(false);
    }
  };

  // =====================================================
  // PAY AN EXISTING PENDING BOOKING FROM THE DASHBOARD
  // =====================================================

  const handlePayBooking = (booking) => {
    if (!booking?._id || booking.bookingStatus !== "Pending") {
      setFormError("Only pending bookings can proceed to payment.");
      return;
    }
    setCurrentBooking(booking);
    setPaymentMethod("Demo Card");
    setPaymentResult(null);
    setFormError("");
    goTo("payment");
  };

  // =====================================================
  // PROCESS PAYMENT
  // =====================================================

  const handlePayment = async (event) => {
    event.preventDefault();

    setFormError("");
    setFormSuccess("");
    setPaymentResult(null);

    if (!currentBooking?._id) {
      setFormError(
        "No pending booking was found. Please book a flight again."
      );
      return;
    }

    try {
      setPaymentLoading(true);

      const response = await authApi().post(
        "/payments/process",
        {
          bookingId: currentBooking._id,
          paymentMethod,
          demoResult: "success",
        }
      );

      if (!response.data.payment) {
        throw new Error(
          "Payment was processed, but payment information was not returned."
        );
      }

      setPaymentResult(response.data);

      try {
        const refreshed = await authApi().get(
          "/bookings/my-bookings"
        );

        setBookings(
          refreshed.data.bookings || []
        );
      } catch (refreshError) {
        console.error(
          "Unable to refresh bookings:",
          refreshError
        );
      }

      goTo("payment-success");
    } catch (err) {
      console.error("Payment error:", err);
      setFormError(getErrorMessage(err));
    } finally {
      setPaymentLoading(false);
    }
  };

  // =====================================================
  // DOWNLOAD RECEIPT
  // =====================================================

  const handleDownloadReceipt = async () => {
    const receipt = document.getElementById("receipt-card");

    if (!receipt) {
      alert("Receipt not found.");
      return;
    }

    if (!paymentResult?.payment) {
      alert("Payment information is not available.");
      return;
    }

    try {
      const canvas = await html2canvas(receipt, {
        scale: 3,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });

      const link = document.createElement("a");

      const reference =
        paymentResult.booking?.bookingReference ||
        currentBooking?.bookingReference ||
        "Booking";

      link.download = `SHAINA-Receipt-${reference}.png`;
      link.href = canvas.toDataURL("image/png");

      link.click();
    } catch (err) {
      console.error("Receipt download error:", err);

      alert(
        "Unable to download receipt. Please try again."
      );
    }
  };

    // =====================================================
  // LOGO COMPONENT
  // =====================================================

  const Logo = ({ footer = false }) => (
    <img
      src="/images/LOGO.jpg"
      alt="Shaina Airlines"
      className={
        footer
          ? "brand-logo footer-logo"
          : "brand-logo"
      }
    />
  );

  // =====================================================
  // LOGIN SCREEN
  // =====================================================

  if (token && user?.role === "admin") {
    return (
      <AdminDashboard
        token={token}
        user={user}
        onLogout={handleLogout}
        onUserUpdated={(updatedUser) => setUser(updatedUser)}
      />
    );
  }

  if (screen === "login") {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <button
            className="back-link"
            type="button"
            onClick={() => goTo("home")}
          >
            <ArrowLeft size={17} />
            Back to home
          </button>

          <div className="auth-logo">
            <Logo />
          </div>

          <div className="auth-heading">
            <span className="section-kicker">
              WELCOME BACK
            </span>

            <h1>Sign in to SARS</h1>

            <p>
              Access your account and manage your upcoming journeys.
            </p>
          </div>

          {formError && (
            <div className="form-alert error">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="form-alert success">
              {formSuccess}
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={handleLogin}
          >
            <label htmlFor="login-email">
              Email address
            </label>

            <div className="auth-input">
              <Mail size={18} />

              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={loginForm.email}
                onChange={(e) =>
                  setLoginForm({
                    ...loginForm,
                    email: e.target.value,
                  })
                }
                required
              />
            </div>

            <label htmlFor="login-password">
              Password
            </label>

            <div className="auth-input password-auth-input">
              <LockKeyhole size={18} />

              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm({
                    ...loginForm,
                    password: e.target.value,
                  })
                }
                autoComplete="current-password"
                required
              />
            

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              className="primary-button auth-submit"
              type="submit"
              disabled={authLoading}
            >
              {authLoading ? "Signing in..." : "Sign in"}
              <ArrowRight size={17} />
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account?{" "}
            <button
              type="button"
              onClick={() => goTo("register")}
            >
              Create account
            </button>
          </p>
        </div>
      </div>
    );
  }

  // =====================================================
  // REGISTRATION SCREEN
  // =====================================================

  if (screen === "register") {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <button
            className="back-link"
            type="button"
            onClick={() => goTo("home")}
          >
            <ArrowLeft size={17} />
            Back to home
          </button>

          <div className="auth-logo">
            <Logo />
          </div>

          <div className="auth-heading">
            <span className="section-kicker">
              START YOUR JOURNEY
            </span>

            <h1>Join SARS</h1>

            <p className="auth-brand-subtitle">
              Shaina Airline Reservation System
            </p>

            <p>
              Create your account and start your journey with us.
            </p>
          </div>

          {formError && (
            <div className="form-alert error">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="form-alert success">
              {formSuccess}
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={handleRegister}
          >
            <label htmlFor="register-name">
              Full name
            </label>

            <div className="auth-input">
              <UserRound size={18} />

              <input
                id="register-name"
                type="text"
                placeholder="Enter your full name"
                value={registerForm.fullName}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    fullName: e.target.value,
                  })
                }
                required
              />
            </div>

            <label htmlFor="register-email">
              Email address
            </label>

            <div className="auth-input">
              <Mail size={18} />

              <input
                id="register-email"
                type="email"
                placeholder="you@example.com"
                value={registerForm.email}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    email: e.target.value,
                  })
                }
                required
              />
            </div>

            <label htmlFor="register-password">
              Password
            </label>

            <div className="auth-input password-auth-input">
              <LockKeyhole size={18} />

              <input
                id="register-password"
                type={showRegisterPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={registerForm.password}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    password: e.target.value,
                  })
                }
                minLength={8}
                autoComplete="new-password"
                required
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowRegisterPassword((previous) => !previous)}
                aria-label={showRegisterPassword ? "Hide password" : "Show password"}
              >
                {showRegisterPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <label htmlFor="register-confirm">
              Confirm password
            </label>

            <div className="auth-input password-auth-input">
              <LockKeyhole size={18} />

              <input
                id="register-confirm"
                type={showRegisterConfirmPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={registerForm.confirmPassword}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    confirmPassword: e.target.value,
                  })
                }
                minLength={8}
                autoComplete="new-password"
                required
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowRegisterConfirmPassword((previous) => !previous)}
                aria-label={showRegisterConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              >
                {showRegisterConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              className="primary-button auth-submit"
              type="submit"
              disabled={authLoading}
            >
              {authLoading
                ? "Creating account..."
                : "Create account"}

              <ArrowRight size={17} />
            </button>
          </form>

          <p className="auth-switch">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => goTo("login")}
            >
              Sign in
            </button>
          </p>
        </div>
      </div>
    );
  }

  // =====================================================
  // PASSENGER BOOKING SCREEN
  // =====================================================

  if (screen === "booking") {
    const outboundTotal =
      Number(selectedFlight?.price || 0) *
      passengerDetails.length;

    const returnTotal =
      tripType === "round-trip"
        ? Number(selectedReturnFlight?.price || 0) *
          passengerDetails.length
        : 0;

    return (
      <div className="passenger-page">
        <header className="simple-header">
          <button
            className="back-link"
            type="button"
            onClick={() => goTo("home")}
          >
            <ArrowLeft size={17} />
            Back to flights
          </button>

          <button
            className="text-button"
            type="button"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </header>

        <main className="passenger-content">
          <div className="page-heading">
            <span className="section-kicker">
              COMPLETE YOUR RESERVATION
            </span>

            <h1>Passenger details</h1>

            <p>
              Enter the information of everyone travelling on this flight.
            </p>
          </div>

          {selectedFlight && (
            <div className="selected-flight-card">
              <div>
                <span className="section-kicker">
                  OUTBOUND FLIGHT
                </span>

                <h2>
                  {selectedFlight.origin} to{" "}
                  {selectedFlight.destination}
                </h2>

                <p>
                  {selectedFlight.flightNumber} ·{" "}
                  {formatDate(selectedFlight.departureDate)}
                </p>
              </div>

              <strong>
                {formatCurrency(outboundTotal)}
              </strong>
            </div>
          )}

          {selectedReturnFlight && (
            <div className="selected-flight-card">
              <div>
                <span className="section-kicker">
                  RETURN FLIGHT
                </span>

                <h2>
                  {selectedReturnFlight.origin} to{" "}
                  {selectedReturnFlight.destination}
                </h2>

                <p>
                  {selectedReturnFlight.flightNumber} ·{" "}
                  {formatDate(
                    selectedReturnFlight.departureDate
                  )}
                </p>
              </div>

              <strong>
                {formatCurrency(returnTotal)}
              </strong>
            </div>
          )}

          <div className="selected-flight-card">
            <div>
              <span className="section-kicker">
                TOTAL BOOKING AMOUNT
              </span>

              <h2>
                {tripType === "round-trip"
                  ? "Round-trip reservation"
                  : "One-way reservation"}
              </h2>

              <p>
                {passengerDetails.length} passenger(s)
              </p>
            </div>

            <strong>
              {formatCurrency(outboundTotal + returnTotal)}
            </strong>
          </div>

          {formError && (
            <div className="form-alert error">
              {formError}
            </div>
          )}

          <form
            className="booking-form"
            onSubmit={handleBooking}
          >
            {passengerDetails.map((passenger, index) => (
              <div
                className="passenger-form-card"
                key={index}
              >
                <h3>Passenger {index + 1}</h3>

                <label htmlFor={`passenger-name-${index}`}>
                  Full name
                </label>

                <input
                  id={`passenger-name-${index}`}
                  type="text"
                  placeholder="Enter passenger's full name"
                  value={passenger.fullName}
                  onChange={(e) =>
                    updatePassenger(
                      index,
                      "fullName",
                      e.target.value
                    )
                  }
                  required
                />

                <label htmlFor={`passenger-age-${index}`}>
                  Age
                </label>

                <input
                  id={`passenger-age-${index}`}
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  placeholder="Enter age"
                  value={passenger.age}
                  onChange={(e) =>
                    updatePassenger(
                      index,
                      "age",
                      e.target.value
                    )
                  }
                  required
                />

                <small>
                  Age must be a whole number between 1 and 120.
                </small>
              </div>
            ))}

            <button
              className="primary-button auth-submit"
              type="submit"
              disabled={bookingLoading}
            >
              {bookingLoading
                ? "Processing booking..."
                : "Continue to payment"}

              <ArrowRight size={17} />
            </button>
          </form>
        </main>
      </div>
    );
  }

  // =====================================================
  // PAYMENT SCREEN
  // =====================================================

  if (screen === "payment") {
    return (
      <div className="passenger-page">
        <header className="simple-header">
          <button
            className="back-link"
            type="button"
            onClick={() => goTo("home")}
          >
            <ArrowLeft size={17} />
            Back to home
          </button>

          <button
            className="text-button"
            type="button"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </header>

        <main className="passenger-content">
          <div className="page-heading">
            <span className="section-kicker">
              FINAL STEP
            </span>

            <h1>Complete your payment</h1>

            <p>
              Choose a payment method to confirm your flight reservation.
            </p>
          </div>

          {currentBooking && (
            <div className="selected-flight-card">
              <div>
                <span className="section-kicker">
                  BOOKING SUMMARY
                </span>

                <h2>
                  {currentBooking.bookingReference}
                </h2>

                <p>
                  {currentBooking.passengerCount} passenger(s) ·{" "}
                  {currentBooking.tripType === "round-trip"
                    ? "Round trip"
                    : "One way"}{" "}
                  · Pending payment
                </p>
              </div>

              <strong>
                {formatCurrency(currentBooking.totalAmount)}
              </strong>
            </div>
          )}

          {formError && (
            <div className="form-alert error">
              {formError}
            </div>
          )}

          <form
            className="booking-form"
            onSubmit={handlePayment}
          >
            <div className="passenger-form-card">
              <h3>Select payment method</h3>

              <label className="payment-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="Demo Card"
                  checked={paymentMethod === "Demo Card"}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value)
                  }
                />

                <span>
                  <strong>Demo Card</strong>
                  <small>Simulated card payment</small>
                </span>
              </label>

              <label className="payment-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="Demo E-Wallet"
                  checked={
                    paymentMethod === "Demo E-Wallet"
                  }
                  onChange={(e) =>
                    setPaymentMethod(e.target.value)
                  }
                />

                <span>
                  <strong>Demo E-Wallet</strong>
                  <small>Simulated e-wallet payment</small>
                </span>
              </label>

              <label className="payment-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="Demo Bank Transfer"
                  checked={
                    paymentMethod === "Demo Bank Transfer"
                  }
                  onChange={(e) =>
                    setPaymentMethod(e.target.value)
                  }
                />

                <span>
                  <strong>Demo Bank Transfer</strong>
                  <small>Simulated bank transfer</small>
                </span>
              </label>
            </div>

            <button
              className="primary-button auth-submit"
              type="submit"
              disabled={
                paymentLoading || !currentBooking
              }
            >
              {paymentLoading
                ? "Processing payment..."
                : "Pay and confirm booking"}

              <LockKeyhole size={17} />
            </button>

            <p className="payment-disclaimer">
              This is a demonstration payment. No real money will be charged.
            </p>
          </form>
        </main>
      </div>
    );
  }

    // =====================================================
  // PAYMENT SUCCESS AND E-RECEIPT
  // =====================================================

  if (screen === "payment-success") {
    const payment = paymentResult?.payment || {};
    const paidBooking = paymentResult?.booking || {};

    const bookingReference =
      paidBooking.bookingReference ||
      currentBooking?.bookingReference ||
      "Not available";

    const receiptPassengers =
      currentBooking?.passengers || [];

    const receiptAmount =
      payment.amount ??
      paidBooking.totalAmount ??
      currentBooking?.totalAmount ??
      0;

    const receiptDate =
      payment.createdAt ||
      payment.paymentDate ||
      new Date().toISOString();

    const receiptFlight =
      currentBooking?.flight || {};

    const receiptReturnFlight =
      currentBooking?.returnFlight || null;

    return (
      <div className="passenger-page">
        <header className="simple-header">
          <div className="dashboard-brand">
            <Plane size={20} />
            <strong>Shaina Reservation</strong>
          </div>

          <button
            className="text-button"
            type="button"
            onClick={handleLogout}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </header>

        <main className="passenger-content">
          <div className="payment-success-card">
            <span className="payment-success-icon">
              <CheckCircle2 size={42} />
            </span>

            <span className="section-kicker">
              PAYMENT COMPLETE
            </span>

            <h1>You're ready to fly!</h1>

            <p>
              Your payment was successful and your flight booking is confirmed.
            </p>

            <div
              id="receipt-card"
              style={{
                width: "100%",
                maxWidth: "620px",
                margin: "32px auto",
                padding: "34px",
                boxSizing: "border-box",
                background: "#ffffff",
                border: "1px solid #e9e2f2",
                borderRadius: "18px",
                boxShadow: "0 12px 35px rgba(64, 42, 93, 0.10)",
                color: "#342b43",
                fontFamily: "Arial, Helvetica, sans-serif",
                textAlign: "left",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "16px",
                  flexWrap: "wrap",
                  marginBottom: "24px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "13px",
                  }}
                >
                  <img
                    src="/images/LOGO.jpg"
                    alt="Shaina Airlines logo"
                    crossOrigin="anonymous"
                    style={{
                      width: "65px",
                      height: "65px",
                      objectFit: "contain",
                      borderRadius: "12px",
                    }}
                  />

                  <div>
                    <h2
                      style={{
                        margin: 0,
                        color: "#563b8e",
                        fontSize: "19px",
                        fontWeight: 900,
                      }}
                    >
                      SHAINA AIRLINES
                    </h2>

                    <p
                      style={{
                        margin: "5px 0 0",
                        color: "#81798d",
                        fontSize: "10px",
                        letterSpacing: "2px",
                      }}
                    >
                      AIRLINE RESERVATION SYSTEM
                    </p>
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <strong>E-PAYMENT RECEIPT</strong>
                  <p>Official booking record</p>
                </div>
              </div>

              <div
                style={{
                  background: "#eef8f1",
                  border: "1px solid #d7eddd",
                  borderRadius: "10px",
                  padding: "12px 15px",
                  marginBottom: "23px",
                  color: "#28764a",
                  fontWeight: 800,
                  fontSize: "12px",
                }}
              >
                <CheckCircle2
                  size={17}
                  style={{
                    verticalAlign: "middle",
                    marginRight: "8px",
                  }}
                />
                PAYMENT SUCCESSFUL · BOOKING CONFIRMED
              </div>

              <ReceiptSectionTitle>
                BOOKING INFORMATION
              </ReceiptSectionTitle>

              <ReceiptRow
                label="Booking Reference"
                value={bookingReference}
              />

              <ReceiptRow
                label="Trip Type"
                value={
                  currentBooking?.tripType === "round-trip"
                    ? "Round Trip"
                    : "One Way"
                }
              />

              <ReceiptRow
                label="Flight Number"
                value={receiptFlight.flightNumber}
              />

              <ReceiptRow
                label="Airline"
                value={receiptFlight.airline || "Shaina Airlines"}
              />

              <ReceiptRow
                label="Origin"
                value={
                  receiptFlight.origin
                    ? `${receiptFlight.origin} (${receiptFlight.originCode || "N/A"})`
                    : "Not available"
                }
              />

              <ReceiptRow
                label="Destination"
                value={
                  receiptFlight.destination
                    ? `${receiptFlight.destination} (${receiptFlight.destinationCode || "N/A"})`
                    : "Not available"
                }
              />

              <ReceiptRow
                label="Departure Date"
                value={formatDate(receiptFlight.departureDate)}
              />

              <ReceiptRow
                label="Departure Time"
                value={receiptFlight.departureTime}
              />

              <ReceiptRow
                label="Arrival Time"
                value={receiptFlight.arrivalTime}
              />

              {receiptReturnFlight && (
                <>
                  <ReceiptSectionTitle>
                    RETURN FLIGHT INFORMATION
                  </ReceiptSectionTitle>

                  <ReceiptRow
                    label="Return Flight Number"
                    value={receiptReturnFlight.flightNumber}
                  />

                  <ReceiptRow
                    label="Return Origin"
                    value={receiptReturnFlight.origin}
                  />

                  <ReceiptRow
                    label="Return Destination"
                    value={receiptReturnFlight.destination}
                  />

                  <ReceiptRow
                    label="Return Date"
                    value={formatDate(
                      receiptReturnFlight.departureDate
                    )}
                  />

                  <ReceiptRow
                    label="Return Departure"
                    value={receiptReturnFlight.departureTime}
                  />

                  <ReceiptRow
                    label="Return Arrival"
                    value={receiptReturnFlight.arrivalTime}
                  />
                </>
              )}

              <ReceiptSectionTitle>
                PASSENGER DETAILS
              </ReceiptSectionTitle>

              {receiptPassengers.map((passenger, index) => (
                <div
                  key={index}
                  style={{
                    background: "#faf8fd",
                    border: "1px solid #eee8f5",
                    borderRadius: "10px",
                    padding: "13px 15px",
                    marginBottom: "9px",
                  }}
                >
                  <strong>
                    Passenger {index + 1}: {passenger.fullName}
                  </strong>

                  <p>
                    Age: {normalizeAge(passenger.age) ?? "Invalid age"}
                  </p>
                </div>
              ))}

              <ReceiptSectionTitle>
                PAYMENT INFORMATION
              </ReceiptSectionTitle>

              <ReceiptRow
                label="Payment Method"
                value={payment.paymentMethod || paymentMethod}
              />

              <ReceiptRow
                label="Transaction Reference"
                value={
                  payment.transactionReference ||
                  payment.referenceNumber ||
                  "Not available"
                }
              />

              <ReceiptRow
                label="Payment Status"
                value={
                  payment.paymentStatus ||
                  payment.status ||
                  "Successful"
                }
              />

              <ReceiptRow
                label="Date Issued"
                value={formatDate(receiptDate)}
              />

              <div
                style={{
                  marginTop: "25px",
                  padding: "19px",
                  borderRadius: "13px",
                  background: "linear-gradient(135deg, #f1ebfb 0%, #edf8f1 100%)",
                  border: "1px solid #e6dff0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div>
                  <strong>TOTAL AMOUNT PAID</strong>
                  <p>Philippine Peso (PHP)</p>
                </div>

                <strong
                  style={{
                    color: "#563b8e",
                    fontSize: "23px",
                  }}
                >
                  {formatCurrency(receiptAmount)}
                </strong>
              </div>

              <div
                style={{
                  textAlign: "center",
                  borderTop: "1px dashed #ded5e9",
                  marginTop: "25px",
                  paddingTop: "19px",
                }}
              >
                <strong>
                  Thank you for choosing Shaina Airlines!
                </strong>

                <p>
                  We wish you a safe and pleasant journey.
                  <br />
                  This is a computer-generated receipt.
                  <br />
                  No signature is required.
                </p>
              </div>
            </div>

            <button
              className="download-receipt-btn"
              type="button"
              onClick={handleDownloadReceipt}
            >
              <Download size={18} />
              Download E-Receipt (PNG)
            </button>

            <button
              className="primary-button auth-submit"
              type="button"
              onClick={() => {
                setCurrentBooking(null);
                setPaymentResult(null);
                goTo("dashboard");
              }}
            >
              Go to my dashboard
              <ArrowRight size={17} />
            </button>
          </div>
        </main>
      </div>
    );
  }

  // =====================================================
  // PASSENGER DASHBOARD
  // =====================================================

  
if (screen === "dashboard") {
  return (
    <PassengerDashboard
      user={user}
      bookings={bookings}
      payments={payments}
      bookingRequests={bookingRequests}
      onPayRescheduleFee={handlePayRescheduleFee}
      onRefreshPassengerRecords={refreshPassengerRecords}

      availableFlights={flights}
      flightsLoading={loading}
      flightsError={error}

      formError={formError}
      formSuccess={formSuccess}
      cancellingBookingId={cancellingBookingId}
      onCancelBooking={handleCancelBooking}
      onPayBooking={handlePayBooking}
      onBookingRequest={handleBookingRequest}
      token={token}
      onUserUpdated={(updatedUser) => setUser(updatedUser)}
      onLogout={handleLogout}
      onFindFlights={() => goTo("home")}
    />
  );
}


  // =====================================================
  // HOME PAGE
  // =====================================================

  return (
    <div className="app">
      {/* NAVIGATION BAR */}

      <header className="navbar">
        <a className="brand" href="#home" aria-label="SARS home">
          <span className="brand-logo-mark">
            <img src="/images/LOGO.jpg" alt="SARS logo" />
          </span>
        </a>

        <nav className="nav-links">
          <a className="active" href="#home">
            Home
          </a>

          <a href="#flight-results">
            Book a Flight
          </a>

          <a href="#why-sars">
            Why SARS?
          </a>
        </nav>

        <div className="nav-actions">
          {token && user ? (
            <button
              className="primary-button nav-register"
              type="button"
              onClick={() => goTo("dashboard")}
            >
              My dashboard
              <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button
                className="text-button"
                type="button"
                onClick={() => goTo("login")}
              >
                Sign in
              </button>

              <button
                className="primary-button nav-register"
                type="button"
                onClick={() => goTo("register")}
              >
                Create account
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>

        <button
          className="mobile-menu"
          type="button"
          aria-label="Menu"
          onClick={() => {
            document
              .querySelector(".nav-links")
              ?.classList.toggle("show");
          }}
        >
          <Menu size={23} />
        </button>
      </header>

      <main>
        {/* HERO SECTION */}

        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <Sparkles size={15} />
              YOUR JOURNEY, OUR PRIORITY
            </div>

            <h1>Discover the Philippines, One Flight at a Time.</h1>

            <p className="hero-description">
              Discover new places, make meaningful memories,
              and enjoy a smoother way to travel with Shaina Airlines.
            </p>

            <div className="hero-points">
              <span>
                <CheckCircle2 size={16} />
                Easy booking
              </span>

              <span>
                <CheckCircle2 size={16} />
                Secure payments
              </span>

              <span>
                <CheckCircle2 size={16} />
                Travel with ease
              </span>
            </div>
          </div>

          <div className="hero-art">
            <div className="hero-orbit orbit-one"></div>
            <div className="hero-orbit orbit-two"></div>

            
<div className="hero-plane-lineart" aria-hidden="true">
  <svg
    viewBox="0 0 740 390"
    xmlns="http://www.w3.org/2000/svg"
    preserveAspectRatio="xMidYMid meet"
  >
    {/* One continuous flight path */}
    <path
      d="
        M 55 245
        C 25 205, 15 175, 42 160
        C 72 143, 102 166, 94 195
        C 88 221, 57 224, 43 203
        C 25 175, 49 148, 78 155
        C 113 163, 108 212, 88 238
        C 65 267, 80 290, 128 285
        C 190 280, 177 222, 228 211
        C 282 198, 330 258, 385 239
        C 431 223, 450 174, 493 188
        C 530 199, 528 249, 557 246
        C 588 243, 579 207, 604 199
        C 633 190, 637 229, 619 236
        C 598 244, 590 218, 605 206
        C 625 190, 652 207, 671 181
        C 692 153, 679 121, 701 96
      "
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Airplane outline at the end of the route */}
    <g
      transform="translate(696 91) rotate(-43)"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="
        M 0 -45
        L 8 -8
        L 35 12
        L 33 20
        L 7 12
        L 7 39
        L 0 46
        L -7 39
        L -7 12
        L -33 20
        L -35 12
        L -8 -8
        Z
      " />
    </g>
  </svg>
</div>


            <div className="floating-card trip-choice-card">
              <div className="trip-choice-heading">
                <span className="floating-icon"><Compass size={19} /></span>
                <span><strong>Choose your trip</strong><small>Select your preferred journey type</small></span>
              </div>
              <div className="hero-trip-pills" role="group" aria-label="Choose trip type">
                <button
                  className={`hero-trip-pill ${tripType === "one-way" ? "active" : ""}`}
                  type="button"
                  aria-pressed={tripType === "one-way"}
                  onClick={() => {
                    setTripType("one-way");
                    setReturnDate("");
                    setSelectedReturnFlight(null);
                    setReturnSelectionMode(false);
                  }}
                >
                  One-way
                </button>
                <button
                  className={`hero-trip-pill ${tripType === "round-trip" ? "active" : ""}`}
                  type="button"
                  aria-pressed={tripType === "round-trip"}
                  onClick={() => {
                    setTripType("round-trip");
                    setSelectedFlight(null);
                    setSelectedReturnFlight(null);
                    setReturnSelectionMode(false);
                  }}
                >
                  Round trip
                </button>
              </div>
            </div>

            <div className="hero-sparkle sparkle-one">
              ✦
            </div>

            <div className="hero-sparkle sparkle-two">
              ✧
            </div>
          </div>
        </section>

        {/* FLIGHT SEARCH */}

        <section
          className="search-section"
          aria-label="Search flights"
        >
          <div className="search-heading">
            <div>
              <span className="section-kicker">
                LET'S GET YOU THERE
              </span>

              <h2>Find your flight</h2>
            </div>

            <span className="trip-label">
              <Plane size={15} />
              {tripType === "round-trip"
                ? "Round-trip flights"
                : "One-way flights"}
            </span>
          </div>

          <form
            className="search-form"
            onSubmit={handleSearch}
          >
            {/* ORIGIN */}

            <div className="search-field">
              <label htmlFor="origin">FROM</label>

              <AirportPicker
                id="origin"
                label="Departure airport"
                value={origin}
                onChange={setOrigin}
                placeholder="Select departure airport"
                airports={PHILIPPINE_AIRPORTS}
                excludeCode={destination}
              />
            </div>

            {/* SWAP BUTTON */}

            <button
              className="swap-button"
              type="button"
              aria-label="Swap departure and destination"
              onClick={swapLocations}
            >
              <ArrowUpDown size={17} />
            </button>

            {/* DESTINATION */}

            <div className="search-field">
              <label htmlFor="destination">TO</label>

              <AirportPicker
                id="destination"
                label="Destination airport"
                value={destination}
                onChange={setDestination}
                placeholder="Select destination airport"
                airports={PHILIPPINE_AIRPORTS}
                excludeCode={origin}
              />
            </div>

            {/* DEPARTURE DATE */}

            <div className="search-field">
              <label htmlFor="departureDate">
                DEPARTURE
              </label>

              <CalendarPicker
                id="departureDate"
                label="Departure date"
                value={departureDate}
                min={getLocalDate(new Date())}
                onChange={(date) => {
                  setDepartureDate(date);
                  if (returnDate && returnDate < date) setReturnDate("");
                }}
              />
            </div>

            {/* RETURN DATE */}

            {tripType === "round-trip" && (
              <div className="search-field">
                <label htmlFor="returnDate">RETURN</label>

                <CalendarPicker
                  id="returnDate"
                  label="Return date"
                  value={returnDate}
                  min={departureDate || getLocalDate(new Date())}
                  onChange={setReturnDate}
                />
              </div>
            )}

            {/* TRIP TYPE AND PASSENGERS */}

            <div className="passenger-group">
              <div className="search-field passenger-field">
                <label htmlFor="passengers">
                  PASSENGERS
                </label>

                <div className="field-control">
                  <Users size={19} />

                  <select
                    id="passengers"
                    value={passengers}
                    onChange={(e) =>
                      setPassengers(e.target.value)
                    }
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
                      (number) => (
                        <option
                          key={number}
                          value={number}
                        >
                          {number}{" "}
                          {number === 1
                            ? "Passenger"
                            : "Passengers"}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            </div>

            {/* SEARCH BUTTON */}

            <button
              className="search-button"
              type="submit"
              disabled={loading}
            >
              <Search size={19} />
              {loading ? "Searching..." : "Search flights"}
            </button>
          </form>

          {formError && (
            <div className="form-alert error">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="form-alert success">
              {formSuccess}
            </div>
          )}
        </section>

        {/* FLIGHT RESULTS */}

        <section
          className="results-section"
          id="flight-results"
        >
          <div className="results-heading">
            <div>
              <span className="section-kicker">
                YOUR NEXT DESTINATION
              </span>

              <h2>
                {returnSelectionMode
                  ? "Choose your return flight"
                  : searched
                    ? "Available flights"
                    : "Search for available flights"}
              </h2>

              <p>
                {returnSelectionMode
                  ? `Available return flights from ${destination} to ${origin}`
                  : searched
                    ? `${filteredFlights.length} matching flight(s) found`
                    : "Choose your route and travel date to see matching flights."}
              </p>
            </div>

            <div className="results-heading-actions">
              <span className="results-count">
                {displayedFlights.length} FLIGHTS
              </span>
              {searched && !returnSelectionMode && (
                <button
                  className="outline-button clear-search-button"
                  type="button"
                  onClick={handleClearSearch}
                >
                  Clear search
                </button>
              )}
            </div>
          </div>

          {returnSelectionMode && selectedFlight && (
            <div className="selected-flight-card">
              <div>
                <span className="section-kicker">
                  YOUR SELECTED OUTBOUND FLIGHT
                </span>

                <h2>
                  {selectedFlight.origin} →{" "}
                  {selectedFlight.destination}
                </h2>

                <p>
                  {selectedFlight.flightNumber} ·{" "}
                  {formatDate(selectedFlight.departureDate)}
                </p>
              </div>

              <strong>
                {formatCurrency(selectedFlight.price)}
              </strong>
            </div>
          )}

          {returnSelectionMode && (
            <button
              className="back-link"
              type="button"
              onClick={() => {
                setReturnSelectionMode(false);
                setSelectedFlight(null);
                setFormSuccess("");
              }}
            >
              <ArrowLeft size={17} />
              Change outbound flight
            </button>
          )}

          {loading && (
            <div className="status-message">
              <span className="loader"></span>
              Loading available flights...
            </div>
          )}

          {!loading && error && (
            <div className="error-message">
              <strong>Flight service unavailable</strong>
              <p>{error}</p>
            </div>
          )}

          {!loading &&
            !error &&
            displayedFlights.length === 0 && (
              <div className="empty-state">
                <Plane size={34} />

                <h3>No flights found</h3>

                <p>
                  {returnSelectionMode
                    ? "No return flights match your selected route and date. Try another date."
                    : "Try another city, date, or passenger count."}
                </p>

                <button
                  className="outline-button"
                  type="button"
                  onClick={handleClearSearch}
                >
                  Clear search
                </button>
              </div>
            )}

          {!loading &&
            !error &&
            displayedFlights.length > 0 && (
              <div className="flight-list">
                {displayedFlights.map((flight) => (
                  <article
                    className={`flight-card ${
                      (returnSelectionMode
                        ? selectedReturnFlight?._id === flight._id
                        : selectedFlight?._id === flight._id)
                        ? "flight-card-selected"
                        : ""
                    }`}
                    key={flight._id}
                  >
                    <div className="flight-airline">
                      <div className="airline-icon">
                        <Plane size={20} />
                      </div>

                      <div>
                        <strong>{flight.airline}</strong>
                        <small>{flight.flightNumber}</small>
                        <span
                          className={`flight-period ${
                            getFlightSchedule(flight.departureTime).period
                          }`}
                        >
                          {getFlightSchedule(flight.departureTime).label}
                        </span>
                      </div>
                    </div>

                    <div className="flight-route">
                      <div className="route-point">
                        <strong>{flight.departureTime}</strong>
                        <span>{flight.originCode}</span>
                        <small>{flight.origin}</small>
                      </div>

                      <div className="route-middle">
                        <small>
                          <Clock3 size={13} />
                          {formatDate(flight.departureDate)}
                        </small>

                        <div className="route-line">
                          <span></span>
                        </div>

                        <small>Direct flight</small>
                      </div>

                      <div className="route-point destination-point">
                        <strong>{flight.arrivalTime}</strong>
                        <span>{flight.destinationCode}</span>
                        <small>{flight.destination}</small>
                      </div>
                    </div>

                    <div className="flight-price">
                      <small>Starting at</small>

                      <strong>
                        {formatCurrency(flight.price)}
                      </strong>

                      <span>
                        {flight.availableSeats} seats left
                      </span>
                    </div>

                    <button
                      className={`book-button ${
                        (returnSelectionMode
                          ? selectedReturnFlight?._id === flight._id
                          : selectedFlight?._id === flight._id)
                          ? "book-button-selected"
                          : ""
                      }`}
                      type="button"
                      aria-pressed={
                        (returnSelectionMode
                          ? selectedReturnFlight?._id === flight._id
                          : selectedFlight?._id === flight._id)
                      }
                      onClick={() => handleSelectFlight(flight)}
                    >
                      {(returnSelectionMode
                        ? selectedReturnFlight?._id === flight._id
                        : selectedFlight?._id === flight._id)
                        ? "Selected"
                        : tripType === "round-trip" && returnSelectionMode
                          ? "Select return"
                          : "Select flight"}

                      <ArrowRight size={16} />
                    </button>
                  </article>
                ))}
              </div>
            )}
        </section>

        {/* BENEFITS SECTION */}

        <section
          className="benefits-section"
          id="why-sars"
        >
          <div className="benefit-heading">
            <span className="section-kicker">
              THE SARS EXPERIENCE
            </span>

            <h2>A better way to take off.</h2>

            <p>
              Thoughtful travel experiences, from search to arrival.
            </p>
          </div>

          <div className="benefit-grid">
            <article className="benefit-card">
              <span className="benefit-icon purple">
                <Search size={22} />
              </span>

              <h3>Simple booking</h3>

              <p>
                Find your preferred route and book your journey with ease.
              </p>
            </article>

            <article className="benefit-card">
              <span className="benefit-icon green">
                <ShieldCheck size={22} />
              </span>

              <h3>Secure experience</h3>

              <p>
                Your account and booking information are handled securely.
              </p>
            </article>

            <article className="benefit-card">
              <span className="benefit-icon peach">
                <Luggage size={22} />
              </span>

              <h3>Travel confidently</h3>

              <p>
                Keep your flight and booking details organized in one place.
              </p>
            </article>
          </div>
        </section>
      </main>

      {/* FOOTER */}

      <footer className="footer">
        <a className="brand footer-brand" href="#home">
          <img
            src="/images/LOGO.jpg"
            alt="Shaina Airline Reservation System Logo"
            className="footer-logo-image"
          />
        </a>

        <p>
          © 2026 Shaina Airline Reservation System.
          All rights reserved.
        </p>

        <span className="footer-note">
          Made for your journey <span>✦</span>
        </span>
      </footer>
    </div>
  );
}

export default App;
