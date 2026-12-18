import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, PackageCheck, ShieldCheck, Truck, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) errors.email = "Email address is required";
    else if (!EMAIL_RE.test(trimmedEmail)) errors.email = "Enter a valid email address";

    if (!password) errors.password = "Password is required";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      if (!["admin", "user", "customer"].includes(user?.role)) {
        setError("Your account does not have a valid role");
        return;
      }
      navigate(`/${user.role}`);
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* Left Showcase Panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-indigo-950 via-slate-900 to-cyan-950 p-12 flex-col justify-between text-white">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center font-extrabold text-white shadow-lg shadow-indigo-500/30">
            SF
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight block">StockFlow Pro</span>
            <span className="text-xs text-slate-300">Inventory, Order &amp; Dispatch Suite</span>
          </div>
        </div>

        <div className="relative z-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-300 border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5" /> Unified Role-Based Workspace
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
              Smart inventory, seamless dispatch, live tracking.
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              Manage purchases, stock movements, order processing, delivery executive assignment, and live route tracking from one unified platform.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {[
              { icon: PackageCheck, title: "Real-time Stock Ledger", desc: "Automated Stock In & Stock Out tracking across purchases and orders." },
              { icon: Truck, title: "End-to-End Dispatch Flow", desc: "Assign delivery executives and monitor step-by-step live progress." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-sm">
                <div className="p-2.5 rounded-xl bg-indigo-500/20 text-cyan-300">
                  <item.icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">{item.title}</h3>
                  <p className="text-xs text-slate-300 mt-0.5 mb-0">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400 mb-0">
          Connected to MongoDB · Role-protected Admin, Staff &amp; Customer Portals
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-8 sm:p-10">
          <div className="flex lg:hidden items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center font-extrabold text-white">
              SF
            </div>
            <span className="text-lg font-bold text-slate-900">StockFlow Pro</span>
          </div>

          <div className="mb-7">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Welcome back</h2>
            <p className="text-sm text-slate-500 mt-1 mb-0">
              Sign in with your account credentials to continue.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: "" }));
                  }}
                  className={`w-full rounded-xl border pl-10 pr-4 py-3 text-sm outline-none transition ${
                    fieldErrors.email
                      ? "border-rose-400 bg-rose-50/40 focus:ring-2 focus:ring-rose-200"
                      : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  }`}
                />
              </div>
              {fieldErrors.email && <p className="text-xs text-rose-600 mt-1.5 mb-0">{fieldErrors.email}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: "" }));
                  }}
                  className={`w-full rounded-xl border pl-10 pr-11 py-3 text-sm outline-none transition ${
                    fieldErrors.password
                      ? "border-rose-400 bg-rose-50/40 focus:ring-2 focus:ring-rose-200"
                      : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="text-xs text-rose-600 mt-1.5 mb-0">{fieldErrors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-semibold py-3.5 text-sm shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600 mb-0">
              New customer?{" "}
              <Link className="font-semibold text-indigo-600 hover:text-indigo-700 no-underline" to="/register">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
