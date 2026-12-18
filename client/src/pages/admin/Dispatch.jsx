import { useEffect, useState } from "react";
import { CheckCircle2, Eye, Lock, Phone, RefreshCw, Truck, UserCheck, Car, X } from "lucide-react";
import api from "../../api/axios";
import DispatchModal from "../../components/DispatchModal";
import OrderTrackingTimeline, { STATUS_BADGES } from "../../components/OrderTrackingTimeline";
import Pagination from "../../components/Pagination";

const PAGE_SIZE = 8;

export default function Dispatch() {
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dispatchModalOrder, setDispatchModalOrder] = useState(null);
  const [trackingOrder, setTrackingOrder] = useState(null);

  const load = () =>
    api
      .get("/orders")
      .then((res) => setOrders(res.data))
      .catch((err) => setError(err.response?.data?.message || "Unable to load dispatch records"));

  useEffect(() => {
    load();
  }, []);

  const relevantOrders = orders.filter((o) =>
    ["Processing", "Dispatched", "Delivered"].includes(o.status),
  );

  const filtered = relevantOrders.filter((o) => {
    if (tab === "ready") return o.status === "Processing";
    if (tab === "dispatched") return o.status === "Dispatched";
    if (tab === "delivered") return o.status === "Delivered";
    return true;
  });

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDispatchConfirm = async (order, payload) => {
    await api.patch(`/orders/${order._id}/dispatch`, payload);
    setNotice(
      `Dispatch created for ${order.orderNo} — driver ${payload.deliveryBoy.name} (${payload.deliveryBoy.vehicleNo}). Customer notified.`,
    );
    await load();
  };

  const markDelivered = async (order) => {
    try {
      await api.patch(`/orders/${order._id}/status`, { status: "Delivered" });
      setNotice(`${order.orderNo} marked as Delivered.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update delivery status");
    }
  };

  const readyCount = relevantOrders.filter((o) => o.status === "Processing").length;
  const activeCount = relevantOrders.filter((o) => o.status === "Dispatched").length;
  const deliveredCount = relevantOrders.filter((o) => o.status === "Delivered").length;

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Manage Dispatch &amp; Delivery</h1>
          <p className="text-secondary mb-0">
            Assign mandatory driver &amp; vehicle details and monitor active dispatches.
          </p>
        </div>
        <button className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5" onClick={load}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {notice && <div className="alert alert-success mb-0">{notice}</div>}

      <div className="row g-3">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-3 p-3 bg-white">
            <div className="small text-secondary fw-semibold">Ready for Dispatch (Processing)</div>
            <div className="h3 fw-bold text-amber-600 mb-0 mt-1">{readyCount}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-3 p-3 bg-white">
            <div className="small text-secondary fw-semibold">Dispatched (In Transit)</div>
            <div className="h3 fw-bold text-cyan-600 mb-0 mt-1">{activeCount}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-3 p-3 bg-white">
            <div className="small text-secondary fw-semibold">Delivered (Locked)</div>
            <div className="h3 fw-bold text-emerald-600 mb-0 mt-1">{deliveredCount}</div>
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 bg-white p-3 rounded-3 shadow-sm border border-slate-200">
        {[
          { key: "all", label: `All Dispatch Queue (${relevantOrders.length})` },
          { key: "ready", label: `Ready to Dispatch (${readyCount})` },
          { key: "dispatched", label: `Dispatched (${activeCount})` },
          { key: "delivered", label: `Delivered (${deliveredCount})` },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => {
              setTab(item.key);
              setPage(1);
            }}
            className={`btn btn-sm rounded-pill px-3 ${tab === item.key ? "btn-primary" : "btn-light text-slate-600"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Dispatch / Order</th>
                <th>Customer &amp; Address</th>
                <th>Driver &amp; Vehicle Details</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((order) => {
                const isDelivered = order.status === "Delivered";
                return (
                  <tr key={order._id}>
                    <td>
                      <div className="fw-bold text-slate-900">{order.dispatchNo || "Pending Dispatch"}</div>
                      <div className="small text-indigo-600 fw-semibold">{order.orderNo}</div>
                      <div className="small text-secondary">₹{order.subtotal} · {order.items?.length || 0} item(s)</div>
                    </td>
                    <td>
                      <div className="fw-semibold">{order.customer?.name || "Customer"}</div>
                      <div className="small text-secondary">
                        {order.shippingAddress?.address || "Standard Address"}
                        {order.shippingAddress?.city ? `, ${order.shippingAddress.city}` : ""}
                      </div>
                    </td>
                    <td>
                      {order.deliveryBoy?.name ? (
                        <div className="rounded-3 bg-cyan-50/70 border border-cyan-200 p-2.5 small">
                          <div className="fw-bold text-slate-900 d-flex align-items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-cyan-700" />
                            {order.deliveryBoy.name}
                          </div>
                          <div className="text-slate-600 d-flex align-items-center gap-1.5 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {order.deliveryBoy.phone}
                          </div>
                          <div className="text-slate-600 d-flex align-items-center gap-1.5 mt-0.5">
                            <Car className="w-3 h-3 text-slate-400" />
                            {order.deliveryBoy.vehicleNo || "-"}
                          </div>
                        </div>
                      ) : (
                        <span className="small text-amber-600 fw-semibold">Unassigned — ready for dispatch</span>
                      )}
                    </td>
                    <td>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[order.status]}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1.5">
                        {order.status === "Processing" && (
                          <button
                            onClick={() => setDispatchModalOrder(order)}
                            className="btn btn-sm btn-info text-white d-inline-flex align-items-center gap-1"
                          >
                            <Truck className="w-3.5 h-3.5" /> Create Dispatch
                          </button>
                        )}
                        {order.status === "Dispatched" && (
                          <>
                            <button
                              onClick={() => setDispatchModalOrder(order)}
                              className="btn btn-sm btn-outline-info"
                            >
                              Edit Driver
                            </button>
                            <button
                              onClick={() => markDelivered(order)}
                              className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Deliver
                            </button>
                          </>
                        )}
                        {isDelivered && (
                          <span className="btn btn-sm btn-light disabled d-inline-flex align-items-center gap-1">
                            <Lock className="w-3.5 h-3.5" /> Locked
                          </span>
                        )}
                        <button
                          onClick={() => setTrackingOrder(order)}
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> Show Status
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!paged.length && (
                <tr>
                  <td colSpan="5" className="text-center text-secondary p-5">
                    No orders in this dispatch view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>

      {dispatchModalOrder && (
        <DispatchModal
          order={dispatchModalOrder}
          onClose={() => setDispatchModalOrder(null)}
          onConfirm={handleDispatchConfirm}
        />
      )}

      {trackingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900 mb-0">Dispatch &amp; Delivery Status</h3>
              <button
                type="button"
                onClick={() => setTrackingOrder(null)}
                className="btn btn-sm btn-light"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <OrderTrackingTimeline order={trackingOrder} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
