import { useAuth } from "@/context/AuthContext";
import CitizenRequests from "@/screens/CitizenRequests";
import { LoadingScreen } from "@/components/UI";

export default function RequestsTab() {
  const { user } = useAuth();
  if (!user) return <LoadingScreen />;
  return <CitizenRequests />;
}
