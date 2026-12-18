import { useEffect, useState } from "react";
import { CheckCircle2, Eye, FileText, Lock, Play, RefreshCw, RotateCcw, Truck, X } from "lucide-react";
import api from "../../api/axios";
import OrderTrackingTimeline, { STATUS_BADGES } from "../../components/OrderTrackingTimeline";
import DispatchModal from "../../components/DispatchModal";
import OrderInvoiceModal from "../../components/OrderInvoiceModal";
import Pagination from "../../components/Pagination";

const ALL_STATUSES = ["Placed", "Processing", "Dispatched", "Delivered", "Cancelled"];
const PAGE_SIZE = 8;

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [filterStatus, setFilterStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusModalOrder, setStatusModalOrder] = useState(null);
  const [dispatchOrder, setDispatchOrder] = useState(null);
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  const load = () =>
    api
      .get("/orders")
      .then((res) => setOrders(res.data))
      .catch((err) => setError(err.response?.data?.message || "Unable to load orders"));

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (order, status) => {
    setError("");
    setNotice("");
    if (order.status === "Delivered") {
      return setError("Delivered orders are locked and cannot be modified.");
    }
    if (status === "Dispatched" && (!order.deliveryBoy?.name || !order.deliveryBoy?.vehicleNo)) {
      setDispatchOrder(order);
      return;
    }
    try {
      await api.patch(`/orders/${order._id}/status`, { status });
      setNotice(`${order.orderNo} updated to ${status}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update order");
    }
  };

  const confirmDispatch = async (order, payload) => {
    await api.patch(`/orders/${order._id}/dispatch`, payload);
    setNotice(`${order.orderNo} dispatched with driver ${payload.deliveryBoy.name} (${payload.deliveryBoy.vehicleNo}). Customer notified.`);
    await load();
  };

  const handleReturn = async (order) => {
    const reason = window.prompt(
      `Enter return reason for ${order.orderNo}:`,
      order.returnInfo?.reason || "Damaged / Customer Return",
    );
    if (!reason || !reason.trim()) return;
    setError("");
    setNotice("");
    try {
      await api.post(`/orders/${order._id}/return`, { reason: reason.trim() });
      setNotice(`Return processed and stock restored for ${order.orderNo}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to process return");
    }
  };

  const filtered = orders.filter((order) => {
    const matchesStatus = filterStatus === "All" || order.status === filterStatus;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      `${order.orderNo} ${order.customer?.name || ""} ${order.customer?.email || ""} ${order.deliveryBoy?.name || ""}`
        .toLowerCase()
        .includes(term);
    return matchesStatus && matchesSearch;
  });

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Order Management</h1>
          <p className="text-secondary mb-0">
            Process customer orders, manage status, view barcode invoices, and handle returns.
          </p>
        </div>
        <button className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5" onClick={load}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}
      {notice && <div className="alert alert-success mb-0">{notice}</div>}

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 bg-white p-3 rounded-3 shadow-sm border border-slate-200">
        <div className="d-flex flex-wrap gap-1.5">
          {["All", ...ALL_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => {
                setFilterStatus(st);
                setPage(1);
              }}
              className={`btn btn-sm rounded-pill px-3 ${
                filterStatus === st ? "btn-primary" : "btn-light text-slate-600"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search order #, customer, driver..."
          className="form-control form-control-sm"
          style={{ maxWidth: 280 }}
        />
      </div>

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Change Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((order) => {
                const isDelivered = order.status === "Delivered";
                return (
                  <tr key={order._id}>
                    <td>
                      <div className="fw-bold text-slate-900">{order.orderNo}</div>
                      <div className="small text-secondary">
                        {new Date(order.createdAt).toLocaleDateString("en-IN")}
                      </div>
                    </td>
                    <td>
                      <div className="fw-medium">{order.customer?.name || "-"}</div>
                      <div className="small text-secondary">{order.customer?.phone || order.customer?.email}</div>
                    </td>
                    <td className="small">
                      {order.items?.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                    </td>
                    <td className="fw-semibold">₹{order.subtotal}</td>
                    <td>
                      <div className="d-flex flex-column gap-1 align-items-start">
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[order.status] || "bg-slate-100"}`}>
                          {order.status}
                        </span>
                        {order.returnInfo?.status && order.returnInfo.status !== "None" && (
                          <span className="badge text-bg-warning">Return: {order.returnInfo.status}</span>
                        )}
                      </div>
                    </td>
                    <td style={{ minWidth: 165 }}>
                      <div className="d-flex align-items-center gap-1.5">
                        <select
                          aria-label={`Change status for ${order.orderNo}`}
                          className="form-select form-select-sm"
                          value={order.status}
                          disabled={isDelivered}
                          onChange={(e) => updateStatus(order, e.target.value)}
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        {isDelivered && <Lock className="w-4 h-4 text-secondary shrink-0" title="Locked after delivery" />}
                      </div>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1.5">
                        {!isDelivered && order.status === "Placed" && (
                          <button
                            className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1"
                            onClick={() => updateStatus(order, "Processing")}
                          >
                            <Play className="w-3.5 h-3.5" /> Process Order
                          </button>
                        )}
                        {!isDelivered && order.status === "Processing" && (
                          <button
                            className="btn btn-sm btn-info text-white d-inline-flex align-items-center gap-1"
                            onClick={() => setDispatchOrder(order)}
                          >
                            <Truck className="w-3.5 h-3.5" /> Dispatch
                          </button>
                        )}
                        {!isDelivered && order.status === "Dispatched" && (
                          <button
                            className="btn btn-sm btn-success d-inline-flex align-items-center gap-1"
                            onClick={() => updateStatus(order, "Delivered")}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                          </button>
                        )}
                        {isDelivered && order.returnInfo?.status !== "Returned" && (
                          <button
                            className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                            onClick={() => handleReturn(order)}
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Return Product
                          </button>
                        )}
                        <button
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                          onClick={() => setInvoiceOrder(order)}
                        >
                          <FileText className="w-3.5 h-3.5" /> Invoice
                        </button>
                        <button
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                          onClick={() => setStatusModalOrder(order)}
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
                  <td colSpan="7" className="text-center text-secondary p-5">
                    No matching orders found.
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

      {/* Show Status Modal */}
      {statusModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900 mb-0">Order Status &amp; Tracking</h3>
              <button
                type="button"
                onClick={() => setStatusModalOrder(null)}
                className="btn btn-sm btn-light"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <OrderTrackingTimeline order={statusModalOrder} />
            </div>
          </div>
        </div>
      )}

      {dispatchOrder && (
        <DispatchModal
          order={dispatchOrder}
          onClose={() => setDispatchOrder(null)}
          onConfirm={confirmDispatch}
        />
      )}

      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
    </div>
  );
}
