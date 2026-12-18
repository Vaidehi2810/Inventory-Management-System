import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./components/AdminLayout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Products from "./pages/admin/Products";
import BulkImport from "./pages/admin/BulkImport";
import Suppliers from "./pages/admin/Suppliers";
import Purchases from "./pages/admin/Purchases";
import StockLedger from "./pages/admin/StockLedger";
import StockIn from "./pages/admin/StockIn";
import AdminModule from "./pages/admin/AdminModule";
import Attendance from "./pages/admin/Attendance";
import Orders from "./pages/admin/Orders";
import Dispatch from "./pages/admin/Dispatch";
import OrderTracking from "./pages/admin/OrderTracking";
import Reports from "./pages/admin/Reports";

function Home() {
  const { user } = useAuth();
  const roleRoute =
    user && ["admin", "user", "customer"].includes(user.role)
      ? `/${user.role}`
      : "/login";
  return <Navigate to={roleRoute} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="bulk-import" element={<BulkImport />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="customers" element={<AdminModule module="customers" />} />
            <Route path="staff" element={<AdminModule module="staff" />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="orders" element={<Orders />} />
            <Route path="dispatch" element={<Dispatch />} />
            <Route path="tracking" element={<OrderTracking />} />
            <Route path="stock-in" element={<StockIn />} />
            <Route path="purchases" element={<Purchases />} />
            <Route path="stock" element={<StockLedger />} />
            <Route path="reports" element={<Reports />} />
          </Route>

          <Route
            path="/user"
            element={
              <ProtectedRoute roles={["user"]}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer"
            element={
              <ProtectedRoute roles={["customer"]}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
