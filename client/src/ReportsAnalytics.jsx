import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Users,
  Ticket,
  Wallet,
  Plane,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  Clock,
  RotateCcw,
  BarChart3,
  Download,
  CalendarDays,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import "./ReportsAnalytics.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const number = (value) =>
  Number(value || 0).toLocaleString("en-PH");

export default function ReportsAnalytics({ token }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    if (!token) {
      setError("Admin authentication token is missing.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        `${API_URL}/admin/reports`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (
        !response.data?.success ||
        !response.data?.analytics
      ) {
        throw new Error("Invalid analytics response.");
      }

      setAnalytics(response.data.analytics);
    } catch (err) {
      console.error(
        "Reports loading error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportReport = () => {
    if (!analytics) return;

    const rows = [
      ["SHAINA AIRLINE RESERVATION SYSTEM"],
      ["REPORTS AND ANALYTICS"],
      ["Generated", new Date().toLocaleString("en-PH")],
      [],
      ["Metric", "Value"],
      ["Total Passengers", analytics.totalPassengers],
      ["Total Flights", analytics.totalFlights],
      ["Total Bookings", analytics.totalBookings],
      ["Confirmed Bookings", analytics.confirmedBookings],
      ["Pending Bookings", analytics.pendingBookings],
      ["Cancelled Bookings", analytics.cancelledBookings],
      ["Successful Payments", analytics.successfulPayments],
      ["Pending Payments", analytics.pendingPayments],
      ["Refunded Payments", analytics.refundedPayments],
      ["Total Revenue", analytics.totalRevenue],
      [],
      ["MONTHLY REVENUE"],
      ["Month", "Revenue"],
      ...(analytics.monthlyRevenue || []).map((item) => [
        item.month,
        item.revenue,
      ]),
      [],
      ["POPULAR ROUTES"],
      ["Route", "Bookings"],
      ...(analytics.popularRoutes || []).map((route) => [
        `${route._id.origin} to ${route._id.destination}`,
        route.bookings,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            const safeValue = String(value ?? "").replace(
              /"/g,
              '""'
            );

            return `"${safeValue}"`;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "SHAINA_Reports_Analytics.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  if (loading && !analytics) {
    return (
      <div className="ra-state">
        <RefreshCw className="ra-spin" size={23} />
        <strong>Preparing your reports</strong>
        <span>Retrieving booking and payment records...</span>
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="ra-state ra-error">
        <ShieldCheck size={26} />
        <strong>Unable to load reports</strong>
        <span>{error}</span>

        <button
          type="button"
          onClick={loadReports}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!analytics) return null;

  const summaryCards = [
    {
      label: "Total Passengers",
      value: number(analytics.totalPassengers),
      description: "Registered passenger accounts",
      icon: Users,
      tone: "violet",
    },
    {
      label: "Total Bookings",
      value: number(analytics.totalBookings),
      description: "All reservation records",
      icon: Ticket,
      tone: "blue",
    },
    {
      label: "Total Revenue",
      value: money(analytics.totalRevenue),
      description: "Revenue from confirmed paid bookings",
      icon: Wallet,
      tone: "green",
    },
    {
      label: "Total Flights",
      value: number(analytics.totalFlights),
      description: "Flight records in the system",
      icon: Plane,
      tone: "amber",
    },
  ];

  const paymentCards = [
    {
      label: "Successful Payments",
      value: number(analytics.successfulPayments),
      description: "Unique confirmed bookings paid",
      icon: CheckCircle2,
      tone: "green",
    },
    {
      label: "Pending Payments",
      value: number(analytics.pendingPayments),
      description: "Awaiting payment completion",
      icon: Clock,
      tone: "amber",
    },
    {
      label: "Refunded Payments",
      value: number(analytics.refundedPayments),
      description: "Recorded refunded transactions",
      icon: RotateCcw,
      tone: "rose",
    },
  ];

  const bookingStatuses = [
    {
      label: "Confirmed",
      value: Number(analytics.confirmedBookings || 0),
      tone: "confirmed",
    },
    {
      label: "Pending",
      value: Number(analytics.pendingBookings || 0),
      tone: "pending",
    },
    {
      label: "Cancelled",
      value: Number(analytics.cancelledBookings || 0),
      tone: "cancelled",
    },
  ];

  const totalStatusBookings = bookingStatuses.reduce(
    (sum, item) => sum + item.value,
    0
  );

  const monthlyRevenue = analytics.monthlyRevenue || [];

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((item) =>
      Number(item.revenue || 0)
    ),
    1
  );

  return (
    <section className="ra-page">
      {/* TOP TOOLBAR */}
      <div className="ra-toolbar">
        <div className="ra-live-label">
          <span className="ra-live-dot" />
          <span>Booking and payment data</span>
          <span className="ra-toolbar-divider">·</span>
          <span>System report</span>
        </div>

        <div className="ra-actions">
          <button
            type="button"
            className="ra-button ra-button-secondary"
            onClick={loadReports}
            disabled={loading}
          >
            <RefreshCw
              size={15}
              className={loading ? "ra-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className="ra-button ra-button-primary"
            onClick={exportReport}
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="ra-inline-error">
          {error}
        </div>
      )}

      {/* PAGE INTRO */}
      <div className="ra-section-intro">
        <div>
          <span className="ra-eyebrow">
            BUSINESS PERFORMANCE
          </span>

          <h2>Performance Overview</h2>

          <p>
            A consolidated view of passengers, reservations,
            flights, and collected revenue.
          </p>
        </div>

        <div className="ra-updated">
          <CalendarDays size={15} />
          <span>
            Updated {new Date().toLocaleDateString("en-PH")}
          </span>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="ra-summary-grid">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              className="ra-summary-card"
              key={card.label}
            >
              <div className={`ra-icon ${card.tone}`}>
                <Icon size={20} />
              </div>

              <span className="ra-card-label">
                {card.label}
              </span>

              <strong className="ra-card-value">
                {card.value}
              </strong>

              <small>{card.description}</small>
            </article>
          );
        })}
      </div>

      {/* PAYMENT SUMMARY */}
      <div className="ra-section-intro ra-finance-heading">
        <div>
          <span className="ra-eyebrow">
            FINANCIAL OVERVIEW
          </span>

          <h2>Payment Summary</h2>

          <p>
            Payment figures are matched with existing
            confirmed bookings.
          </p>
        </div>
      </div>

      <div className="ra-payment-grid">
        {paymentCards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              className="ra-payment-card"
              key={card.label}
            >
              <div className={`ra-payment-icon ${card.tone}`}>
                <Icon size={19} />
              </div>

              <div>
                <span>{card.label}</span>
                <strong>{card.value}</strong>
                <small>{card.description}</small>
              </div>
            </article>
          );
        })}
      </div>

      {/* MONTHLY REVENUE */}
      <article className="ra-panel">
        <div className="ra-panel-heading">
          <div>
            <span className="ra-eyebrow">
              REVENUE PERFORMANCE
            </span>

            <h2>Monthly Revenue</h2>

            <p>
              Revenue grouped by successful payment month.
            </p>
          </div>

          <div className="ra-panel-symbol">
            <TrendingUp size={20} />
          </div>
        </div>

        {monthlyRevenue.length > 0 ? (
          <div className="ra-chart">
            {monthlyRevenue.map((item) => {
              const amount = Number(item.revenue || 0);

              const height = Math.max(
                (amount / maxRevenue) * 100,
                3
              );

              return (
                <div
                  className="ra-chart-column"
                  key={item.month}
                >
                  <strong>{money(amount)}</strong>

                  <div className="ra-chart-track">
                    <div
                      className="ra-chart-bar"
                      style={{
                        height: `${height}%`,
                      }}
                    />
                  </div>

                  <span>{item.month}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="ra-empty">
            No successful payment revenue is available yet.
          </div>
        )}
      </article>

      {/* BOOKING STATUS AND POPULAR ROUTES */}
      <div className="ra-lower-grid">
        <article className="ra-panel">
          <div className="ra-panel-heading">
            <div>
              <span className="ra-eyebrow">
                RESERVATION OVERVIEW
              </span>

              <h2>Booking Status</h2>

              <p>
                Distribution of all recorded bookings.
              </p>
            </div>

            <div className="ra-panel-symbol">
              <BarChart3 size={20} />
            </div>
          </div>

          {bookingStatuses.map((item) => {
            const percentage = totalStatusBookings
              ? (item.value / totalStatusBookings) * 100
              : 0;

            return (
              <div
                className="ra-status-item"
                key={item.label}
              >
                <div className="ra-status-label">
                  <span>
                    <i
                      className={`ra-status-dot ${item.tone}`}
                    />
                    {item.label}
                  </span>

                  <strong>{number(item.value)}</strong>
                </div>

                <div className="ra-progress">
                  <div
                    className={item.tone}
                    style={{
                      width: `${percentage}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}

          <div className="ra-status-total">
            <span>Total Bookings</span>
            <strong>{number(analytics.totalBookings)}</strong>
          </div>
        </article>

        <article className="ra-panel">
          <div className="ra-panel-heading">
            <div>
              <span className="ra-eyebrow">
                FLIGHT PERFORMANCE
              </span>

              <h2>Popular Routes</h2>

              <p>
                Routes with the most reservations.
              </p>
            </div>

            <div className="ra-panel-symbol">
              <Plane size={20} />
            </div>
          </div>

          {analytics.popularRoutes?.length ? (
            <div className="ra-route-list">
              {analytics.popularRoutes.map((route, index) => (
                <div
                  className="ra-route-item"
                  key={`${route._id.origin}-${route._id.destination}`}
                >
                  <span className="ra-route-rank">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="ra-route-info">
                    <strong>
                      {route._id.origin}
                      <ArrowUpRight size={14} />
                      {route._id.destination}
                    </strong>

                    <small>
                      {number(route.bookings)} bookings
                    </small>
                  </div>

                  <span className="ra-route-count">
                    {number(route.bookings)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="ra-empty">
              No route data is available yet.
            </div>
          )}
        </article>
      </div>

      {/* DATA NOTE */}
      <div className="ra-footnote">
        <ShieldCheck size={16} />

        <span>
          Revenue and successful-payment counts include only
          unique, existing bookings with Confirmed status and
          at least one Successful payment.
        </span>
      </div>
    </section>
  );
}