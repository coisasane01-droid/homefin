import React from 'react';

const LoadingScreen: React.FC = () => (
  <div
    className="homefin-app-loading"
    role="status"
    aria-label="Carregando HomeFin"
  >
    <div className="homefin-loading-glow" aria-hidden="true" />
    <div className="homefin-loading-spinner" aria-hidden="true" />
    <style>{`
      .homefin-app-loading {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        background: radial-gradient(ellipse at 50% 48%, rgba(12, 65, 145, .38), transparent 48%), #020a1f;
      }
      .homefin-loading-glow {
        position: absolute;
        width: min(56vw, 360px);
        aspect-ratio: 1;
        border-radius: 50%;
        background: rgba(24, 112, 255, .2);
        filter: blur(65px);
        animation: homefinLoadingGlow 3s ease-in-out infinite alternate;
      }
      .homefin-loading-spinner {
        position: relative;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 4px solid rgba(147, 197, 253, .2);
        border-top-color: #38bdf8;
        border-right-color: #2563eb;
        box-shadow: 0 0 18px rgba(37, 99, 235, .4);
        animation: homefinLoadingSpin .8s linear infinite;
      }
      @keyframes homefinLoadingSpin { to { transform: rotate(360deg); } }
      @keyframes homefinLoadingGlow {
        from { opacity: .45; transform: scale(.86); }
        to { opacity: .9; transform: scale(1.12); }
      }
      @media (prefers-reduced-motion: reduce) {
        .homefin-loading-spinner { animation: none; }
        .homefin-loading-glow { animation: none; }
      }
    `}</style>
  </div>
);

export default LoadingScreen;
