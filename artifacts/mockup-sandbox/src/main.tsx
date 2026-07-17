import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "./lib/i18n/context";
import { ToastContainer } from "./components/ui/toast";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <LanguageProvider>
      <BrowserRouter>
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
