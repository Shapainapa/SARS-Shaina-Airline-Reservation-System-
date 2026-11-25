import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Search,
  RefreshCw,
  Eye,
  X,
  Plane,
  CalendarDays,
  Users,
  CreditCard,
  Ban,
  CheckCircle2,
  Clock3,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateLabel = (value) => {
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

const dateTimeLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(date);
};

const statusClass = (status) =>
  String(status || "Pending").toLowerCase();

export default function BookingManagement({ token }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const api = useMemo(
    () =>
      axios.create({
        baseURL: API_URL,
        headers: { Authorization: `Bearer ${token}` },
      }),
    [token]
  );

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/admin/bookings");
      setBookings(response.data.bookings || []);
    } catch (err) {
      console.error("Load admin bookings error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load booking records."
      );
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void Promise.resolve().then(loadBookings);
  }, [loadBookings]);

  const filteredBookings = useMemo(() => {
    const term = search.trim().toLowerCase();

    return bookings.filter((booking) => {
      const matchesStatus =
        statusFilter === "All" ||
        booking.bookingStatus === statusFilter;

      const searchable = [
        booking.bookingReference,
        booking.user?.fullName,
        booking.user?.email,
        booking.flight?.flightNumber,
        booking.flight?.origin,
        booking.flight?.destination,
        booking.flight?.originCode,
        booking.flight?.destinationCode,
        booking.bookingStatus,
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!term || searchable.includes(term));
    });
  }, [bookings, search, statusFilter]);

  const openDetails = async (bookingId) => {
    setDetailsLoading(true);
    setError("");

    try {
      const response = await api.get(`/admin/bookings/${bookingId}`);
      setSelectedBooking({
        ...response.data.booking,
        payments: response.data.payments || [],
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load booking details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const cancelBooking = async (booking) => {
    const confirmed = window.confirm(
      `Cancel booking ${booking.bookingReference || ""}?\n\n` +
        "Reserved seats will be released. Any successful demo payment will be marked as Refunded in the system."
    );

    if (!confirmed) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.patch(
        `/admin/bookings/${booking._id}/cancel`
      );

      setSuccess(
        response.data.message || "Booking cancelled successfully."
      );
      setSelectedBooking(null);
      await loadBookings();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to cancel this booking."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const counts = {
    total: bookings.length,
    pending: bookings.filter((b) => b.bookingStatus === "Pending").length,
    confirmed: bookings.filter((b) => b.bookingStatus === "Confirmed").length,
    cancelled: bookings.filter((b) => b.bookingStatus === "Cancelled").length,
  };

  const renderFlight = (flight, label) => {
    if (!flight) return null;

    return (
      <div className="bm-flight-card" key={`${label}-${flight._id || flight.flightNumber}`}>
        <div className="bm-flight-card-top">
          <span>{label}</span>
          <strong>{flight.flightNumber || "—"}</strong>
        </div>
        <div className="bm-route">
          <div>
            <strong>{flight.originCode || "—"}</strong>
            <span>{flight.origin || "Origin"}</span>
          </div>
          <Plane size={18} />
          <div>
            <strong>{flight.destinationCode || "—"}</strong>
            <span>{flight.destination || "Destination"}</span>
          </div>
        </div>
        <div className="bm-flight-meta">
          <span><CalendarDays size={14} /> {dateLabel(flight.departureDate)}</span>
          <span><Clock3 size={14} /> {flight.departureTime || "—"} – {flight.arrivalTime || "—"}</span>
        </div>
      </div>
    );
  };

  return (
    <section className="booking-management">
      <div className="bm-toolbar">
        <div>
          <span className="bm-kicker">RESERVATION OPERATIONS</span>
          <h2>Manage bookings</h2>
          <p>Review passenger reservations, payment records, and booking status.</p>
        </div>
        <button
          type="button"
          className="bm-refresh"
          onClick={loadBookings}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "bm-spinning" : ""} />
          Refresh
        </button>
      </div>

      <div className="bm-summary">
        <div><span>Total bookings</span><strong>{counts.total}</strong></div>
        <div><span>Pending</span><strong>{counts.pending}</strong></div>
        <div><span>Confirmed</span><strong>{counts.confirmed}</strong></div>
        <div><span>Cancelled</span><strong>{counts.cancelled}</strong></div>
      </div>

      {error && <div className="bm-alert error">{error}</div>}
      {success && <div className="bm-alert success">{success}</div>}

      <div className="bm-panel">
        <div className="bm-panel-heading">
          <div>
            <h3>Booking records</h3>
            <span>{filteredBookings.length} result(s)</span>
          </div>

          <div className="bm-filters">
            <label className="bm-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, passenger, flight..."
              />
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter bookings by status"
            >
              <option value="All">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="bm-empty">Loading booking records...</div>
        ) : filteredBookings.length === 0 ? (
          <div className="bm-empty">No bookings match your search.</div>
        ) : (
          <div className="bm-table-wrap">
            <table className="bm-table">
              <thead>
                <tr>
                  <th>Booking reference</th>
                  <th>Passenger</th>
                  <th>Flight</th>
                  <th>Booking date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking._id}>
                    <td><strong className="bm-reference">{booking.bookingReference || "—"}</strong></td>
                    <td>
                      <strong>{booking.user?.fullName || "Unknown passenger"}</strong>
                      <small>{booking.user?.email || "—"}</small>
                    </td>
                    <td>
                      <strong>{booking.flight?.flightNumber || "—"}</strong>
                      <small>
                        {booking.flight?.originCode || "—"} → {booking.flight?.destinationCode || "—"}
                        {booking.returnFlight ? " · Round trip" : " · One way"}
                      </small>
                    </td>
                    <td>{dateLabel(booking.createdAt)}</td>
                    <td><strong>{money(booking.totalAmount)}</strong></td>
                    <td>
                      <span className={`bm-status ${statusClass(booking.bookingStatus)}`}>
                        {booking.bookingStatus || "Pending"}
                      </span>
                    </td>
                    <td>
                      <div className="bm-actions">
                        <button
                          type="button"
                          className="bm-view"
                          onClick={() => openDetails(booking._id)}
                          title="View booking details"
                        >
                          <Eye size={15} /> View
                        </button>
                        {booking.bookingStatus !== "Cancelled" && (
                          <button
                            type="button"
                            className="bm-cancel"
                            onClick={() => cancelBooking(booking)}
                            disabled={actionLoading}
                            title="Cancel booking"
                          >
                            <Ban size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailsLoading && (
        <div className="bm-modal-backdrop">
          <div className="bm-modal bm-loading-modal">Loading booking details...</div>
        </div>
      )}

      {selectedBooking && (
        <div className="bm-modal-backdrop" onMouseDown={() => setSelectedBooking(null)}>
          <section
            className="bm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bm-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="bm-modal-heading">
              <div>
                <span className="bm-kicker">BOOKING DETAILS</span>
                <h2 id="bm-modal-title">{selectedBooking.bookingReference || "Reservation"}</h2>
                <span className={`bm-status ${statusClass(selectedBooking.bookingStatus)}`}>
                  {selectedBooking.bookingStatus}
                </span>
              </div>
              <button
                type="button"
                className="bm-close"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="bm-detail-grid">
              <div className="bm-detail-card">
                <span className="bm-detail-label"><Users size={15} /> BOOKING CONTACT</span>
                <strong>{selectedBooking.user?.fullName || "Unknown passenger"}</strong>
                <small>{selectedBooking.user?.email || "—"}</small>
                <small>{selectedBooking.passengerCount || selectedBooking.passengers?.length || 0} passenger(s)</small>
              </div>
              <div className="bm-detail-card">
                <span className="bm-detail-label"><CalendarDays size={15} /> BOOKING INFORMATION</span>
                <strong>{selectedBooking.tripType === "round-trip" ? "Round trip" : "One way"}</strong>
                <small>Created: {dateTimeLabel(selectedBooking.createdAt)}</small>
                <small>Total: {money(selectedBooking.totalAmount)}</small>
              </div>
            </div>

            <div className="bm-detail-section">
              <h3>Flight itinerary</h3>
              {renderFlight(selectedBooking.flight, "OUTBOUND FLIGHT")}
              {selectedBooking.returnFlight &&
                renderFlight(selectedBooking.returnFlight, "RETURN FLIGHT")}
            </div>

            <div className="bm-detail-section">
              <h3>Passenger list</h3>
              {selectedBooking.passengers?.length ? (
                <div className="bm-passenger-list">
                  {selectedBooking.passengers.map((passenger, index) => (
                    <div key={`${passenger.fullName}-${index}`}>
                      <span>{index + 1}. {passenger.fullName}</span>
                      <strong>{passenger.age} years old</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="bm-muted">No passenger details available.</p>
              )}
            </div>

            <div className="bm-detail-section">
              <h3><CreditCard size={16} /> Payment records</h3>
              {selectedBooking.payments?.length ? (
                <div className="bm-payment-list">
                  {selectedBooking.payments.map((payment) => (
                    <div key={payment._id}>
                      <div>
                        <strong>{payment.paymentMethod}</strong>
                        <small>{payment.transactionReference || "No transaction reference"}</small>
                        <small>{dateTimeLabel(payment.paymentDate || payment.createdAt)}</small>
                      </div>
                      <div className="bm-payment-right">
                        <strong>{money(payment.amount)}</strong>
                        <span className={`bm-payment-status ${statusClass(payment.paymentStatus)}`}>
                          {payment.paymentStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="bm-muted">No payment record found for this booking.</p>
              )}
            </div>

            <div className="bm-modal-footer">
              <span className="bm-modal-total">Total: {money(selectedBooking.totalAmount)}</span>
              {selectedBooking.bookingStatus !== "Cancelled" ? (
                <button
                  type="button"
                  className="bm-cancel-large"
                  onClick={() => cancelBooking(selectedBooking)}
                  disabled={actionLoading}
                >
                  <Ban size={16} />
                  {actionLoading ? "Cancelling..." : "Cancel booking"}
                </button>
              ) : (
                <span className="bm-cancelled-note">
                  <CheckCircle2 size={16} /> This booking is cancelled
                </span>
              )}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
