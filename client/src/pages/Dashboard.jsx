import { useAuth } from "../context/AuthContext";
import CustomerDashboard from "./CustomerDashboard";
import StaffDashboard from "./StaffDashboard";

export default function Dashboard() {
  const { user } = useAuth();
  if (user?.role === "customer") return <CustomerDashboard />;
  return <StaffDashboard />;
}
