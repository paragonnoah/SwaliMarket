import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import SEO from "@/components/SEO";
import { PRIVACY_POLICY_VERSION } from "@shared/legalVersions";

export default function Privacy() {
  const [, navigate] = useLocation();
  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <SEO title="Privacy Policy" description="LinguaMarket's privacy policy — how we collect, use and protect your personal data as a learner or tutor on our platform." canonical="https://linguamarket.org/privacy" />
      <div className="max-w-3xl mx-auto">
        <button onClick={() => navigate("/")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>

        <h1 className="text-3xl font-bold text-foreground mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: December 3, 2026 · Version {PRIVACY_POLICY_VERSION}</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Information We Collect</h2>
            <p className="text-muted-foreground leading-relaxed mb-3">Depending on how you use LinguaMarket, we may collect:</p>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li><strong>Account information:</strong> name, email address, phone number, and date of birth.</li>
              <li><strong>Identity documents:</strong> national ID scans and selfies (for tutors), government-issued ID (for learners) — stored securely and used only for verification.</li>
              <li><strong>Payment information:</strong> PesaPal and legacy payment transaction IDs and references. We do not store card numbers.</li>
              <li><strong>Session data:</strong> booking times, durations, notes, and meeting links.</li>
              <li><strong>Content you submit:</strong> messages, translation answers, profile details, and text or audio you provide when using learning features.</li>
              <li><strong>Usage data:</strong> log data, IP addresses, and browser information for security and analytics.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. How We Use Your Information</h2>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li>To verify your identity and prevent fraud.</li>
              <li>To process payments and payouts.</li>
              <li>To facilitate session bookings and send notifications.</li>
              <li>To send service emails (booking confirmations, reminders, payout alerts).</li>
              <li>To provide AI-assisted features when you choose to use them.</li>
              <li>To improve our platform through anonymized analytics.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Data Sharing</h2>
            <p className="text-muted-foreground leading-relaxed">
              We share limited data only as necessary to provide our services:
            </p>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed mt-3">
              <li><strong>PesaPal:</strong> email and transaction amounts for payment processing.</li>
              <li><strong>Service providers:</strong> authorized hosting, storage, communications, and email providers that help us operate LinguaMarket.</li>
              <li><strong>AI providers:</strong> when you use an AI-assisted feature, the relevant text or audio input may be sent to our configured AI provider to generate the requested output.</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-3">
              We do not sell your personal data to third parties.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Data Retention</h2>
            <p className="text-muted-foreground leading-relaxed">
              We retain account and transaction information for as long as needed to provide the service, maintain security, resolve disputes, and meet applicable legal or accounting obligations. You may request account or data deletion; some records may need to be retained for those purposes.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Security</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use industry-standard security measures including encrypted HTTPS connections, hashed passwords, and secure storage for uploaded documents. Access to personal data is restricted to authorized personnel only.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Your Rights</h2>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li>Request a copy of the data we hold about you.</li>
              <li>Request correction of inaccurate data.</li>
              <li>Request deletion of your account and associated data.</li>
              <li>Opt out of marketing communications (transactional emails cannot be opted out of while your account is active).</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use cookies and similar technologies needed for sign-in, security, preferences, and service operation. Embedded support or other third-party services may use their own technologies under their own privacy notices.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Contact</h2>
            <p className="text-muted-foreground leading-relaxed">
              For privacy-related questions or data requests, contact us at <a href="mailto:support@linguamarket.org" className="text-primary underline">support@linguamarket.org</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
