import { useRef, useState } from "react";
import axios from "axios";
import { Camera, CheckCircle2, ImagePlus, Save, UserRound, X } from "lucide-react";
import "./ProfileSettings.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function ProfileSettings({ token, user, onUserUpdated, onBack }) {
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [profilePicture, setProfilePicture] = useState(user?.profilePicture || "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setError("Please choose an image smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProfilePicture(String(reader.result || ""));
      setError("");
    };
    reader.onerror = () => setError("Unable to read this image.");
    reader.readAsDataURL(file);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (fullName.trim().length < 2) {
      setError("Please enter a name with at least 2 characters.");
      return;
    }
    try {
      setSaving(true);
      const response = await axios.put(
        `${API_URL}/auth/profile`,
        { fullName: fullName.trim(), profilePicture },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = response.data.user;
      onUserUpdated?.(updated);
      setMessage("Your profile has been updated.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="profile-settings-page">
      <div className="profile-settings-heading">
        <div>
          <span className="profile-eyebrow">ACCOUNT SETTINGS</span>
          <h1>My profile</h1>
          <p>Keep your account details and profile photo up to date.</p>
        </div>
        <button type="button" className="profile-back-button" onClick={onBack}>Back to dashboard</button>
      </div>

      <form className="profile-settings-card" onSubmit={saveProfile}>
        <div className="profile-photo-column">
          <div className="profile-photo-preview">
            {profilePicture ? <img src={profilePicture} alt="Profile preview" /> : <UserRound size={48} />}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleImage} />
          <button type="button" className="profile-upload-button" onClick={() => fileRef.current?.click()}>
            <Camera size={16} /> Change photo
          </button>
          {profilePicture && (
            <button type="button" className="profile-remove-photo" onClick={() => setProfilePicture("")}>
              <X size={14} /> Remove photo
            </button>
          )}
          <small>JPG, PNG, or WEBP · up to 1.5 MB</small>
        </div>

        <div className="profile-fields">
          {error && <div className="profile-alert error">{error}</div>}
          {message && <div className="profile-alert success"><CheckCircle2 size={16} />{message}</div>}
          <label>Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} required /></label>
          <label>Email address<input value={user?.email || ""} readOnly disabled /></label>
          <label>Account type<input value={user?.role === "admin" ? "Administrator" : "Passenger"} readOnly disabled /></label>
          <button className="profile-save-button" type="submit" disabled={saving}>
            <Save size={17} /> {saving ? "Saving changes..." : "Save profile"}
          </button>
        </div>
      </form>
    </section>
  );
}
