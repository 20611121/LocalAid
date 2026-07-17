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
} from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, isAuthenticated, setToken } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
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

  // Redirect if already authenticated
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
        
        // Specific error messages based on role
        let errorMsg = "Access denied. Only Super Admin and Admin can access the admin portal.";
        if (role === "citizen") {
          errorMsg = "Citizens should use the Mobile App (Expo Go) to access Local-Aid.";
        } else if (role === "volunteer") {
          errorMsg = "Volunteers should use the Mobile App (Expo Go) to access Local-Aid.";
        } else if (role === "ngo") {
          errorMsg = "NGO users need Admin role to access the admin portal.";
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
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(26,107,74,0.16),_transparent_45%)] bg-background p-4 sm:p-6">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <LanguageSwitcher />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={t("login.toggleTheme")}
        >
          {theme === "dark" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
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
              width="18"
              height="18"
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
        </Button>
      </div>

      <Card className="w-full max-w-md border border-border/70 shadow-[0_20px_60px_rgba(15,31,23,0.12)]">
        <CardHeader className="space-y-1 text-center pb-6">
          <BrandLogo size="xl" containerClassName="mx-auto mb-2" />
          <CardDescription className="text-sm text-muted-foreground mt-2">
            {t("login.description")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{t("login.emailUsername")}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="text"
                  placeholder={t("login.emailPlaceholder")}
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t("login.password")}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={t("login.passwordPlaceholder")}
                  className="pl-10 pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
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

            <Button
              type="submit"
              className="w-full h-11 text-base font-medium"
              disabled={loading}
            >
              {loading ? t("login.signingIn") : t("login.signIn")}
            </Button>
          </form>

          <div className="mt-6 space-y-3">
            <p className="text-center text-xs text-muted-foreground font-medium">
              {t("login.demoAccounts")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex items-center justify-center gap-2"
                onClick={() => fillDemo("super_admin@localaid.np", "demo123")}
              >
                <UserCog className="h-4 w-4" />
                Super Admin
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex items-center justify-center gap-2"
                onClick={() => fillDemo("admin@localaid.np", "demo123")}
              >
                <UserCheck className="h-4 w-4" />
                Admin
              </Button>
            </div>
            <p className="text-center text-[10px] text-muted-foreground">
              {t("login.clickToAutofill")}
            </p>
          </div>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            {t("login.protectedBy", { year: new Date().getFullYear() })}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
