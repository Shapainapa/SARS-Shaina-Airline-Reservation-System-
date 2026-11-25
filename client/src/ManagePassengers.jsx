import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Search,
  Users,
  Eye,
  X,
  RefreshCw,
  CalendarDays,
  Mail,
  Ticket,
  UserRound,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  });
};

export default function ManagePassengers({ token }) {
  const [passengers, setPassengers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedPassenger, setSelectedPassenger] =
    useState(null);

  const [bookingHistory, setBookingHistory] =
    useState([]);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const api = axios.create({
    baseURL: API_URL,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // LOAD PASSENGERS
  const loadPassengers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/passengers", {
        params: {
          search,
          status,
          sort,
        },
      });

      setPassengers(response.data.passengers || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load passenger records."
      );
    } finally {
      setLoading(false);
    }
  }, [token, search, status, sort]);

  useEffect(() => {
    loadPassengers();
  }, [loadPassengers]);

  // VIEW PASSENGER DETAILS
  const viewPassenger = async (id) => {
    try {
      setDetailsLoading(true);
      setSelectedPassenger(null);
      setBookingHistory([]);

      const response = await api.get(
        `/admin/passengers/${id}`
      );

      setSelectedPassenger(response.data.passenger);
      setBookingHistory(response.data.bookings || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load passenger details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <section className="passenger-management">

      {/* SUMMARY */}
      <div className="passenger-summary">
        <div className="passenger-summary-icon">
          <Users size={23} />
        </div>

        <div>
          <span>Total passengers found</span>
          <strong>{passengers.length}</strong>
        </div>
      </div>

      {/* FILTERS */}
      <div className="passenger-toolbar">

        <div className="passenger-search">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All accounts</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>

        <button
          className="passenger-refresh"
          onClick={loadPassengers}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div className="passenger-error">
          {error}
        </div>
      )}

      {/* PASSENGER TABLE */}
      <div className="passenger-table-card">

        <div className="passenger-table-heading">
          <div>
            <h2>Registered Passengers</h2>
            <p>View and monitor passenger accounts.</p>
          </div>
        </div>

        <div className="passenger-table-scroll">
          <table className="passenger-table">
            <thead>
              <tr>
                <th>Passenger</th>
                <th>Email Address</th>
                <th>Registration Date</th>
                <th>Total Bookings</th>
                <th>Account Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="passenger-empty">
                    Loading passengers...
                  </td>
                </tr>
              ) : passengers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="passenger-empty">
                    No passenger records found.
                  </td>
                </tr>
              ) : (
                passengers.map((passenger) => (
                  <tr key={passenger._id}>
                    <td>
                      <div className="passenger-name-cell">
                        <span className="passenger-avatar">
                          {passenger.fullName
                            ?.charAt(0)
                            .toUpperCase()}
                        </span>

                        <strong>
                          {passenger.fullName}
                        </strong>
                      </div>
                    </td>

                    <td>{passenger.email}</td>

                    <td>
                      {formatDate(passenger.createdAt)}
                    </td>

                    <td>
                      {passenger.totalBookings || 0}
                    </td>

                    <td>
                      <span
                        className={`passenger-status ${
                          passenger.isActive
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {passenger.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </td>

                    <td>
                      <button
                        className="passenger-view-btn"
                        onClick={() =>
                          viewPassenger(passenger._id)
                        }
                      >
                        <Eye size={15} />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PASSENGER DETAILS MODAL */}
      {(selectedPassenger || detailsLoading) && (
        <div
          className="passenger-modal-backdrop"
          onClick={() => setSelectedPassenger(null)}
        >
          <div
            className="passenger-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="passenger-modal-header">
              <div>
                <span>PASSENGER INFORMATION</span>
                <h2>Passenger Details</h2>
              </div>

              <button
                onClick={() => setSelectedPassenger(null)}
              >
                <X size={20} />
              </button>
            </div>

            {detailsLoading ? (
              <p>Loading passenger information...</p>
            ) : (
              <>
                <div className="passenger-profile-details">
                  <div className="passenger-large-avatar">
                    {selectedPassenger.fullName
                      ?.charAt(0)
                      .toUpperCase()}
                  </div>

                  <div>
                    <h3>{selectedPassenger.fullName}</h3>

                    <span
                      className={`passenger-status ${
                        selectedPassenger.isActive
                          ? "active"
                          : "inactive"
                      }`}
                    >
                      {selectedPassenger.isActive
                        ? "Active Account"
                        : "Inactive Account"}
                    </span>
                  </div>
                </div>

                <div className="passenger-info-grid">
                  <div>
                    <Mail size={17} />
                    <span>
                      Email Address
                      <strong>
                        {selectedPassenger.email}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <CalendarDays size={17} />
                    <span>
                      Registered
                      <strong>
                        {formatDate(
                          selectedPassenger.createdAt
                        )}
                      </strong>
                    </span>
                  </div>

                  <div>
                    <UserRound size={17} />
                    <span>
                      Account Role
                      <strong>Passenger</strong>
                    </span>
                  </div>
                </div>

                {/* BOOKING HISTORY */}
                <div className="passenger-history">
                  <h3>
                    <Ticket size={18} />
                    Booking History
                  </h3>

                  {bookingHistory.length === 0 ? (
                    <p className="passenger-empty">
                      No booking history available.
                    </p>
                  ) : (
                    bookingHistory.map((booking) => (
                      <div
                        className="passenger-booking-item"
                        key={booking._id}
                      >
                        <div>
                          <strong>
                            {booking.bookingReference}
                          </strong>

                          <small>
                            {booking.flight?.flightNumber || "—"}
                            {" · "}
                            {booking.flight?.originCode || "—"}
                            {" → "}
                            {booking.flight?.destinationCode || "—"}
                          </small>

                          <small>
                            {formatDate(booking.createdAt)}
                          </small>
                        </div>

                        <div className="passenger-booking-right">
                          <strong>
                            {money(booking.totalAmount)}
                          </strong>

                          <span
                            className={`admin-status-badge ${String(
                              booking.bookingStatus || "pending"
                            ).toLowerCase()}`}
                          >
                            {booking.bookingStatus}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
