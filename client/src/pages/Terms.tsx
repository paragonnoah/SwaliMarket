import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import SEO from "@/components/SEO";
import { TERMS_VERSION } from "@shared/legalVersions";

export default function Terms() {
  const [, navigate] = useLocation();
  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <SEO title="Terms and Conditions" description="Read LinguaMarket's terms and conditions covering accounts, tutoring, payments, privacy, and platform rules." canonical="https://linguamarket.org/terms" />
      <div className="max-w-3xl mx-auto">
        <button onClick={() => navigate("/")} className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>

        <h1 className="text-3xl font-bold text-foreground mb-2">Terms and Conditions</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: December 3, 2026 · Version {TERMS_VERSION}</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By creating an account, you confirm that you have read and agree to these Terms and Conditions. We record the version and time of your acceptance. If you do not agree, do not create or use an account. We may ask you to accept a revised version when material changes are made.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Platform Description</h2>
            <p className="text-muted-foreground leading-relaxed">
              LinguaMarket is a global marketplace connecting language tutors with learners around the world. We facilitate session bookings, payments, and communications between tutors and learners.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Tutor Obligations</h2>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li>Pay any one-time Pro activation fee shown for your registration country before Pro account services are enabled.</li>
              <li>Complete the identity verification process including national ID and selfie upload.</li>
              <li>Provide accurate profile information and maintain availability calendars.</li>
              <li>Conduct sessions professionally and on schedule.</li>
              <li>Not solicit direct payments outside the platform.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Learner Obligations</h2>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li>Complete any required email and identity verification before booking sessions.</li>
              <li>Pay the displayed session price through the payment options offered at checkout before the session begins.</li>
              <li>Attend sessions on time or cancel at least 24 hours in advance.</li>
              <li>Treat tutors with respect.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Payments and Fees</h2>
            <p className="text-muted-foreground leading-relaxed">
              Prices, activation fees, commissions, and withdrawal requirements are shown in the relevant part of the platform before you commit to a transaction. Payment methods vary by country and are handled by the payment provider shown at checkout. Tutors receive eligible earnings in their platform wallet, less any clearly disclosed platform fees, and may request withdrawals subject to the displayed requirements.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Cancellations and Refunds</h2>
            <p className="text-muted-foreground leading-relaxed">
              Cancellations made more than 24 hours before the session are eligible for a full refund. Cancellations within 24 hours may be subject to a 50% cancellation fee. No-shows by the learner are non-refundable. If a tutor cancels, a full refund will be issued.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Prohibited Conduct</h2>
            <ul className="text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
              <li>Sharing contact information to bypass the platform before a session is booked.</li>
              <li>Fake reviews or ratings manipulation.</li>
              <li>Harassment or discrimination of any kind.</li>
              <li>Using the platform for any unlawful purpose.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Account Suspension</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may restrict, suspend, or terminate an account where reasonably necessary for a serious or repeated breach of these terms, suspected fraud, a safety or security risk, legal requirements, or misuse of the platform. Where practicable, we will give notice and an opportunity to respond; we may act immediately when needed to protect users, the platform, or comply with law. You may contact support to request a review, subject to applicable law.
              Any suspension or termination is without prejudice to rights, remedies, claims, payment obligations, or refund obligations that accrued before it took effect. It does not waive either party’s right to pursue lawful remedies, and does not limit any rights that cannot legally be excluded.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              LinguaMarket provides a marketplace and tools for users to connect. Nothing in these Terms excludes or limits liability or user rights that cannot be excluded or limited under applicable law. To the extent permitted by law, neither party is liable to the other for indirect or consequential loss arising from use of the platform.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">10. Contact</h2>
            <p className="text-muted-foreground leading-relaxed">
              For questions about these Terms, contact us at <a href="mailto:support@linguamarket.org" className="text-primary underline">support@linguamarket.org</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
