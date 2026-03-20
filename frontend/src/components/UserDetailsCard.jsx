import {
  User,
  Phone,
  AlertCircle,
  Hash,
  Building2,
  ShieldCheck,
  Users,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";

function fmt(val) {
  return val || "—";
}

function fmtDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function maskAccount(num) {
  if (!num) return "—";
  return "•".repeat(Math.max(0, num.length - 4)) + num.slice(-4);
}

function SectionHeading({ icon, label }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border-b border-slate-200">
      <span className="text-slate-400">{icon}</span>
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        {label}
      </span>
    </div>
  );
}

function Row({ label, value, mono = false, full = false }) {
  return (
    <div className={full ? "col-span-2" : ""}>
      <span className="text-xs text-slate-400 mr-1">{label}:</span>
      <span
        className={`text-xs font-medium text-slate-700 break-all ${mono ? "font-mono" : ""}`}
      >
        {value || "—"}
      </span>
    </div>
  );
}

function FlagPill({ active, label }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
        active
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : "bg-slate-100 text-slate-400 border-slate-200"
      }`}
    >
      {active ? <CheckCircle size={10} /> : <XCircle size={10} />}
      {label}
    </span>
  );
}

export default function UserDetailsCard({ context }) {
  if (!context) return null;

  if (!context.user_details_available || !context.user_details) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-start gap-2">
        <AlertCircle size={15} className="text-amber-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-amber-800">
            User details unavailable
          </p>
          {context.extracted_phone ? (
            <p className="text-xs text-amber-600 mt-0.5">
              Phone extracted: {context.extracted_phone} — lookup failed
            </p>
          ) : (
            <p className="text-xs text-amber-600 mt-0.5">
              No phone number found in ticket
            </p>
          )}
        </div>
      </div>
    );
  }

  const u = context.user_details;
  const statusColors = {
    active: "bg-emerald-100 text-emerald-700",
    completed: "bg-emerald-100 text-emerald-700",
    suspended: "bg-red-100 text-red-700",
    cancelled: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
      {/* ── Identity header ── */}
      <div className="px-3 py-2.5 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
          <User size={14} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 truncate">
            {fmt(u.name)}
          </p>
          <p className="text-xs text-slate-500 truncate">{fmt(u.email)}</p>
        </div>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded capitalize shrink-0 ${statusColors[u.account_status] || statusColors.active}`}
        >
          {u.account_status || "active"}
        </span>
      </div>

      {/* ── Contact & Identity ── */}
      <div>
        <SectionHeading icon={<Phone size={12} />} label="Contact & Identity" />
        <div className="px-3 py-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
          <Row label="Phone" value={fmt(u.phone)} mono />
          <Row label="PAN" value={fmt(u.pan)} mono />
          <Row label="CAN" value={fmt(u.can)} mono />
          <Row label="DOB" value={fmtDate(u.dob)} />
          <Row label="Joined" value={fmtDate(u.created_at)} />
          <Row label="MFO Client" value={fmt(u.mfo_client_id)} mono />
        </div>
      </div>

      {/* ── Account Status ── */}
      <div>
        <SectionHeading
          icon={<ShieldCheck size={12} />}
          label="Account Status"
        />
        <div className="px-3 py-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
          <Row label="Onboarding" value={fmt(u.onboarding_status)} />
          <Row label="Current Step" value={fmt(u.current_step)} />
        </div>
        {u.flags && (
          <div className="px-3 pb-2.5 flex flex-wrap gap-1.5">
            <FlagPill active={u.flags.mfu_onboarded} label="MFU Onboarded" />
            <FlagPill active={u.flags.rta_onboarded} label="RTA Onboarded" />
            <FlagPill
              active={!u.flags.nominee_update_pending}
              label="Nominees OK"
            />
          </div>
        )}
      </div>

      {/* ── Bank Details ── */}
      {u.bank && (
        <div>
          <SectionHeading icon={<Building2 size={12} />} label="Bank Details" />
          <div className="px-3 py-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
            <Row label="Bank" value={fmt(u.bank.bank_name)} />
            <Row label="IFSC" value={fmt(u.bank.ifsc)} mono />
            <Row
              label="Account"
              value={maskAccount(u.bank.account_number)}
              mono
            />
            <Row label="Holder" value={fmt(u.bank.account_holder)} />
            <Row
              label="Verified"
              value={
                u.bank.verification_status === "verified"
                  ? "✓ Verified"
                  : fmt(u.bank.verification_status)
              }
            />
          </div>
        </div>
      )}

      {/* ── Nominees ── */}
      {u.nominees && u.nominees.length > 0 && (
        <div>
          <SectionHeading
            icon={<Users size={12} />}
            label={`Nominees (${u.nominees.length})`}
          />
          <div className="px-3 py-2 space-y-2">
            {u.nominees.map((n, i) => (
              <div
                key={i}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">
                    {(n.name || "?")[0].toUpperCase()}
                  </div>
                  <span className="font-medium text-slate-700">
                    {fmt(n.name)}
                  </span>
                  <span className="text-slate-400">({fmt(n.relation)})</span>
                </div>
                <span className="text-slate-500 font-medium shrink-0">
                  {n.percentage != null ? `${n.percentage}%` : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── KYC Timeline ── */}
      {u.kyc_updates && u.kyc_updates.length > 0 && (
        <div>
          <SectionHeading icon={<Clock size={12} />} label="KYC Timeline" />
          <div className="px-3 py-2 space-y-1.5">
            {u.kyc_updates.map((k, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-slate-700">
                    {fmt(k.status)}
                  </span>
                  {k.vendor && (
                    <span className="text-slate-400 ml-1.5">
                      via {k.vendor}
                    </span>
                  )}
                </div>
                <span className="text-slate-400 shrink-0">
                  {fmtDate(k.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
