import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Mail, Phone, Lock, Eye, EyeOff, IdCard } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

// Backend only accepts "user" or "advocate" — labeled Client / Lawyer in the UI.
const roles = [
  { value: "user", label: "Client" },
  { value: "advocate", label: "Lawyer" },
];

export function Register() {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState("user");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    barNumber: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    const name = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
    const result = await register({
      name,
      email: form.email,
      password: form.password,
      phone: form.phone,
      bar_number: role === "advocate" ? form.barNumber.trim() : undefined,
      role,
    });

    if (result.success) {
      // An advocate waits for admin approval on their own screen, which moves them to the dashboard the moment it's granted.
      navigate(role === "advocate" ? "/advocate/waiting" : "/");
    } else {
      setError(result.message);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-6 py-12">
      <Card className="p-6 sm:p-8">
        {(
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {error && (
              <p className="rounded-lg border border-admin/30 bg-admin/10 px-3 py-2 text-sm text-admin">
                {error}
              </p>
            )}

            <div>
              <Label>I am registering as:</Label>
              <div className="grid grid-cols-2 gap-2">
                {roles.map((r) => (
                  <button
                    type="button"
                    key={r.value}
                    onClick={() => setRole(r.value)}
                    className={`h-11 rounded-lg text-sm font-medium transition-colors ${
                      role === r.value
                        ? "bg-ink text-paper"
                        : "border border-border bg-paper text-text hover:bg-surface-2"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  icon={User}
                  required
                  value={form.firstName}
                  onChange={update("firstName")}
                  placeholder="First name"
                />
              </div>
              <div>
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  icon={User}
                  required
                  value={form.lastName}
                  onChange={update("lastName")}
                  placeholder="Last name"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                icon={Mail}
                required
                value={form.email}
                onChange={update("email")}
                placeholder="you@example.com"
              />
            </div>

            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                icon={Phone}
                value={form.phone}
                onChange={update("phone")}
                placeholder="+880XXXXXXXXXX"
              />
            </div>

            {role === "advocate" && (
              <div>
                <Label htmlFor="barNumber">Bar Number</Label>
                <Input
                  id="barNumber"
                  icon={IdCard}
                  required
                  minLength={3}
                  maxLength={50}
                  value={form.barNumber}
                  onChange={update("barNumber")}
                  placeholder="Your Bar Council enrolment number"
                />
                <p className="mt-1.5 text-[11px] text-muted-2">
                  The admin checks this number before approving your account.
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                icon={Lock}
                required
                minLength={6}
                value={form.password}
                onChange={update("password")}
                placeholder="••••••••"
                endAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-muted-2 hover:text-text"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            <div>
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type={showConfirm ? "text" : "password"}
                icon={Lock}
                required
                minLength={6}
                value={form.confirmPassword}
                onChange={update("confirmPassword")}
                placeholder="••••••••"
                endAdornment={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="text-muted-2 hover:text-text"
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            <Button type="submit" size="lg" className="mt-2" disabled={loading}>
              {loading ? "Creating account…" : "Create Account"}
            </Button>
          </form>
        )}
      </Card>

      {(
        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-ink hover:underline">
            Log in
          </Link>
        </p>
      )}
    </div>
  );
}
