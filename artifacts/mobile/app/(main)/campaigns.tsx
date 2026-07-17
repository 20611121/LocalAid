import { useAuth } from "@/context/AuthContext";
import CitizenCampaigns from "@/screens/CitizenCampaigns";
import VolunteerCampaigns from "@/screens/VolunteerCampaigns";
import { LoadingScreen } from "@/components/UI";

export default function CampaignsTab() {
  const { user } = useAuth();
  if (!user) return <LoadingScreen />;
  if (user.role === "volunteer") {
    return <VolunteerCampaigns />;
  }
  return <CitizenCampaigns />;
}
