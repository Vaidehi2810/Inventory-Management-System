import { CheckCircle2, Clock, MapPin, Package, Truck, UserCheck, XCircle, Phone, Car, Star, RotateCcw } from "lucide-react";

const STEPS = [
  { key: "Placed", label: "Order Placed", icon: Clock },
  { key: "Processing", label: "Processing & Packed", icon: Package },
  { key: "Dispatched", label: "Dispatched", icon: Truck },
  { key: "Delivered", label: "Delivered", icon: CheckCircle2 },
];

export const STATUS_BADGES = {
  Placed: "bg-blue-100 text-blue-700 border-blue-200",
  Processing: "bg-amber-100 text-amber-700 border-amber-200",
  Dispatched: "bg-cyan-100 text-cyan-700 border-cyan-200",
  Delivered: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Cancelled: "bg-rose-100 text-rose-700 border-rose-200",
};

export default function OrderTrackingTimeline({ order }) {
  if (!order) return null;
  const isCancelled = order.status === "Cancelled";
  const currentStepIndex = STEPS.findIndex((s) => s.key === order.status);
  const historySource = order.statusHistory?.length
    ? [...order.statusHistory].reverse()
    : [
        {
          status: order.status,
          note: `Current order status is ${order.status}`,
          updatedByName: "System",
          timestamp: order.updatedAt || order.createdAt,
        },
      ];
  const seenStatuses = new Set();
  const history = historySource.filter((entry) => {
    if (seenStatuses.has(entry.status)) return false;
    seenStatuses.add(entry.status);
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header summary */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="h5 fw-bold text-slate-900 mb-0">{order.orderNo}</span>
            {order.dispatchNo && (
              <span className="badge text-bg-info text-white">{order.dispatchNo}</span>
            )}
            {order.returnInfo?.status && order.returnInfo.status !== "None" && (
              <span className="badge text-bg-warning d-inline-flex align-items-center gap-1">
                <RotateCcw className="w-3 h-3" /> Return: {order.returnInfo.status}
              </span>
            )}
          </div>
          <p className="small text-secondary mt-1 mb-0">
            Placed on {new Date(order.createdAt).toLocaleString("en-IN")} · {order.items?.length || 0} item(s) · ₹{order.subtotal}
          </p>
        </div>
        <span className={`text-xs font-bold px-3 py-1.5 rounded-full border ${STATUS_BADGES[order.status] || "bg-slate-100 text-slate-700"}`}>
          {order.status}
        </span>
      </div>

      {/* Step-by-step progress */}
      {isCancelled ? (
        <div className="d-flex align-items-center gap-3 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-rose-700">
          <XCircle className="w-6 h-6 shrink-0" />
          <div>
            <p className="fw-bold small mb-0">Order Cancelled</p>
            <p className="small text-rose-600 mb-0">This order was cancelled and will not be dispatched.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const completed = currentStepIndex >= idx;
            const isCurrent = currentStepIndex === idx;
            return (
              <div
                key={step.key}
                className={`rounded-2xl border p-3 transition ${
                  completed
                    ? isCurrent
                      ? "bg-indigo-50 border-indigo-300 shadow-sm"
                      : "bg-emerald-50/70 border-emerald-200"
                    : "bg-white border-slate-200 opacity-65"
                }`}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div
                    className={`w-8 h-8 rounded-xl d-flex align-items-center justify-content-center ${
                      completed
                        ? isCurrent
                          ? "bg-indigo-600 text-white"
                          : "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="small fw-bold text-slate-400">0{idx + 1}</span>
                </div>
                <p className={`small fw-bold mb-0 ${completed ? "text-slate-900" : "text-slate-500"}`}>
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Delivery Boy & Address */}
      <div className="row g-3">
        <div className="col-md-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 h-100">
            <div className="d-flex align-items-center gap-2 small fw-bold text-uppercase text-secondary mb-2">
              <UserCheck className="w-4 h-4 text-cyan-600" />
              <span>Driver / Delivery Details</span>
            </div>
            {order.deliveryBoy?.name ? (
              <div className="space-y-1 small">
                <p className="fw-bold text-slate-900 mb-0">{order.deliveryBoy.name}</p>
                {order.deliveryBoy.phone && (
                  <p className="text-secondary d-flex align-items-center gap-2 mb-0">
                    <Phone className="w-3.5 h-3.5" /> {order.deliveryBoy.phone}
                  </p>
                )}
                {order.deliveryBoy.vehicleNo && (
                  <p className="text-secondary d-flex align-items-center gap-2 mb-0">
                    <Car className="w-3.5 h-3.5" /> Vehicle: {order.deliveryBoy.vehicleNo}
                  </p>
                )}
              </div>
            ) : (
              <p className="small text-secondary mb-0">Driver will be assigned at dispatch.</p>
            )}
          </div>
        </div>

        <div className="col-md-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 h-100">
            <div className="d-flex align-items-center gap-2 small fw-bold text-uppercase text-secondary mb-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <span>Delivery Destination</span>
            </div>
            <p className="small fw-semibold text-slate-800 mb-1">
              {order.shippingAddress?.address || "Standard Delivery Address"}
            </p>
            <p className="small text-secondary mb-0">
              {[order.shippingAddress?.city, order.shippingAddress?.pincode].filter(Boolean).join(" - ") || "Local Zone"}
              {order.shippingAddress?.phone ? ` · ${order.shippingAddress.phone}` : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Customer Rating if submitted */}
      {order.rating?.stars && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div className="d-flex align-items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span className="small fw-bold text-slate-900">Customer Rating: {order.rating.stars} / 5</span>
            {order.rating.comment && <span className="small text-secondary">— "{order.rating.comment}"</span>}
          </div>
        </div>
      )}

      {/* Activity Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="small fw-bold text-uppercase text-secondary mb-3">Tracking Updates</p>
        <div className="space-y-3">
          {history.map((entry, idx) => (
            <div key={idx} className="d-flex align-items-start gap-3">
              <div className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${idx === 0 ? "bg-indigo-600 ring-4 ring-indigo-100" : "bg-slate-300"}`} />
              <div className="flex-grow-1 min-w-0">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <span className="small fw-bold text-slate-800">{entry.status}</span>
                  <span className="text-secondary" style={{ fontSize: "11px" }}>
                    {entry.timestamp ? new Date(entry.timestamp).toLocaleString("en-IN") : ""}
                  </span>
                </div>
                {entry.note && <p className="small text-secondary mt-0.5 mb-0">{entry.note}</p>}
                {entry.updatedByName && (
                  <p className="text-muted mt-0.5 mb-0" style={{ fontSize: "11px" }}>Updated by {entry.updatedByName}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
