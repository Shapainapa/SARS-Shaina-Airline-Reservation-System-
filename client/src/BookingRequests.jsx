import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Wallet,
  CalendarDays,
  BellRing,
} from "lucide-react";
import "./BookingRequests.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const money = (amount) =>
  `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateLabel = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-PH", {
        dateStyle: "medium",
        timeZone: "Asia/Manila",
      })
    : "—";

export default function BookingRequests({ token }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionId, setActionId] = useState("");

  const api = useMemo(
    () =>
      axios.create({
        baseURL: API_URL,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }),
    [token]
  );

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/admin/booking-requests");
      setRequests(response.data.requests || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load booking requests."
      );
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const review = async (request, decision) => {
    const confirmed = window.confirm(
      `${decision} this ${request.requestType.toLowerCase()} request?`
    );

    if (!confirmed) return;

    setActionId(request._id);
    setError("");
    setSuccess("");

    try {
      const response = await api.patch(
        `/admin/booking-requests/${request._id}/review`,
        {
          decision,
          adminNote: "",
        }
      );

      setSuccess(response.data.message);
      await loadRequests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to process this request."
      );
    } finally {
      setActionId("");
    }
  };

  const completeRefund = async (request) => {
    const confirmed = window.confirm(
      `Mark ${money(request.refundAmount)} as refunded?\n\nOnly do this after the refund has actually been processed outside the demo system.`
    );

    if (!confirmed) return;

    setActionId(request._id);

    try {
      const response = await api.patch(
        `/admin/booking-requests/${request._id}/refund`
      );

      setSuccess(response.data.message);
      await loadRequests();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update refund status."
      );
    } finally {
      setActionId("");
    }
  };

  const pendingCount = requests.filter(
    (r) => r.requestStatus === "Pending"
  ).length;

  return (
    <section className="booking-requests-page">
      <div className="bm-toolbar">
        <div>
          <span className="bm-kicker">
            PASSENGER SERVICE
          </span>
          <h2>Cancellation & Rescheduling Requests</h2>
          <p>
            Review passenger requests and manage refund records.
          </p>
        </div>

        <button
          className="bm-refresh"
          onClick={loadRequests}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {pendingCount > 0 && (
        <div className="booking-request-notice" role="status" aria-live="polite">
          <span className="booking-request-notice-icon"><BellRing size={19} /></span>
          <span>
            <strong>{pendingCount} pending request{pendingCount === 1 ? "" : "s"} need review</strong>
            <small>New cancellation and rescheduling requests are waiting for your action.</small>
          </span>
          <span className="booking-request-notice-count">{pendingCount}</span>
        </div>
      )}

      <div className="bm-summary">
        <div>
          <span>Total requests</span>
          <strong>{requests.length}</strong>
        </div>

        <div>
          <span>Pending review</span>
          <strong>{pendingCount}</strong>
        </div>

        <div>
          <span>Approved</span>
          <strong>
            {requests.filter(
              (r) => r.requestStatus === "Approved"
            ).length}
          </strong>
        </div>

        <div>
          <span>Rejected</span>
          <strong>
            {requests.filter(
              (r) => r.requestStatus === "Rejected"
            ).length}
          </strong>
        </div>
      </div>

      {error && <div className="bm-alert error">{error}</div>}
      {success && <div className="bm-alert success">{success}</div>}

      {loading ? (
        <p>Loading requests...</p>
      ) : requests.length === 0 ? (
        <div className="bm-panel">
          No cancellation or rescheduling requests yet.
        </div>
      ) : (
        <div className="bm-panel">
          {requests.map((request) => {
            const booking = request.booking || {};
            const flight = booking.flight || {};
            const newFlight = request.requestedFlight || {};

            return (
              <article
                key={request._id}
                className={`booking-request-card ${
                  request.requestStatus === "Pending" ? "is-pending" : ""
                }`}
              >
                <div className="booking-request-card-head">
                  <div>
                    <strong>
                      {request.requestType}
                    </strong>
                    <p>
                      Passenger: {request.user?.fullName || "Unknown"}
                    </p>
                    <p>
                      Reference: {booking.bookingReference || "N/A"}
                    </p>
                  </div>

                  <strong className={`booking-request-status ${String(request.requestStatus || "").toLowerCase()}`}>
                    {request.requestStatus}
                  </strong>
                </div>

                <p>
                  <strong>Original flight:</strong>{" "}
                  {flight.flightNumber || "N/A"} —{" "}
                  {flight.originCode} to {flight.destinationCode}
                </p>

                {request.requestType === "Rescheduling" && (
                  <p>
                    <strong>Requested flight:</strong>{" "}
                    {newFlight.flightNumber || "N/A"} —{" "}
                    {dateLabel(newFlight.departureDate)}
                  </p>
                )}

                <p>
                  <strong>Reason:</strong> {request.reason}
                </p>

                <p>
                  <strong>Submitted:</strong>{" "}
                  {dateLabel(request.createdAt)}
                </p>

                {request.requestStatus === "Pending" && (
                  <div className="booking-request-actions">
                    <button
                      className="primary-button"
                      disabled={actionId === request._id}
                      onClick={() => review(request, "Approved")}
                    >
                      <CheckCircle2 size={15} />
                      Approve
                    </button>

                    <button
                      className="cancel-booking-button"
                      disabled={actionId === request._id}
                      onClick={() => review(request, "Rejected")}
                    >
                      <XCircle size={15} />
                      Reject
                    </button>
                  </div>
                )}

                {request.requestStatus === "Approved" && (
                  <div style={{ marginTop: "14px" }}>
                    <p>
                      <strong>Refund status:</strong>{" "}
                      {request.refundStatus}
                    </p>

                    <p>
                      <strong>Refund amount:</strong>{" "}
                      {money(request.refundAmount)}
                    </p>

                    {request.refundStatus === "Pending" && (
                      <button
                        className="primary-button"
                        disabled={actionId === request._id}
                        onClick={() => completeRefund(request)}
                      >
                        <Wallet size={15} />
                        Mark refund as completed
                      </button>
                    )}

                    {request.fareDifference !== 0 && (
                      <p>
                        <strong>Fare difference:</strong>{" "}
                        {money(Math.abs(request.fareDifference))}{" "}
                        {request.fareDifference > 0
                          ? "additional amount to collect"
                          : "potential amount to refund"}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}