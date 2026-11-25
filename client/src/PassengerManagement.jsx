import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
  Users,
  Search,
  RefreshCw,
  Eye,
  X,
  Mail,
  CalendarDays,
  Ticket,
  AlertCircle,
  Plane,
  ArrowRight,
  UserRound,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(date);
};

const formatCurrency = (value) => {
  return `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getInitials = (name) => {
  return String(name || "P")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
};

const getStatusClass = (status) => {
  return String(status || "Pending").toLowerCase();
};

export default function PassengerManagement({ token }) {
  const [passengers, setPassengers] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedPassenger, setSelectedPassenger] = useState(null);
  const [passengerBookings, setPassengerBookings] = useState([]);

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const adminApi = useMemo(() => {
    return axios.create({
      baseURL: API_URL,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }, [token]);

  // LOAD ALL PASSENGERS
  const loadPassengers = useCallback(async () => {
    if (!token) {
      setError("Admin authentication token is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await adminApi.get("/admin/passengers");

      setPassengers(response.data.passengers || []);
    } catch (requestError) {
      console.error("Load passengers error:", requestError);

      setError(
        requestError.response?.data?.message ||
          "Unable to load passenger accounts. Please check your server connection."
      );
    } finally {
      setLoading(false);
    }
  }, [adminApi, token]);

  useEffect(() => {
    loadPassengers();
  }, [loadPassengers]);

  // SEARCH AND FILTER
  const filteredPassengers = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return passengers.filter((passenger) => {
      const matchesSearch =
        !keyword ||
        String(passenger.fullName || "")
          .toLowerCase()
          .includes(keyword) ||
        String(passenger.email || "")
          .toLowerCase()
          .includes(keyword);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" &&
          passenger.isActive !== false) ||
        (statusFilter === "inactive" &&
          passenger.isActive === false);

      return matchesSearch && matchesStatus;
    });
  }, [passengers, search, statusFilter]);

  // PASSENGER COUNTS
  const activeCount = passengers.filter(
    (passenger) => passenger.isActive !== false
  ).length;

  const inactiveCount = passengers.filter(
    (passenger) => passenger.isActive === false
  ).length;

  // OPEN PASSENGER DETAILS
  const openPassengerDetails = async (passenger) => {
    setSelectedPassenger(passenger);
    setPassengerBookings([]);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      // IMPORTANT:
      // This matches the actual route in your adminRoutes.js:
      // GET /api/admin/passengers/:id

      const response = await adminApi.get(
        `/admin/passengers/${passenger._id}`
      );

      setSelectedPassenger(
        response.data.passenger || passenger
      );

      setPassengerBookings(response.data.bookings || []);
    } catch (requestError) {
      console.error("Passenger details error:", requestError);

      setDetailsError(
        requestError.response?.data?.message ||
          "Unable to load passenger details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const closePassengerDetails = () => {
    setSelectedPassenger(null);
    setPassengerBookings([]);
    setDetailsError("");
  };

  return (
    <section className="pm-page">
      {/* PAGE HEADER */}
      <div className="pm-overview-header">
        <div>
          <span className="admin-eyebrow">
            ACCOUNT MANAGEMENT
          </span>

          <h2>Registered Passengers</h2>

          <p>
            View passenger accounts and their reservation
            history.
          </p>
        </div>

        <button
          type="button"
          className="admin-refresh"
          onClick={loadPassengers}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "spinning" : ""}
          />
          Refresh
        </button>
      </div>

      {/* SUMMARY CARDS */}
      <div className="pm-summary-grid">
        <article className="pm-summary-card">
          <div className="pm-summary-icon purple">
            <Users size={20} />
          </div>

          <div>
            <span>Total Passengers</span>
            <strong>{passengers.length}</strong>
          </div>
        </article>

        <article className="pm-summary-card">
          <div className="pm-summary-icon green">
            <UserRound size={20} />
          </div>

          <div>
            <span>Active Accounts</span>
            <strong>{activeCount}</strong>
          </div>
        </article>

        <article className="pm-summary-card">
          <div className="pm-summary-icon orange">
            <AlertCircle size={20} />
          </div>

          <div>
            <span>Inactive Accounts</span>
            <strong>{inactiveCount}</strong>
          </div>
        </article>
      </div>

      {/* PASSENGER TABLE */}
      <section className="admin-panel pm-main-panel">
        <div className="pm-toolbar">
          <div>
            <span className="admin-eyebrow">
              PASSENGER DIRECTORY
            </span>

            <h3>
              All Passengers
              <span className="admin-total-pill">
                {filteredPassengers.length}
              </span>
            </h3>

            <p>
              Registered passenger accounts in your system.
            </p>
          </div>

          <label className="pm-search">
            <Search size={17} />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search name or email..."
            />
          </label>
        </div>

        {/* FILTERS */}
        <div className="pm-filter-row">
          <div className="pm-filter-buttons">
            <button
              type="button"
              className={
                statusFilter === "all" ? "selected" : ""
              }
              onClick={() => setStatusFilter("all")}
            >
              All
            </button>

            <button
              type="button"
              className={
                statusFilter === "active" ? "selected" : ""
              }
              onClick={() => setStatusFilter("active")}
            >
              Active
            </button>

            <button
              type="button"
              className={
                statusFilter === "inactive" ? "selected" : ""
              }
              onClick={() => setStatusFilter("inactive")}
            >
              Inactive
            </button>
          </div>

          <span className="pm-showing">
            Showing {filteredPassengers.length} passenger(s)
          </span>
        </div>

        {/* ERROR */}
        {error && (
          <div className="pm-error">
            <AlertCircle size={17} />
            <span>{error}</span>

            <button type="button" onClick={loadPassengers}>
              Retry
            </button>
          </div>
        )}

        {/* LOADING */}
        {loading ? (
          <div className="pm-message">
            <RefreshCw size={20} className="spinning" />
            Loading passenger records...
          </div>
        ) : filteredPassengers.length === 0 ? (
          <div className="pm-message">
            <Users size={27} />

            <strong>No passengers found</strong>

            <span>
              {search
                ? "Try another name or email address."
                : "There are currently no passenger accounts to display."}
            </span>
          </div>
        ) : (
          <div className="pm-table-wrapper">
            <table className="pm-table">
              <thead>
                <tr>
                  <th>PASSENGER</th>
                  <th>EMAIL ADDRESS</th>
                  <th>REGISTERED DATE</th>
                  <th>BOOKINGS</th>
                  <th>ACCOUNT STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {filteredPassengers.map((passenger) => (
                  <tr key={passenger._id}>
                    <td>
                      <div className="pm-passenger-cell">
                        <div className="pm-avatar">
                          {getInitials(passenger.fullName)}
                        </div>

                        <strong>
                          {passenger.fullName || "Unnamed passenger"}
                        </strong>
                      </div>
                    </td>

                    <td>
                      <span className="pm-email">
                        <Mail size={13} />
                        {passenger.email || "—"}
                      </span>
                    </td>

                    <td>
                      {formatDate(passenger.createdAt)}
                    </td>

                    <td>
                      <span className="pm-booking-count">
                        <Ticket size={14} />
                        {passenger.totalBookings ?? 0}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`pm-account-badge ${
                          passenger.isActive === false
                            ? "inactive"
                            : "active"
                        }`}
                      >
                        {passenger.isActive === false
                          ? "Inactive"
                          : "Active"}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="pm-view-button"
                        onClick={() =>
                          openPassengerDetails(passenger)
                        }
                      >
                        <Eye size={15} />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* PASSENGER DETAILS MODAL */}
      {selectedPassenger && (
        <div
          className="pm-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePassengerDetails();
            }
          }}
        >
          <section
            className="pm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pm-modal-title"
          >
            <header className="pm-modal-header">
              <div>
                <span className="admin-eyebrow">
                  PASSENGER INFORMATION
                </span>

                <h2 id="pm-modal-title">
                  Passenger Details
                </h2>
              </div>

              <button
                type="button"
                className="pm-close-button"
                onClick={closePassengerDetails}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </header>

            {/* PROFILE */}
            <div className="pm-profile">
              <div className="pm-avatar pm-profile-avatar">
                {getInitials(selectedPassenger.fullName)}
              </div>

              <div className="pm-profile-info">
                <h3>
                  {selectedPassenger.fullName ||
                    "Unnamed passenger"}
                </h3>

                <span>
                  <Mail size={14} />
                  {selectedPassenger.email || "—"}
                </span>
              </div>

              <span
                className={`pm-account-badge ${
                  selectedPassenger.isActive === false
                    ? "inactive"
                    : "active"
                }`}
              >
                {selectedPassenger.isActive === false
                  ? "Inactive"
                  : "Active"}
              </span>
            </div>

            {/* INFORMATION */}
            <div className="pm-info-grid">
              <div className="pm-info-item">
                <span>ACCOUNT TYPE</span>
                <strong>Passenger</strong>
              </div>

              <div className="pm-info-item">
                <span>REGISTERED DATE</span>

                <strong>
                  <CalendarDays size={14} />
                  {formatDate(selectedPassenger.createdAt)}
                </strong>
              </div>

              <div className="pm-info-item">
                <span>TOTAL BOOKINGS</span>

                <strong>
                  <Ticket size={14} />
                  {passengerBookings.length}
                </strong>
              </div>
            </div>

            {/* BOOKING HISTORY */}
            <div className="pm-history-heading">
              <div>
                <h3>Booking History</h3>
                <p>
                  Reservations associated with this passenger.
                </p>
              </div>

              <span className="admin-total-pill">
                {passengerBookings.length} records
              </span>
            </div>

            {detailsLoading ? (
              <div className="pm-modal-message">
                <RefreshCw
                  size={18}
                  className="spinning"
                />
                Loading passenger details...
              </div>
            ) : detailsError ? (
              <div className="pm-error">
                <AlertCircle size={16} />
                {detailsError}
              </div>
            ) : passengerBookings.length === 0 ? (
              <div className="pm-modal-message">
                <Ticket size={23} />
                <strong>No booking history</strong>
                <span>
                  This passenger has not made any bookings yet.
                </span>
              </div>
            ) : (
              <div className="pm-history-list">
                {passengerBookings.map((booking) => {
                  const flight = booking.flight || {};
                  const returnFlight =
                    booking.returnFlight || null;

                  return (
                    <article
                      className="pm-history-card"
                      key={booking._id}
                    >
                      <div className="pm-history-top">
                        <div>
                          <span>BOOKING REFERENCE</span>
                          <strong>
                            {booking.bookingReference || "—"}
                          </strong>
                        </div>

                        <span
                          className={`pm-booking-status ${getStatusClass(
                            booking.bookingStatus
                          )}`}
                        >
                          {booking.bookingStatus || "Unknown"}
                        </span>
                      </div>

                      <div className="pm-route">
                        <div>
                          <small>FROM</small>
                          <strong>
                            {flight.originCode ||
                              flight.origin ||
                              "—"}
                          </strong>
                        </div>

                        <ArrowRight size={18} />

                        <div>
                          <small>TO</small>
                          <strong>
                            {flight.destinationCode ||
                              flight.destination ||
                              "—"}
                          </strong>
                        </div>

                        <Plane size={19} />
                      </div>

                      {returnFlight && (
                        <div className="pm-return-info">
                          <span>Return flight:</span>

                          <strong>
                            {returnFlight.originCode ||
                              returnFlight.origin ||
                              "—"}
                            {" → "}
                            {returnFlight.destinationCode ||
                              returnFlight.destination ||
                              "—"}
                          </strong>
                        </div>
                      )}

                      <div className="pm-history-bottom">
                        <span>
                          {formatDate(booking.createdAt)}
                        </span>

                        <span>
                          {booking.passengerCount || 0} passenger(s)
                        </span>

                        <strong>
                          {formatCurrency(booking.totalAmount)}
                        </strong>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <footer className="pm-modal-footer">
              <span>
                <AlertCircle size={14} />
                Passenger information is read-only.
              </span>

              <button
                type="button"
                onClick={closePassengerDetails}
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
