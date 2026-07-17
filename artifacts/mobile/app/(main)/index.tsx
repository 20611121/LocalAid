import { useAuth } from "@/context/AuthContext";
import CitizenHome from "@/screens/CitizenHome";
import VolunteerHome from "@/screens/VolunteerHome";
import { LoadingScreen } from "@/components/UI";

export default function HomeTab() {
  const { user } = useAuth();
  if (!user) return <LoadingScreen />;
  switch (user.role) {
    case "volunteer":
      return <VolunteerHome />;
    default:
      return <CitizenHome />;
  }
}
