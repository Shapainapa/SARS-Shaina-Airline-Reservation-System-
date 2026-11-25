import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import FlightManagement from "./FlightManagement";
import BookingManagement from "./BookingManagement";
import ReportsAnalytics from "./ReportsAnalytics";
import BookingRequests from "./BookingRequests";
import PassengerManagement from "./PassengerManagement";
import "./AdminDashboard.css";

import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  CircleDollarSign,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
  X,
  BadgeCheck,
  ClipboardList,
  UserRound,
} from "lucide-react";
import ProfileSettings from "./ProfileSettings";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// FORMAT CURRENCY
const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// FORMAT DATE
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

// ADMIN DASHBOARD
export default function AdminDashboard({
  token,
  user,
  onLogout,
  onUserUpdated,
}) {
  const [activePage, setActivePage] = useState("overview");

  const [statistics, setStatistics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [successfulPayments, setSuccessfulPayments] = useState([]);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // ADMIN API
  const adminApi = useMemo(() => {
    return axios.create({
      baseURL: API_URL,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }, [token]);

  // LOAD LIVE PENDING CANCELLATION / RESCHEDULING REQUEST COUNT
  const loadPendingRequestCount = useCallback(async () => {
    if (!token) return;

    try {
      const response = await adminApi.get("/admin/booking-requests");
      const requests = response.data.requests || [];
      setPendingRequestCount(
        requests.filter((request) => request.requestStatus === "Pending").length
      );
    } catch (requestError) {
      // Keep the rest of the dashboard available if the request-count
      // endpoint is temporarily unavailable.
      console.error("Unable to refresh booking request count:", requestError);
    }
  }, [adminApi, token]);

  // LOAD DASHBOARD DATA
  const loadDashboard = useCallback(async () => {
    if (!token) {
      setError("Admin authentication token is missing.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [statsResponse, bookingsResponse] =
        await Promise.all([
          adminApi.get("/admin/dashboard"),
          adminApi.get("/admin/bookings"),
        ]);

      setStatistics(
        statsResponse.data.statistics || {}
      );

      setBookings(
        bookingsResponse.data.bookings || []
      );

      setSuccessfulPayments(
        statsResponse.data.successfulPaymentRecords || []
      );
    } catch (requestError) {
      console.error(
        "Admin dashboard loading error:",
        requestError
      );

      setError(
        requestError.response?.data?.message ||
          "Unable to load admin data. Please check your server connection."
      );
    } finally {
      setLoading(false);
    }
  }, [adminApi, token]);

  // LOAD DATA WHEN ADMIN DASHBOARD OPENS
  useEffect(() => {
    void Promise.resolve().then(loadDashboard);
  }, [loadDashboard]);

  // Refresh the pending badge periodically so new passenger requests appear.
  useEffect(() => {
    void loadPendingRequestCount();
    const intervalId = window.setInterval(loadPendingRequestCount, 30000);
    return () => window.clearInterval(intervalId);
  }, [loadPendingRequestCount]);

  // DASHBOARD STATISTICS
  const stats = [
    {
      label: "Total Passengers",
      value: statistics?.totalUsers ?? 0,
      detail: "Registered passenger accounts",
      icon: Users,
      tone: "violet",
    },
    {
      label: "Total Flights",
      value: statistics?.totalFlights ?? 0,
      detail: "Flights in the system",
      icon: Plane,
      tone: "green",
    },
    {
      label: "Total Bookings",
      value: statistics?.totalBookings ?? 0,
      detail: "All reservation records",
      icon: Ticket,
      tone: "blue",
    },
    {
      label: "Confirmed Bookings",
      value: statistics?.confirmedBookings ?? 0,
      detail: "Successfully confirmed reservations",
      icon: BadgeCheck,
      tone: "teal",
    },
    {
      label: "Total Revenue",
      value: money(statistics?.totalRevenue),
      detail: `${
        statistics?.successfulPayments ?? 0
      } successful payments`,
      icon: Wallet,
      tone: "peach",
      isMoney: true,
    },
  ];

  // NAVIGATION
  const navigate = (page) => {
    setActivePage(page);
    setMobileNavOpen(false);
  };

  // BOOKING STATUS PERCENTAGES
  const totalBookings = Number(
    statistics?.totalBookings || 0
  );

  const pendingPercentage = totalBookings
    ? (Number(statistics?.pendingBookings || 0) /
        totalBookings) *
      100
    : 0;

  const confirmedPercentage = totalBookings
    ? (Number(statistics?.confirmedBookings || 0) /
        totalBookings) *
      100
    : 0;

  const cancelledPercentage = totalBookings
    ? (Number(statistics?.cancelledBookings || 0) /
        totalBookings) *
      100
    : 0;

  return (
    <div className="admin-shell">

      {/* MOBILE BACKDROP */}
      {mobileNavOpen && (
        <button
          className="admin-mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`admin-sidebar ${
          mobileNavOpen ? "is-open" : ""
        }`}
      >
        <div className="admin-brand">
          <span className="admin-brand-mark">
            <img src="/images/LOGO.jpg" alt="SARS logo" />
          </span>

          <span className="admin-brand-copy">
            <strong>SARS</strong>
            <small>ADMIN</small>
          </span>

          <button
            className="admin-close-nav"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="admin-nav-label">
          WORKSPACE
        </div>

        <nav className="admin-nav">

          {/* OVERVIEW */}
          <button
            className={
              activePage === "overview" ? "active" : ""
            }
            onClick={() => navigate("overview")}
          >
            <LayoutDashboard size={18} />
            <span>Overview</span>
          </button>

          {/* FLIGHTS */}
          <button
            className={
              activePage === "flights" ? "active" : ""
            }
            onClick={() => navigate("flights")}
          >
            <Plane size={18} />
            <span>Flights</span>
          </button>

          {/* BOOKINGS */}
          <button
            className={
              activePage === "bookings" ? "active" : ""
            }
            onClick={() => navigate("bookings")}
          >
            <Ticket size={18} />
            <span>Bookings</span>

            <span className="admin-nav-count">
              {bookings.length}
            </span>
          </button>

          {/* BOOKING REQUESTS */}
          <button
            className={
              activePage === "requests" ? "active" : ""
            }
            onClick={() => navigate("requests")}
          >
            <ClipboardList size={18} />
            <span>Booking Requests</span>
            {pendingRequestCount > 0 && (
              <span className="admin-nav-notification" aria-label={`${pendingRequestCount} pending requests`}>
                {pendingRequestCount > 99 ? "99+" : pendingRequestCount}
              </span>
            )}
          </button>

          {/* PASSENGERS */}
          <button
            className={
              activePage === "passengers" ? "active" : ""
            }
            onClick={() => navigate("passengers")}
          >
            <Users size={18} />
            <span>Manage Passengers</span>
          </button>

          {/* REPORTS */}
          <button
            className={
              activePage === "reports" ? "active" : ""
            }
            onClick={() => navigate("reports")}
          >
            <Activity size={18} />
            <span>Reports & Analytics</span>
          </button>

          {/* ADMIN PROFILE */}
          <button className={activePage === "profile" ? "active" : ""} onClick={() => navigate("profile")}>
            <UserRound size={18} />
            <span>My Profile</span>
          </button>

        </nav>

        {/* SIDEBAR BOTTOM */}
        <div className="admin-sidebar-bottom">
          <div className="admin-secure-note">
            <ShieldCheck size={17} />

            <span>
              <strong>Secure workspace</strong>
              <small>Administrator access</small>
            </span>
          </div>

          <button
            className="admin-signout"
            onClick={onLogout}
          >
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="admin-main">

        {/* TOPBAR */}
        <header className="admin-topbar">
          <button
            className="admin-menu-toggle"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={21} />
          </button>

          <div className="admin-breadcrumb">
            <span>Admin</span>
            <span className="crumb-slash">/</span>

            <strong>
              {activePage === "overview"
                ? "Overview"
                : activePage === "flights"
                ? "Flights"
                : activePage === "bookings"
                ? "Bookings"
                : activePage === "passengers"
                ? "Manage Passengers"
                : activePage === "requests"
                ? "Booking Requests"
                : activePage === "profile"
                ? "My Profile"
                : "Reports & Analytics"}
            </strong>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-live">
              <i />
              System online
            </span>

            <div className="admin-profile">
              <span className="admin-avatar">
                {user?.profilePicture ? <img src={user.profilePicture} alt="Admin profile" /> : (user?.fullName || "A").charAt(0).toUpperCase()}
              </span>

              <span>
                <strong>
                  {user?.fullName || "Administrator"}
                </strong>

                <small>Administrator</small>
              </span>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <div className="admin-content">

          {/* PAGE HEADING */}
          <div className="admin-page-heading">
            <div>
              <span className="admin-eyebrow">
                SARS ADMINISTRATION
              </span>

              <h1>
                {activePage === "overview"
                  ? "Dashboard overview"
                  : activePage === "flights"
                  ? "Flight management"
                  : activePage === "bookings"
                  ? "Booking management"
                  : activePage === "passengers"
                  ? "Manage passengers"
                  : activePage === "requests"
                  ? "Cancellation & Rescheduling Requests"
                  : activePage === "profile"
                  ? "My profile"
                  : "Reports and analytics"}
              </h1>

              <p>
                {activePage === "overview"
                  ? "Here's what's happening across your airline today."
                  : activePage === "flights"
                  ? "Add, edit, and manage your airline flight schedules."
                  : activePage === "bookings"
                  ? "Review and search all passenger reservations."
                  : activePage === "passengers"
                  ? "View registered passenger accounts and their booking history."
                  : activePage === "requests"
                  ? "Review passenger cancellation and rescheduling requests."
                  : activePage === "profile"
                  ? "Manage your administrator account and profile photo."
                  : "Review revenue, bookings, payments, and popular routes."}
              </p>
            </div>

            {/* DASHBOARD REFRESH */}
            {activePage === "overview" && (
              <button
                className="admin-refresh"
                onClick={loadDashboard}
                disabled={loading}
              >
                <RefreshCw
                  size={16}
                  className={loading ? "spinning" : ""}
                />

                Refresh data
              </button>
            )}
          </div>

          {/* ERROR MESSAGE */}
          {error && (
            <div className="admin-alert">
              <Activity size={18} />

              <span>{error}</span>

              <button onClick={loadDashboard}>
                Try again
              </button>
            </div>
          )}

          {/* OVERVIEW PAGE */}
          {activePage === "overview" ? (
            <section className="admin-module-container admin-shared-module admin-overview-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><LayoutDashboard size={18} /></span>
                <div>
                  <strong>Overview</strong>
                  <small>Key activity, reservations, and payment performance</small>
                </div>
              </div>
              {/* STATISTICS CARDS */}
              <section className="admin-stat-grid">
                {stats.map(
                  ({
                    label,
                    value,
                    detail,
                    icon: Icon,
                    tone,
                    isMoney,
                  }) => (
                    <article
                      className="admin-stat-card"
                      key={label}
                    >
                      <div
                        className={`admin-stat-icon ${tone}`}
                      >
                        <Icon size={20} />
                      </div>

                      <span className="admin-stat-label">
                        {label}
                      </span>

                      <strong
                        className={
                          isMoney ? "money-value" : ""
                        }
                      >
                        {loading ? "—" : value}
                      </strong>

                      <small>{detail}</small>
                    </article>
                  )
                )}
              </section>

              {/* BOOKING AND PAYMENT SUMMARY */}
              <section className="admin-overview-grid">

                {/* BOOKING STATUS */}
                <article className="admin-panel admin-status-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <span className="admin-eyebrow">
                        RESERVATION SUMMARY
                      </span>

                      <h2>Booking status</h2>
                    </div>

                    <span className="admin-panel-icon">
                      <Activity size={18} />
                    </span>
                  </div>

                  <div className="admin-status-list">

                    {/* PENDING */}
                    <div className="admin-status-row">
                      <span>
                        <i className="status-dot pending-dot" />
                        Pending
                      </span>

                      <strong>
                        {loading
                          ? "—"
                          : statistics?.pendingBookings ?? 0}
                      </strong>
                    </div>

                    <div className="admin-status-track">
                      <i
                        className="pending-track"
                        style={{
                          width: `${pendingPercentage}%`,
                        }}
                      />
                    </div>

                    {/* CONFIRMED */}
                    <div className="admin-status-row">
                      <span>
                        <i className="status-dot confirmed-dot" />
                        Confirmed
                      </span>

                      <strong>
                        {loading
                          ? "—"
                          : statistics?.confirmedBookings ?? 0}
                      </strong>
                    </div>

                    <div className="admin-status-track">
                      <i
                        className="confirmed-track"
                        style={{
                          width: `${confirmedPercentage}%`,
                        }}
                      />
                    </div>

                    {/* CANCELLED */}
                    <div className="admin-status-row">
                      <span>
                        <i className="status-dot cancelled-dot" />
                        Cancelled
                      </span>

                      <strong>
                        {loading
                          ? "—"
                          : statistics?.cancelledBookings ?? 0}
                      </strong>
                    </div>

                    <div className="admin-status-track">
                      <i
                        className="cancelled-track"
                        style={{
                          width: `${cancelledPercentage}%`,
                        }}
                      />
                    </div>

                  </div>
                </article>

                {/* PAYMENT ACTIVITY */}
                <article className="admin-panel admin-quick-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <span className="admin-eyebrow">
                        AT A GLANCE
                      </span>

                      <h2>Payment activity</h2>
                    </div>

                    <span className="admin-panel-icon green">
                      <CircleDollarSign size={18} />
                    </span>
                  </div>

                  <div className="admin-payment-total">
                    {loading
                      ? "—"
                      : money(statistics?.totalRevenue)}
                  </div>

                  <p className="admin-muted">
                    Revenue from successful payments recorded
                    in the system.
                  </p>

                  <div className="admin-payment-foot">
                    <span>
                      <CheckCircle2 size={16} />
                      Successful payments
                    </span>

                    <strong>
                      {loading
                        ? "—"
                        : statistics?.successfulPayments ?? 0}
                    </strong>
                  </div>

                  <button
                    className="admin-text-action"
                    onClick={() => navigate("bookings")}
                  >
                    View all bookings
                    <ArrowUpRight size={16} />
                  </button>
                </article>
              </section>

              {/* RECENT BOOKINGS */}
              <section className="admin-panel admin-recent-panel">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-eyebrow">
                      LATEST ACTIVITY
                    </span>

                    <h2>Recent bookings</h2>
                  </div>

                  <button
                    className="admin-text-action"
                    onClick={() => navigate("bookings")}
                  >
                    View all
                    <ArrowUpRight size={16} />
                  </button>
                </div>

                <BookingTable
                  bookings={bookings.slice(0, 5)}
                  loading={loading}
                />
              </section>

              {/* SUCCESSFUL PAYMENT RECORDS — sourced from MongoDB `payment` */}
              <section className="admin-panel admin-recent-panel admin-payments-panel">
                <div className="admin-panel-heading">
                  <div>
                    <span className="admin-eyebrow">PAYMENT RECORDS</span>
                    <h2>Successful payments</h2>
                  </div>
                  <span className="admin-payment-count">
                    {loading ? "—" : successfulPayments.length} records
                  </span>
                </div>
                {loading ? (
                  <div className="admin-table-message">Loading payment records...</div>
                ) : successfulPayments.length === 0 ? (
                  <div className="admin-table-message">No confirmed successful payments found.</div>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead><tr><th>Transaction</th><th>Passenger</th><th>Booking reference</th><th>Payment method</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
                      <tbody>
                        {successfulPayments.map((payment) => (
                          <tr key={payment._id}>
                            <td><strong className="booking-reference">{payment.transactionReference || "—"}</strong></td>
                            <td><span className="admin-passenger-name">{payment.user?.fullName || "Unknown passenger"}</span><small className="admin-cell-sub">{payment.user?.email || "—"}</small></td>
                            <td>{payment.booking?.bookingReference || "—"}</td>
                            <td>{payment.paymentMethod || "—"}</td>
                            <td>{dateLabel(payment.paymentDate || payment.createdAt)}</td>
                            <td><strong>{money(payment.amount)}</strong></td>
                            <td><span className="admin-status-badge confirmed">Successful</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </section>
          ) : activePage === "flights" ? (
            <section className="admin-module-container admin-flight-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><Plane size={18} /></span>
                <div>
                  <strong>Flight Management</strong>
                  <small>Manage schedules, routes, fares, and seat availability</small>
                </div>
              </div>
              <FlightManagement token={token} />
            </section>
          ) : activePage === "bookings" ? (
            <section className="admin-module-container admin-shared-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><Ticket size={18} /></span>
                <div><strong>Booking Management</strong><small>Review and manage passenger reservations</small></div>
              </div>
              <BookingManagement token={token} />
            </section>
          ) : activePage === "passengers" ? (
            <section className="admin-module-container admin-shared-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><Users size={18} /></span>
                <div><strong>Manage Passengers</strong><small>Passenger accounts and reservation history</small></div>
              </div>
              <PassengerManagement token={token} />
            </section>
          ) : activePage === "requests" ? (
            <section className="admin-module-container admin-shared-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><ClipboardList size={18} /></span>
                <div><strong>Booking Requests</strong><small>Review passenger cancellation and rescheduling requests</small></div>
                {pendingRequestCount > 0 && <span className="admin-module-count">{pendingRequestCount} pending</span>}
              </div>
              <BookingRequests token={token} />
            </section>
          ) : activePage === "profile" ? (
            <ProfileSettings token={token} user={user} onUserUpdated={onUserUpdated} onBack={() => navigate("overview")} />
          ) : (
            <section className="admin-module-container admin-shared-module">
              <div className="admin-module-heading">
                <span className="admin-module-icon"><Activity size={18} /></span>
                <div><strong>Reports & Analytics</strong><small>Revenue, bookings, payments, and popular routes</small></div>
              </div>
              <ReportsAnalytics token={token} />
            </section>
          )}

          {/* FOOTER */}
          <footer className="admin-footer">
            <span>
              © {new Date().getFullYear()} SARS
            </span>

            <span>
              Admin workspace
              <span className="footer-separator"> · </span>
              Data is synced with your server
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

// BOOKING TABLE
function BookingTable({
  bookings,
  loading,
  emptyText = "No bookings have been made yet.",
}) {
  if (loading) {
    return (
      <div className="admin-table-message">
        Loading booking records...
      </div>
    );
  }

  if (!bookings.length) {
    return (
      <div className="admin-table-message">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Booking reference</th>
            <th>Passenger</th>
            <th>Flight</th>
            <th>Booking date</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {bookings.map((booking) => (
            <tr key={booking._id}>
              <td>
                <strong className="booking-reference">
                  {booking.bookingReference || "—"}
                </strong>
              </td>

              <td>
                <span className="admin-passenger-name">
                  {booking.user?.fullName ||
                    "Unknown passenger"}
                </span>

                <small className="admin-cell-sub">
                  {booking.user?.email || "—"}
                </small>
              </td>

              <td>
                <span className="admin-flight-name">
                  {booking.flight?.flightNumber || "—"}
                </span>

                <small className="admin-cell-sub">
                  {booking.flight?.originCode ||
                    booking.flight?.origin ||
                    "—"}
                  {" → "}
                  {booking.flight?.destinationCode ||
                    booking.flight?.destination ||
                    "—"}
                </small>
              </td>

              <td>{dateLabel(booking.createdAt)}</td>

              <td>
                <strong>
                  {money(booking.totalAmount)}
                </strong>
              </td>

              <td>
                <span
                  className={`admin-status-badge ${String(
                    booking.bookingStatus || "pending"
                  ).toLowerCase()}`}
                >
                  {booking.bookingStatus || "Pending"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
