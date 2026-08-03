import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  UserCog,
  UserCheck,
  Shield,
  Zap,
  Globe,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";
import { login, isAuthenticated, setToken } from "@/lib/api";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "@/lib/i18n/context";

const ADMIN_ROLES = ["superadmin", "admin"];

export default function AdminLogin() {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    console.debug(
      `[AdminLogin] Login attempt: ${email.includes("@") ? email : "username:" + email}`,
    );
    try {
      const data = await login(email, password);

      const role = data.user?.role;
      if (!role || !ADMIN_ROLES.includes(role)) {
        console.warn(`[AdminLogin] Access denied for role: ${role}`);
        setToken(null);

        let errorMsg = t("login.accessDenied");
        if (role === "citizen") {
          errorMsg = t("login.citizenDenied");
        } else if (role === "volunteer") {
          errorMsg = t("login.volunteerDenied");
        } else if (role === "ngo") {
          errorMsg = t("login.ngoDenied");
        }

        setError(errorMsg);
        setLoading(false);
        return;
      }

      console.debug(
        `[AdminLogin] Login successful: ${data.user.email} (${role})`,
      );
      localStorage.setItem("user_role", role);
      localStorage.setItem("user_name", data.user.name);
      if (data.user.id) localStorage.setItem("user_id", data.user.id);
      navigate("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("login.failed");
      console.error(`[AdminLogin] Login failed: ${msg}`);
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (username: string, pw: string) => {
    setEmail(username);
    setPassword(pw);
    setError("");
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0F1513]">
      {/* Left gradient panel - desktop only */}
      <div className="hidden lg:flex lg:w-[480px] xl:w-[540px] shrink-0 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B6B4A] via-[#0A5E42] to-[#F58A2A]" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV3ZW5vZCI+PGcgZmlsbD0id2hpdGUiIGZpbGwtb3BhY2l0eT0iMC4wNCI+PHBhdGggZD0iTTM2IDM0djZoNnYtNmgtNnptMC0zMHY2aDZ2LTZoLTZ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-40" />

        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 text-white w-full">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <BrandLogo size="sm" inverted showText={false} />
              <span className="text-2xl font-bold tracking-tight">LocalAid</span>
            </div>
            <p className="text-white/60 text-sm mt-1">{t("login.adminPortal")}</p>
          </div>

          <div className="space-y-8">
            <div>
              <h1 className="text-3xl xl:text-4xl font-bold leading-tight mb-3">
                {t("login.communityCentric")}
                <br />
                {t("login.socialSupport")}
              </h1>
              <p className="text-white/70 text-base leading-relaxed max-w-sm">
                {t("login.description")}
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  icon: Shield,
                  title: t("login.secureAdmin"),
                  desc: t("login.secureAdminDesc"),
                },
                {
                  icon: Zap,
                  title: t("login.realtimeUpdates"),
                  desc: t("login.realtimeUpdatesDesc"),
                },
                {
                  icon: Globe,
                  title: t("login.multiLanguage"),
                  desc: t("login.multiLanguageDesc"),
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-white/10 backdrop-blur-sm mt-0.5">
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-white/50">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-white/30">
            &copy; {new Date().getFullYear()} LocalAid. {t("login.allRightsReserved")}
          </p>
        </div>
      </div>

      {/* Right side - form area */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile gradient header */}
        <div className="lg:hidden bg-gradient-to-r from-[#0B6B4A] to-[#F58A2A] px-6 py-6 dark:brightness-90">
          <div className="flex items-center gap-3 mb-2">
            <BrandLogo size="sm" showText={false} />
            <span className="text-xl font-bold text-white tracking-tight">
              LocalAid
            </span>
          </div>
          <p className="text-white/70 text-sm">{t("login.adminPortal")}</p>
        </div>

        {/* Form area */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-[420px]">
            {/* Top bar controls */}
            <div className="flex items-center justify-end gap-2 mb-8">
              <LanguageSwitcher />
              <button
                onClick={() =>
                  setTheme(theme === "dark" ? "light" : "dark")
                }
                className="h-9 w-9 rounded-xl border border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:border-gray-300 dark:hover:border-[#3A4D44] transition-all"
                aria-label={t("login.toggleTheme")}
              >
                {theme === "dark" ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2" />
                    <path d="M12 20v2" />
                    <path d="m4.93 4.93 1.41 1.41" />
                    <path d="m17.66 17.66 1.41 1.41" />
                    <path d="M2 12h2" />
                    <path d="M20 12h2" />
                    <path d="m6.34 17.66-1.41 1.41" />
                    <path d="m19.07 4.93-1.41 1.41" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Heading */}
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-[#0F172A] dark:text-[#E8EDE9] tracking-tight">
                {t("login.welcomeBack")}
              </h2>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1.5">
                {t("login.signInToAcc")}
              </p>
            </div>

            {/* Error display */}
            {error && (
              <div className="flex items-start gap-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-950/50 p-4 mb-6">
                <div className="p-1 rounded-lg bg-red-100 dark:bg-red-950/50 mt-0.5 shrink-0">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                </div>
                <p className="text-sm text-red-700 dark:text-red-400 leading-relaxed">{error}</p>
                <button
                  onClick={() => setError("")}
                  className="ml-auto shrink-0 text-red-400 hover:text-red-600 transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]"
                >
                  {t("login.emailUsername")}
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <Input
                    id="email"
                    type="text"
                    placeholder={t("login.emailPlaceholder")}
                    className="h-11 pl-11 rounded-xl border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-[#0F172A] dark:text-[#E8EDE9] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20 transition-all"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-sm font-medium text-[#0F172A] dark:text-[#E8EDE9]"
                >
                  {t("login.password")}
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("login.passwordPlaceholder")}
                    className="h-11 pl-11 pr-11 rounded-xl border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-[#0F172A] dark:text-[#E8EDE9] placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:border-[#0B6B4A] focus:ring-[#0B6B4A]/20 transition-all"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-[#0B6B4A] focus:ring-[#0B6B4A]/20"
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-300">{t("login.rememberMe")}</span>
                </label>
                <button
                  type="button"
                  className="text-sm font-medium text-[#0B6B4A] dark:text-[#22C55E] hover:text-[#085A3D] dark:hover:text-[#4ADE80] transition-colors"
                >
                  {t("login.forgotPassword")}
                </button>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#0B6B4A] hover:bg-[#085A3D] text-white font-medium text-sm shadow-sm shadow-[#0B6B4A]/25 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg
                      className="animate-spin h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    {t("login.signingIn")}
                  </span>
                ) : (
                  t("login.signIn")
                )}
              </Button>
            </form>

            {/* Demo accounts */}
            <div className="mt-8 pt-6 border-t border-gray-100 dark:border-[#243029]">
              <p className="text-center text-xs text-gray-400 dark:text-gray-500 font-medium mb-3">
                {t("login.demoAccounts")}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    fillDemo("super_admin@localaid.np", "demo123")
                  }
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-[#0B6B4A]/30 hover:bg-[#0B6B4A]/5 hover:text-[#0B6B4A] transition-all"
                >
                  <UserCog className="h-4 w-4" />
                  {t("login.superAdmin")}
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("admin@localaid.np", "demo123")}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#2C3A33] bg-white dark:bg-[#18211D] text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-[#F58A2A]/30 hover:bg-[#F58A2A]/5 hover:text-[#F58A2A] transition-all"
                >
                  <UserCheck className="h-4 w-4" />
                  {t("login.ngoAdmin")}
                </button>
              </div>
              <p className="text-center text-[11px] text-gray-400 dark:text-gray-500 mt-2">
                {t("login.clickToAutofill")}
              </p>
            </div>

            <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-500">
              {t("login.protectedBy", {
                year: new Date().getFullYear(),
              })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
