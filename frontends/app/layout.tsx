// import type { Metadata } from 'next';
// import './globals.css';
// import { AppProvider } from '@/contexts/AppContext';
// import { WorkflowProvider } from '@/contexts/WorkflowContext';
// import { useEffect, useState } from 'react';

// export const metadata: Metadata = {
//   title: 'ProdAI — AI Product Workspace',
//   description: 'Turn customer feedback into prioritised roadmaps with AI',
// };

// function MobileBanner() {
//   const [dismissed, setDismissed] = useState(false);
//   const [isVisible, setIsVisible] = useState(true);

//   useEffect(() => {
//     setIsVisible(!dismissed);
//   }, [dismissed]);

//   if (!isVisible) return null;

//   return (
//     <div className="mobile-banner modern-mobile-banner">
//       <div className="mobile-banner-inner">
//         {/* Logo mark */}
//         <div style={{
//           width: 44, height: 44, borderRadius: 12,
//           background: 'var(--accent)', display: 'flex',
//           alignItems: 'center', justifyContent: 'center', marginBottom: 20,
//         }}>
//           <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
//             <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
//             <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
//             <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
//           </svg>
//         </div>
//         <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10, letterSpacing: '-0.03em' }}>
//           Experience ProdAI
//         </h2>
//         <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 24 }}>
//           Optimized for desktop and mobile. Manage roadmaps, specs, and AI analysis anywhere.
//         </p>
//         <div style={{
//           display: 'flex', alignItems: 'center', gap: 8,
//           background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
//           borderRadius: 10, padding: '12px 16px',
//           fontSize: 13, color: 'var(--accent)', fontWeight: 500,
//         }}>
//           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//             <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
//           </svg>
//           Fully responsive experience
//         </div>
//       </div>
//     </div>
//   );
// }

// export default function RootLayout({ children }: { children: React.ReactNode }) {
//   return (
//     <html lang="en" style={{ background: 'var(--bg-base)' }}>
//       <body style={{ background: 'var(--bg-base)', color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
//         <AppProvider>
//           <WorkflowProvider>
//             <ResponsiveLayout>
//               {children}
//             </ResponsiveLayout>
//           </WorkflowProvider>
//         </AppProvider>
//       </body>
//     </html>
//   );
// }

// function ResponsiveLayout({ children }: { children: React.ReactNode }) {
//   const [isMobile, setIsMobile] = useState(false);
//   const [bannerDismissed, setBannerDismissed] = useState(false);

//   useEffect(() => {
//     const checkScreen = () => {
//       setIsMobile(window.innerWidth < 768);
//     };

//     checkScreen();
//     window.addEventListener('resize', checkScreen);
//     return () => window.removeEventListener('resize', checkScreen);
//   }, []);

//   // Show banner only on mobile devices
//   const showMobileBanner = isMobile && !bannerDismissed;

//   return (
//     <>
//       {showMobileBanner && (
//         <div style={{
//           background: 'rgba(91,76,245,0.05)',
//           borderBottom: '1px solid var(--border)',
//           padding: '12px 16px',
//           position: 'sticky',
//           top: 0,
//           zIndex: 100,
//           display: 'flex',
//           justifyContent: 'space-between',
//           alignItems: 'center',
//         }}>
//           <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
//             Optimized mobile experience available
//           </span>
//           <button 
//             onClick={() => setBannerDismissed(true)}
//             style={{
//               background: 'transparent',
//               border: 'none',
//               cursor: 'pointer',
//               padding: '4px',
//               color: 'var(--text-secondary)',
//               fontSize: 16,
//             }}
//           >
//             ×
//           </button>
//         </div>
//       )}
      
//       <div className="responsive-content">
//         {children}
//       </div>
//     </>
//   );
// }
'use client';
import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/contexts/AppContext';
import { WorkflowProvider } from '@/contexts/WorkflowContext';
import { useEffect, useState } from 'react';

export const metadata: Metadata = {
  title: 'ProdAI — AI Product Workspace',
  description: 'Turn customer feedback into prioritised roadmaps with AI',
};

function MobileBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setIsVisible(!dismissed);
  }, [dismissed]);

  if (!isVisible) return null;

  return (
    <div className="mobile-banner modern-mobile-banner">
      <div className="mobile-banner-inner">
        {/* Logo mark */}
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'var(--accent)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', marginBottom: 20,
        }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <polygon points="12 2 22 7 12 12 2 7" fill="white"/>
            <polyline points="2 12 12 17 22 12" stroke="white" strokeWidth="1.8" fill="none" opacity="0.75"/>
            <polyline points="2 17 12 22 22 17" stroke="white" strokeWidth="1.8" fill="none" opacity="0.5"/>
          </svg>
        </div>
        <h2 style={{
          fontSize: 22, fontWeight: 700, color: 'var(--text-primary)',
          marginBottom: 10, letterSpacing: '-0.03em'
        }}>Experience ProdAI</h2>
        <p style={{
          fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6,
          marginBottom: 24
        }}>Optimized for desktop and mobile. Manage roadmaps, specs, and AI analysis anywhere.</p>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          borderRadius: 10, padding: '12px 16px',
          fontSize: 13, color: 'var(--accent)', fontWeight: 500,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
          </svg> 
          Fully responsive experience
        </div>
      </div>
    </div>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ background: 'var(--bg-base)' }}>
      <body style={{ background: 'var(--bg-base)', color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
        <AppProvider>
          <WorkflowProvider>
            <ResponsiveLayout>
              {children}
            </ResponsiveLayout>
          </WorkflowProvider>
        </AppProvider>
      </body>
    </html>
  );
}

function ResponsiveLayout({ children }: { children: React.ReactNode }) {
  const [isMobile, setIsMobile] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    const checkScreen = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkScreen();
    window.addEventListener('resize', checkScreen);
    return () => window.removeEventListener('resize', checkScreen);
  }, []);

  const showMobileBanner = isMobile &&!bannerDismissed;

  return (
    <>
      {showMobileBanner && (
        <div style={{
          background: 'rgba(91,76,245,0.05)',
          borderBottom: '1px solid var(--border)',
          padding: '12px 16px',
          position: 'sticky', top: 0, zIndex: 100,
          display: 'flex', justifyContent: 'pace-between', alignItems: 'center',
        }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Optimized mobile experience available
          </span>
          <button 
            onClick={() => setBannerDismissed(true)}
            style={{
              background: 'transparent', border: 'none', cursor: 'pointer',
              padding: '4px', color: 'var(--text-secondary)', fontSize: 16,
            }}
          >
            ×
          </button>
        </div>
      )}

      <div className="responsive-content">
        {children}
      </div>
    </>
  );
}