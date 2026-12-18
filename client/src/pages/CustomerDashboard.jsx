import { useEffect, useState } from "react";
import {
  Home,
  Store,
  ShoppingCart,
  PackageCheck,
  ClipboardList,
  MapPin,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  User,
  Phone,
  Mail,
  Edit3,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Search,
  Star,
  RotateCcw,
  FileText,
  Bell,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";
import CustomerTrackingMap from "../components/CustomerTrackingMap";
import OrderTrackingTimeline, { STATUS_BADGES } from "../components/OrderTrackingTimeline";
import OrderInvoiceModal from "../components/OrderInvoiceModal";
import Pagination from "../components/Pagination";

const customerNav = [
  { key: "Home & Profile", label: "Home & Profile", icon: Home },
  { key: "Catalogue", label: "Product Catalogue", icon: Store },
  { key: "Shopping Cart", label: "Shopping Cart", icon: ShoppingCart },
  { key: "Place Order", label: "Place Order", icon: PackageCheck },
  { key: "My Orders", label: "My Orders", icon: ClipboardList },
  { key: "Order Tracking", label: "Order Tracking Map", icon: MapPin },
];

const HERO_SLIDES = [
  {
    badge: "Direct Warehouse Fulfillment",
    title: "Fresh Stock, Verified Quality & Fast Dispatch",
    subtitle: "Order directly from live inventory with instant confirmation and transparent order progress.",
    gradient: "from-indigo-600 via-violet-600 to-cyan-600",
    ctaLabel: "Browse Catalogue",
    ctaTarget: "Catalogue",
  },
  {
    badge: "Live Route Map",
    title: "Track Every Delivery From Hub to Doorstep",
    subtitle: "View assigned driver & vehicle details and follow your package route in real time.",
    gradient: "from-slate-900 via-indigo-900 to-cyan-800",
    ctaLabel: "Open Tracking Map",
    ctaTarget: "Order Tracking",
  },
  {
    badge: "Seamless Ordering",
    title: "Quick Reordering & Unified Profile Management",
    subtitle: "Keep your mobile number and delivery address ready for one-click checkout anytime.",
    gradient: "from-emerald-600 via-teal-600 to-cyan-600",
    ctaLabel: "Place an Order",
    ctaTarget: "Place Order",
  },
];

const ORDERS_PAGE_SIZE = 5;
const PRODUCTS_PAGE_SIZE = 9;

export default function CustomerDashboard() {
  const { user, updateProfile, logout } = useAuth();
  const [active, setActive] = useState("Home & Profile");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [trackedOrderId, setTrackedOrderId] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState(null);

  // Toast / Popup Feedback
  const [toastMsg, setToastMsg] = useState("");
  const [orderPopup, setOrderPopup] = useState(null);

  // Catalogue filter & pagination (separate from Hero Slider!)
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [prodPage, setProdPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);

  // Unified Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user.name || "",
    phone: user.phone || "",
    address: user.address || "",
  });
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  // Place Order checkout state
  const [shipping, setShipping] = useState({
    address: user.address || "",
    city: "Ahmedabad",
    pincode: "",
    phone: user.phone || "",
  });
  const [orderErr, setOrderErr] = useState("");
  const [placing, setPlacing] = useState(false);

  // Rating & Return modal state
  const [ratingOrder, setRatingOrder] = useState(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState("");
  const [returnOrder, setReturnOrder] = useState(null);
  const [returnReason, setReturnReason] = useState("");

  const showToast = (msg) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const loadData = async () => {
    try {
      const [prodRes, ordRes, notifRes] = await Promise.all([
        api.get("/products"),
        api.get("/orders/mine"),
        api.get("/orders/notifications/mine"),
      ]);
      setProducts(prodRes.data || []);
      setOrders(ordRes.data || []);
      setNotifications(notifRes.data || []);
      if (ordRes.data?.length && !trackedOrderId) {
        setTrackedOrderId(ordRes.data[0]._id);
      }
    } catch {
      // ignore transient hiccups
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!["Order Tracking", "My Orders"].includes(active)) return;
    const poll = setInterval(loadData, 15000);
    return () => clearInterval(poll);
  }, [active]);

  const categories = ["All", ...new Set(products.map((p) => p.category).filter(Boolean))];
  const filteredProducts = products.filter(
    (p) =>
      `${p.name} ${p.category || ""}`.toLowerCase().includes(query.toLowerCase()) &&
      (category === "All" || p.category === category),
  );
  const pagedProducts = filteredProducts.slice(
    (prodPage - 1) * PRODUCTS_PAGE_SIZE,
    prodPage * PRODUCTS_PAGE_SIZE,
  );
  const pagedOrders = orders.slice(
    (ordersPage - 1) * ORDERS_PAGE_SIZE,
    ordersPage * ORDERS_PAGE_SIZE,
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.sellPrice * item.quantity, 0);

  const addToCart = (product) => {
    if (product.quantity <= 0) return;
    setCart((curr) => {
      const found = curr.find((item) => item.product._id === product._id);
      if (found) {
        return curr.map((item) =>
          item.product._id === product._id
            ? { ...item, quantity: Math.min(product.quantity, item.quantity + 1) }
            : item,
        );
      }
      return [...curr, { product, quantity: 1 }];
    });
    showToast(`Item added to cart successfully (${product.name})`);
  };

  const updateCartQty = (productId, delta) => {
    setCart((curr) =>
      curr
        .map((item) =>
          item.product._id === productId
            ? { ...item, quantity: Math.min(item.product.quantity, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    try {
      const updated = await updateProfile(profileForm);
      setShipping((prev) => ({
        ...prev,
        address: updated.address || prev.address,
        phone: updated.phone || prev.phone,
      }));
      setProfileMsg("Profile updated successfully.");
      setEditingProfile(false);
    } catch (err) {
      setProfileErr(err.response?.data?.message || "Unable to update profile");
    }
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    setOrderErr("");
    if (!cart.length) return setOrderErr("Add at least one item to your cart first.");
    if (!shipping.address.trim() || !shipping.city.trim() || !shipping.phone.trim()) {
      return setOrderErr("Delivery address, city, and mobile number are required.");
    }
    setPlacing(true);
    try {
      const { data } = await api.post("/orders", {
        items: cart.map((item) => ({ product: item.product._id, quantity: item.quantity })),
        shippingAddress: shipping,
      });
      setCart([]);
      await loadData();
      setTrackedOrderId(data._id);
      setOrderPopup(data);
      showToast(`Order Placed Successfully (${data.orderNo})`);
    } catch (err) {
      setOrderErr(err.response?.data?.message || "Unable to place order");
    } finally {
      setPlacing(false);
    }
  };

  const submitRating = async (e) => {
    e.preventDefault();
    if (!ratingOrder) return;
    try {
      await api.post(`/orders/${ratingOrder._id}/rate`, {
        stars: ratingStars,
        comment: ratingComment,
      });
      setRatingOrder(null);
      setRatingComment("");
      setRatingStars(5);
      await loadData();
      showToast("Thank you! Your rating has been saved.");
    } catch (err) {
      showToast(err.response?.data?.message || "Unable to submit rating");
    }
  };

  const submitReturn = async (e) => {
    e.preventDefault();
    if (!returnOrder || !returnReason.trim()) return;
    try {
      await api.post(`/orders/${returnOrder._id}/return`, { reason: returnReason.trim() });
      setReturnOrder(null);
      setReturnReason("");
      await loadData();
      showToast("Return request submitted successfully.");
    } catch (err) {
      showToast(err.response?.data?.message || "Unable to submit return request");
    }
  };

  const markNotificationRead = async (id) => {
    await api.patch(`/orders/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
  };

  const openTrackingFor = (orderId) => {
    setTrackedOrderId(orderId);
    setActive("Order Tracking");
  };

  const activeSlide = HERO_SLIDES[slideIdx];
  const trackedOrder = orders.find((o) => o._id === trackedOrderId) || orders[0] || null;
  const activeOrdersCount = orders.filter((o) => ["Placed", "Processing", "Dispatched"].includes(o.status)).length;
  const unreadNotifs = notifications.filter((n) => !n.read);

  return (
    <div className="dashboard-app d-flex min-vh-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-20 d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`dashboard-sidebar d-flex flex-column text-white ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="d-flex align-items-center justify-content-between px-3 py-4 border-bottom border-white/10">
          <div className="d-flex align-items-center gap-3">
            <div className="brand-mark">SF</div>
            <div>
              <p className="fw-bold mb-0 text-white">StockFlow Store</p>
              <small className="text-slate-400">Customer Portal</small>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="btn btn-sm text-white d-lg-none"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="dashboard-nav nav nav-pills d-flex flex-column gap-1 p-3 overflow-auto">
          {customerNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setActive(item.key);
                  setSelectedProduct(null);
                  setSidebarOpen(false);
                }}
                className={`nav-link d-flex align-items-center justify-content-between text-start ${
                  active === item.key ? "active" : ""
                }`}
              >
                <span className="d-flex align-items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.key === "Shopping Cart" && cartCount > 0 && (
                  <span className="badge rounded-pill text-bg-light text-indigo-700">{cartCount}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-top border-white/10 mt-auto">
          <button
            onClick={logout}
            className="btn btn-danger w-100 d-flex align-items-center justify-content-center gap-2 fw-semibold"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      <div className="dashboard-content flex-grow-1 min-width-0">
        {/* Header actions */}
        <header className="dashboard-header d-flex align-items-center justify-content-between px-4">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="btn btn-light btn-sm d-lg-none"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="h6 mb-0 fw-bold text-slate-800">{active}</h1>
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto">
            <button
              onClick={() => {
                setSelectedProduct(null);
                setActive("Shopping Cart");
              }}
              className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Cart ({cartCount})</span>
            </button>
            <div className="text-end d-none sm:block mx-1">
              <div className="small fw-bold text-slate-800">{user.name}</div>
              <div className="text-muted" style={{ fontSize: "11px" }}>{user.phone || user.email}</div>
            </div>
            <span className="avatar">{user.name?.[0]?.toUpperCase()}</span>
          </div>
        </header>

        {/* Interactive Bootstrap-style Toast Notification */}
        {toastMsg && (
          <div
            className="position-fixed top-0 end-0 p-3"
            style={{ zIndex: 1080, marginTop: 72 }}
          >
            <div className="toast show align-items-center text-bg-success border-0 shadow-lg" role="alert">
              <div className="d-flex">
                <div className="toast-body fw-semibold d-flex align-items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{toastMsg}</span>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white me-2 m-auto"
                  onClick={() => setToastMsg("")}
                  aria-label="Close"
                />
              </div>
            </div>
          </div>
        )}

        <main className="p-4 p-lg-5 space-y-5">
          {/* Unread Dispatch Notifications */}
          {unreadNotifs.length > 0 && (
            <div className="alert alert-info border-0 shadow-sm d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0">
              <div className="d-flex align-items-start gap-2.5">
                <Bell className="w-5 h-5 text-info-emphasis shrink-0 mt-0.5" />
                <div>
                  <div className="fw-bold small">{unreadNotifs[0].title}</div>
                  <div className="small">{unreadNotifs[0].message}</div>
                </div>
              </div>
              <div className="d-flex gap-2">
                {unreadNotifs[0].order && (
                  <button
                    onClick={() => {
                      markNotificationRead(unreadNotifs[0]._id);
                      openTrackingFor(unreadNotifs[0].order);
                    }}
                    className="btn btn-sm btn-primary"
                  >
                    Track Live
                  </button>
                )}
                <button
                  onClick={() => markNotificationRead(unreadNotifs[0]._id)}
                  className="btn btn-sm btn-outline-secondary"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Product Details View with Clear Back Button */}
          {selectedProduct ? (
            <div className="space-y-4">
              <div className="card border-0 shadow-sm rounded-3 bg-white p-4">
                <div className="mb-3">
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Products
                  </button>
                </div>
                <div className="row g-4 align-items-center">
                  <div className="col-md-5">
                    <ProductImage product={selectedProduct} className="h-80" />
                  </div>
                  <div className="col-md-7 space-y-3">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge text-bg-light border text-primary">
                        {selectedProduct.category || "General"}
                      </span>
                      <StockStatusBadge quantity={selectedProduct.quantity} />
                    </div>
                    <h2 className="h2 fw-bold text-slate-900 mb-0">{selectedProduct.name}</h2>
                    <p className="h3 fw-bold text-primary mb-0">₹{selectedProduct.sellPrice}</p>
                    <p className="small text-secondary mb-0">SKU: {selectedProduct.sku || "-"}</p>
                    <div className="d-flex flex-wrap gap-2 pt-2">
                      <button
                        disabled={selectedProduct.quantity <= 0}
                        onClick={() => addToCart(selectedProduct)}
                        className="btn btn-sm btn-primary px-4 py-2 fw-semibold"
                      >
                        Add to Cart
                      </button>
                      <button
                        disabled={selectedProduct.quantity <= 0}
                        onClick={() => {
                          addToCart(selectedProduct);
                          setSelectedProduct(null);
                          setActive("Place Order");
                        }}
                        className="btn btn-sm btn-outline-primary px-4 py-2 fw-semibold"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : active === "Home & Profile" ? (
            <div className="space-y-5">
              {/* Hero Slider WITHOUT any search filter */}
              <section className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${activeSlide.gradient} p-7 sm:p-10 text-white shadow-lg`}>
                <div className="max-w-2xl space-y-3 relative z-10">
                  <span className="inline-block rounded-full bg-white/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                    {activeSlide.badge}
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight mb-0">
                    {activeSlide.title}
                  </h2>
                  <p className="text-sm sm:text-base text-white/90 mb-0">{activeSlide.subtitle}</p>
                  <div className="pt-2 d-flex flex-wrap gap-2">
                    <button
                      onClick={() => setActive(activeSlide.ctaTarget)}
                      className="btn btn-light btn-sm fw-bold px-4 py-2"
                    >
                      {activeSlide.ctaLabel}
                    </button>
                    <button
                      onClick={() => setActive("My Orders")}
                      className="btn btn-outline-light btn-sm fw-semibold px-4 py-2"
                    >
                      My Orders ({orders.length})
                    </button>
                  </div>
                </div>

                <div className="mt-5 d-flex align-items-center justify-content-between">
                  <div className="d-flex gap-2">
                    {HERO_SLIDES.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`Go to slide ${idx + 1}`}
                        className={`h-2 rounded-full border-0 transition-all ${slideIdx === idx ? "w-8 bg-white" : "w-2 bg-white/40"}`}
                      />
                    ))}
                  </div>
                  <div className="d-flex gap-2">
                    <button
                      onClick={() => setSlideIdx((slideIdx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                      className="btn btn-sm btn-outline-light rounded-circle p-1.5"
                      aria-label="Previous slide"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setSlideIdx((slideIdx + 1) % HERO_SLIDES.length)}
                      className="btn btn-sm btn-outline-light rounded-circle p-1.5"
                      aria-label="Next slide"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>

              {/* Unified Customer Profile & Quick Stats */}
              <section className="row g-4">
                <div className="col-lg-8">
                  <div className="card border-0 shadow-sm rounded-3 bg-white p-4 h-100">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
                      <div className="d-flex align-items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 d-flex align-items-center justify-content-center fw-bold fs-5">
                          {user.name?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <h3 className="h5 fw-bold text-slate-900 mb-0">My Profile &amp; Delivery Details</h3>
                          <p className="small text-secondary mb-0">Manage your contact and delivery information</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setEditingProfile((v) => !v);
                          setProfileMsg("");
                          setProfileErr("");
                        }}
                        className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {editingProfile ? "Cancel" : "Edit Profile"}
                      </button>
                    </div>

                    {profileMsg && <div className="alert alert-success py-2 small">{profileMsg}</div>}
                    {profileErr && <div className="alert alert-danger py-2 small">{profileErr}</div>}

                    {editingProfile ? (
                      <form onSubmit={saveProfile} className="row g-3">
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Full Name *</label>
                          <input
                            required
                            className="form-control"
                            value={profileForm.name}
                            onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small fw-semibold">Mobile Number *</label>
                          <input
                            required
                            className="form-control"
                            value={profileForm.phone}
                            onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          />
                        </div>
                        <div className="col-12">
                          <label className="form-label small fw-semibold">Default Delivery Address</label>
                          <input
                            className="form-control"
                            placeholder="House/Flat No, Street, Area"
                            value={profileForm.address}
                            onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                          />
                        </div>
                        <div className="col-12">
                          <button type="submit" className="btn btn-primary btn-sm px-4">Save Changes</button>
                        </div>
                      </form>
                    ) : (
                      <div className="row g-3 small">
                        <div className="col-sm-6">
                          <div className="rounded-3 bg-light p-3 border">
                            <span className="small fw-bold text-uppercase text-secondary d-flex align-items-center gap-1.5">
                              <User className="w-3.5 h-3.5" /> Name
                            </span>
                            <p className="fw-semibold text-slate-900 mt-1 mb-0">{user.name}</p>
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="rounded-3 bg-light p-3 border">
                            <span className="small fw-bold text-uppercase text-secondary d-flex align-items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5" /> Email
                            </span>
                            <p className="fw-semibold text-slate-900 mt-1 mb-0">{user.email}</p>
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="rounded-3 bg-light p-3 border">
                            <span className="small fw-bold text-uppercase text-secondary d-flex align-items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" /> Mobile Number
                            </span>
                            <p className="fw-semibold text-slate-900 mt-1 mb-0">{user.phone || "Not set"}</p>
                          </div>
                        </div>
                        <div className="col-sm-6">
                          <div className="rounded-3 bg-light p-3 border">
                            <span className="small fw-bold text-uppercase text-secondary d-flex align-items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5" /> Delivery Address
                            </span>
                            <p className="fw-semibold text-slate-900 mt-1 mb-0">{user.address || "Add address for checkout"}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-lg-4">
                  <div className="card border-0 shadow-sm rounded-3 bg-white p-4 h-100 d-flex flex-column justify-content-between space-y-3">
                    <h3 className="h5 fw-bold text-slate-900 mb-0">Order Snapshot</h3>
                    <div className="space-y-2.5">
                      <div className="d-flex align-items-center justify-content-between rounded-3 bg-indigo-50 p-3">
                        <span className="small fw-semibold text-indigo-900">Active Orders</span>
                        <span className="h5 fw-bold text-indigo-600 mb-0">{activeOrdersCount}</span>
                      </div>
                      <div className="d-flex align-items-center justify-content-between rounded-3 bg-emerald-50 p-3">
                        <span className="small fw-semibold text-emerald-900">Total Orders</span>
                        <span className="h5 fw-bold text-emerald-600 mb-0">{orders.length}</span>
                      </div>
                      <div className="d-flex align-items-center justify-content-between rounded-3 bg-amber-50 p-3">
                        <span className="small fw-semibold text-amber-900">Cart Items</span>
                        <span className="h5 fw-bold text-amber-600 mb-0">{cartCount}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setActive("Order Tracking")}
                      className="btn btn-dark btn-sm w-100 py-2 d-flex align-items-center justify-content-center gap-2"
                    >
                      <MapPin className="w-4 h-4" /> Track Live Delivery
                    </button>
                  </div>
                </div>
              </section>

              {/* Featured Catalogue Preview */}
              <section className="space-y-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <h3 className="h5 fw-bold text-slate-900 mb-0">Featured Products</h3>
                  <button onClick={() => setActive("Catalogue")} className="btn btn-sm btn-outline-primary">
                    View Full Catalogue →
                  </button>
                </div>
                <ProductGrid
                  products={products.slice(0, 6)}
                  openProduct={setSelectedProduct}
                  addToCart={addToCart}
                />
              </section>
            </div>
          ) : active === "Catalogue" ? (
            <div className="space-y-4">
              <div className="card border-0 shadow-sm rounded-3 bg-white p-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                  <h2 className="h4 fw-bold text-slate-900 mb-0">Product Catalogue</h2>
                  <div className="d-flex flex-wrap gap-2 flex-grow-1 justify-content-md-end">
                    <div className="input-group input-group-sm" style={{ maxWidth: 280 }}>
                      <span className="input-group-text bg-light border-end-0">
                        <Search className="w-3.5 h-3.5 text-secondary" />
                      </span>
                      <input
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setProdPage(1);
                        }}
                        placeholder="Search products..."
                        className="form-control border-start-0"
                      />
                    </div>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        setProdPage(1);
                      }}
                      className="form-select form-select-sm"
                      style={{ maxWidth: 180 }}
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <ProductGrid
                products={pagedProducts}
                openProduct={setSelectedProduct}
                addToCart={addToCart}
              />

              <div className="card border-0 shadow-sm rounded-3 overflow-hidden bg-white">
                <Pagination
                  totalItems={filteredProducts.length}
                  pageSize={PRODUCTS_PAGE_SIZE}
                  currentPage={prodPage}
                  onPageChange={setProdPage}
                />
              </div>
            </div>
          ) : active === "Shopping Cart" || active === "Place Order" ? (
            /* Amazon-Inspired Shopping Cart & Place Order Layout */
            <div className="space-y-4">
              <div className="d-flex justify-content-between align-items-center">
                <h2 className="h4 fw-bold text-slate-900 mb-0">
                  {active === "Shopping Cart" ? "Shopping Cart & Checkout" : "Place Order"}
                </h2>
                <button
                  onClick={() => setActive("Catalogue")}
                  className="btn btn-sm btn-outline-primary"
                >
                  + Add More Items
                </button>
              </div>

              <div className="row g-4 align-items-start">
                {/* Left Column: Cart Items */}
                <div className="col-lg-8 space-y-3">
                  <div className="card border-0 shadow-sm rounded-3 bg-white p-4">
                    <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
                      <h3 className="h5 fw-bold mb-0">Your Cart ({cartCount} items)</h3>
                      <span className="small text-secondary">Price</span>
                    </div>

                    {cart.length ? (
                      <div className="divide-y">
                        {cart.map(({ product, quantity }) => (
                          <div key={product._id} className="d-flex flex-wrap align-items-center gap-3 py-3">
                            <ProductImage product={product} className="h-20 w-24 shrink-0" />
                            <div className="flex-grow-1 min-w-40">
                              <div className="fw-bold text-slate-900">{product.name}</div>
                              <div className="mt-1">
                                <StockStatusBadge quantity={product.quantity} />
                              </div>
                              <div className="d-flex align-items-center gap-2 mt-2">
                                <div className="btn-group btn-group-sm" role="group">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(product._id, -1)}
                                    className="btn btn-outline-secondary"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="btn btn-light disabled fw-bold text-dark">{quantity}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(product._id, 1)}
                                    className="btn btn-outline-secondary"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setCart((c) => c.filter((i) => i.product._id !== product._id))}
                                  className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Remove
                                </button>
                              </div>
                            </div>
                            <div className="text-end">
                              <div className="h6 fw-bold text-slate-900 mb-0">₹{product.sellPrice * quantity}</div>
                              <div className="small text-secondary">₹{product.sellPrice} each</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-5 text-center text-secondary">
                        Your shopping cart is empty. Browse the Product Catalogue to add items.
                      </div>
                    )}

                    {cart.length > 0 && (
                      <div className="border-top pt-3 mt-2 text-end">
                        <span className="small text-secondary">Subtotal ({cartCount} items): </span>
                        <span className="h5 fw-bold text-slate-900">₹{cartTotal}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Order Summary & Checkout Form */}
                <div className="col-lg-4">
                  <form onSubmit={placeOrder} className="card border-0 shadow-sm rounded-3 bg-white p-4 space-y-3">
                    <h3 className="h5 fw-bold text-slate-900 border-bottom pb-2 mb-0">Order Summary</h3>

                    <div className="d-flex justify-content-between small">
                      <span className="text-secondary">Items ({cartCount}):</span>
                      <span className="fw-semibold">₹{cartTotal}</span>
                    </div>
                    <div className="d-flex justify-content-between small">
                      <span className="text-secondary">Delivery:</span>
                      <span className="text-success fw-semibold">FREE</span>
                    </div>
                    <div className="d-flex justify-content-between border-top pt-2 h5 fw-bold text-primary mb-0">
                      <span>Order Total:</span>
                      <span>₹{cartTotal}</span>
                    </div>

                    <hr className="my-2" />

                    {orderErr && <div className="alert alert-danger py-2 small mb-0">{orderErr}</div>}

                    <div>
                      <label className="form-label small fw-semibold">Delivery Address *</label>
                      <input
                        required
                        placeholder="Flat / House No, Street"
                        className="form-control form-control-sm"
                        value={shipping.address}
                        onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      />
                    </div>
                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-semibold">City *</label>
                        <input
                          required
                          className="form-control form-control-sm"
                          value={shipping.city}
                          onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-semibold">Pincode</label>
                        <input
                          placeholder="380009"
                          className="form-control form-control-sm"
                          value={shipping.pincode}
                          onChange={(e) => setShipping({ ...shipping, pincode: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="form-label small fw-semibold">Contact Mobile *</label>
                      <input
                        required
                        type="tel"
                        className="form-control form-control-sm"
                        value={shipping.phone}
                        onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={!cart.length || placing}
                      className="btn btn-warning w-100 fw-bold py-2.5 text-dark shadow-sm"
                    >
                      {placing ? "Placing Order..." : `Place Order (₹${cartTotal})`}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ) : active === "My Orders" ? (
            <div className="space-y-4">
              <div className="d-flex justify-content-between align-items-center">
                <h2 className="h4 fw-bold text-slate-900 mb-0">My Orders ({orders.length})</h2>
              </div>

              {orders.length ? (
                <>
                  <div className="space-y-3">
                    {pagedOrders.map((o) => (
                      <div key={o._id} className="card border-0 shadow-sm rounded-3 bg-white p-4">
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                          <div>
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                              <span className="h5 fw-bold text-slate-900 mb-0">{o.orderNo}</span>
                              <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_BADGES[o.status]}`}>
                                {o.status}
                              </span>
                              {o.returnInfo?.status && o.returnInfo.status !== "None" && (
                                <span className="badge text-bg-warning">Return: {o.returnInfo.status}</span>
                              )}
                            </div>
                            <div className="small text-secondary mt-1">
                              Placed on {new Date(o.createdAt).toLocaleString("en-IN")} · {o.items?.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
                            </div>
                            {o.deliveryBoy?.name && (
                              <div className="small text-info-emphasis mt-1 fw-medium">
                                Driver: {o.deliveryBoy.name} ({o.deliveryBoy.phone}) · Vehicle: {o.deliveryBoy.vehicleNo || "-"}
                              </div>
                            )}
                            {o.rating?.stars && (
                              <div className="small text-warning-emphasis mt-1 d-flex align-items-center gap-1">
                                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                <span>Rated {o.rating.stars}/5{o.rating.comment ? ` — "${o.rating.comment}"` : ""}</span>
                              </div>
                            )}
                          </div>

                          <div className="text-end">
                            <div className="h5 fw-bold text-primary mb-2">₹{o.subtotal}</div>
                            <div className="d-flex flex-wrap gap-1.5 justify-content-end">
                              <button
                                onClick={() => setInvoiceOrder(o)}
                                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                              >
                                <FileText className="w-3.5 h-3.5" /> Invoice
                              </button>
                              <button
                                onClick={() => openTrackingFor(o._id)}
                                className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                              >
                                <MapPin className="w-3.5 h-3.5" /> Track on Map
                              </button>
                              {o.status === "Delivered" && !o.rating?.stars && (
                                <button
                                  onClick={() => {
                                    setRatingOrder(o);
                                    setRatingStars(5);
                                    setRatingComment("");
                                  }}
                                  className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1"
                                >
                                  <Star className="w-3.5 h-3.5" /> Rate Order
                                </button>
                              )}
                              {o.status === "Delivered" && (!o.returnInfo || o.returnInfo.status === "None") && (
                                <button
                                  onClick={() => {
                                    setReturnOrder(o);
                                    setReturnReason("");
                                  }}
                                  className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Return Product
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="card border-0 shadow-sm rounded-3 overflow-hidden bg-white">
                    <Pagination
                      totalItems={orders.length}
                      pageSize={ORDERS_PAGE_SIZE}
                      currentPage={ordersPage}
                      onPageChange={setOrdersPage}
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-3 border border-dashed bg-white p-10 text-center text-secondary">
                  No orders placed yet.
                </div>
              )}
            </div>
          ) : (
            /* Live Order Tracking & Map */
            <div className="space-y-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <h2 className="h4 fw-bold text-slate-900 mb-0">Live Order Tracking &amp; Map</h2>
                {trackedOrder && (
                  <button
                    onClick={() => setInvoiceOrder(trackedOrder)}
                    className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" /> View Barcode Invoice
                  </button>
                )}
              </div>

              {orders.length ? (
                <div className="row g-4">
                  <div className="col-lg-4">
                    <div className="card border-0 shadow-sm rounded-3 bg-white overflow-hidden">
                      <div className="p-3 space-y-2">
                        <div className="small fw-bold text-uppercase text-secondary px-1">Your Orders</div>
                        {pagedOrders.map((o) => (
                          <button
                            key={o._id}
                            onClick={() => setTrackedOrderId(o._id)}
                            className={`w-100 text-start p-3 rounded-3 border transition ${
                              trackedOrder?._id === o._id
                                ? "border-primary bg-primary-subtle"
                                : "border-light-subtle bg-white hover:bg-slate-50"
                            }`}
                          >
                            <div className="d-flex justify-content-between align-items-center">
                              <span className="fw-bold text-slate-900">{o.orderNo}</span>
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGES[o.status]}`}>
                                {o.status}
                              </span>
                            </div>
                            <div className="small text-secondary mt-1">
                              ₹{o.subtotal} · {o.items?.length || 0} item(s)
                            </div>
                          </button>
                        ))}
                      </div>
                      <Pagination
                        totalItems={orders.length}
                        pageSize={ORDERS_PAGE_SIZE}
                        currentPage={ordersPage}
                        onPageChange={setOrdersPage}
                      />
                    </div>
                  </div>

                  <div className="col-lg-8 space-y-4">
                    {trackedOrder && (
                      <>
                        <CustomerTrackingMap order={trackedOrder} />
                        <div className="card border-0 shadow-sm rounded-3 bg-white p-4">
                          <OrderTrackingTimeline order={trackedOrder} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-3 border border-dashed bg-white p-10 text-center text-secondary">
                  Place an order to unlock live route tracking.
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Place Order Confirmation Popup */}
      {orderPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border p-5 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto d-flex align-items-center justify-content-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="h4 fw-bold text-slate-900 mb-0">Order Placed Successfully!</h3>
            <p className="small text-secondary mb-0">
              Order <strong>{orderPopup.orderNo}</strong> (₹{orderPopup.subtotal}) has been confirmed.
            </p>
            <div className="d-flex justify-content-center gap-2 pt-2">
              <button
                onClick={() => {
                  const id = orderPopup._id;
                  setOrderPopup(null);
                  openTrackingFor(id);
                }}
                className="btn btn-sm btn-primary px-3"
              >
                Track Order
              </button>
              <button
                onClick={() => {
                  setOrderPopup(null);
                  setActive("My Orders");
                }}
                className="btn btn-sm btn-outline-secondary px-3"
              >
                View My Orders
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Rating Modal */}
      {ratingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border overflow-hidden">
            <div className="d-flex justify-content-between align-items-center px-4 py-3 border-bottom bg-light">
              <h3 className="h6 fw-bold mb-0">Rate Order {ratingOrder.orderNo}</h3>
              <button onClick={() => setRatingOrder(null)} className="btn btn-sm btn-light"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={submitRating} className="p-4 space-y-3">
              <div>
                <label className="form-label small fw-bold">Product &amp; Delivery Rating</label>
                <div className="d-flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className={`btn btn-sm ${ratingStars >= star ? "btn-warning" : "btn-outline-secondary"}`}
                    >
                      <Star className={`w-4 h-4 ${ratingStars >= star ? "fill-current" : ""}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="form-label small fw-bold">Feedback Comment</label>
                <textarea
                  rows={3}
                  className="form-control"
                  placeholder="How was the product quality and delivery?"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" onClick={() => setRatingOrder(null)} className="btn btn-sm btn-light border">Cancel</button>
                <button type="submit" className="btn btn-sm btn-primary px-4">Submit Rating</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Return Modal */}
      {returnOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border overflow-hidden">
            <div className="d-flex justify-content-between align-items-center px-4 py-3 border-bottom bg-light">
              <h3 className="h6 fw-bold mb-0">Return Product ({returnOrder.orderNo})</h3>
              <button onClick={() => setReturnOrder(null)} className="btn btn-sm btn-light"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={submitReturn} className="p-4 space-y-3">
              <div>
                <label className="form-label small fw-bold">Reason for Return <span className="text-danger">*</span></label>
                <textarea
                  required
                  rows={3}
                  className="form-control"
                  placeholder="Damaged item, wrong product, etc."
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" onClick={() => setReturnOrder(null)} className="btn btn-sm btn-light border">Cancel</button>
                <button type="submit" className="btn btn-sm btn-danger px-4">Submit Return Request</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
    </div>
  );
}

function StockStatusBadge({ quantity }) {
  return quantity > 0 ? (
    <span className="badge text-bg-success">In Stock</span>
  ) : (
    <span className="badge text-bg-danger">Out of Stock</span>
  );
}

function ProductImage({ product, className = "h-44" }) {
  return product.imageUrl ? (
    <img
      src={product.imageUrl}
      alt={product.name}
      className={`${className} w-full rounded-2xl object-cover`}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  ) : (
    <div
      className={`${className} flex w-full items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-cyan-100 text-4xl font-extrabold text-indigo-600`}
    >
      {product.name?.[0] || "P"}
    </div>
  );
}

function ProductGrid({ products, openProduct, addToCart }) {
  if (!products.length) {
    return (
      <div className="rounded-3 border border-dashed bg-white p-10 text-center text-secondary">
        No matching products found.
      </div>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {products.map((p) => {
        const outOfStock = p.quantity <= 0;
        return (
          <article
            key={p._id}
            className="card border-0 shadow-sm rounded-3 overflow-hidden bg-white h-100"
          >
            <div className="p-3 pb-0">
              <ProductImage product={p} />
            </div>
            <div className="card-body p-4 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between gap-2">
                <span className="small fw-bold text-uppercase text-primary">
                  {p.category || "General"}
                </span>
                <StockStatusBadge quantity={p.quantity} />
              </div>
              <h3 className="h6 fw-bold text-slate-900 mt-2 mb-1">{p.name}</h3>
              <p className="h5 fw-bold text-slate-900 mb-3">₹{p.sellPrice}</p>
              <div className="mt-auto d-flex gap-2">
                <button
                  onClick={() => openProduct(p)}
                  className="btn btn-sm btn-outline-secondary flex-fill"
                >
                  Details
                </button>
                <button
                  disabled={outOfStock}
                  onClick={() => addToCart(p)}
                  className="btn btn-sm btn-primary flex-fill"
                >
                  {outOfStock ? "Out of Stock" : "Add to Cart"}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
