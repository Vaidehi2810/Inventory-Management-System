import { useState } from "react";
import { Truck, X } from "lucide-react";

export default function DispatchModal({ order, onClose, onConfirm }) {
  const [name, setName] = useState(order?.deliveryBoy?.name || "");
  const [phone, setPhone] = useState(order?.deliveryBoy?.phone || "");
  const [vehicleNo, setVehicleNo] = useState(order?.deliveryBoy?.vehicleNo || "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!order) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const digits = phone.replace(/[\s\-+()]/g, "");
    if (!name.trim()) return setError("Driver / Delivery Boy name is required.");
    if (!/^[0-9]{10,15}$/.test(digits)) return setError("Enter a valid 10-digit driver mobile number.");
    if (!vehicleNo.trim()) return setError("Vehicle number is mandatory for dispatch.");

    setSaving(true);
    try {
      await onConfirm(order, {
        deliveryBoy: {
          name: name.trim(),
          phone: phone.trim(),
          vehicleNo: vehicleNo.trim().toUpperCase(),
        },
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create dispatch");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-100 overflow-hidden">
        <div className="d-flex align-items-center justify-content-between px-4 py-3 border-bottom bg-light">
          <div className="d-flex align-items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-100 text-cyan-700 d-flex align-items-center justify-content-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="h6 fw-bold text-slate-900 mb-0">
                {order.status === "Dispatched" ? "Update Dispatch Details" : "Create Dispatch"}
              </h3>
              <p className="small text-secondary mb-0">
                {order.orderNo} · {order.customer?.name || "Customer"}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn btn-sm btn-light" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-4 space-y-3">
          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

          <div>
            <label className="form-label small fw-bold">
              Driver / Delivery Boy Name <span className="text-danger">*</span>
            </label>
            <input
              required
              placeholder="e.g. Rahul Patel"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="form-control"
            />
          </div>

          <div>
            <label className="form-label small fw-bold">
              Driver Mobile Number <span className="text-danger">*</span>
            </label>
            <input
              required
              type="tel"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="form-control"
            />
          </div>

          <div>
            <label className="form-label small fw-bold">
              Vehicle Number <span className="text-danger">*</span>
            </label>
            <input
              required
              placeholder="e.g. GJ-01-AB-1234"
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              className="form-control"
            />
          </div>

          <div>
            <label className="form-label small fw-bold">Dispatch Note (Optional)</label>
            <input
              placeholder="Out for delivery from main hub"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="form-control"
            />
          </div>

          <div className="small text-secondary bg-light p-2.5 rounded border">
            Customer will automatically receive a dispatch notification with order &amp; live tracking details.
          </div>

          <div className="d-flex justify-content-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn btn-light border">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-info text-white fw-semibold">
              {saving ? "Saving..." : order.status === "Dispatched" ? "Update Dispatch" : "Confirm Dispatch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
