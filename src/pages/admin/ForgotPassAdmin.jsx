import { useState } from "react";
import { Link } from "react-router-dom";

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
      <p className="text-xl font-bold leading-tight text-white">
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

export default function AdminForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    // TEMP: replace with POST /api/admin/forgot-password
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSubmittedEmail(trimmedEmail);
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:grid lg:grid-cols-[55%_45%]">
      <div className="relative shrink-0 overflow-hidden bg-[#0a3326] px-5 py-3 sm:px-8 lg:hidden">
        <StarPattern id="agent-mobile-logo-stars" />
        <div className="relative">
          <AgentLogo />
        </div>
      </div>

      <aside className="relative hidden min-h-screen flex-col bg-[#0a3326] px-8 py-8 lg:flex lg:px-16 lg:py-8">
        <StarPattern id="agent-desktop-stars" />
        <div className="relative">
          <AgentLogo />
        </div>
        <AgentDetails />
      </aside>

      <main className="grid min-h-0 flex-1 place-items-center bg-white px-4 py-8 sm:px-8 lg:min-h-screen lg:px-10">
        <div className="w-full max-w-[400px]">
          {submittedEmail ? (
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Check your email
              </h1>
              <p className="mt-3 break-words text-sm leading-6 text-slate-600">
                If an account exists for {submittedEmail}, we've sent you a code
                to reset your password.
              </p>
              <Link
                className="mt-6 inline-block text-sm font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                to="/admin/login"
              >
                Back to login
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 text-center">
                <h1 className="text-2xl font-bold text-slate-900">
                  Forgot password?
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Enter your email and we'll help you reset your password.
                </p>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError("");
                    }}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "email-error" : undefined}
                    className={`h-11 w-full rounded-lg border px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 ${error ? "border-red-500" : "border-slate-300"}`}
                  />
                  {error && (
                    <p
                      id="email-error"
                      role="alert"
                      className="mt-2 text-sm text-red-600"
                    >
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 w-full rounded-lg bg-emerald-700 px-4 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? "Please wait..." : "Continue"}
                </button>

                <p className="text-center text-sm text-slate-600">
                  <Link
                    className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                    to="/admin/login"
                  >
                    Back to login
                  </Link>
                </p>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}