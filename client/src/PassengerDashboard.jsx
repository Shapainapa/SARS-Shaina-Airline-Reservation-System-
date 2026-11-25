import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plane,
  Ticket,
  Users,
  Wallet,
  XCircle,
  CreditCard,
  UserRound,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import ProfileSettings from "./ProfileSettings";
import "./PassengerDashboard.css";

// ==========================================
// FORMAT CURRENCY
// ==========================================
function formatCurrency(amount) {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ==========================================
// FORMAT DATE
// ==========================================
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

// ==========================================
// GET MANILA DATE KEY
// ==========================================
function getManilaDateKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

// ==========================================
// FORMAT TIME
// ==========================================
function formatTime(time) {
  if (!time) return "Time not available";

  const parts = String(time).split(":");
  const hour = Number(parts[0]);
  const minute = parts[1] || "00";

  if (!Number.isFinite(hour)) return time;

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minute} ${period}`;
}

// ==========================================
// PASSENGER DASHBOARD
// ==========================================
function PassengerDashboard({
  user,
  bookings = [],
  payments = [],
  bookingRequests = [],
  onPayRescheduleFee,
  onRefreshPassengerRecords,
  availableFlights = [],
  flightsLoading = false,
  flightsError = "",
  formError,
  formSuccess,
  cancellingBookingId,
  onCancelBooking,
  onLogout,
  onFindFlights,
  onPayBooking,
  onBookingRequest,
  token,
  onUserUpdated,
}) {
  const [activeSection, setActiveSection] = useState("dashboard");

  const [requestDialog, setRequestDialog] = useState(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestedFlight, setRequestedFlight] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  const [reschedulePaymentMethod, setReschedulePaymentMethod] =
    useState("Demo Card");

  const [rescheduleFlights, setRescheduleFlights] = useState([]);
  const [rescheduleFlightsLoading, setRescheduleFlightsLoading] =
    useState(false);
  const [rescheduleFlightsError, setRescheduleFlightsError] =
    useState("");

  // ==========================================
  // REFRESH PASSENGER RECORDS
  // ==========================================
  useEffect(() => {
    if (!token || !onRefreshPassengerRecords) return undefined;

    onRefreshPassengerRecords().catch((error) =>
      console.error(
        "Unable to refresh passenger records:",
        error
      )
    );

    const intervalId = window.setInterval(() => {
      onRefreshPassengerRecords().catch((error) =>
        console.error(
          "Unable to refresh passenger notifications:",
          error
        )
      );
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [token, onRefreshPassengerRecords]);

  // ==========================================
  // OPEN RESCHEDULE DIALOG
  // ==========================================
  const openRescheduleDialog = async (booking) => {
    setRequestDialog({
      booking,
      requestType: "Rescheduling",
    });

    setRequestReason("");
    setRequestedFlight("");
    setRescheduleFlights([]);
    setRescheduleFlightsError("");
    setRescheduleFlightsLoading(true);

    try {
      const apiUrl =
        import.meta.env.VITE_API_URL ||
        "http://localhost:5000/api";

      const response = await axios.get(
        `${apiUrl}/booking-requests/${booking._id}/available-flights`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setRescheduleFlights(response.data.flights || []);
    } catch (error) {
      setRescheduleFlightsError(
        error.response?.data?.message ||
          "Unable to load replacement flights. Please try again."
      );
    } finally {
      setRescheduleFlightsLoading(false);
    }
  };

  // ==========================================
  // BOOKING COUNTS
  // ==========================================
  const confirmedCount = bookings.filter(
    (booking) => booking.bookingStatus === "Confirmed"
  ).length;

  const pendingCount = bookings.filter(
    (booking) => booking.bookingStatus === "Pending"
  ).length;

  // ==========================================
  // RANDOM UPCOMING AVAILABLE FLIGHTS
  // Uses real flights received from the backend.
  // ==========================================
  const upcomingFlights = useMemo(() => {
    const today = getManilaDateKey(new Date());

    const eligibleFlights = availableFlights.filter((flight) => {
      if (!flight.departureDate) return false;

      const departureDate = new Date(flight.departureDate);

      if (Number.isNaN(departureDate.getTime())) {
        return false;
      }

      const departureDay = getManilaDateKey(departureDate);

      return (
        String(flight.status || "").trim().toLowerCase() ===
          "scheduled" &&
        Number(flight.availableSeats) > 0 &&
        departureDay >= today
      );
    });

    // Randomize eligible database records.
    const shuffledFlights = [...eligibleFlights];

    for (let i = shuffledFlights.length - 1; i > 0; i--) {
      const randomIndex = Math.floor(
        Math.random() * (i + 1)
      );

      [
        shuffledFlights[i],
        shuffledFlights[randomIndex],
      ] = [
        shuffledFlights[randomIndex],
        shuffledFlights[i],
      ];
    }

    return shuffledFlights.slice(0, 6);
  }, [availableFlights]);

  // ==========================================
  // PROFILE SECTION
  // ==========================================
  if (activeSection === "profile") {
    return (
      <div className="passenger-page">
        <header className="simple-header passenger-dashboard-header">
          <div className="dashboard-brand">
            <span className="passenger-dashboard-brand-icon">
              <UserRound size={20} />
            </span>

            <strong>Passenger Dashboard</strong>
          </div>

          <button
            className="text-button"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={16} /> Sign out
          </button>
        </header>

        <ProfileSettings
          token={token}
          user={user}
          onUserUpdated={onUserUpdated}
          onBack={() => setActiveSection("dashboard")}
        />
      </div>
    );
  }

  // ==========================================
  // MAIN DASHBOARD
  // ==========================================
  return (
    <div className="passenger-page">
      {/* HEADER */}
      <header className="simple-header passenger-dashboard-header">
        <div className="dashboard-brand">
          <span className="passenger-dashboard-brand-icon">
            <LayoutDashboard size={20} />
          </span>

          <strong>Passenger Dashboard</strong>
        </div>

        <div className="passenger-header-actions">
          <button
            className="passenger-profile-nav"
            type="button"
            onClick={() => setActiveSection("profile")}
          >
            {user?.profilePicture ? (
              <img src={user.profilePicture} alt="" />
            ) : (
              <UserRound size={17} />
            )}

            <span>My profile</span>
          </button>

          <button
            className="text-button"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </header>

      <main className="passenger-content">
        {/* WELCOME SECTION */}
        <section className="passenger-welcome-card">
          <span className="section-kicker">
            YOUR SARS ACCOUNT
          </span>

          <h1>
            Welcome
            {user?.fullName ? `, ${user.fullName}` : " back"}!
          </h1>

          <p>
            Manage your reservations and discover your next destination.
          </p>
        </section>

        {/* FORM ALERTS */}
        {formError && (
          <div className="form-alert error" role="alert">
            {formError}
          </div>
        )}

        {formSuccess && (
          <div className="form-alert success" role="status">
            {formSuccess}
          </div>
        )}

        {/* ======================================
            DASHBOARD SUMMARY
        ====================================== */}
        <section className="dashboard-summary passenger-dashboard-stats">
          <article className="dashboard-stat">
            <span className="stat-icon">
              <Ticket size={21} />
            </span>

            <div>
              <strong>{bookings.length}</strong>
              <small>Total bookings</small>
            </div>
          </article>

          <article className="dashboard-stat">
            <span className="stat-icon green">
              <Plane size={21} />
            </span>

            <div>
              <strong>{confirmedCount}</strong>
              <small>Confirmed bookings</small>
            </div>
          </article>

          <article className="dashboard-stat">
            <span className="stat-icon lavender">
              <CalendarDays size={21} />
            </span>

            <div>
              <strong>{pendingCount}</strong>
              <small>Pending bookings</small>
            </div>
          </article>
        </section>

        {/* ======================================
            NOTIFICATIONS AND RECENT TRANSACTIONS
        ====================================== */}
        <section className="passenger-records-grid">
          {/* ACCOUNT NOTIFICATIONS */}
          <article className="passenger-record-panel">
            <div className="passenger-record-heading">
              <div>
                <span className="section-kicker">
                  ACCOUNT UPDATES
                </span>

                <h2>Notifications</h2>
              </div>

              <span className="passenger-record-count">
                {
                  bookingRequests.filter(
                    (request) =>
                      request.requestStatus !== "Pending"
                  ).length
                }
              </span>
            </div>

            {bookingRequests.length === 0 ? (
              <p className="passenger-record-empty">
                No booking request updates yet. Any approval,
                rejection, or payment request will appear here.
              </p>
            ) : (
              bookingRequests.map((request) => {
                const isFeeDue =
                  request.requestType === "Rescheduling" &&
                  request.requestStatus === "Approved" &&
                  request.paymentStatus === "Pending";

                const title =
                  request.requestType === "Cancellation"
                    ? `Cancellation ${String(
                        request.requestStatus || "Pending"
                      ).toLowerCase()}`
                    : isFeeDue
                      ? "Additional payment required"
                      : `Rescheduling ${String(
                          request.requestStatus || "Pending"
                        ).toLowerCase()}`;

                const description = isFeeDue
                  ? `Your new flight has been approved. Please pay ${formatCurrency(
                      request.paymentAmount
                    )} before your booking is updated.`
                  : request.requestStatus === "Approved"
                    ? request.requestType === "Cancellation"
                      ? "Your cancellation request was approved."
                      : "Your rescheduling request was approved and your booking was updated."
                    : request.requestStatus === "Rejected"
                      ? request.adminNote ||
                        "Your request was not approved. Your original booking remains unchanged."
                      : "Your request is waiting for administrator review.";

                return (
                  <div
                    className={`passenger-notification ${
                      isFeeDue ? "fee-due" : ""
                    }`}
                    key={request._id}
                  >
                    <span className="passenger-notification-icon">
                      <ShieldCheck size={17} />
                    </span>

                    <div className="passenger-notification-copy">
                      <strong>{title}</strong>

                      <p>{description}</p>

                      <small>
                        {formatDate(
                          request.updatedAt || request.createdAt
                        )}
                      </small>

                      {isFeeDue && (
                        <div className="passenger-fee-payment-actions">
                          <select
                            aria-label="Payment method"
                            value={reschedulePaymentMethod}
                            onChange={(event) =>
                              setReschedulePaymentMethod(
                                event.target.value
                              )
                            }
                          >
                            <option>Demo Card</option>
                            <option>Demo E-Wallet</option>
                            <option>Demo Bank Transfer</option>
                          </select>

                          <button
                            type="button"
                            className="passenger-pay-fee-button"
                            onClick={() =>
                              onPayRescheduleFee?.(
                                request._id,
                                reschedulePaymentMethod
                              )
                            }
                          >
                            Pay {formatCurrency(request.paymentAmount)} now
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      )}

                      {request.requestType === "Rescheduling" &&
                        request.paymentStatus === "Paid" && (
                          <small className="passenger-paid-label">
                            Additional fee paid · New flight confirmed
                          </small>
                        )}
                    </div>

                    <span
                      className={`passenger-request-pill ${String(
                        request.requestStatus || "pending"
                      ).toLowerCase()}`}
                    >
                      {request.requestStatus}
                    </span>
                  </div>
                );
              })
            )}
          </article>

          {/* ======================================
              RECENT TRANSACTIONS
              Includes unavailable booking warnings.
          ====================================== */}
          <article className="passenger-record-panel">
            <div className="passenger-record-heading">
              <div>
                <span className="section-kicker">
                  PAYMENT RECORDS
                </span>

                <h2>Recent transactions</h2>
              </div>

              <span className="passenger-record-count">
                {payments.length}
              </span>
            </div>

            {payments.length === 0 ? (
              <p className="passenger-record-empty">
                Your successful and pending payments will be saved here.
              </p>
            ) : (
              payments.map((payment) => {
                const isRescheduleFee =
                  payment.paymentType === "Reschedule Fee";

                // The backend supplies bookingRecordExists
                // after populating the booking reference.
                const hasBooking =
                  payment.bookingRecordExists === true ||
                  (
                    payment.bookingRecordExists !== false &&
                    Boolean(payment.booking)
                  );

                const transactionTitle = isRescheduleFee
                  ? "Rescheduling fee"
                  : hasBooking
                    ? "Flight booking"
                    : "Booking record unavailable";

                return (
                  <div
                    className="passenger-transaction-row"
                    key={payment._id}
                  >
                    <span className="passenger-transaction-icon">
                      <Wallet size={17} />
                    </span>

                    <div>
                      <strong>{transactionTitle}</strong>

                      <small>
                        {payment.transactionReference ||
                          "Transaction pending"}
                        {" · "}
                        {formatDate(
                          payment.paymentDate || payment.createdAt
                        )}
                      </small>

                      {!hasBooking && !isRescheduleFee && (
                        <small className="passenger-transaction-warning">
                          This payment has no available booking record.
                          Please contact the administrator.
                        </small>
                      )}
                    </div>

                    <div className="passenger-transaction-amount">
                      <strong>
                        {formatCurrency(payment.amount)}
                      </strong>

                      <small>{payment.paymentStatus}</small>
                    </div>
                  </div>
                );
              })
            )}
          </article>
        </section>

        {/* ======================================
            AVAILABLE FLIGHTS
        ====================================== */}
        <section className="passenger-available-section">
          <div className="passenger-available-heading">
            <div>
              <span className="section-kicker">
                EXPLORE YOUR NEXT JOURNEY
              </span>

              <h2>Available Flights</h2>

              <p>
                Browse our upcoming scheduled flights.
                No search required.
              </p>
            </div>

            <button
              className="primary-button"
              type="button"
              onClick={onFindFlights}
            >
              Explore all flights <ArrowRight size={16} />
            </button>
          </div>

          {flightsLoading ? (
            <div className="passenger-flight-message">
              Loading available flights...
            </div>
          ) : flightsError ? (
            <div className="passenger-flight-message error">
              Unable to load available flights: {flightsError}
            </div>
          ) : upcomingFlights.length === 0 ? (
            <div className="passenger-flight-message">
              <Plane size={32} />

              <h3>No upcoming flights available</h3>

              <p>
                Please check again later for available schedules.
              </p>
            </div>
          ) : (
            <>
              <div className="passenger-available-grid">
                {upcomingFlights.map((flight) => (
                  <article
                    className="passenger-available-card"
                    key={flight._id}
                  >
                    <div className="available-card-top">
                      <span className="available-flight-number">
                        {flight.flightNumber}
                      </span>

                      <span className="available-status">
                        <span className="available-status-dot" />
                        Scheduled
                      </span>
                    </div>

                    <div className="available-route">
                      <div>
                        <strong>
                          {flight.originCode || "---"}
                        </strong>

                        <span>
                          {flight.origin || "Origin"}
                        </span>
                      </div>

                      <div className="available-route-icon">
                        <Plane size={20} />
                        <span />
                      </div>

                      <div className="available-destination">
                        <strong>
                          {flight.destinationCode || "---"}
                        </strong>

                        <span>
                          {flight.destination || "Destination"}
                        </span>
                      </div>
                    </div>

                    <div className="available-flight-details">
                      <div>
                        <CalendarDays size={15} />

                        <span>
                          {formatDate(flight.departureDate)}
                        </span>
                      </div>

                      <div>
                        <Clock3 size={15} />

                        <span>
                          {formatTime(flight.departureTime)}
                        </span>
                      </div>

                      <div>
                        <Users size={15} />

                        <span>
                          {flight.availableSeats} seats available
                        </span>
                      </div>
                    </div>

                    <div className="available-card-footer">
                      <div>
                        <small>Starting from</small>

                        <strong>
                          {formatCurrency(flight.price)}
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={onFindFlights}
                      >
                        Book flight <ArrowRight size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <p className="passenger-flight-disclaimer">
                Showing up to 6 upcoming flights. More flights may be
                available through flight search.
              </p>
            </>
          )}
        </section>

        {/* ======================================
            MY BOOKINGS HEADING
        ====================================== */}
        <section className="dashboard-section-heading passenger-bookings-heading">
          <div>
            <span className="section-kicker">
              YOUR TRAVEL RECORD
            </span>

            <h2>My bookings</h2>

            <p>
              Review your flight reservations and booking status.
            </p>
          </div>

          <button
            className="primary-button"
            type="button"
            onClick={onFindFlights}
          >
            Find flights <ArrowRight size={16} />
          </button>
        </section>

        {/* ======================================
            MY BOOKINGS LIST
        ====================================== */}
        {bookings.length === 0 ? (
          <div className="empty-state passenger-empty-state">
            <Plane size={36} />

            <h3>No bookings yet</h3>

            <p>
              Your flight reservations will appear here after you
              book a flight.
            </p>

            <button
              className="primary-button"
              type="button"
              onClick={onFindFlights}
            >
              Explore flights <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <div className="passenger-booking-list">
            {bookings.map((booking) => {
              const isPending =
                booking.bookingStatus === "Pending";

              const isCancelling =
                cancellingBookingId === booking._id;

              const outbound = booking.flight || {};
              const inbound = booking.returnFlight || null;

              return (
                <article
                  className="passenger-booking-card"
                  key={booking._id}
                >
                  {/* BOOKING HEADER */}
                  <div className="booking-card-top">
                    <div className="booking-reference-block">
                      <span className="section-kicker">
                        BOOKING REFERENCE
                      </span>

                      <strong>
                        {booking.bookingReference || "Not available"}
                      </strong>
                    </div>

                    <span
                      className={`booking-status ${
                        (
                          booking.bookingStatus || "pending"
                        ).toLowerCase()
                      }`}
                    >
                      {booking.bookingStatus || "Pending"}
                    </span>
                  </div>

                  {/* FLIGHT ROUTE */}
                  <div className="passenger-booking-route">
                    <div className="route-airport">
                      <small>FROM</small>

                      <strong>
                        {outbound.originCode || "---"}
                      </strong>

                      <span>
                        {outbound.origin || "Origin not available"}
                      </span>
                    </div>

                    <span className="route-plane-icon">
                      <Plane size={19} />
                    </span>

                    <div className="route-airport route-airport-destination">
                      <small>TO</small>

                      <strong>
                        {outbound.destinationCode || "---"}
                      </strong>

                      <span>
                        {outbound.destination ||
                          "Destination not available"}
                      </span>
                    </div>
                  </div>

                  {/* BOOKING DETAILS */}
                  <div className="booking-card-details">
                    <div>
                      <small>Flight number</small>

                      <strong>
                        {outbound.flightNumber || "Not available"}
                      </strong>
                    </div>

                    <div>
                      <small>Departure date</small>

                      <strong>
                        {formatDate(outbound.departureDate)}
                      </strong>
                    </div>

                    <div>
                      <small>Trip type</small>

                      <strong>
                        {booking.tripType === "round-trip"
                          ? "Round trip"
                          : "One way"}
                      </strong>
                    </div>

                    <div>
                      <small>Passengers</small>

                      <strong>
                        <Users size={14} />{" "}
                        {booking.passengerCount ||
                          booking.passengers?.length ||
                          1}
                      </strong>
                    </div>

                    <div>
                      <small>Total amount</small>

                      <strong>
                        <Wallet size={14} />{" "}
                        {formatCurrency(booking.totalAmount)}
                      </strong>
                    </div>
                  </div>

                  {/* RETURN FLIGHT */}
                  {inbound && (
                    <div className="passenger-return-flight">
                      <strong>Return flight</strong>

                      <span>
                        {inbound.origin || "Origin"} →{" "}
                        {inbound.destination || "Destination"}
                      </span>

                      <small>
                        {inbound.flightNumber ||
                          "Flight number unavailable"}
                        {" · "}
                        {formatDate(inbound.departureDate)}
                      </small>
                    </div>
                  )}

                  {/* BOOKING FOOTER */}
                  <div className="passenger-booking-footer">
                    <span className="passenger-booking-note">
                      {isPending
                        ? "This booking is pending. You may cancel it if you no longer need the reservation."
                        : booking.bookingStatus === "Cancelled"
                          ? "This reservation has been cancelled."
                          : "For changes to a confirmed reservation, please contact the airline administrator."}
                    </span>

                    <div className="passenger-booking-actions">
                      {/* PENDING BOOKING ACTIONS */}
                      {isPending && (
                        <>
                          <button
                            className="pay-booking-button"
                            type="button"
                            onClick={() => onPayBooking(booking)}
                          >
                            <CreditCard size={15} /> Pay now
                          </button>

                          <button
                            className="cancel-booking-button"
                            type="button"
                            disabled={isCancelling}
                            onClick={() =>
                              onCancelBooking(booking._id)
                            }
                          >
                            {isCancelling ? (
                              <span className="button-spinner" />
                            ) : (
                              <XCircle size={16} />
                            )}

                            {isCancelling
                              ? "Cancelling..."
                              : "Cancel"}
                          </button>
                        </>
                      )}

                      {/* CONFIRMED BOOKING ACTIONS */}
                      {booking.bookingStatus === "Confirmed" && (
                        <>
                          <button
                            className="request-change-button"
                            type="button"
                            onClick={() =>
                              openRescheduleDialog(booking)
                            }
                          >
                            <RefreshCw size={15} /> Reschedule
                          </button>

                          <button
                            className="cancel-booking-button"
                            type="button"
                            onClick={() => {
                              setRequestDialog({
                                booking,
                                requestType: "Cancellation",
                              });

                              setRequestReason("");
                              setRequestedFlight("");
                            }}
                          >
                            <XCircle size={15} /> Request cancellation
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* ======================================
            BOOKING REQUEST MODAL
        ====================================== */}
        {requestDialog && (
          <div
            className="booking-request-backdrop"
            role="presentation"
            onClick={() =>
              !requestSubmitting && setRequestDialog(null)
            }
          >
            <form
              className="booking-request-modal"
              onSubmit={async (event) => {
                event.preventDefault();

                if (!requestReason.trim()) return;

                if (
                  requestDialog.requestType === "Rescheduling" &&
                  !requestedFlight
                ) {
                  return;
                }

                setRequestSubmitting(true);

                const submitted = await onBookingRequest?.({
                  bookingId: requestDialog.booking._id,
                  requestType: requestDialog.requestType,
                  reason: requestReason.trim(),
                  requestedFlight:
                    requestDialog.requestType === "Rescheduling"
                      ? requestedFlight
                      : null,
                });

                setRequestSubmitting(false);

                if (submitted !== false) {
                  setRequestDialog(null);
                }
              }}
              onClick={(event) => event.stopPropagation()}
            >
              {/* MODAL HEADER */}
              <div className="booking-request-modal-head">
                <div>
                  <span className="section-kicker">
                    BOOKING CHANGE
                  </span>

                  <h3>
                    {requestDialog.requestType === "Rescheduling"
                      ? "Request a new flight"
                      : "Request cancellation"}
                  </h3>
                </div>

                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setRequestDialog(null)}
                >
                  ×
                </button>
              </div>

              <p>
                Your request will be sent to the administrator for
                review. You will see the decision in your booking
                request status.
                {requestDialog.booking.tripType === "round-trip" &&
                  requestDialog.requestType === "Rescheduling" &&
                  " For round trips, this request changes the outbound flight only; your return flight remains unchanged."}
              </p>

              {/* RESCHEDULE FLIGHT OPTIONS */}
              {requestDialog.requestType === "Rescheduling" && (
                <label className="booking-request-field">
                  Choose a new flight

                  {rescheduleFlightsLoading ? (
                    <span className="reschedule-flight-message">
                      Loading available replacement flights...
                    </span>
                  ) : rescheduleFlightsError ? (
                    <span className="reschedule-flight-message error">
                      {rescheduleFlightsError}
                    </span>
                  ) : rescheduleFlights.length === 0 ? (
                    <span className="reschedule-flight-message">
                      No replacement flights are currently available
                      for this route with enough seats.
                    </span>
                  ) : (
                    <div
                      className="reschedule-flight-options"
                      role="radiogroup"
                      aria-label="Available replacement flights"
                    >
                      {rescheduleFlights.map((flight) => (
                        <button
                          key={flight._id}
                          type="button"
                          role="radio"
                          aria-checked={
                            requestedFlight === flight._id
                          }
                          className={`reschedule-flight-option ${
                            requestedFlight === flight._id
                              ? "selected"
                              : ""
                          }`}
                          onClick={() =>
                            setRequestedFlight(flight._id)
                          }
                        >
                          <span className="reschedule-flight-option-top">
                            <strong>
                              {flight.flightNumber || "SARS Flight"}
                            </strong>

                            <span>
                              {flight.airline || "SARS Airlines"}
                            </span>
                          </span>

                          <span className="reschedule-flight-option-route">
                            <b>{flight.originCode}</b>
                            <span>✈</span>
                            <b>{flight.destinationCode}</b>
                          </span>

                          <span className="reschedule-flight-option-bottom">
                            <span>
                              <small>Departure</small>
                              {formatDate(flight.departureDate)}
                              {" · "}
                              {formatTime(flight.departureTime)}
                            </span>

                            <span>
                              <small>Seats left</small>
                              {flight.availableSeats}
                            </span>

                            <strong>
                              {formatCurrency(flight.price)}
                              <small> / passenger</small>
                            </strong>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* SELECTED FLIGHT SUMMARY */}
                  {requestedFlight &&
                    (() => {
                      const chosen = rescheduleFlights.find(
                        (flight) => flight._id === requestedFlight
                      );

                      if (!chosen) return null;

                      const fareDelta =
                        (
                          Number(chosen.price || 0) -
                          Number(
                            requestDialog.booking.flight?.price || 0
                          )
                        ) *
                        Number(
                          requestDialog.booking.passengerCount || 1
                        );

                      return (
                        <div className="reschedule-selected-summary">
                          <div className="reschedule-selected-top">
                            <span>SELECTED REPLACEMENT</span>

                            <strong>
                              {chosen.flightNumber || "Flight"}
                            </strong>
                          </div>

                          <div className="reschedule-route-line">
                            <strong>{chosen.originCode}</strong>
                            <span>✈</span>
                            <strong>{chosen.destinationCode}</strong>
                          </div>

                          <div className="reschedule-detail-grid">
                            <span>
                              <small>Airline</small>
                              <b>
                                {chosen.airline || "SARS Airlines"}
                              </b>
                            </span>

                            <span>
                              <small>Departure</small>
                              <b>
                                {formatDate(chosen.departureDate)}
                                {" · "}
                                {formatTime(chosen.departureTime)}
                              </b>
                            </span>

                            <span>
                              <small>Available seats</small>
                              <b>{chosen.availableSeats}</b>
                            </span>

                            <span>
                              <small>Fare / passenger</small>
                              <b>{formatCurrency(chosen.price)}</b>
                            </span>
                          </div>

                          <div className="reschedule-fare-preview">
                            <span>Estimated fare difference</span>

                            <strong
                              className={
                                fareDelta > 0
                                  ? "fare-increase"
                                  : "fare-decrease"
                              }
                            >
                              {fareDelta > 0
                                ? "+"
                                : fareDelta < 0
                                  ? "−"
                                  : ""}
                              {formatCurrency(Math.abs(fareDelta))}
                            </strong>
                          </div>

                          <small className="reschedule-fare-note">
                            Final amount is confirmed by the administrator.
                            If there is an additional fee, your original
                            flight stays active until payment is completed.
                          </small>
                        </div>
                      );
                    })()}
                </label>
              )}

              {/* REQUEST REASON */}
              <label className="booking-request-field">
                Reason

                <textarea
                  value={requestReason}
                  onChange={(event) =>
                    setRequestReason(event.target.value)
                  }
                  maxLength={500}
                  rows={4}
                  placeholder="Tell us why you need this change..."
                  required
                />
              </label>

              {/* MODAL ACTIONS */}
              <div className="booking-request-modal-actions">
                <button
                  type="button"
                  className="profile-back-button"
                  onClick={() => setRequestDialog(null)}
                >
                  Keep booking
                </button>

                <button
                  type="submit"
                  className="pay-booking-button"
                  disabled={
                    requestSubmitting ||
                    (
                      requestDialog.requestType === "Rescheduling" &&
                      (rescheduleFlightsLoading || !requestedFlight)
                    )
                  }
                >
                  {requestSubmitting
                    ? "Submitting..."
                    : "Submit request"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default PassengerDashboard;
