import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { LanguageProvider } from "./lib/i18n/context";
import { ToastContainer } from "./components/ui/toast";
import { onAuthChange } from "./lib/api";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import App from "./App";
import "./index.css";

// Redirect to login whenever the stored session is cleared (e.g. a 401
// invalidated the token mid-session). Avoids an infinite loop on the
// login page itself.
function AuthRedirect() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    return onAuthChange((token) => {
      if (!token && location.pathname !== "/") {
        navigate("/", { replace: true });
      }
    });
  }, [navigate, location.pathname]);

  return null;
}

createRoot(document.getElementById("root")!).render(
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <LanguageProvider>
      <BrowserRouter>
        <AuthRedirect />
        <ToastContainer>
          <Routes>
            <Route path="/" element={<AdminLogin />} />
            <Route path="/dashboard" element={<AdminDashboard />} />
            <Route path="*" element={<App />} />
          </Routes>
        </ToastContainer>
      </BrowserRouter>
    </LanguageProvider>
  </ThemeProvider>,
);
