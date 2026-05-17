import Link from 'next/link';

export const metadata = { title: 'Privacy Policy · ProdAI' };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 36 }}>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1c1c3c', marginBottom: 12, letterSpacing: '-0.2px' }}>{title}</h2>
      <div style={{ fontSize: 14.5, color: '#4b5563', lineHeight: 1.8 }}>{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#f4f5f9', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* Nav */}
      <nav style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 40px', background: '#fff', borderBottom: '1px solid #e5e7eb',
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: 'linear-gradient(135deg,#5B4CF5,#7C70F7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <polygon points="12 2 22 7 12 12 2 7" fill="white" />
              <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75" />
            </svg>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: '#1c1c3c' }}>ProdAI</span>
        </Link>
        <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
          <Link href="/pricing" style={{ color: '#6b7280', textDecoration: 'none' }}>Pricing</Link>
          <Link href="/terms"   style={{ color: '#6b7280', textDecoration: 'none' }}>Terms</Link>
        </div>
      </nav>

      {/* Content */}
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '56px 24px 80px' }}>
        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#1c1c3c', letterSpacing: '-0.5px', marginBottom: 8 }}>Privacy Policy</h1>
          <p style={{ fontSize: 13.5, color: '#9ca3af' }}>Effective date: January 1, 2025 · Last updated: May 2025</p>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '40px 44px' }}>

          <Section title="1. Who we are">
            <p>ProdAI ("we", "our", "us") is an AI-powered product management workspace operated by Sai Mohan (sole proprietor). Our platform is available at <strong>tryprodai.com</strong>. If you have questions about this policy, contact us at <a href="mailto:support@tryprodai.com" style={{ color: '#5B4CF5' }}>support@tryprodai.com</a>.</p>
          </Section>

          <Section title="2. What data we collect">
            <p style={{ marginBottom: 12 }}>We collect the following categories of information:</p>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li><strong>Account data:</strong> your email address and a hashed password (we never store your plaintext password).</li>
              <li><strong>Usage data:</strong> analyses you run, feedback you paste, roadmaps and PRDs you generate, and saved analyses. This data is tied to your account and stored in our database.</li>
              <li><strong>Payment data:</strong> subscription status and Razorpay subscription IDs. We do not store your card number — payments are processed entirely by Razorpay.</li>
              <li><strong>Integration tokens:</strong> if you connect Jira, we store your Atlassian OAuth tokens (encrypted at rest) to push tickets on your behalf.</li>
              <li><strong>Log data:</strong> server-side request logs (IP address, browser, timestamps) for security and debugging. Logs are retained for 30 days.</li>
            </ul>
          </Section>

          <Section title="3. How we use your data">
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>To provide, maintain, and improve ProdAI.</li>
              <li>To authenticate you and protect your account.</li>
              <li>To process subscription payments and manage your plan.</li>
              <li>To send transactional emails (welcome, password reset, billing receipts). We do not send marketing emails without your consent.</li>
              <li>To prevent fraud, abuse, and ensure platform security.</li>
            </ul>
          </Section>

          <Section title="4. Data sharing">
            <p style={{ marginBottom: 12 }}>We do not sell your personal data. We share data only with:</p>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li><strong>Supabase</strong> — our database provider (data stored in your selected region).</li>
              <li><strong>Razorpay</strong> — our payment processor. Governed by Razorpay's privacy policy.</li>
              <li><strong>Cerebras / AI provider</strong> — your feedback text is sent to generate AI analyses. It is not used to train models.</li>
              <li><strong>Atlassian</strong> — only if you connect Jira. Data is sent only to create tickets you explicitly approve.</li>
              <li><strong>Legal authorities</strong> — if required by applicable law or to protect our legal rights.</li>
            </ul>
          </Section>

          <Section title="5. Data retention">
            <p>We retain your account data for as long as your account is active. You may delete your account at any time from the Profile tab — this permanently deletes all your analyses, roadmaps, and associated data within 30 days.</p>
          </Section>

          <Section title="6. Security">
            <p>We use industry-standard security practices: HTTPS for all data in transit, hashed passwords (bcrypt), encrypted OAuth tokens, and role-based database access controls. No method of transmission over the internet is 100% secure; we encourage you to use a strong, unique password.</p>
          </Section>

          <Section title="7. Cookies">
            <p>ProdAI stores a JWT authentication token in your browser's local storage to keep you logged in. We do not use third-party advertising cookies or tracking pixels.</p>
          </Section>

          <Section title="8. Your rights">
            <p>Depending on your jurisdiction, you may have the right to access, correct, or delete your personal data. To exercise any of these rights, email us at <a href="mailto:support@tryprodai.com" style={{ color: '#5B4CF5' }}>support@tryprodai.com</a> and we will respond within 30 days.</p>
          </Section>

          <Section title="9. Children">
            <p>ProdAI is not intended for users under 13 years of age. We do not knowingly collect data from children under 13.</p>
          </Section>

          <Section title="10. Changes to this policy">
            <p>We may update this Privacy Policy from time to time. We will notify you of material changes by email or by posting a notice on the app. Continued use of ProdAI after changes take effect constitutes acceptance of the updated policy.</p>
          </Section>

          <Section title="11. Contact">
            <p>Questions or concerns? Email us at <a href="mailto:support@tryprodai.com" style={{ color: '#5B4CF5', fontWeight: 600 }}>support@tryprodai.com</a>. We aim to respond within 2 business days.</p>
          </Section>

        </div>
      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid #e5e7eb', padding: '20px 40px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: 12, color: '#9ca3af', background: '#fff' }}>
        <span>© {new Date().getFullYear()} ProdAI</span>
        <div style={{ display: 'flex', gap: 20 }}>
          <Link href="/pricing" style={{ color: '#9ca3af', textDecoration: 'none' }}>Pricing</Link>
          <Link href="/terms"   style={{ color: '#9ca3af', textDecoration: 'none' }}>Terms of Service</Link>
          <a href="mailto:support@tryprodai.com" style={{ color: '#9ca3af', textDecoration: 'none' }}>support@tryprodai.com</a>
        </div>
      </div>
    </div>
  );
}
