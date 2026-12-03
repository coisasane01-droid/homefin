import React from 'react';

type StartupSplashProps = { onComplete: () => void };

const StartupSplash: React.FC<StartupSplashProps> = ({ onComplete }) => {
  const done = React.useRef(onComplete);
  done.current = onComplete;
  React.useLayoutEffect(() => {
    document.getElementById('homefin-startup-splash')?.remove();
    document.getElementById('homefin-critical-startup-style')?.remove();
    const timer = window.setTimeout(() => done.current(), 4300);
    return () => window.clearTimeout(timer);
  }, []);
  const particles = React.useMemo(() => Array.from({length:16}, () => ({
    left: Math.random()*100+'%',
    size: 2+Math.random()*4,
    duration: 5+Math.random()*6,
    delay: 1.2+Math.random()*4,
    drift: (Math.random()-.5)*80
  })), []);
  return (
    <div className="hf-original-stage" aria-label="HomeFin">
      <div className="stage play">
        <div className="center">
          <div className="wrap">
            <div className="glow" />
            <div className="halo" />
            <div className="logo"><img src="/homefin-icon-512.png" alt="HomeFin" /></div>
            <div className="ring" />
            <div className="beam" />
            <div className="core" />
          </div>
          <div className="tag">Suas finanças da casa, em ordem</div>
        </div>
        {particles.map((p,i)=><i key={i} className="m" aria-hidden="true" style={{left:p.left,width:p.size,height:p.size,'--d':p.duration+'s','--dl':p.delay+'s','--x':p.drift+'px'} as React.CSSProperties}/>)}
      </div>
      <style>{`
.hf-original-stage{--bg:#020a1f;--text:#e8f0ff;--tagc:#bcd8ff;--L:min(46vw,220px);position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;box-sizing:border-box}
@media(max-width:600px){.hf-original-stage{--L:min(70vw,340px)}}
.hf-original-stage .stage{position:relative;height:100%;display:grid;place-items:center}
.hf-original-stage .center{position:relative;display:flex;flex-direction:column;align-items:center;gap:34px}
.hf-original-stage .wrap{position:relative;width:var(--L);height:var(--L)}
.hf-original-stage .wrap>*{position:absolute;pointer-events:none}
.hf-original-stage .glow{left:50%;top:50%;width:150vmax;height:150vmax;translate:-50% -50%;background:radial-gradient(circle at center,rgba(40,130,255,.75) 0,rgba(31,110,255,.3) 10%,rgba(11,42,107,.12) 24%,rgba(2,10,31,0) 40%);opacity:0;transform:scale(.3)}
.hf-original-stage .rays{--o:.9;left:50%;top:50%;width:120vmax;height:120vmax;margin:-60vmax 0 0 -60vmax;background:repeating-conic-gradient(from 0deg,rgba(110,180,255,.5) 0 5deg,rgba(110,180,255,0) 5deg 16deg);-webkit-mask-image:radial-gradient(circle closest-side,#000 0,transparent 100%);mask-image:radial-gradient(circle closest-side,#000 0,transparent 100%);filter:blur(1.5px);opacity:0}
.hf-original-stage .halo{left:50%;top:50%;width:calc(var(--L)*1.9);height:calc(var(--L)*1.9);margin:calc(var(--L)*-.95) 0 0 calc(var(--L)*-.95);border-radius:50%;background:radial-gradient(circle,rgba(90,170,255,.85) 0,rgba(50,130,255,.35) 40%,rgba(50,130,255,0) 70%);filter:blur(10px);opacity:0}
.hf-original-stage .logo{inset:0;border-radius:22.5%;overflow:hidden;opacity:0;transform:scale(.7);box-shadow:0 0 50px 8px rgba(70,160,255,.75),0 20px 60px rgba(31,123,255,.6)}
.hf-original-stage .logo img{display:block;width:100%;height:100%;object-fit:cover}
.hf-original-stage .logo::after{content:"";position:absolute;inset:-20% auto -20% -60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.7),transparent);transform:skewX(-18deg);opacity:0}
.hf-original-stage .core{left:50%;top:50%;width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;background:radial-gradient(circle,#fff 0,#b5dcff 25%,rgba(60,140,255,.6) 50%,rgba(60,140,255,0) 70%);opacity:0;transform:scale(0)}
.hf-original-stage .ring{inset:0;border-radius:22.5%;border:2px solid rgba(150,205,255,.9);box-shadow:0 0 20px rgba(80,170,255,.8);opacity:0}
.hf-original-stage .beam{left:50%;top:50%;width:100vw;height:2px;margin:-1px 0 0 -50vw;background:linear-gradient(90deg,transparent,#d6ecff,transparent);box-shadow:0 0 18px 4px rgba(90,170,255,.8);opacity:0;transform:scaleX(0)}
.hf-original-stage .tag{font-size:15px;letter-spacing:.02em;color:var(--tagc);text-shadow:0 0 14px rgba(70,160,255,.9);opacity:0;transform:translateY(8px)}
.hf-original-stage .hint{position:absolute;bottom:calc(3vh + env(safe-area-inset-bottom,0px));font-size:12px;color:#7f9bd0;opacity:0}
.hf-original-stage .m{position:absolute;bottom:-20px;border-radius:50%;background:#bfe0ff;box-shadow:0 0 10px 3px rgba(80,170,255,.9);opacity:0;pointer-events:none}

.hf-original-stage .play .core{animation:hfOriginal_core 1.3s ease-in .2s forwards}
.hf-original-stage .play .glow{animation:hfOriginal_glow 1.4s ease-out 1s forwards}
.hf-original-stage .play .rays{animation:hfOriginal_fadeTo 1.2s ease-out 1s forwards, hfOriginal_spin 26s linear 1s infinite}
.hf-original-stage .play .halo{animation:hfOriginal_fadeTo 1s ease-out 1s forwards, hfOriginal_hpulse 2.4s ease-in-out 2s infinite alternate}
.hf-original-stage .play .logo{animation:hfOriginal_pop 1s cubic-bezier(.2,.9,.3,1) 1s forwards, hfOriginal_float 3.5s ease-in-out 2.3s infinite alternate}
.hf-original-stage .play .ring{animation:hfOriginal_ring 1.1s ease-out 1.05s forwards}
.hf-original-stage .play .beam{animation:hfOriginal_beam 1s ease-out 1s forwards}
.hf-original-stage .play .logo::after{animation:hfOriginal_shine .9s ease-in-out 2s forwards}
.hf-original-stage .play .tag{animation:hfOriginal_rise .8s ease-out 2s forwards}
.hf-original-stage .play .hint{animation:hfOriginal_fadeTo .6s ease-out 3.3s forwards}
.hf-original-stage .play .m{animation:hfOriginal_drift var(--d) linear var(--dl) infinite}

@keyframes hfOriginal_core{0%{opacity:0;transform:scale(0)}55%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(9)}}
@keyframes hfOriginal_glow{to{opacity:1;transform:scale(1)}}
@keyframes hfOriginal_fadeTo{to{opacity:var(--o,1)}}
@keyframes hfOriginal_spin{to{rotate:360deg}}
@keyframes hfOriginal_hpulse{from{scale:1}to{scale:1.18}}
@keyframes hfOriginal_pop{0%{opacity:0;transform:scale(.7);filter:brightness(4)}60%{filter:brightness(1.4)}100%{opacity:1;transform:scale(1);filter:brightness(1)}}
@keyframes hfOriginal_ring{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(2.6)}}
@keyframes hfOriginal_beam{0%{opacity:0;transform:scaleX(0)}30%{opacity:1;transform:scaleX(1)}100%{opacity:0;transform:scaleX(1.2)}}
@keyframes hfOriginal_shine{0%{opacity:1;transform:skewX(-18deg) translateX(0)}100%{opacity:1;transform:skewX(-18deg) translateX(520%)}}
@keyframes hfOriginal_float{from{translate:0 0}to{translate:0 -8px}}
@keyframes hfOriginal_rise{to{opacity:1;transform:none}}
@keyframes hfOriginal_drift{0%{transform:translate(0,0);opacity:0}15%{opacity:.9}100%{transform:translate(var(--x),-110vh);opacity:0}}
@media (prefers-reduced-motion:reduce){
.hf-original-stage .play .glow,.hf-original-stage .play .logo,.hf-original-stage .play .halo,.hf-original-stage .play .tag,.hf-original-stage .play .hint{animation:none;opacity:1;transform:none;filter:none}
.hf-original-stage .play .rays{animation:none;opacity:.6}
.hf-original-stage .play .core,.hf-original-stage .play .ring,.hf-original-stage .play .beam,.hf-original-stage .play .m,.hf-original-stage .play .logo::after{display:none}
}
      `}</style>
    </div>
  );
};
export default StartupSplash;
