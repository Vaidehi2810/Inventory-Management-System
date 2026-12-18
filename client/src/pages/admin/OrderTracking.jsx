import { useEffect, useState } from "react";
import { FileText, Search } from "lucide-react";
import api from "../../api/axios";
import CustomerTrackingMap from "../../components/CustomerTrackingMap";
import OrderTrackingTimeline, { STATUS_BADGES } from "../../components/OrderTrackingTimeline";
import OrderInvoiceModal from "../../components/OrderInvoiceModal";
import Pagination from "../../components/Pagination";

const PAGE_SIZE = 6;

export default function OrderTracking() {
  const [orders, setOrders] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [tab, setTab] = useState("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [invoiceOrder, setInvoiceOrder] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/orders");
      setOrders(data);
      if (data.length && !selectedId) {
        setSelectedId(data[0]._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load orders");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const activeStatuses = ["Placed", "Processing", "Dispatched"];
  const pastStatuses = ["Delivered", "Cancelled"];

  const filtered = orders.filter((order) => {
    const matchesTab =
      tab === "all" ||
      (tab === "active" && activeStatuses.includes(order.status)) ||
      (tab === "past" && pastStatuses.includes(order.status));
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      `${order.orderNo} ${order.dispatchNo || ""} ${order.customer?.name || ""} ${order.deliveryBoy?.name || ""} ${order.deliveryBoy?.vehicleNo || ""}`
        .toLowerCase()
        .includes(term);
    return matchesTab && matchesSearch;
  });

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedOrder = orders.find((o) => o._id === selectedId) || paged[0] || null;

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Live Order Tracking</h1>
          <p className="text-secondary mb-0">Track rider location, vehicle route, and step-by-step progress across all orders.</p>
        </div>
        {selectedOrder && (
          <button
            onClick={() => setInvoiceOrder(selectedOrder)}
            className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> View Barcode Invoice
          </button>
        )}
      </div>

      {error && <div className="alert alert-danger mb-0">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm rounded-3 bg-white overflow-hidden">
            <div className="p-3 space-y-3">
              <div className="d-flex gap-1.5 flex-wrap">
                {[
                  { key: "active", label: `Active (${orders.filter((o) => activeStatuses.includes(o.status)).length})` },
                  { key: "past", label: `Past (${orders.filter((o) => pastStatuses.includes(o.status)).length})` },
                  { key: "all", label: `All (${orders.length})` },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => {
                      setTab(t.key);
                      setPage(1);
                    }}
                    className={`btn btn-sm rounded-pill px-3 ${tab === t.key ? "btn-primary" : "btn-light border"}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light border-end-0">
                  <Search className="w-3.5 h-3.5 text-secondary" />
                </span>
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Order #, customer, rider or vehicle..."
                  className="form-control border-start-0"
                />
              </div>

              <div className="space-y-2">
                {paged.map((order) => {
                  const isSelected = selectedOrder?._id === order._id;
                  return (
                    <button
                      key={order._id}
                      type="button"
                      onClick={() => setSelectedId(order._id)}
                      className={`w-100 text-start p-3 rounded-3 border transition ${
                        isSelected
                          ? "border-primary bg-primary-subtle"
                          : "border-light-subtle bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="fw-bold text-slate-900">{order.orderNo}</span>
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_BADGES[order.status]}`}>
                          {order.status}
                        </span>
                      </div>
                      <div className="small text-secondary mt-1">
                        {order.customer?.name || "Customer"} · ₹{order.subtotal}
                      </div>
                      {order.deliveryBoy?.name && (
                        <div className="small text-info-emphasis mt-1">
                          Driver: {order.deliveryBoy.name} ({order.deliveryBoy.vehicleNo || order.deliveryBoy.phone})
                        </div>
                      )}
                    </button>
                  );
                })}
                {!paged.length && (
                  <div className="text-center text-secondary py-5 small">No orders match this filter.</div>
                )}
              </div>
            </div>
            <Pagination
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              currentPage={page}
              onPageChange={setPage}
            />
          </div>
        </div>

        <div className="col-lg-7 space-y-4">
          {selectedOrder ? (
            <>
              <CustomerTrackingMap order={selectedOrder} />
              <div className="card border-0 shadow-sm rounded-3 bg-white p-4">
                <OrderTrackingTimeline order={selectedOrder} />
              </div>
            </>
          ) : (
            <div className="card border-0 shadow-sm rounded-3 bg-white p-5 text-center text-secondary">
              Select an order to view its live tracking map and timeline.
            </div>
          )}
        </div>
      </div>

      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
    </div>
  );
}
