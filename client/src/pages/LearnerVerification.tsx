import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useState, useEffect } from "react";
import {
  Globe, CreditCard, Car, Shield, Mail, CheckCircle,
  Loader2, ArrowLeft, Upload, FileText, Search,
} from "lucide-react";

// ── Constants ─────────────────────────────────────────────────────────────────

const COUNTRIES = [
  "Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan",
  "Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Burundi",
  "Cabo Verde","Cambodia","Cameroon","Canada","Central African Republic","Chad","Chile","China","Colombia","Comoros","Congo (Republic)","Costa Rica","Croatia","Cuba","Cyprus","Czech Republic",
  "DR Congo","Denmark","Djibouti","Dominica","Dominican Republic",
  "Ecuador","Egypt","El Salvador","Equatorial Guinea","Eritrea","Estonia","Eswatini","Ethiopia",
  "Fiji","Finland","France",
  "Gabon","Gambia","Georgia","Germany","Ghana","Greece","Grenada","Guatemala","Guinea","Guinea-Bissau","Guyana",
  "Haiti","Honduras","Hungary",
  "Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy",
  "Jamaica","Japan","Jordan",
  "Kazakhstan","Kenya","Kiribati","Kuwait","Kyrgyzstan",
  "Laos","Latvia","Lebanon","Lesotho","Liberia","Libya","Liechtenstein","Lithuania","Luxembourg",
  "Madagascar","Malawi","Malaysia","Maldives","Mali","Malta","Marshall Islands","Mauritania","Mauritius","Mexico","Micronesia","Moldova","Monaco","Mongolia","Montenegro","Morocco","Mozambique","Myanmar",
  "Namibia","Nauru","Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","North Korea","North Macedonia","Norway",
  "Oman",
  "Pakistan","Palau","Palestine","Panama","Papua New Guinea","Paraguay","Peru","Philippines","Poland","Portugal",
  "Qatar",
  "Romania","Russia","Rwanda",
  "Saint Kitts and Nevis","Saint Lucia","Saint Vincent and the Grenadines","Samoa","San Marino","Sao Tome and Principe","Saudi Arabia","Senegal","Serbia","Seychelles","Sierra Leone","Singapore","Slovakia","Slovenia","Solomon Islands","Somalia","South Africa","South Korea","South Sudan","Spain","Sri Lanka","Sudan","Suriname","Sweden","Switzerland","Syria",
  "Taiwan","Tajikistan","Tanzania","Thailand","Timor-Leste","Togo","Tonga","Trinidad and Tobago","Tunisia","Turkey","Turkmenistan","Tuvalu",
  "Uganda","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Uzbekistan",
  "Vanuatu","Vatican City","Venezuela","Vietnam",
  "Yemen",
  "Zambia","Zimbabwe",
];

type DocTypeId = "passport" | "national_id" | "drivers_license" | "residence_permit";

interface DocType {
  id: DocTypeId;
  label: string;
  description: string;
  frontLabel: string;
  backLabel: string;
  icon: React.ComponentType<any>;
}

const DOC_TYPES: DocType[] = [
  { id: "passport",          label: "Passport",          description: "International travel document",   frontLabel: "Photo/Data Page", backLabel: "Back Cover",  icon: Globe },
  { id: "national_id",       label: "National ID Card",  description: "Government national identity card", frontLabel: "Front Side",      backLabel: "Back Side",   icon: CreditCard },
  { id: "drivers_license",   label: "Driver's License",  description: "Government-issued driving license", frontLabel: "Front Side",      backLabel: "Back Side",   icon: Car },
  { id: "residence_permit",  label: "Residence Permit",  description: "Residency or immigration card",   frontLabel: "Front Side",      backLabel: "Back Side",   icon: Shield },
];

// ── Color palette ─────────────────────────────────────────────────────────────

const clr = {
  bg:       "linear-gradient(135deg, #0a0f1e, #0d1b2a)",
  card:     "rgba(255,255,255,0.04)",
  border:   "rgba(255,255,255,0.08)",
  blue:     "#3b82f6",
  green:    "#22c55e",
  textMuted:"rgba(255,255,255,0.4)",
  textDim:  "rgba(255,255,255,0.18)",
};

// ── Upload zone ───────────────────────────────────────────────────────────────

interface UploadZoneProps {
  label: string;
  uploaded: boolean;
  uploading: boolean;
  onFile: (file: File) => void;
  locked?: boolean;
  statusText?: string;
}

function UploadZone({ label, uploaded, uploading, onFile, locked = false, statusText }: UploadZoneProps) {
  const inputId = `upload-${label.replace(/\s/g, "-").toLowerCase()}`;
  return (
    <div style={{
      border: `2px dashed ${uploaded ? "rgba(34,197,94,0.5)" : clr.border}`,
      borderRadius: 16,
      padding: "32px 20px",
      textAlign: "center",
      background: uploaded ? "rgba(34,197,94,0.04)" : clr.card,
      flex: 1,
      minWidth: 0,
    }}>
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: uploaded ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.05)",
        display: "flex", alignItems: "center", justifyContent: "center",
        margin: "0 auto 12px",
      }}>
        {uploading
          ? <Loader2 style={{ width: 22, height: 22, color: clr.blue }} className="animate-spin" />
          : uploaded
            ? <CheckCircle style={{ width: 22, height: 22, color: clr.green }} />
            : <Upload style={{ width: 22, height: 22, color: clr.textDim }} />}
      </div>
      <p style={{ color: uploaded ? clr.green : "white", fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ color: clr.textMuted, fontSize: 12, marginBottom: 16 }}>
        {uploading ? "Uploading…" : statusText || (uploaded ? "Ready to submit" : "JPEG, PNG or PDF · Max 10 MB")}
      </p>
      <input id={inputId} type="file" accept="image/*,.pdf" disabled={locked || uploading} style={{ display: "none" }}
        onChange={e => { if (e.target.files?.[0]) onFile(e.target.files[0]); }} />
      <label htmlFor={inputId} style={{
        display: "inline-block", padding: "9px 20px", borderRadius: 10, cursor: uploading || locked ? "not-allowed" : "pointer",
        background: uploaded ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.15)",
        color: uploaded ? clr.green : clr.blue,
        border: `1px solid ${uploaded ? "rgba(34,197,94,0.3)" : "rgba(59,130,246,0.3)"}`,
        fontSize: 13, fontWeight: 600, pointerEvents: uploading || locked ? "none" : "auto",
      }}>
        {locked ? "Under Review" : uploaded ? "Replace File" : "Choose File"}
      </label>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LearnerVerification() {
  const { user } = useAuth();
  const [step, setStep] = useState(1);

  // Step 1
  const [countrySearch, setCountrySearch] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);

  // Step 2
  const [selectedDoc, setSelectedDoc] = useState<DocType | null>(null);

  // Step 3
  const [emailSent, setEmailSent] = useState(false);

  // Step 4
  const [frontFile, setFrontFile] = useState<{ fileUrl: string; fileKey: string } | null>(null);
  const [backFile, setBackFile] = useState<{ fileUrl: string; fileKey: string } | null>(null);
  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const verificationQ = trpc.verification.getVerificationStatus.useQuery();
  const documentsQ    = trpc.verification.getDocuments.useQuery();
  const sendEmailMut   = trpc.verification.sendEmailVerification.useMutation();
  const uploadDocMut   = trpc.verification.uploadDocument.useMutation();

  const verification = verificationQ.data as any;
  const documents = [...((documentsQ.data as any[]) || [])].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  const activeSlot = (slot: string) => documents.find((document: any) => document.status !== "rejected" && String(document.fileKey || "").startsWith(`${slot}:`));
  const legacyGovernmentDocs = documents.filter((document: any) => document.status !== "rejected" && document.documentType === "government_id" && !String(document.fileKey || "").includes(":"));
  const activeFront = activeSlot("government_id_front") || legacyGovernmentDocs[0];
  const activeBack = activeSlot("government_id_back") || legacyGovernmentDocs[1];
  const existingSubmission = !!activeFront && !!activeBack;
  const emailApproved = verification?.emailVerificationStatus === "approved";

  // Auto-advance past step 3 if already verified
  useEffect(() => {
    if (step === 3 && emailApproved) {
      setStep(4);
    }
  }, [step, emailApproved]);

  if (!user) return null;

  // ── Handlers ──

  const handleSendEmail = async () => {
    try {
      await sendEmailMut.mutateAsync();
      setEmailSent(true);
    } catch (e) {
      console.error("Failed to send verification email:", e);
    }
  };

  const uploadFileToServer = async (file: File): Promise<{ fileUrl: string; fileKey: string }> => {
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: base64, filename: file.name, mimeType: file.type }),
    });
    if (!res.ok) throw new Error("Upload failed");
    return res.json();
  };

  const handleFrontUpload = async (file: File) => {
    setUploadError("");
    setUploadingFront(true);
    try {
      const result = await uploadFileToServer(file);
      setFrontFile(result);
    } catch (e: any) {
      setUploadError("Front upload failed: " + (e?.message || "Try again"));
    } finally {
      setUploadingFront(false);
    }
  };

  const handleBackUpload = async (file: File) => {
    setUploadError("");
    setUploadingBack(true);
    try {
      const result = await uploadFileToServer(file);
      setBackFile(result);
    } catch (e: any) {
      setUploadError("Back upload failed: " + (e?.message || "Try again"));
    } finally {
      setUploadingBack(false);
    }
  };

  const handleSubmit = async () => {
    if ((!frontFile && !activeFront) || (!backFile && !activeBack)) return;
    setSubmitting(true);
    try {
      if (frontFile && !activeFront) await uploadDocMut.mutateAsync({ documentType: "government_id", slot: "government_id_front", fileUrl: frontFile.fileUrl, fileKey: frontFile.fileKey });
      if (backFile && !activeBack) await uploadDocMut.mutateAsync({ documentType: "government_id", slot: "government_id_back", fileUrl: backFile.fileUrl, fileKey: backFile.fileKey });
      await verificationQ.refetch();
      await documentsQ.refetch();
      setSubmitted(true);
    } catch (e: any) {
      setUploadError("Submission failed: " + (e?.message || "Try again"));
    } finally {
      setSubmitting(false);
    }
  };

  // ── Progress bar ──

  const progressWidth = `${((step - 1) / 3) * 100}%`;

  const filteredCountries = COUNTRIES.filter(c =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );

  // ── Layout ──

  return (
    <div style={{ minHeight: "100vh", background: clr.bg, fontFamily: "'DM Sans', sans-serif", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 16px 80px" }}>
      <SEO noindex />
      <div style={{ width: "100%", maxWidth: 620 }}>

        {/* Header */}
        <div style={{ marginBottom: 32, textAlign: "center" }}>
          <p style={{ color: clr.textMuted, fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
            Identity Verification
          </p>
          <h1 style={{ color: "white", fontSize: 28, fontWeight: 900, letterSpacing: "-0.03em", margin: 0 }}>
            Verify Your Account
          </h1>
          <p style={{ color: clr.textMuted, fontSize: 14, marginTop: 8 }}>
            Complete these steps to start booking language sessions
          </p>
        </div>

        {verification?.displayStatus === "resubmitted" && <div style={{ marginBottom: 16, padding: 14, borderRadius: 12, background: "rgba(59,130,246,.12)", border: "1px solid rgba(59,130,246,.3)", color: "#93c5fd", fontSize: 13 }}><strong>Status: Resubmitted.</strong> Your replacement documents are under review.</div>}
        {verification?.lastRejectionReason && <div style={{ marginBottom: 20, padding: 14, borderRadius: 12, background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.3)", color: "#fca5a5", fontSize: 13 }}><strong>Previous rejection reason:</strong> {verification.lastRejectionReason}</div>}

        {/* Progress bar */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ color: clr.textMuted, fontSize: 12 }}>Step {step} of 4</span>
            <span style={{ color: clr.textMuted, fontSize: 12 }}>
              {["Country", "Document Type", "Email Verification", "Upload Documents"][step - 1]}
            </span>
          </div>
          <div style={{ height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{ height: "100%", width: progressWidth, background: "linear-gradient(90deg, #3b82f6, #6366f1)", borderRadius: 99, transition: "width 0.4s ease" }} />
          </div>
          {/* Step dots */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
            {[1, 2, 3, 4].map(s => (
              <div key={s} style={{
                width: 28, height: 28, borderRadius: "50%",
                background: s < step ? clr.green : s === step ? clr.blue : "rgba(255,255,255,0.06)",
                border: `2px solid ${s < step ? clr.green : s === step ? clr.blue : "rgba(255,255,255,0.1)"}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 800,
                color: s <= step ? "white" : clr.textMuted,
                transition: "all 0.3s ease",
              }}>
                {s < step ? <CheckCircle style={{ width: 13, height: 13 }} /> : s}
              </div>
            ))}
          </div>
        </div>

        {/* Card */}
        <div style={{ background: clr.card, border: `1px solid ${clr.border}`, borderRadius: 20, padding: "32px 32px", position: "relative" }}>

          {/* Back button */}
          {step > 1 && (
            <button onClick={() => setStep(s => s - 1)}
              style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 24, padding: "6px 12px", borderRadius: 9, background: "rgba(255,255,255,0.04)", border: `1px solid ${clr.border}`, color: clr.textMuted, fontSize: 13, cursor: "pointer" }}>
              <ArrowLeft style={{ width: 14, height: 14 }} /> Back
            </button>
          )}

          {/* ── STEP 1: Country ── */}
          {step === 1 && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(59,130,246,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Globe style={{ width: 18, height: 18, color: clr.blue }} />
                </div>
                <div>
                  <h2 style={{ color: "white", fontSize: 18, fontWeight: 800, margin: 0 }}>Select Your Country</h2>
                  <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>Choose your country of residence</p>
                </div>
              </div>

              <div style={{ marginTop: 24, position: "relative" }}>
                <div style={{ position: "relative" }}>
                  <Search style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: clr.textMuted, pointerEvents: "none" }} />
                  <input
                    type="text"
                    placeholder="Search countries…"
                    value={countrySearch}
                    onChange={e => { setCountrySearch(e.target.value); setShowDropdown(true); if (selectedCountry && e.target.value !== selectedCountry) setSelectedCountry(""); }}
                    onFocus={() => setShowDropdown(true)}
                    onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                    style={{ width: "100%", padding: "12px 14px 12px 44px", borderRadius: 12, background: "rgba(255,255,255,0.05)", border: `1px solid ${selectedCountry ? "rgba(59,130,246,0.5)" : clr.border}`, color: "white", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                  />
                </div>

                {showDropdown && filteredCountries.length > 0 && (
                  <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, background: "#0d1b2a", border: `1px solid ${clr.border}`, borderRadius: 12, maxHeight: 240, overflowY: "auto", zIndex: 100, boxShadow: "0 16px 40px rgba(0,0,0,0.5)" }}>
                    {filteredCountries.map(country => (
                      <button key={country}
                        onMouseDown={() => { setSelectedCountry(country); setCountrySearch(country); setShowDropdown(false); }}
                        style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 16px", background: selectedCountry === country ? "rgba(59,130,246,0.15)" : "transparent", border: "none", color: selectedCountry === country ? "#93c5fd" : "rgba(255,255,255,0.75)", fontSize: 13, cursor: "pointer" }}>
                        {country}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedCountry && (
                <div style={{ marginTop: 16, padding: "12px 16px", borderRadius: 12, background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.25)", display: "flex", alignItems: "center", gap: 10 }}>
                  <CheckCircle style={{ width: 16, height: 16, color: clr.blue, flexShrink: 0 }} />
                  <span style={{ color: "#93c5fd", fontSize: 14, fontWeight: 600 }}>{selectedCountry}</span>
                </div>
              )}

              <button onClick={() => setStep(2)} disabled={!selectedCountry}
                style={{ marginTop: 28, width: "100%", padding: "14px", borderRadius: 12, background: selectedCountry ? "linear-gradient(135deg, #3b82f6, #1d4ed8)" : "rgba(255,255,255,0.05)", color: selectedCountry ? "white" : clr.textMuted, border: "none", fontSize: 15, fontWeight: 700, cursor: selectedCountry ? "pointer" : "not-allowed", transition: "all 0.2s" }}>
                Continue
              </button>
            </div>
          )}

          {/* ── STEP 2: Document Type ── */}
          {step === 2 && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(99,102,241,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <FileText style={{ width: 18, height: 18, color: "#818cf8" }} />
                </div>
                <div>
                  <h2 style={{ color: "white", fontSize: 18, fontWeight: 800, margin: 0 }}>Document Type</h2>
                  <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>Select the ID document you'll upload</p>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 24 }}>
                {DOC_TYPES.map(doc => {
                  const Icon = doc.icon;
                  const active = selectedDoc?.id === doc.id;
                  return (
                    <button key={doc.id} onClick={() => setSelectedDoc(doc)}
                      style={{ padding: "20px 16px", borderRadius: 14, border: `2px solid ${active ? clr.blue : clr.border}`, background: active ? "rgba(59,130,246,0.10)" : "rgba(255,255,255,0.02)", cursor: "pointer", textAlign: "left", transition: "all 0.2s" }}>
                      <div style={{ width: 38, height: 38, borderRadius: 10, background: active ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                        <Icon style={{ width: 17, height: 17, color: active ? "#60a5fa" : clr.textMuted }} />
                      </div>
                      <p style={{ color: active ? "white" : "rgba(255,255,255,0.75)", fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{doc.label}</p>
                      <p style={{ color: clr.textMuted, fontSize: 11, lineHeight: 1.4 }}>{doc.description}</p>
                    </button>
                  );
                })}
              </div>

              <button onClick={() => setStep(3)} disabled={!selectedDoc}
                style={{ marginTop: 28, width: "100%", padding: "14px", borderRadius: 12, background: selectedDoc ? "linear-gradient(135deg, #3b82f6, #1d4ed8)" : "rgba(255,255,255,0.05)", color: selectedDoc ? "white" : clr.textMuted, border: "none", fontSize: 15, fontWeight: 700, cursor: selectedDoc ? "pointer" : "not-allowed", transition: "all 0.2s" }}>
                Continue
              </button>
            </div>
          )}

          {/* ── STEP 3: Email Verification ── */}
          {step === 3 && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(34,197,94,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Mail style={{ width: 18, height: 18, color: clr.green }} />
                </div>
                <div>
                  <h2 style={{ color: "white", fontSize: 18, fontWeight: 800, margin: 0 }}>Verify Your Email</h2>
                  <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>Confirm your email address to continue</p>
                </div>
              </div>

              <div style={{ marginTop: 24 }}>
                {emailApproved ? (
                  <div style={{ padding: "20px 22px", borderRadius: 14, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", display: "flex", alignItems: "center", gap: 12 }}>
                    <CheckCircle style={{ width: 20, height: 20, color: clr.green, flexShrink: 0 }} />
                    <div>
                      <p style={{ color: clr.green, fontWeight: 700, fontSize: 14 }}>Email Already Verified</p>
                      <p style={{ color: "rgba(34,197,94,0.7)", fontSize: 13, marginTop: 2 }}>{user.email}</p>
                    </div>
                  </div>
                ) : emailSent ? (
                  <div style={{ padding: "20px 22px", borderRadius: 14, background: "rgba(59,130,246,0.07)", border: "1px solid rgba(59,130,246,0.25)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <CheckCircle style={{ width: 18, height: 18, color: clr.blue, flexShrink: 0 }} />
                      <p style={{ color: "#93c5fd", fontWeight: 700, fontSize: 14 }}>Verification Email Sent!</p>
                    </div>
                    <p style={{ color: clr.textMuted, fontSize: 13 }}>
                      We sent a verification link to <strong style={{ color: "white" }}>{user.email}</strong>.
                      Check your inbox and click the link, then come back here.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div style={{ padding: "16px 18px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: `1px solid ${clr.border}`, marginBottom: 18, display: "flex", alignItems: "center", gap: 12 }}>
                      <Mail style={{ width: 16, height: 16, color: clr.textMuted, flexShrink: 0 }} />
                      <div>
                        <p style={{ color: clr.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Your Email</p>
                        <p style={{ color: "white", fontSize: 14, fontWeight: 600 }}>{user.email}</p>
                      </div>
                    </div>
                    <p style={{ color: clr.textMuted, fontSize: 13, marginBottom: 18, lineHeight: 1.6 }}>
                      We'll send a verification link to this address. Click it to confirm your email before uploading documents.
                    </p>
                    <button onClick={handleSendEmail} disabled={sendEmailMut.isPending}
                      style={{ width: "100%", padding: "14px", borderRadius: 12, background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none", fontSize: 15, fontWeight: 700, cursor: sendEmailMut.isPending ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                      {sendEmailMut.isPending
                        ? <><Loader2 style={{ width: 16, height: 16 }} className="animate-spin" /> Sending…</>
                        : <><Mail style={{ width: 16, height: 16 }} /> Send Verification Email</>}
                    </button>
                  </div>
                )}
              </div>

              <button onClick={() => setStep(4)}
                disabled={!emailApproved && !emailSent}
                style={{ marginTop: 20, width: "100%", padding: "14px", borderRadius: 12, background: (emailApproved || emailSent) ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.03)", color: (emailApproved || emailSent) ? "rgba(255,255,255,0.8)" : clr.textMuted, border: `1px solid ${(emailApproved || emailSent) ? clr.border : "rgba(255,255,255,0.04)"}`, fontSize: 14, fontWeight: 600, cursor: (emailApproved || emailSent) ? "pointer" : "not-allowed" }}>
                {emailApproved ? "Continue to Upload" : "I've verified — Continue"}
              </button>
            </div>
          )}

          {/* ── STEP 4: Document Upload ── */}
          {step === 4 && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(99,102,241,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Upload style={{ width: 18, height: 18, color: "#818cf8" }} />
                </div>
                <div>
                  <h2 style={{ color: "white", fontSize: 18, fontWeight: 800, margin: 0 }}>Upload Your {selectedDoc?.label || "Document"}</h2>
                  <p style={{ color: clr.textMuted, fontSize: 12, marginTop: 2 }}>Upload both sides clearly for faster verification</p>
                </div>
              </div>

              {submitted || existingSubmission ? (
                <div style={{ marginTop: 28, padding: "32px 20px", textAlign: "center" }}>
                  <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(34,197,94,0.12)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                    <CheckCircle style={{ width: 30, height: 30, color: clr.green }} />
                  </div>
                  <h3 style={{ color: "white", fontSize: 20, fontWeight: 800, marginBottom: 8 }}>{activeFront?.status === "approved" && activeBack?.status === "approved" ? "Documents Approved" : "Documents Under Review"}</h3>
                  <p style={{ color: clr.textMuted, fontSize: 14, lineHeight: 1.6 }}>
                    Your documents have been submitted. You cannot upload them again while they are under review or after approval. We'll notify you when the review is complete.
                  </p>
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
                    <UploadZone
                      label={selectedDoc?.frontLabel || "Front Side"}
                      uploaded={!!frontFile || !!activeFront}
                      uploading={uploadingFront}
                      onFile={handleFrontUpload}
                      locked={!!activeFront}
                      statusText={activeFront ? (activeFront.status === "approved" ? "Approved" : "Document under review") : undefined}
                    />
                    <UploadZone
                      label={selectedDoc?.backLabel || "Back Side"}
                      uploaded={!!backFile || !!activeBack}
                      uploading={uploadingBack}
                      onFile={handleBackUpload}
                      locked={!!activeBack}
                      statusText={activeBack ? (activeBack.status === "approved" ? "Approved" : "Document under review") : undefined}
                    />
                  </div>

                  {uploadError && (
                    <p style={{ color: "#f87171", fontSize: 13, marginTop: 12 }}>{uploadError}</p>
                  )}

                  <div style={{ marginTop: 18, padding: "12px 16px", borderRadius: 10, background: "rgba(255,255,255,0.03)", border: `1px solid ${clr.border}`, display: "flex", flexWrap: "wrap", gap: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {frontFile || activeFront ? <CheckCircle style={{ width: 14, height: 14, color: clr.green }} /> : <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.15)" }} />}
                      <span style={{ color: frontFile || activeFront ? clr.green : clr.textMuted, fontSize: 13 }}>{selectedDoc?.frontLabel || "Front"} uploaded</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {backFile || activeBack ? <CheckCircle style={{ width: 14, height: 14, color: clr.green }} /> : <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.15)" }} />}
                      <span style={{ color: backFile || activeBack ? clr.green : clr.textMuted, fontSize: 13 }}>{selectedDoc?.backLabel || "Back"} uploaded</span>
                    </div>
                  </div>

                  <button onClick={handleSubmit} disabled={(!frontFile && !activeFront) || (!backFile && !activeBack) || submitting}
                    style={{ marginTop: 20, width: "100%", padding: "14px", borderRadius: 12, background: (frontFile || activeFront) && (backFile || activeBack) ? "linear-gradient(135deg, #3b82f6, #1d4ed8)" : "rgba(255,255,255,0.05)", color: (frontFile || activeFront) && (backFile || activeBack) ? "white" : clr.textMuted, border: "none", fontSize: 15, fontWeight: 700, cursor: (frontFile || activeFront) && (backFile || activeBack) && !submitting ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "all 0.2s" }}>
                    {submitting
                      ? <><Loader2 style={{ width: 16, height: 16 }} className="animate-spin" /> Submitting…</>
                      : "Submit for Review"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Bottom hint */}
        <p style={{ textAlign: "center", color: clr.textDim, fontSize: 12, marginTop: 20 }}>
          Your documents are encrypted and stored securely. We never share your data.
        </p>
      </div>
    </div>
  );
}
