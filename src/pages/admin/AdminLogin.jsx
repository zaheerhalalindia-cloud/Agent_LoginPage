// Super Admin Login Page
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

// TODO: set to the existing admin dashboard route from App.jsx
const ADMIN_DASHBOARD_PATH = "/admin";

const star =
  "20,2 25,8 33,7 32,15 38,20 32,25 33,33 25,32 20,38 15,32 7,33 8,25 2,20 8,15 7,7 15,8";

const AgentLogo = () => (
  <div className="flex items-center gap-3">
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
      <polygon
        points={star}
        fill="none"
        stroke="#d4bc7a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M20 12v16M12 20h16"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
    <div>
      <p className="break-words text-xl font-bold leading-tight text-white">
        Halal Medical Tourism
      </p>
      <p className="mt-1 text-sm text-[#bfa66a]">Care coordination platform</p>
    </div>
  </div>
);

const StarPattern = ({ id }) => (
  <svg
    className="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <pattern id={id} width="96" height="96" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="white" strokeOpacity="0.06">
          <polygon points={star} transform="translate(8 8) scale(2)" />
          <path d="M0 0l10 10M96 0L86 10M0 96l10-10M96 96L86 86" />
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${id})`} />
  </svg>
);

const AgentDetails = () => {
  const items = [
    [
      "Approve agents and hospitals",
      "M9 12l2 2 4-4 M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    ],
    ["Review KYC documents", "M7 3h7l5 5v13H7z M14 3v6h5 M10 14h6m-6 4h4"],
    [
      "Monitor enquiries and cases",
      "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    ],
    [
      "Manage users and access",
      "M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1 M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M20 19v-1a4 4 0 0 0-3-3.9",
    ],
    ["View reports", "M5 20V10m7 10V4m7 16v-7"],
  ];

  return (
    <section className="relative bg-[#0a3326] px-5 py-7 text-white sm:px-8 lg:flex-1 lg:bg-transparent lg:px-0 lg:py-0">
      <div className="relative mx-auto max-w-xl lg:mx-0">
        <h1 className="mt-8 max-w-md font-sans text-xl font-semibold leading-tight text-white lg:text-2xl">
          Platform administration
        </h1>
        <p className="mt-3 max-w-md text-base leading-relaxed text-white/75">
          Manage agents, hospitals and patient cases from one place.
        </p>
        <h2 className="mt-7 font-sans text-lg font-semibold text-[#bfa66a]">
          What you can do
        </h2>
        <div className="mt-4 space-y-4">
          {items.map(([title, path]) => (
            <div key={title} className="flex items-center gap-3">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-[#bfa66a]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={path} />
              </svg>
              <p className="font-sans text-base font-medium text-white">
                {title}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const isValidIdentifier = (value) => {
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const phoneDigits = value.replace(/[\s().-]/g, "");
  const isPhone =
    /^\+?[\d\s().-]+$/.test(value) && /^\+?\d{7,15}$/.test(phoneDigits);
  return isEmail || isPhone;
};

const AdminLogin = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const otpInputRef = useRef(null);

  useEffect(() => {
    if (otpRequested) otpInputRef.current?.focus();
  }, [otpRequested]);

  useEffect(() => {
    if (otpCountdown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setOtpCountdown((remaining) => Math.max(remaining - 1, 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCountdown]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
    setMessage("");
    if (e.target.name === "identifier") {
      setOtp("");
      setOtpRequested(false);
      setOtpCountdown(0);
    }
  };

  const handleGetOtp = () => {
    setError("");
    setMessage("");

    const identifier = form.identifier.trim();
    if (!isValidIdentifier(identifier)) {
      setError("Please enter a valid email or phone number");
      return;
    }

    // TEMP: replace with .NET send-otp and verify-otp APIs (/api/admin/...)
    setOtp("");
    setOtpRequested(true);
    setOtpCountdown(30);
    setMessage(`OTP sent to ${identifier}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!otpRequested) {
      return setError("Please click Get OTP first");
    }
    if (import.meta.env.DEV ? otp !== "123456" : !/^\d{6}$/.test(otp)) {
      return setError("Please enter the correct OTP");
    }
    if (!form.password) {
      return setError("Please enter your password");
    }

    // TEMP: replace with .NET login API
    navigate(ADMIN_DASHBOARD_PATH, { replace: true });
  };

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-x-hidden bg-white lg:grid lg:grid-cols-[55%_45%]">
      <div className="relative shrink-0 overflow-hidden bg-[#0a3326] px-4 py-2 sm:px-8 sm:py-3 lg:hidden">
        <StarPattern id="agent-mobile-logo-stars" />
        <div className="relative">
          <AgentLogo />
        </div>
      </div>

      <aside className="relative hidden min-h-dvh min-w-0 flex-col bg-[#0a3326] px-8 py-8 lg:flex lg:px-16 lg:py-8">
        <StarPattern id="agent-desktop-stars" />
        <div className="relative">
          <AgentLogo />
        </div>
        <AgentDetails />
      </aside>

      <main className="grid min-h-0 min-w-0 flex-1 place-items-center bg-white px-4 py-6 sm:px-8 sm:py-8 lg:min-h-dvh lg:px-10 lg:py-6">
        <div className="w-full max-w-[480px] lg:max-w-[400px]">
          <div className="mb-4 text-center">
            <h1 className="text-2xl font-bold text-slate-900">
              Super Admin Login
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Authorized personnel only
            </p>
          </div>

          <form className="space-y-3" onSubmit={handleSubmit} noValidate>
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email or phone number
              </label>
              <input
                type="text"
                id="identifier"
                name="identifier"
                autoComplete="username"
                placeholder="agent@example.com or +1234567890"
                value={form.identifier}
                onChange={handleChange}
                className={`${inputClass} h-11 text-base`}
              />
            </div>

            <div>
              <button
                type="button"
                onClick={handleGetOtp}
                disabled={otpCountdown > 0}
                className="h-11 w-full rounded-lg border border-emerald-700 px-4 text-base font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {otpRequested
                  ? `Resend OTP${otpCountdown > 0 ? ` (${otpCountdown}s)` : ""}`
                  : "Get OTP"}
              </button>
            </div>

            {otpRequested && (
              <div className="animate-[fade-in_250ms_ease-out]">
                <label
                  htmlFor="otp"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Enter OTP
                </label>
                <input
                  ref={otpInputRef}
                  type="text"
                  id="otp"
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className={`${inputClass} h-11 text-base`}
                />
              </div>
            )}

            <div>
              <div className="mb-1.5 flex flex-col items-start">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  className={`${inputClass} h-11 pr-16 text-base`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-emerald-700"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate("/admin/forgot-password")}
                className="mt-1 text-left text-sm font-medium text-emerald-700 hover:text-emerald-800"
              >
                Forgot password?
              </button>
            </div>

            {error && (
              <p role="alert" className="break-words text-sm text-red-600">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="break-words text-sm text-emerald-700">
                {message}
              </p>
            )}

            <button
              type="submit"
              className="h-11 w-full rounded-lg bg-emerald-700 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
            >
              Login
            </button>
          </form>
        </div>
      </main>
      <div className="hidden lg:hidden">
        <AgentDetails />
      </div>
    </div>
  );
};

export default AdminLogin;