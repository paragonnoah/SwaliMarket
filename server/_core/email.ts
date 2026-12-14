import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { randomBytes } from "crypto";

const fromEmail = process.env.EMAIL_FROM || "noreply@linguamarket.org";
const fromName  = process.env.EMAIL_FROM_NAME || "LinguaMarket";
const APP_URL   = process.env.APP_URL || "https://linguamarket.org";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[char]!);
}

function linkify(value: string) {
  return value.split(/(https?:\/\/[^\s]+)/g).map(part =>
    /^https?:\/\//.test(part)
      ? `<a href="${escapeHtml(part)}" style="color:#6C63FF;text-decoration:underline;word-break:break-all">${escapeHtml(part)}</a>`
      : escapeHtml(part)
  ).join("");
}

function buttonLabel(subject: string) {
  const value = subject.toLowerCase();
  if (value.includes("reset")) return "Reset Password";
  if (value.includes("verify") || value.includes("verification")) return "Complete Verification";
  if (value.includes("commission")) return "View Your Wallet";
  if (value.includes("marketer")) return "Open Your Referral Link";
  if (value.includes("session")) return "View Your Session";
  if (value.includes("jobs") || value.includes("opportunities")) return "View Teaching Opportunities";
  if (value.includes("tutor")) return "Open Tutor Dashboard";
  return "Continue to LinguaMarket";
}

function brandedHtml(subject: string, text: string) {
  const content = text.replace(/\n--\n[\s\S]*$/, "").trim();
  const firstUrl = content.match(/https?:\/\/[^\s]+/)?.[0] || APP_URL;
  const paragraphs = content.split(/\n{2,}/).map(paragraph =>
    `<p style="margin:0 0 18px;color:#475569;font-size:15px;line-height:1.7">${linkify(paragraph).replace(/\n/g, "<br>")}</p>`
  ).join("");
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f5fb;font-family:Arial,'Helvetica Neue',sans-serif">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(subject)} — LinguaMarket</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f5fb;padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e7e9f3;box-shadow:0 8px 30px rgba(28,28,58,.08)">
        <tr><td style="background:#1C1C3A;padding:24px 34px;text-align:center">
          <img src="${APP_URL}/logo-email.png" width="48" height="48" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:10px">
          <span style="display:inline-block;vertical-align:middle;margin-left:10px;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-.4px">Lingua<span style="color:#8B83FF">Market</span></span>
        </td></tr>
        <tr><td style="height:5px;background:#6C63FF;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:38px 38px 30px">
          <h1 style="margin:0 0 22px;color:#1C1C3A;font-size:25px;line-height:1.3">${escapeHtml(subject)}</h1>
          ${paragraphs}
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0 8px"><tr><td style="border-radius:10px;background:#6C63FF">
            <a href="${escapeHtml(firstUrl)}" style="display:inline-block;padding:14px 24px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700">${buttonLabel(subject)}</a>
          </td></tr></table>
        </td></tr>
        <tr><td style="padding:24px 38px;background:#f8f8fc;border-top:1px solid #ececf5;text-align:center;color:#94a3b8;font-size:12px;line-height:1.6">
          LinguaMarket · Learn and teach languages worldwide<br>
          <a href="mailto:support@linguamarket.org" style="color:#6C63FF;text-decoration:none">support@linguamarket.org</a> · <a href="${APP_URL}" style="color:#6C63FF;text-decoration:none">linguamarket.org</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  const port   = parseInt(process.env.SMTP_PORT || "587");
  const secure = port === 465;

  const options: SMTPTransport.Options = {
    host,
    port,
    secure,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  };
  return nodemailer.createTransport(options);
}

async function sendEmail(to: string, subject: string, text: string, htmlOverride?: string, urgent = false) {
  const safeRecipient = redactEmail(to);
  const brevoKey = process.env.BREVO_API_KEY || "";
  if (urgent && brevoKey) {
    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json", "api-key": brevoKey },
        body: JSON.stringify({
          sender: { name: process.env.BREVO_FROM_NAME || fromName, email: process.env.BREVO_FROM_EMAIL || fromEmail },
          to: [{ email: to }],
          replyTo: { email: process.env.BREVO_REPLY_TO || "support@linguamarket.org", name: "LinguaMarket Support" },
          subject,
          textContent: text,
          htmlContent: htmlOverride || brandedHtml(subject, text),
          tags: ["urgent-transactional"],
        }),
      });
      if (response.ok) {
        const result = await response.json() as any;
        console.error(`[Email] Brevo accepted urgent message ${result.messageId || ""}; recipient ${safeRecipient}; subject: ${subject}`);
        return true;
      }
      console.error(`[Email] Brevo rejected urgent message (${response.status}); falling back to SMTP: ${await response.text()}`);
    } catch (error) {
      console.error("[Email] Brevo urgent delivery failed; falling back to SMTP:", error);
    }
  }
  const transporter = createTransporter();

  if (!transporter) {
    console.error(`[Email] SMTP not configured — would send to ${safeRecipient}: ${subject}`);
    return true;
  }

  const msgId = `${randomBytes(8).toString("hex")}.${Date.now()}@linguamarket.org`;

  try {
    const delivery = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      text,
      html: htmlOverride || brandedHtml(subject, text),
      headers: { "Message-ID": `<${msgId}>` },
      envelope: { from: fromEmail, to },
    });
    console.error(`[Email] SMTP accepted ${delivery.accepted.length}, rejected ${delivery.rejected.length}; message ${delivery.messageId || msgId}; recipient ${safeRecipient}; subject: ${subject}`);
    return true;
  } catch (err) {
    console.error("[Email] Failed to send:", err);
    return false;
  }
}

function redactEmail(value: string) {
  const [local, domain] = value.split("@");
  if (!domain) return "[invalid-email]";
  return `${local.slice(0, 2)}***@${domain}`;
}

const SIG = `
--
LinguaMarket
support@linguamarket.org
${APP_URL}
`;

// ── Email Templates ────────────────────────────────────────────

export async function sendWelcomeEmail(to: string, name: string, role: "tutor" | "learner") {
  const subject = "Welcome to LinguaMarket";
  const text = role === "tutor"
    ? `Hi ${name},\n\nYour tutor account is ready. Here is what to do next:\n\n1. Pay the one-time Pro activation fee for your registration country securely via PesaPal\n2. Upload your ID for verification\n3. Set your availability to receive bookings\n\nGet started: ${APP_URL}/tutor/registration-fee${SIG}`
    : `Hi ${name},\n\nYour account is ready. Browse verified tutors and book your first session.\n\n${APP_URL}/tutors${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendWeeklyJobsEmail(to: string, name: string, jobs: Array<{ id: number; title: string; language: string; learnerCountry: string; hourlyRate: string; opportunityType?: string; rateUnit?: string }>, dashboardUrl: string, unsubscribeUrl: string) {
  const subject = "Your weekly teaching opportunities";
  const jobUrl = (id: number) => `${dashboardUrl}${dashboardUrl.includes("?") ? "&" : "?"}opportunity=${id}`;
  const listings = jobs.map(job => `${job.title}\n${job.language} · Client from ${job.learnerCountry} · $${Number(job.hourlyRate).toFixed(job.rateUnit === "task" ? 2 : 0)}/${job.rateUnit === "task" ? "task" : "hour"}\nApply: ${jobUrl(job.id)}`).join("\n\n");
  const text = `Hi ${name},\n\nYour weekly LinguaMarket jobs round-up is ready. Apply to opportunities that match the languages you teach and we will keep you in the tutor queue until a compatible learner request is available.\n\n${listings}\n\nView and apply: ${dashboardUrl}\n\nYou are receiving this because this email is registered with LinguaMarket. Stop weekly job emails: ${unsubscribeUrl}${SIG}`;
  const jobCards = jobs.map((job, index) => `
    <tr><td style="padding:${index ? "10px 0 0" : "0"}">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e3ff;border-radius:14px;background:#fafaff;overflow:hidden">
        <tr><td style="padding:18px 18px 15px;border-left:5px solid ${index % 2 ? "#22c55e" : "#6C63FF"}">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
            <td valign="top"><div style="font-size:16px;line-height:1.4;font-weight:700;color:#1C1C3A;padding-right:10px">${escapeHtml(job.title)}</div></td>
            <td valign="top" align="right" style="white-space:nowrap"><span style="display:inline-block;background:#dcfce7;color:#15803d;border-radius:20px;padding:6px 10px;font-size:13px;font-weight:800">$${Number(job.hourlyRate).toFixed(job.rateUnit === "task" ? 2 : 0)}/${job.rateUnit === "task" ? "task" : "hr"}</span></td>
          </tr></table>
          <div style="margin-top:12px"><span style="display:inline-block;background:#ecebff;color:#554cc7;border-radius:20px;padding:5px 10px;font-size:12px;font-weight:700;margin:0 5px 5px 0">${escapeHtml(job.language)}</span><span style="display:inline-block;background:#e0f2fe;color:#0369a1;border-radius:20px;padding:5px 10px;font-size:12px;font-weight:700;margin:0 0 5px">Learner from ${escapeHtml(job.learnerCountry)}</span></div>
          <div style="margin-top:14px"><a href="${escapeHtml(jobUrl(job.id))}" style="display:inline-block;background:#6C63FF;color:#ffffff;text-decoration:none;border-radius:9px;padding:10px 18px;font-size:13px;font-weight:800">Apply now</a></div>
        </td></tr>
      </table>
    </td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#eef0f7;font-family:Arial,'Helvetica Neue',sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">Fresh language teaching opportunities from LinguaMarket</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef0f7;padding:20px 8px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(28,28,58,.12)">
        <tr><td style="background:linear-gradient(135deg,#1C1C3A,#312e81);padding:25px 24px;text-align:center"><img src="${APP_URL}/logo-email.png" width="50" height="50" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:11px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;color:#fff;font-size:22px;font-weight:800">Lingua<span style="color:#a8a1ff">Market</span></span></td></tr>
        <tr><td style="height:6px;background:#6C63FF;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:30px 24px 16px"><div style="color:#6C63FF;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px">Weekly jobs round-up</div><h1 style="margin:0;color:#1C1C3A;font-size:28px;line-height:1.2">New teaching opportunities for you</h1><p style="margin:14px 0 24px;color:#64748b;font-size:15px;line-height:1.65">Hi ${escapeHtml(name)}, apply to opportunities matching the languages you teach. Your application will remain queued until a compatible learner request becomes available.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${jobCards}</table></td></tr>
        <tr><td align="center" style="padding:22px 24px 32px"><a href="${escapeHtml(dashboardUrl)}" style="display:block;background:#6C63FF;color:#ffffff;text-decoration:none;border-radius:12px;padding:15px 22px;font-size:15px;font-weight:800">View jobs and apply</a><p style="margin:15px 0 0;color:#94a3b8;font-size:11px;line-height:1.5">Applications are expressions of interest and are not confirmed bookings.</p></td></tr>
        <tr><td style="background:#f8f8fc;border-top:1px solid #ececf5;padding:22px;text-align:center;color:#94a3b8;font-size:11px;line-height:1.7">LinguaMarket · Learn and teach languages worldwide<br><a href="mailto:support@linguamarket.org" style="color:#6C63FF;text-decoration:none">support@linguamarket.org</a> &nbsp;·&nbsp; <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b">Unsubscribe from weekly jobs</a></td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  return sendEmail(to, subject, text, html);
}

export async function sendMarketerPromotionEmail(to: string, name: string, referralCode: string) {
  const subject = "You are now a LinguaMarket Marketer";
  const text = `Hi ${name},\n\nYour LinguaMarket account has been promoted to Marketer.\n\nYour account benefits:\n- Earn a one-time 20% commission on the actual Pro activation fee paid by each tutor you refer; activation fees vary by the tutor's registration country\n- Commissions are credited directly to your LinguaMarket wallet\n- Sign in using your existing email and password\n- Your own tutor registration fee is waived\n\nYour referral link:\n${APP_URL}/login?ref=${encodeURIComponent(referralCode)}\n\nSign in: ${APP_URL}/login\n\nMarketer commission eligibility remains active while your account has Marketer status. If you have questions, contact support@linguamarket.org.${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendMarketerCommissionEmail(to: string, name: string, amount: string) {
  const subject = `Marketer commission credited - $${amount}`;
  const text = `Hi ${name},\n\nYou have earned a new LinguaMarket marketer commission.\n\nCommission: $${amount}\nReason: 20% of the referred tutor's Pro activation fee\n\nThe commission has been credited directly to your LinguaMarket wallet.\n\nView your wallet: ${APP_URL}/tutor/dashboard${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendSessionBookedEmail(to: string, name: string, sessionDetails: {
  sessionId: number; date: string; duration: number; language: string; amount: string;
}) {
  const subject = `Session confirmed - ${sessionDetails.date}`;
  const text = `Hi ${name},\n\nYour session has been booked and payment confirmed.\n\nSession ID: #${sessionDetails.sessionId}\nDate: ${sessionDetails.date}\nDuration: ${sessionDetails.duration} minutes\nLanguage: ${sessionDetails.language}\nAmount Paid: ${sessionDetails.amount}\n\nView your dashboard: ${APP_URL}/learner/dashboard${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendSessionRequestEmail(to: string, tutorName: string, sessionDetails: {
  sessionId: number; date: string; duration: number; learnerName: string;
}) {
  const subject = `New session request - ${sessionDetails.date}`;
  const text = `Hi ${tutorName},\n\nYou have a new session request from ${sessionDetails.learnerName}.\n\nSession ID: #${sessionDetails.sessionId}\nDate: ${sessionDetails.date}\nDuration: ${sessionDetails.duration} minutes\nEstimated earnings: $${((sessionDetails.duration / 60) * 20).toFixed(2)}\n\nView request: ${APP_URL}/tutor/dashboard${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendVerificationResultEmail(to: string, name: string, approved: boolean, reason?: string) {
  const subject = approved ? "Your identity has been verified" : "Verification update for your account";
  const text = approved
    ? `Hi ${name},\n\nYour identity has been verified. You can now use LinguaMarket.\n\n${APP_URL}/tutor/dashboard${SIG}`
    : `Hi ${name},\n\nWe were unable to verify your identity. Please re-upload your documents.\n\n${reason ? `Reason: ${reason}\n\n` : ""}Re-upload: ${APP_URL}/tutor/verification${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendPolicyViolationEmail(to: string, name: string, violationType: string, sessionId: number, wasReporter: boolean) {
  const typeLabels: Record<string, string> = {
    contact_sharing: "Sharing personal contact information",
    outside_payment: "Arranging payment outside LinguaMarket",
    harassment: "Harassment or abusive behaviour",
    recording: "Unauthorised recording",
    other: "Policy violation",
  };
  const label = typeLabels[violationType] || "Policy violation";

  if (wasReporter) {
    const subject = `Your session #${sessionId} has been ended`;
    const text = `Hi ${name},\n\nYour session #${sessionId} has been ended because a policy violation was reported. Our team is reviewing the report.\n\nReported violation: ${label}\n\nIf you believe this was a mistake, contact us at support@linguamarket.org${SIG}`;
    return sendEmail(to, subject, text);
  } else {
    const subject = `Platform policy violation - Session #${sessionId}`;
    const text = `Hi ${name},\n\nYour session #${sessionId} has been terminated due to a reported policy violation.\n\nViolation reported: ${label}\n\nLinguaMarket Platform Rules:\n- Never share phone numbers, emails, or social media handles\n- Never arrange sessions or payments outside LinguaMarket\n- Never record sessions without mutual consent\n- Never harass or abuse other users\n\nRepeated violations will result in permanent account suspension.\n\nTo appeal, email support@linguamarket.org with your session ID.${SIG}`;
    return sendEmail(to, subject, text);
  }
}

export async function sendVerifiedTutorEmail(to: string, name: string) {
  const subject = "Your tutor account has been verified";
  const text = `Hi ${name},\n\nOur team has reviewed and approved your identity. Your tutor profile is now verified and visible to learners on LinguaMarket.\n\nWhat happens next:\n- Learners can now find and book your sessions\n- You earn $20 per hour per session\n- Set your weekly availability to receive bookings\n- Withdraw earnings via M-Pesa or bank transfer\n\nGo to your dashboard: ${APP_URL}/tutor/dashboard${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendVerifiedLearnerEmail(to: string, name: string) {
  const subject = "Your identity has been verified";
  const text = `Hi ${name},\n\nOur team has reviewed and approved your identity. You can now browse and book sessions with verified tutors on LinguaMarket.\n\nWhat you can do now:\n- Browse 100+ languages and verified tutors\n- Book 1-on-1 sessions starting from $20 per hour\n- Pay securely through PesaPal\n\nBrowse tutors: ${APP_URL}/tutors${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendPasswordResetEmail(to: string, name: string, resetUrl: string) {
  const subject = "Reset your LinguaMarket password";
  const text = `Hi ${name},\n\nWe received a request to reset your password. This link expires in 1 hour.\n\n${resetUrl}\n\nIf you did not request this, ignore this email. Your password will not change.${SIG}`;
  return sendEmail(to, subject, text, undefined, true);
}

export async function sendEmailVerificationEmail(to: string, name: string, verifyUrl: string) {
  const subject = "Please verify your email address";
  const text = `Hi ${name},\n\nPlease verify your email address to complete your LinguaMarket account setup.\n\n${verifyUrl}\n\nThis link expires in 24 hours. If you did not create a LinguaMarket account, ignore this email.${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendWalletTopUpEmail(to: string, name: string, amount: string, newBalance: string) {
  const subject = `Wallet funded - ${amount}`;
  const text = `Hi ${name},\n\nYour LinguaMarket wallet has been topped up.\n\nAmount added: ${amount}\nNew balance: ${newBalance}${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendPayoutEmail(to: string, name: string, amount: string, ref: string) {
  const subject = `Payout processed - ${amount}`;
  const text = `Hi ${name},\n\nYour payout has been processed.\n\nAmount: ${amount}\nReference: ${ref}${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendTranslationAvailableEmail(to: string, name: string) {
  const subject = "Your next translation task is available";
  const text = `Hi ${name},\n\nYour 19-hour Basic account waiting period has ended. You can now choose and complete another translation task.\n\nView available tasks: ${APP_URL}/tutor/dashboard?section=jobs${SIG}`;
  return sendEmail(to, subject, text);
}

/** Branded Basic-account translation-jobs announcement. */
export async function sendBasicTranslationJobsAnnouncementEmail(to: string, name: string) {
  const subject = "Good news: Free Basic account available — Earn before verification";
  // Campaign previews may be triggered from a developer workstation, but every
  // customer-facing link must still point to the production marketplace.
  const campaignAppUrl = process.env.EMAIL_PUBLIC_URL || "https://linguamarket.org";
  const jobsUrl = `${campaignAppUrl}/tutor/dashboard?section=jobs`;
  const text = `Hi ${name},\n\nTurn the languages you know into earnings with short translation tasks from your LinguaMarket dashboard.\n\n- No upfront facilitation fee\n- No document verification required\n- Complete one task every 19 hours\n- Earnings go directly to your wallet\n\nSample jobs:\nTranslate “cup” from English to Swahili — $0.08 net (Basic)\nTranslate “welcome” from English to Kikuyu — $0.10 net (Basic)\nTeach Swahili conversation to an international learner — $20/hour (Pro)\n\nView available jobs: ${jobsUrl}\n\n--\nLinguaMarket\nsupport@linguamarket.org\n${campaignAppUrl}`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#eef1f8;font-family:Arial,'Helvetica Neue',sans-serif;color:#1c1c3a">
    <div style="display:none;max-height:0;overflow:hidden">Good news—start earning with Basic translation tasks today.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f8;padding:18px 10px 34px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:390px;background:#ffffff;border-radius:20px;overflow:hidden">
        <tr><td style="background:#1c1c3a;padding:22px 20px;text-align:center"><img src="${campaignAppUrl}/logo-email.png" width="44" height="44" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:10px"><span style="display:inline-block;vertical-align:middle;margin-left:9px;color:#fff;font-size:21px;font-weight:800">Lingua<span style="color:#8b83ff">Market</span></span></td></tr>
        <tr><td style="height:5px;background:#6c63ff;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:28px 20px 24px">
          <span style="display:inline-block;background:#ecfdf5;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;padding:7px 11px;font-size:11px;font-weight:800">🎉 GOOD NEWS FOR BASIC ACCOUNTS</span>
          <h1 style="font-size:27px;line-height:1.15;margin:17px 0 12px;color:#1c1c3a">You can now make money before verifying your account</h1>
          <p style="color:#64748b;font-size:15px;line-height:1.65;margin:0 0 18px">Hi ${escapeHtml(name)}, turn the languages you know into earnings with short translation tasks available from your LinguaMarket dashboard.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0efff;border:1px solid #ddd6fe;border-radius:14px;margin-bottom:22px"><tr><td style="padding:15px"><div style="font-size:13px;color:#4338ca;font-weight:800;margin-bottom:8px">Start with your Basic account</div><div style="font-size:13px;color:#4b5563;line-height:1.7">✓ No upfront facilitation fee<br>✓ No document verification required<br>✓ Complete one task every 19 hours<br>✓ Earnings go directly to your wallet</div></td></tr></table>
          <h2 style="font-size:17px;margin:0 0 12px;color:#1c1c3a">Jobs you may see</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:15px;margin-bottom:11px"><tr><td style="padding:16px"><table role="presentation" width="100%"><tr><td><span style="font-size:10px;font-weight:800;color:#7c3aed;background:#f3e8ff;border-radius:999px;padding:5px 8px">BASIC · TRANSLATION</span></td><td align="right" style="color:#16a34a;font-size:16px;font-weight:900;white-space:nowrap">$0.08 net</td></tr></table><div style="font-size:16px;font-weight:800;margin-top:11px">Translate “cup” into Swahili</div><div style="font-size:12px;color:#64748b;margin-top:6px">English → Swahili · Short task</div><div style="margin-top:12px;color:#94a3b8;font-size:10px">$0.10 reward less the standard 20% platform fee</div></td></tr></table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-radius:15px;margin-bottom:11px"><tr><td style="padding:16px"><table role="presentation" width="100%"><tr><td><span style="font-size:10px;font-weight:800;color:#7c3aed;background:#f3e8ff;border-radius:999px;padding:5px 8px">BASIC · TRANSLATION</span></td><td align="right" style="color:#16a34a;font-size:16px;font-weight:900;white-space:nowrap">$0.10 net</td></tr></table><div style="font-size:16px;font-weight:800;margin-top:11px">Translate “welcome” into Kikuyu</div><div style="font-size:12px;color:#64748b;margin-top:6px">English → Kikuyu · Short task</div><div style="margin-top:12px;color:#94a3b8;font-size:10px">$0.13 reward less the standard 20% platform fee</div></td></tr></table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #bfdbfe;border-radius:15px;margin-bottom:22px;background:#f8fbff"><tr><td style="padding:16px"><table role="presentation" width="100%"><tr><td><span style="font-size:10px;font-weight:800;color:#1d4ed8;background:#dbeafe;border-radius:999px;padding:5px 8px">PRO · TEACHING</span></td><td align="right" style="color:#2563eb;font-size:16px;font-weight:900;white-space:nowrap">$20/hour</td></tr></table><div style="font-size:16px;font-weight:800;margin-top:11px">Teach Swahili conversation</div><div style="font-size:12px;color:#64748b;margin-top:6px">International learner · Live session</div><div style="margin-top:12px;color:#64748b;font-size:10px">Requires Pro activation and identity verification</div></td></tr></table>
          <a href="${jobsUrl}" style="display:block;text-align:center;background:#6c63ff;color:#fff;text-decoration:none;border-radius:12px;padding:15px;font-size:15px;font-weight:800">View Translation Jobs →</a>
          <p style="font-size:11px;color:#94a3b8;line-height:1.55;text-align:center;margin:14px 4px 0">Job availability changes as tutors complete tasks. Pro teaching jobs require activation and identity verification.</p>
        </td></tr>
        <tr><td style="background:#f8f8fc;border-top:1px solid #ececf5;padding:20px;text-align:center;color:#94a3b8;font-size:11px;line-height:1.6">LinguaMarket · Learn and teach languages worldwide<br><a href="mailto:support@linguamarket.org" style="color:#6c63ff;text-decoration:none">support@linguamarket.org</a> · <a href="${campaignAppUrl}" style="color:#6c63ff;text-decoration:none">linguamarket.org</a></td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  return sendEmail(to, subject, text, html);
}

export async function sendPaymentGatewayFailureEmail(to: string, adminName: string, details: {
  gateway: string; purpose: string; reference: string; userEmail?: string | null; error?: string;
}) {
  const subject = `Payment gateway failure: ${details.gateway}`;
  const text = `Hi ${adminName},\n\nLinguaMarket could not open a hosted payment checkout after a user initiated payment.\n\nGateway: ${details.gateway}\nPayment purpose: ${details.purpose}\nReference: ${details.reference}\nCustomer: ${details.userEmail || "Unavailable"}\nTechnical result: ${details.error || "Checkout URL was not returned"}\n\nThis is a gateway-opening failure, not a customer-abandoned payment. Review Payment Gateway Health in the admin Finance section: ${APP_URL}/admin${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendPaymentGatewayCustomerFailureEmail(to: string, name: string) {
  const subject = "We’re sorry — payments are temporarily unavailable";
  const text = `Hi ${name},\n\nWe’re sorry that your recent LinguaMarket payment could not be started because of a technical issue with our payment service. You have not been charged for this unsuccessful attempt.\n\nOur team is working to restore payments. We’ll email you as soon as payments are available again, so you can safely try once more.\n\nYou do not need to make repeated payment attempts while we investigate. If you need help, contact support@linguamarket.org.\n\nVisit LinguaMarket: ${APP_URL}${SIG}`;
  return sendEmail(to, subject, text, undefined, true);
}

export async function sendPaymentRecoveryEmail(to: string, name: string, purpose: "tutor_registration" | "session_payment" | "wallet_topup") {
  const subject = "Payments are available again — you can continue safely";
  const links = {
    tutor_registration: `${APP_URL}/tutor/registration-fee?upgrade=pro`,
    session_payment: `${APP_URL}/learner/dashboard`,
    wallet_topup: `${APP_URL}/learner/dashboard?section=wallet`,
  };
  const labels = {
    tutor_registration: "Continue Pro activation",
    session_payment: "Complete your session booking",
    wallet_topup: "Return to your wallet",
  };
  const actionUrl = links[purpose];
  const actionLabel = labels[purpose];
  const safeName = escapeHtml(name);
  const text = `Hi ${name},\n\nGood news: LinguaMarket payments are available again. We confirmed that the secure payment page is opening normally.\n\nOur records show that your earlier checkout did not complete on LinguaMarket. Before trying again, please confirm that you did not receive a debit confirmation. If you were charged, do not pay again—contact support@linguamarket.org with your payment reference so we can verify it.\n\n${actionLabel}: ${actionUrl}\n\nFor your security, complete payment only on the official LinguaMarket and PesaPal pages. If you need help, reply to this email or contact support@linguamarket.org.${SIG}`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#eef1f8;font-family:Arial,'Helvetica Neue',sans-serif;color:#1c1c3a">
    <div style="display:none;max-height:0;overflow:hidden">The secure LinguaMarket payment page is available again.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f8;padding:24px 10px 36px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e4e7f2">
        <tr><td style="background:#1c1c3a;padding:23px;text-align:center"><img src="${APP_URL}/logo-email.png" width="46" height="46" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:11px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;color:#fff;font-size:22px;font-weight:800">Lingua<span style="color:#8b83ff">Market</span></span></td></tr>
        <tr><td style="height:5px;background:#6c63ff;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:34px 28px 30px">
          <span style="display:inline-block;background:#ecfdf5;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;padding:7px 11px;font-size:11px;font-weight:800">PAYMENTS RESTORED</span>
          <h1 style="font-size:28px;line-height:1.2;margin:18px 0 13px;color:#1c1c3a">You can continue your payment safely</h1>
          <p style="color:#64748b;font-size:15px;line-height:1.7;margin:0 0 18px">Hi ${safeName}, good news: we confirmed that the secure LinguaMarket payment page is opening normally again.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0efff;border:1px solid #ddd6fe;border-radius:14px;margin:0 0 22px"><tr><td style="padding:16px;color:#4338ca;font-size:13px;line-height:1.7"><strong>Our records show that your earlier checkout did not complete on LinguaMarket.</strong><br>Before trying again, confirm that you did not receive a debit confirmation. If you were charged, do not pay again—contact support with your payment reference.</td></tr></table>
          <a href="${actionUrl}" style="display:block;text-align:center;background:#6c63ff;color:#fff;text-decoration:none;border-radius:12px;padding:16px;font-size:15px;font-weight:800">${actionLabel} →</a>
          <p style="font-size:12px;color:#64748b;line-height:1.65;margin:20px 0 0"><strong>Payment safety:</strong> complete payment only on the official LinguaMarket and PesaPal pages. LinguaMarket will never ask you to send money to a personal phone number.</p>
        </td></tr>
        <tr><td style="background:#f8f8fc;border-top:1px solid #ececf5;padding:20px;text-align:center;color:#94a3b8;font-size:11px;line-height:1.6">Need help? <a href="mailto:support@linguamarket.org" style="color:#6c63ff;text-decoration:none">support@linguamarket.org</a><br>LinguaMarket · Learn and teach languages worldwide</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  return sendEmail(to, subject, text, html, true);
}

/** Follow-up sent only to tutors whose Pro checkout failed and remains unpaid. */
export async function sendProUpgradePaymentRestoredReminderEmail(to: string, name: string) {
  const subject = "Reminder: payments are restored — upgrade to Pro safely";
  const actionUrl = `${APP_URL}/tutor/registration-fee?upgrade=pro`;
  const safeName = escapeHtml(name);
  const text = `Hi ${name},\n\nGood news: LinguaMarket payments have been restored. Our records show that your earlier Pro upgrade payment failed and that your account has not yet been upgraded.\n\nYou can now try again securely through PesaPal. Before paying, please confirm that the earlier attempt did not debit your account. If it did, do not pay again—contact support@linguamarket.org so we can verify it.\n\nUpgrade to Pro: ${actionUrl}\n\nPro unlocks verified teaching opportunities and live learner sessions. Complete payment only on the official LinguaMarket and PesaPal pages.${SIG}`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#eef1f8;font-family:Arial,'Helvetica Neue',sans-serif;color:#1c1c3a">
    <div style="display:none;max-height:0;overflow:hidden">Your secure LinguaMarket Pro upgrade is available again.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f8;padding:24px 10px 36px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e4e7f2">
        <tr><td style="background:#1c1c3a;padding:23px;text-align:center"><img src="${APP_URL}/logo-email.png" width="46" height="46" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:11px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;color:#fff;font-size:22px;font-weight:800">Lingua<span style="color:#8b83ff">Market</span></span></td></tr>
        <tr><td style="height:5px;background:#6c63ff;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:34px 28px 30px">
          <span style="display:inline-block;background:#ecfdf5;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;padding:7px 11px;font-size:11px;font-weight:800">PAYMENTS RESTORED</span>
          <h1 style="font-size:28px;line-height:1.2;margin:18px 0 13px;color:#1c1c3a">Your Pro upgrade is ready</h1>
          <p style="color:#64748b;font-size:15px;line-height:1.7;margin:0 0 18px">Hi ${safeName}, your earlier Pro upgrade checkout did not complete, but the secure payment service is now working again.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0efff;border:1px solid #ddd6fe;border-radius:14px;margin:0 0 22px"><tr><td style="padding:16px;color:#4338ca;font-size:13px;line-height:1.7"><strong>Before trying again:</strong> confirm that the earlier attempt did not debit your account. If it did, do not pay twice—contact our support team so we can verify it.</td></tr></table>
          <a href="${actionUrl}" style="display:block;text-align:center;background:#6c63ff;color:#fff;text-decoration:none;border-radius:12px;padding:16px;font-size:15px;font-weight:800">Upgrade to Pro securely →</a>
          <p style="font-size:12px;color:#64748b;line-height:1.65;margin:20px 0 0">Pro gives eligible tutors access to verified teaching opportunities and live learner sessions. Pay only on official LinguaMarket and PesaPal pages.</p>
        </td></tr>
        <tr><td style="background:#f8f8fc;border-top:1px solid #ececf5;padding:20px;text-align:center;color:#94a3b8;font-size:11px;line-height:1.6">Need help? <a href="mailto:support@linguamarket.org" style="color:#6c63ff;text-decoration:none">support@linguamarket.org</a><br>LinguaMarket · Learn and teach languages worldwide</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  return sendEmail(to, subject, text, html, true);
}

/** One-time Customer Service Week appreciation message. */
export async function sendCustomerServiceWeekEmail(to: string, name: string, unsubscribeUrl: string) {
  const subject = "Happy Customer Service Week from LinguaMarket";
  const safeName = escapeHtml(name);
  const dashboardUrl = `${APP_URL}/`;
  const text = `Hi ${name},\n\nHappy Customer Service Week! Thank you for being part of LinguaMarket. Every lesson booked, language taught, translation completed, referral shared, and message sent helps build a worldwide community where language creates opportunity.\n\nWe are grateful for your trust and feedback. Our team remains committed to making your LinguaMarket experience safer, simpler, and more rewarding.\n\nVisit LinguaMarket: ${dashboardUrl}\n\nManage email updates: ${unsubscribeUrl}${SIG}`;
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#eef1f8;font-family:Arial,'Helvetica Neue',sans-serif;color:#1c1c3a">
    <div style="display:none;max-height:0;overflow:hidden">Thank you for helping us build a worldwide language community.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef1f8;padding:24px 10px 36px"><tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e4e7f2">
        <tr><td style="background:linear-gradient(135deg,#1c1c3a,#4338ca);padding:26px;text-align:center"><img src="${APP_URL}/logo-email.png" width="48" height="48" alt="LinguaMarket" style="display:inline-block;vertical-align:middle;border:0;border-radius:11px"><span style="display:inline-block;vertical-align:middle;margin-left:10px;color:#fff;font-size:22px;font-weight:800">Lingua<span style="color:#b8b2ff">Market</span></span></td></tr>
        <tr><td style="height:6px;background:#6c63ff;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:36px 28px 30px;text-align:center">
          <div style="font-size:46px;line-height:1;margin-bottom:16px">💜</div>
          <span style="display:inline-block;background:#f0efff;color:#554cc7;border:1px solid #ddd6fe;border-radius:999px;padding:7px 11px;font-size:11px;font-weight:800">CUSTOMER SERVICE WEEK</span>
          <h1 style="font-size:29px;line-height:1.2;margin:18px 0 13px;color:#1c1c3a">We’re celebrating you</h1>
          <p style="color:#64748b;font-size:15px;line-height:1.7;margin:0 0 18px;text-align:left">Hi ${safeName}, thank you for being part of LinguaMarket. Every lesson booked, language taught, translation completed, referral shared, and message sent helps us build a worldwide community where language creates opportunity.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ecfdf5;border:1px solid #bbf7d0;border-radius:14px;margin:0 0 22px"><tr><td style="padding:17px;color:#166534;font-size:13px;line-height:1.7;text-align:left"><strong>Your trust matters to us.</strong><br>We remain committed to making LinguaMarket safer, simpler, and more rewarding for learners, tutors, translators, and marketers everywhere.</td></tr></table>
          <a href="${dashboardUrl}" style="display:block;text-align:center;background:#6c63ff;color:#fff;text-decoration:none;border-radius:12px;padding:16px;font-size:15px;font-weight:800">Visit LinguaMarket →</a>
          <p style="font-size:13px;color:#64748b;line-height:1.65;margin:20px 0 0">With appreciation,<br><strong style="color:#1c1c3a">The LinguaMarket Team</strong></p>
        </td></tr>
        <tr><td style="background:#f8f8fc;border-top:1px solid #ececf5;padding:20px;text-align:center;color:#94a3b8;font-size:11px;line-height:1.6">LinguaMarket · Learn and teach languages worldwide<br><a href="mailto:support@linguamarket.org" style="color:#6c63ff;text-decoration:none">support@linguamarket.org</a> &nbsp;·&nbsp; <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b">Stop non-essential email updates</a></td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
  return sendEmail(to, subject, text, html);
}

export async function sendVerificationReminderEmail(to: string, name: string) {
  const subject = "Please upload your documents to activate your account";
  const text = `Hi ${name},\n\nYou have paid your registration fee. We still need you to upload your ID and a selfie before we can activate your tutor profile.\n\nWhat to upload:\n- Front of your National ID or Passport\n- Back of your National ID (not required for Passport)\n- A clear selfie showing your face\n\nUpload here: ${APP_URL}/tutor/verification\n\nOnce uploaded, our team will review your documents. This might take up to 72 hours.${SIG}`;
  return sendEmail(to, subject, text);
}

export async function sendSessionReminderEmail(to: string, name: string, sessionDetails: {
  date: string; duration: number; hoursUntil: number;
}) {
  const h = sessionDetails.hoursUntil;
  const subject = `Your session starts in ${h} hour${h !== 1 ? "s" : ""}`;
  const text = `Hi ${name},\n\nThis is a reminder that your session starts in ${h} hour${h !== 1 ? "s" : ""}.\n\nDate: ${sessionDetails.date}\nDuration: ${sessionDetails.duration} minutes${SIG}`;
  return sendEmail(to, subject, text);
}

// ── Automated Sequence Emails ─────────────────────────────────
export async function sendTutorSequenceEmail(to: string, name: string, emailNumber: 1 | 2 | 3, trackingUrl: string) {
  const templates = {
    1: {
      subject: "Your Students Are Waiting",
      body: `Hello ${name},\n\nThank you for joining Lingua Market.\n\nYour tutor profile has been created, but it is not yet active. This means learners cannot find you, view your profile, or book lessons with you.\n\nBy activating and verifying your account today, you can:\n\n- Teach any language you speak\n- Reach learners worldwide\n- Set your own schedule\n- Earn from your language skills\n\nActivate your account now:\n${trackingUrl}${SIG}`,
    },
    2: {
      subject: "Don't Miss Out on New Students",
      body: `Hello ${name},\n\nMany learners visit Lingua Market every day looking for tutors.\n\nUnfortunately, your profile is still inactive, which means learners cannot book lessons with you.\n\nActivating and verifying your account takes only a few minutes and unlocks access to potential students from around the world.\n\nThe sooner you activate, the sooner you can begin teaching.\n\nActivate your account:\n${trackingUrl}${SIG}`,
    },
    3: {
      subject: "Final Reminder: Activate and Verify Your Tutor Account",
      body: `Hello ${name},\n\nThis is our final reminder regarding your tutor account.\n\nYour profile remains inactive and is currently hidden from learners.\n\nIf you would still like to teach on Lingua Market, please activate your account today.\n\nAfter this email, no further activation reminders will be sent.\n\nActivate your account:\n${trackingUrl}${SIG}`,
    },
  };
  const t = templates[emailNumber];
  return sendEmail(to, t.subject, t.body);
}

export async function sendLearnerSequenceEmail(to: string, name: string, emailNumber: 1 | 2 | 3, trackingUrl: string) {
  const templates = {
    1: {
      subject: "Ready to Start Learning?",
      body: `Hello ${name},\n\nWelcome to Lingua Market.\n\nYou now have access to language tutors from around the world, but we noticed you haven't booked your first lesson yet.\n\nWhether you're learning for travel, business, school, or personal growth, the first lesson is the most important step.\n\nBrowse tutors, compare teaching styles, and book your first session today:\n${trackingUrl}${SIG}`,
    },
    2: {
      subject: "Find the Right Tutor for Your Learning Style",
      body: `Hello ${name},\n\nEvery learner is different.\n\nSome prefer structured lessons. Others learn best through conversation and practice.\n\nLingua Market gives you access to tutors with different teaching styles so you can find the perfect match.\n\nBook your first lesson and begin your language journey:\n${trackingUrl}${SIG}`,
    },
    3: {
      subject: "Your First Language Lesson Is Waiting",
      body: `Hello ${name},\n\nIt has been a while since you joined Lingua Market and we noticed you haven't booked a lesson yet.\n\nLearning a language becomes easier when you start early and build consistency.\n\nTake the first step today by booking a tutor who matches your goals and schedule.\n\nThis will be our final reminder.\n\nBook a lesson:\n${trackingUrl}${SIG}`,
    },
  };
  const t = templates[emailNumber];
  return sendEmail(to, t.subject, t.body);
}
