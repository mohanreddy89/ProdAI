import Link from 'next/link';

export const metadata = { title: 'Terms of Service · ProdAI' };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 36 }}>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1c1c3c', marginBottom: 12, letterSpacing: '-0.2px' }}>{title}</h2>
      <div style={{ fontSize: 14.5, color: '#4b5563', lineHeight: 1.8 }}>{children}</div>
    </section>
  );
}

export default function TermsPage() {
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
          <Link href="/privacy" style={{ color: '#6b7280', textDecoration: 'none' }}>Privacy</Link>
        </div>
      </nav>

      {/* Content */}
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '56px 24px 80px' }}>
        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#1c1c3c', letterSpacing: '-0.5px', marginBottom: 8 }}>Terms of Service</h1>
          <p style={{ fontSize: 13.5, color: '#9ca3af' }}>Effective date: January 1, 2025 · Last updated: May 2025</p>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: '40px 44px' }}>

          <Section title="1. Acceptance of terms">
            <p>By creating an account or using ProdAI ("Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree, do not use the Service. These Terms form a legally binding agreement between you and Sai Mohan, operating as ProdAI (sole proprietor, India).</p>
          </Section>

          <Section title="2. Description of the Service">
            <p>ProdAI is an AI-powered product management workspace that helps teams analyse customer feedback, prioritise features, generate roadmaps, write PRDs, and manage dev tickets. The Service is available at <strong>tryprodai.com</strong> and is accessible via web browser.</p>
          </Section>

          <Section title="3. Account registration">
            <p>You must provide an accurate email address and maintain the security of your account credentials. You are responsible for all activity that occurs under your account. Notify us immediately at <a href="mailto:support@tryprodai.com" style={{ color: '#5B4CF5' }}>support@tryprodai.com</a> if you suspect unauthorised access.</p>
          </Section>

          <Section title="4. Subscription and billing">
            <p style={{ marginBottom: 10 }}>ProdAI offers a free Starter plan and a paid Pro plan (₹1,799/month). Pro subscriptions are billed monthly through Razorpay.</p>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li><strong>Cancellation:</strong> you may cancel your Pro subscription at any time. Cancellation takes effect at the end of your current billing period. No partial refunds are issued.</li>
              <li><strong>Refunds:</strong> payments are non-refundable except where required by applicable law.</li>
              <li><strong>Price changes:</strong> we may change the subscription price with 30 days' notice by email. Continued use after the price change takes effect constitutes acceptance.</li>
            </ul>
          </Section>

          <Section title="5. Acceptable use">
            <p style={{ marginBottom: 10 }}>You agree not to:</p>
            <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>Use the Service for any unlawful purpose or in violation of any applicable regulations.</li>
              <li>Upload content that is harmful, abusive, obscene, or infringes on third-party intellectual property rights.</li>
              <li>Attempt to gain unauthorised access to our systems or another user's account.</li>
              <li>Scrape, reverse-engineer, or create derivative products based on ProdAI without written permission.</li>
              <li>Use the Service to generate spam, misinformation, or malicious content.</li>
            </ul>
          </Section>

          <Section title="6. Your content">
            <p>You retain ownership of all content you input into ProdAI (feedback, descriptions, notes). By using the Service, you grant ProdAI a limited licence to process that content solely to provide the Service to you. We do not use your content to train AI models or share it with third parties beyond what is described in our Privacy Policy.</p>
          </Section>

          <Section title="7. Intellectual property">
            <p>All software, design, trademarks, and content comprising ProdAI (excluding your content) are the property of ProdAI. You may not copy, modify, distribute, or create derivative works from our platform without explicit written permission.</p>
          </Section>

          <Section title="8. AI-generated content">
            <p>ProdAI uses AI to generate analyses, roadmaps, PRDs, and recommendations. AI-generated content is provided for informational purposes only. We do not guarantee the accuracy, completeness, or fitness for purpose of any AI-generated output. You are solely responsible for decisions made based on AI-generated content.</p>
          </Section>

          <Section title="9. Disclaimer of warranties">
            <p>The Service is provided "as is" and "as available" without warranties of any kind, either express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, or non-infringement. We do not warrant that the Service will be uninterrupted, error-free, or free of harmful components.</p>
          </Section>

          <Section title="10. Limitation of liability">
            <p>To the maximum extent permitted by applicable law, ProdAI shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or goodwill, arising from your use of or inability to use the Service, even if advised of the possibility of such damages. Our total liability to you for any claim shall not exceed the amount you paid us in the 12 months preceding the claim.</p>
          </Section>

          <Section title="11. Termination">
            <p>We may suspend or terminate your access to the Service at any time for violation of these Terms or any applicable law, or for any other reason with reasonable notice. Upon termination, your right to use the Service ceases immediately. Sections 6, 7, 9, 10, and 12 survive termination.</p>
          </Section>

          <Section title="12. Governing law">
            <p>These Terms are governed by the laws of India. Any disputes arising from these Terms shall be subject to the exclusive jurisdiction of the courts in Hyderabad, Telangana, India.</p>
          </Section>

          <Section title="13. Changes to these Terms">
            <p>We may update these Terms from time to time. We will notify you of material changes by email at least 14 days before they take effect. Continued use of the Service after that date constitutes acceptance of the updated Terms.</p>
          </Section>

          <Section title="14. Contact">
            <p>For questions about these Terms, contact us at <a href="mailto:support@tryprodai.com" style={{ color: '#5B4CF5', fontWeight: 600 }}>support@tryprodai.com</a>.</p>
          </Section>

        </div>
      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid #e5e7eb', padding: '20px 40px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: 12, color: '#9ca3af', background: '#fff' }}>
        <span>© {new Date().getFullYear()} ProdAI</span>
        <div style={{ display: 'flex', gap: 20 }}>
          <Link href="/pricing" style={{ color: '#9ca3af', textDecoration: 'none' }}>Pricing</Link>
          <Link href="/privacy" style={{ color: '#9ca3af', textDecoration: 'none' }}>Privacy Policy</Link>
          <a href="mailto:support@tryprodai.com" style={{ color: '#9ca3af', textDecoration: 'none' }}>support@tryprodai.com</a>
        </div>
      </div>
    </div>
  );
}
