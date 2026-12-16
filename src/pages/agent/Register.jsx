import { useState } from "react";

const star =
  "20,2 25,8 33,7 32,15 38,20 32,25 33,33 25,32 20,38 15,32 7,33 8,25 2,20 8,15 7,7 15,8";

const AgentLogo = () => (
  <div className="flex items-center gap-3">
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
      <polygon points={star} fill="none" stroke="#d4bc7a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M20 12v16M12 20h16" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
    <div>
      <p className="text-xl font-bold leading-tight text-white">Halal Medical Tourism</p>
      <p className="mt-1 text-sm text-[#bfa66a]">Care coordination platform</p>
    </div>
  </div>
);

const StarPattern = ({ id }) => (
  <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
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
    ["Register patients", "M12 5v14m-7-7h14"],
    ["Share medical reports", "M7 3h7l5 5v13H7z M14 3v6h5"],
    ["Get hospital quotes", "M8 7h8m-8 5h8m-8 5h5"],
    ["Coordinate travel", "M3 11l18-6-6 18-3-8-9-4z"],
    ["Track patient progress", "M4 12a8 8 0 1 0 2-5 M4 4v5h5"],
  ];

  return (
    <section className="relative bg-[#0a3326] px-5 py-7 text-white sm:px-8 lg:flex-1 lg:bg-transparent lg:px-0 lg:py-0">
      <div className="relative mx-auto max-w-xl lg:mx-0">
        <h1 className="mt-8 max-w-md font-sans text-xl font-semibold leading-tight text-white lg:text-2xl">Grow with us as a medical tourism agent</h1>
        <p className="mt-3 max-w-md text-base leading-relaxed text-white/75">
          Help patients find trusted, halal-friendly medical care, from first enquiry to safe return home.
        </p>
        <h2 className="mt-7 font-sans text-lg font-semibold text-[#bfa66a]">What you can do</h2>
        <div className="mt-4 space-y-4">
          {items.map(([title, path]) => (
            <div key={title} className="flex items-center gap-3">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#bfa66a]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={path} />
              </svg>
              <p className="font-sans text-base font-medium text-white">{title}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const initialForm = {
  registrationType: "individual",
  fullName: "",
  email: "",
  phone: "",
  nationality: "",
  city: "",
  country: "",
  address: "",
  designation: "",
  designationOther: "",
  officeLocation: "",
  consultancyName: "",
  dob: "",
  gender: "",
  password: "",
  confirmPassword: "",
};

const countries = [
  "Australia", "Bangladesh", "Canada", "China", "Egypt", "India", "Indonesia",
  "Japan", "Malaysia", "Pakistan", "Philippines", "Saudi Arabia", "Singapore",
  "South Africa", "South Korea", "Thailand", "Turkey", "United Arab Emirates",
  "United Kingdom", "United States",
];

const nationalities = [
  "Australian", "Bangladeshi", "Canadian", "Chinese", "Egyptian", "Indian", "Indonesian",
  "Japanese", "Malaysian", "Pakistani", "Filipino", "Saudi Arabian", "Singaporean",
  "South African", "South Korean", "Thai", "Turkish", "Emirati", "British", "American",
];

const cities = [
  "Abu Dhabi", "Ankara", "Bangkok", "Beijing", "Cairo", "Delhi", "Dhaka", "Dubai",
  "Istanbul", "Jakarta", "Kuala Lumpur", "London", "Manila", "Melbourne", "Mumbai",
  "New York", "Riyadh", "Seoul", "Singapore", "Sydney", "Tokyo", "Toronto",
];

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [show, setShow] = useState({});
  const maxDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      return setError("Passwords do not match.");
    }
    setSubmitted(true);
  };

  const f = (name, label, extra = {}) => ({ name, label, ...extra });
  const nationality = f("nationality", "Nationality", { options: nationalities });
  const city = f("city", "City", { options: cities });
  const country = f("country", "Country", { options: countries });
  const dob = f("dob", "Date of birth", { type: "date", max: maxDate });
  const isConsultant = form.registrationType === "consultant";

  const details = isConsultant
    ? [
        f("fullName", "Name", { wide: true, placeholder: "Your full name" }),
        f("designation", "Designation", { options: ["Owner", "Director", "Manager", "Coordinator", "Other"] }),
        ...(form.designation === "Other" ? [f("designationOther", "Specify designation")] : []),
        f("email", "Office email", { type: "email", placeholder: "office@example.com" }),
        nationality,
        city,
        country,
        f("address", "Address", { wide: true, placeholder: "Office address" }),
        f("consultancyName", "Consultancy name", { placeholder: "Your consultancy" }),
        dob,
        f("gender", "Gender", { options: ["Male", "Female"] }),
      ]
    : [
        f("fullName", "Name", { wide: true, placeholder: "As shown on your passport" }),
        f("email", "Email address", { type: "email", placeholder: "you@example.com" }),
        f("phone", "Phone number", { type: "tel", placeholder: "Include country code" }),
        nationality,
        city,
        country,
        dob,
        f("gender", "Gender", { options: ["Female", "Male", "Other", "Prefer not to say"] }),
      ];

  const security = [
    f("password", "Password", { type: "password", minLength: 8, placeholder: "At least 8 characters" }),
    f("confirmPassword", "Confirm password", { type: "password", minLength: 8, placeholder: "Re-enter password" }),
  ];

  const inputClass =
    "h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100";

  const renderField = ({ name, label, options, wide, type = "text", ...rest }) => (
    <div key={name} className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label} <span className="text-red-500">*</span>
      </label>
      {options ? (
        <select id={name} name={name} className={inputClass} value={form[name]} onChange={handleChange} required>
          <option value="">Select</option>
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <div className="relative">
          <input id={name} name={name} {...rest} type={show[name] ? "text" : type}
            className={`${inputClass} ${type === "password" ? "pr-16" : ""}`}
            value={form[name]} onChange={handleChange} required />
          {type === "password" && (
            <button type="button" onClick={() => setShow((s) => ({ ...s, [name]: !s[name] }))}
              className="absolute inset-y-0 right-0 px-3.5 text-xs font-semibold text-emerald-700">
              {show[name] ? "Hide" : "Show"}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const heading = "mb-4 text-xs font-semibold uppercase tracking-wider text-[#8a7436]";

  return (
    <div className="flex min-h-screen w-full flex-col bg-slate-50 lg:grid lg:grid-cols-[42%_58%]">
      <div className="relative shrink-0 overflow-hidden bg-[#0a3326] px-5 py-3 sm:px-8 lg:hidden">
        <StarPattern id="agent-mobile-logo-stars" />
        <div className="relative"><AgentLogo /></div>
      </div>

      <aside className="relative hidden min-h-screen flex-col bg-[#0a3326] px-8 py-8 lg:sticky lg:top-0 lg:flex lg:h-screen lg:self-start lg:px-12">
        <StarPattern id="agent-desktop-stars" />
        <div className="relative"><AgentLogo /></div>
        <AgentDetails />
      </aside>

      <main className="flex w-full items-center px-4 py-8 sm:px-6 lg:min-h-screen lg:bg-white lg:px-0">
        <section className="mx-auto w-full max-w-[640px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:rounded-none lg:border-0 lg:shadow-none lg:px-12 lg:py-10">
          {submitted ? (
            <div className="py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800">✓</div>
              <h2 className="mt-4 text-xl font-semibold text-slate-900">Form completed</h2>
              <p className="mt-2 text-sm text-slate-600">Backend is not connected yet.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="text-2xl font-bold text-slate-900">Agent registration</h1>
              <p className="mt-1 text-sm text-slate-500">Create your account to get started.</p>

              <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                {["individual", "consultant"].map((type) => (
                  <label key={type} className={`cursor-pointer rounded-lg py-2.5 text-center text-sm font-semibold capitalize transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600 ${
                    form.registrationType === type ? "bg-[#0a3326] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                    <input type="radio" className="sr-only" name="registrationType" value={type}
                      checked={form.registrationType === type}
                      onChange={(e) => {
                        handleChange(e);
                        setForm((c) => ({ ...c, gender: "" }));
                      }} />
                    {type}
                  </label>
                ))}
              </div>

              <h2 className={`${heading} mt-7`}>{isConsultant ? "Consultant details" : "Personal details"}</h2>
              <div className="grid gap-4 sm:grid-cols-2">{details.map(renderField)}</div>

              <h2 className={`${heading} mt-7`}>Account security</h2>
              <div className="grid gap-4 sm:grid-cols-2">{security.map(renderField)}</div>

              <label className="mt-6 flex items-center gap-3 text-sm text-slate-600">
                <input type="checkbox" className="h-4 w-4 accent-emerald-700" required />
                <span>I agree to the terms and conditions</span>
              </label>

              {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

              <button type="submit" className="mt-6 h-11 w-full rounded-lg bg-emerald-700 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2">
                Register
              </button>
              <p className="mt-4 text-center text-sm text-slate-600">
                Already have an account?{" "}
                <a href="/agent/login" className="font-semibold text-emerald-700 hover:underline">Login</a>
              </p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}