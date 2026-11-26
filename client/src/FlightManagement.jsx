import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  Plane,
  CalendarDays,
  Clock3,
  MapPin,
  Armchair,
  PhilippinePeso,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
}).format(new Date());

const EMPTY_FORM = {
  flightNumber: "",
  airline: "Shaina Airlines",
  origin: "",
  originCode: "",
  destination: "",
  destinationCode: "",
  departureDate: "",
  departureTime: "",
  arrivalTime: "",
  price: "",
  availableSeats: "100",
  status: "Scheduled",
};

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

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

export default function FlightManagement({ token }) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFlight, setEditingFlight] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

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

  

const loadFlights = useCallback(
  async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }

    setError("");

    try {
      const response = await api.get("/flights/admin/all", {
        params: {
          search: search.trim(),
          status: statusFilter,
          page: 1,
          limit: 500,
        },
        headers: {
          "Cache-Control": "no-cache",
        },
      });

      const receivedFlights = response.data?.flights;

      if (!Array.isArray(receivedFlights)) {
        throw new Error("Invalid flight records received.");
      }

      setFlights(receivedFlights);

      console.log("Admin flight records updated:", {
        total: response.data.total,
        returned: receivedFlights.length,
        search: search.trim(),
      });
    } catch (err) {
      console.error(
        "Load flights error:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.message ||
          "Unable to load flight records."
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  },
  [api, search, statusFilter]
);



// Load results when search or status filter changes.
useEffect(() => {
  const timer = setTimeout(() => {
    loadFlights();
  }, 300);

  return () => clearTimeout(timer);
}, [loadFlights]);

// Automatically refresh seat counts every 10 seconds.
useEffect(() => {
  const timer = setInterval(() => {
    loadFlights({ silent: true });
  }, 10000);

  return () => clearInterval(timer);
}, [loadFlights]);


  const filteredFlights = useMemo(() => {
    const term = search.trim().toLowerCase();

    return flights.filter((flight) => {
      const matchesSearch = [
        flight.flightNumber,
        flight.airline,
        flight.origin,
        flight.originCode,
        flight.destination,
        flight.destinationCode,
        flight.status,
      ].some((value) =>
        String(value || "").toLowerCase().includes(term)
      );

      const matchesStatus =
        statusFilter === "All" ||
        flight.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [flights, search, statusFilter]);

  const openAddModal = () => {
    setEditingFlight(null);
    setForm(EMPTY_FORM);
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const openEditModal = (flight) => {
    setEditingFlight(flight);

    setForm({
      flightNumber: flight.flightNumber || "",
      airline: flight.airline || "Shaina Airlines",
      origin: flight.origin || "",
      originCode: flight.originCode || "",
      destination: flight.destination || "",
      destinationCode: flight.destinationCode || "",
      departureDate: flight.departureDate
        ? new Date(flight.departureDate).toISOString().slice(0, 10)
        : "",
      departureTime: flight.departureTime || "",
      arrivalTime: flight.arrivalTime || "",
      price: String(flight.price ?? ""),
      availableSeats: String(flight.availableSeats ?? 0),
      status: flight.status || "Scheduled",
    });

    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingFlight(null);
    setForm(EMPTY_FORM);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!editingFlight && form.departureDate < today) {
      setError("Flight date cannot be in the past.");
      return;
    }

    if (form.originCode.trim().toUpperCase() ===
        form.destinationCode.trim().toUpperCase()) {
      setError("Origin and destination airport codes must be different.");
      return;
    }

    if (Number(form.price) < 0 || Number(form.availableSeats) < 0) {
      setError("Price and available seats cannot be negative.");
      return;
    }

    const payload = {
      ...form,
      flightNumber: form.flightNumber.trim().toUpperCase(),
      airline: form.airline.trim(),
      origin: form.origin.trim(),
      originCode: form.originCode.trim().toUpperCase(),
      destination: form.destination.trim(),
      destinationCode: form.destinationCode.trim().toUpperCase(),
      departureDate: form.departureDate,
      price: Number(form.price),
      availableSeats: Number(form.availableSeats),
    };

    setSaving(true);

    try {
      if (editingFlight) {
        await api.put(
          `/flights/${editingFlight._id}`,
          payload
        );
        setSuccess("Flight updated successfully.");
      } else {
        await api.post("/flights", payload);
        setSuccess("Flight added successfully.");
      }

      setModalOpen(false);
      setEditingFlight(null);
      setForm(EMPTY_FORM);
      await loadFlights();
    } catch (err) {
      console.error("Save flight error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to save flight. Please check the information."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (flight) => {
    const confirmed = window.confirm(
      `Delete flight ${flight.flightNumber} (${flight.originCode} → ${flight.destinationCode})?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/flights/${flight._id}`);
      setSuccess(`${flight.flightNumber} was deleted.`);
      await loadFlights();
    } catch (err) {
      console.error("Delete flight error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to delete this flight."
      );
    }
  };

  const statusClass = (status) =>
    String(status || "Scheduled").toLowerCase();

  return (
    <section className="flight-management">
      <div className="fm-toolbar">
        <div className="fm-toolbar-copy">
          <span className="fm-kicker">FLIGHT OPERATIONS</span>
          <h2>All flights</h2>
          <p>Manage schedules, routes, prices, seats, and flight status.</p>
        </div>

        <div className="fm-toolbar-actions">
          <button
            className="fm-refresh"
            onClick={loadFlights}
            disabled={loading}
            type="button"
          >
            <RefreshCw size={16} className={loading ? "fm-spin" : ""} />
            Refresh
          </button>

          <button
            className="fm-add-button"
            onClick={openAddModal}
            type="button"
          >
            <Plus size={18} />
            Add flight
          </button>
        </div>
      </div>

      <div className="fm-summary">
        <div>
          <span>Total flights</span>
          <strong>{flights.length}</strong>
        </div>
        <div>
          <span>Scheduled</span>
          <strong>{flights.filter((f) => f.status === "Scheduled").length}</strong>
        </div>
        <div>
          <span>Delayed</span>
          <strong>{flights.filter((f) => f.status === "Delayed").length}</strong>
        </div>
        <div>
          <span>Cancelled</span>
          <strong>{flights.filter((f) => f.status === "Cancelled").length}</strong>
        </div>
      </div>

      {error && !modalOpen && (
        <div className="fm-alert fm-alert-error">{error}</div>
      )}

      {success && (
        <div className="fm-alert fm-alert-success">{success}</div>
      )}

      <div className="fm-list-panel">
        <div className="fm-list-heading">
          <div>
            <h3>Flight records</h3>
            <span>{filteredFlights.length} result(s)</span>
          </div>

          <div className="fm-filters">
            <label className="fm-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search flight, route, airline..."
              />
            </label>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by flight status"
            >
              <option value="All">All statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Delayed">Delayed</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="fm-empty">Loading flight records...</div>
        ) : filteredFlights.length === 0 ? (
          <div className="fm-empty">
            <Plane size={30} />
            <strong>No flights found</strong>
            <span>Try another search or add a new flight.</span>
          </div>
        ) : (
          <div className="fm-table-wrap">
            <table className="fm-table">
              <thead>
                <tr>
                  <th>Flight</th>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Time</th>
                  <th>Price</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredFlights.map((flight) => (
                  <tr key={flight._id}>
                    <td>
                      <strong className="fm-flight-number">
                        {flight.flightNumber}
                      </strong>
                      <small>{flight.airline}</small>
                    </td>

                    <td>
                      <strong>{flight.originCode} → {flight.destinationCode}</strong>
                      <small>{flight.origin} to {flight.destination}</small>
                    </td>

                    <td>
                      <span className="fm-cell-icon">
                        <CalendarDays size={14} />
                        {formatDate(flight.departureDate)}
                      </span>
                    </td>

                    <td>
                      <span className="fm-cell-icon">
                        <Clock3 size={14} />
                        {flight.departureTime} – {flight.arrivalTime}
                      </span>
                    </td>

                    <td><strong>{money(flight.price)}</strong></td>

                    <td>
                      <span className="fm-cell-icon">
                        <Armchair size={14} />
                        {flight.availableSeats}
                      </span>
                    </td>

                    <td>
                      <span className={`fm-status ${statusClass(flight.status)}`}>
                        {flight.status}
                      </span>
                    </td>

                    <td>
                      <div className="fm-row-actions">
                        <button
                          type="button"
                          className="fm-icon-button"
                          title="Edit flight"
                          onClick={() => openEditModal(flight)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          className="fm-icon-button danger"
                          title="Delete flight"
                          onClick={() => handleDelete(flight)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fm-modal-backdrop" onMouseDown={closeModal}>
          <section
            className="fm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fm-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="fm-modal-heading">
              <div>
                <span className="fm-kicker">
                  FLIGHT INFORMATION
                </span>
                <h2 id="fm-modal-title">
                  {editingFlight ? "Edit flight" : "Add new flight"}
                </h2>
              </div>

              <button
                type="button"
                className="fm-modal-close"
                onClick={closeModal}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            {error && <div className="fm-alert fm-alert-error">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="fm-form-grid">
                <label>
                  Flight number *
                  <input
                    name="flightNumber"
                    value={form.flightNumber}
                    onChange={handleChange}
                    placeholder="e.g. SA101"
                    required
                  />
                </label>

                <label>
                  Airline *
                  <input
                    name="airline"
                    value={form.airline}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label>
                  Origin city *
                  <input
                    name="origin"
                    value={form.origin}
                    onChange={handleChange}
                    placeholder="e.g. Cebu"
                    required
                  />
                </label>

                <label>
                  Origin airport code *
                  <input
                    name="originCode"
                    value={form.originCode}
                    onChange={handleChange}
                    placeholder="e.g. CEB"
                    maxLength={5}
                    required
                  />
                </label>

                <label>
                  Destination city *
                  <input
                    name="destination"
                    value={form.destination}
                    onChange={handleChange}
                    placeholder="e.g. Manila"
                    required
                  />
                </label>

                <label>
                  Destination airport code *
                  <input
                    name="destinationCode"
                    value={form.destinationCode}
                    onChange={handleChange}
                    placeholder="e.g. MNL"
                    maxLength={5}
                    required
                  />
                </label>

                <label>
                  Departure date *
                  <input
                    type="date"
                    name="departureDate"
                    min={today}
                    value={form.departureDate}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label>
                  Departure time *
                  <input
                    type="time"
                    name="departureTime"
                    value={form.departureTime}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label>
                  Arrival time *
                  <input
                    type="time"
                    name="arrivalTime"
                    value={form.arrivalTime}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label>
                  Ticket price (₱) *
                  <input
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                    required
                  />
                </label>

                <label>
                  Available seats *
                  <input
                    type="number"
                    name="availableSeats"
                    value={form.availableSeats}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    required
                  />
                </label>

                <label>
                  Flight status *
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    required
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Completed">Completed</option>
                  </select>
                </label>
              </div>

              <div className="fm-form-note">
                Fields marked with * are required. Airport codes must be different.
              </div>

              <div className="fm-modal-actions">
                <button
                  type="button"
                  className="fm-cancel-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="fm-add-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingFlight
                    ? "Save changes"
                    : "Add flight"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
