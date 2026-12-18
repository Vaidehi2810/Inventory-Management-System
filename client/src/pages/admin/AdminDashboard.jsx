import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  IndianRupee,
  AlertTriangle,
  ShoppingCart,
  ArrowRight,
  Truck,
  MapPin,
  PackagePlus,
  CheckCircle2,
  Clock,
} from "lucide-react";
import api from "../../api/axios";

function StatCard({ label, value, subtitle, icon: Icon, tone, to }) {
  return (
    <Link to={to} className="text-decoration-none">
      <div className={`admin-stat-card border-0 shadow-sm h-100 ${tone}`}>
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <p className="text-uppercase small fw-bold opacity-75 mb-2">{label}</p>
            <h2 className="fw-bold mb-1">{value}</h2>
            {subtitle && <div className="small opacity-75">{subtitle}</div>}
          </div>
          <div className="admin-stat-icon">
            <Icon className="w-5 h-5" />
          </div>
        </div>
        <div className="small mt-3 fw-semibold d-flex align-items-center gap-1">
          <span>Open module</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </div>
      </div>
    </Link>
  );
}

export default function AdminDashboard() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/products"), api.get("/orders")])
      .then(([productResponse, orderResponse]) => {
        setProducts(productResponse.data);
        setOrders(orderResponse.data);
      })
      .catch((err) => setError(err.response?.data?.message || "Unable to load dashboard data"));
  }, []);

  const stockValue = products.reduce(
    (sum, product) => sum + product.quantity * (product.costPrice || 0),
    0,
  );
  const lowStock = products.filter((product) => product.quantity <= product.minStock);
  const pendingOrders = orders.filter((order) => ["Placed", "Processing"].includes(order.status));
  const activeDispatches = orders.filter((order) => order.status === "Dispatched");
  const deliveredOrders = orders.filter((order) => order.status === "Delivered");

  return (
    <div className="admin-overview space-y-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div>
          <h1 className="h3 fw-bold text-slate-900 mb-1">Dashboard Overview</h1>
          <p className="text-secondary mb-0">Monitor inventory health, orders, and dispatch activity.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/admin/stock-in" className="btn btn-sm btn-outline-primary px-3 py-2 d-inline-flex align-items-center gap-1.5">
            <PackagePlus className="w-4 h-4" /> Stock In
          </Link>
          <Link to="/admin/orders" className="btn btn-sm btn-primary px-3 py-2 d-inline-flex align-items-center gap-1.5">
            <ShoppingCart className="w-4 h-4" /> Start Process Order
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Total Products"
            value={products.length}
            subtitle="Active catalog SKUs"
            icon={Package}
            tone="admin-card-indigo"
            to="/admin/products"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Stock Value"
            value={`₹${stockValue.toLocaleString("en-IN")}`}
            subtitle="Current inventory worth"
            icon={IndianRupee}
            tone="admin-card-green"
            to="/admin/stock"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Low Stock Alerts"
            value={lowStock.length}
            subtitle="Needs replenishment"
            icon={AlertTriangle}
            tone="admin-card-red"
            to="/admin/products"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Pending / Processing"
            value={pendingOrders.length}
            subtitle={`${activeDispatches.length} in transit`}
            icon={ShoppingCart}
            tone="admin-card-blue"
            to="/admin/orders"
          />
        </div>
      </div>

      {/* Interactive Status Strip */}
      <div className="row g-3">
        <div className="col-md-4">
          <Link to="/admin/orders" className="text-decoration-none">
            <div className="card border-0 shadow-sm rounded-3 p-3 bg-white hover-shadow transition">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small text-secondary fw-semibold">New Placed Orders</div>
                  <div className="h4 fw-bold text-primary mb-0 mt-1">
                    {orders.filter((o) => o.status === "Placed").length}
                  </div>
                </div>
                <Clock className="w-7 h-7 text-primary opacity-75" />
              </div>
            </div>
          </Link>
        </div>
        <div className="col-md-4">
          <Link to="/admin/dispatch" className="text-decoration-none">
            <div className="card border-0 shadow-sm rounded-3 p-3 bg-white hover-shadow transition">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small text-secondary fw-semibold">Active Dispatches</div>
                  <div className="h4 fw-bold text-info mb-0 mt-1">{activeDispatches.length}</div>
                </div>
                <Truck className="w-7 h-7 text-info opacity-75" />
              </div>
            </div>
          </Link>
        </div>
        <div className="col-md-4">
          <Link to="/admin/tracking" className="text-decoration-none">
            <div className="card border-0 shadow-sm rounded-3 p-3 bg-white hover-shadow transition">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small text-secondary fw-semibold">Completed Deliveries</div>
                  <div className="h4 fw-bold text-success mb-0 mt-1">{deliveredOrders.length}</div>
                </div>
                <CheckCircle2 className="w-7 h-7 text-success opacity-75" />
              </div>
            </div>
          </Link>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-xl-8">
          <div className="card admin-panel border-0 shadow-sm h-100 bg-white">
            <div className="card-header bg-white border-0 d-flex justify-content-between align-items-center pt-4 px-4">
              <h2 className="h5 fw-bold mb-0">Recent Orders</h2>
              <Link to="/admin/orders" className="btn btn-sm btn-outline-primary">View all</Link>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Order</th>
                    <th>Customer Name</th>
                    <th>Driver Details</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 6).map((order) => (
                    <tr key={order._id}>
                      <td className="fw-semibold">{order.orderNo}</td>
                      <td className="fw-medium">
                        {order.customer?.name || order.customer?.email || "Walk-in Customer"}
                      </td>
                      <td className="small text-secondary">
                        {order.deliveryBoy?.name
                          ? `${order.deliveryBoy.name} (${order.deliveryBoy.vehicleNo || order.deliveryBoy.phone})`
                          : "Unassigned"}
                      </td>
                      <td className="fw-semibold">₹{order.subtotal}</td>
                      <td>
                        <span className={`badge rounded-pill admin-status-${String(order.status).toLowerCase()}`}>
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!orders.length && (
                    <tr>
                      <td colSpan="5" className="text-center text-secondary py-5">No orders have been placed.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-xl-4">
          <div className="card admin-panel border-0 shadow-sm h-100 bg-white">
            <div className="card-header bg-white border-0 pt-4 px-4">
              <h2 className="h5 fw-bold mb-0">Low Stock Alerts</h2>
            </div>
            <div className="card-body px-4">
              {lowStock.length ? (
                lowStock.slice(0, 6).map((product) => (
                  <div key={product._id} className="d-flex justify-content-between align-items-center border-bottom py-2.5">
                    <div>
                      <div className="fw-semibold">{product.name}</div>
                      <small className="text-secondary">Minimum: {product.minStock}</small>
                    </div>
                    <span className="badge text-bg-danger">{product.quantity} left</span>
                  </div>
                ))
              ) : (
                <p className="text-success mb-0 py-3">All products are sufficiently stocked.</p>
              )}
              <Link to="/admin/stock-in" className="btn btn-sm btn-outline-danger w-100 mt-3 py-2">
                Restock via Stock In
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="card admin-panel border-0 shadow-sm bg-white">
        <div className="card-body p-4">
          <h2 className="h6 fw-bold mb-3 text-uppercase text-secondary">Quick Actions</h2>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/admin/orders" className="btn btn-sm btn-outline-primary px-3 py-2">Start Process Order</Link>
            <Link to="/admin/dispatch" className="btn btn-sm btn-outline-info px-3 py-2 d-inline-flex align-items-center gap-1">
              <Truck className="w-4 h-4" /> Manage Dispatch
            </Link>
            <Link to="/admin/tracking" className="btn btn-sm btn-outline-dark px-3 py-2 d-inline-flex align-items-center gap-1">
              <MapPin className="w-4 h-4" /> Live Order Tracking
            </Link>
            <Link to="/admin/products" className="btn btn-sm btn-outline-success px-3 py-2">Add / Manage Products</Link>
            <Link to="/admin/purchases" className="btn btn-sm btn-outline-secondary px-3 py-2">Record Purchase</Link>
            <Link to="/admin/reports" className="btn btn-sm btn-outline-warning px-3 py-2">Reports &amp; Analytics</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
