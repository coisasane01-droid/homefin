import React from 'react';

type StartupSplashProps = { onComplete: () => void };

const StartupSplash: React.FC<StartupSplashProps> = ({ onComplete }) => {
  React.useEffect(() => {
    // No iPhone, a animação não deve bloquear o acesso ao login.
    const timeout = window.setTimeout(onComplete, 3000);
    return () => window.clearTimeout(timeout);
  }, [onComplete]);

  return (
    <div className="homefin-startup-splash" aria-label="HomeFin">
      <div className="homefin-startup-center">
        <div className="homefin-startup-wrap">
          <div className="homefin-startup-preblur" />
          <div className="homefin-startup-halo" />
          <div className="homefin-startup-flash" />
          <div className="homefin-startup-line" />
          <div className="homefin-startup-frame" />
          <div className="homefin-startup-logo">
            <img src="/homefin-icon-512.png" alt="HomeFin" />
          </div>
        </div>
        <div className="homefin-startup-tag">Suas finanças da casa, em ordem</div>
      </div>
      <div className="homefin-startup-particles" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} style={{
            left: `${(i * 41 + 7) % 100}%`,
            ['--start-x' as any]: `${(i * 41 + 7) % 100}%`,
            bottom: '-12px',
            animationDelay: `${.12 + (i % 8) * .18}s`,
            animationDuration: `${4.5 + (i % 5) * .55}s`,
            ['--drift' as any]: `${((i * 17) % 90) - 45}px`,
          }} />
        ))}
      </div>
      <style>{`
        .homefin-startup-splash{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 53%,rgba(12,37,100,.18),transparent 45%),#020a1f;color:#d7e8ff}
        .homefin-startup-center{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:34px}
        .homefin-startup-wrap{position:relative;width:min(46vw,220px);height:min(46vw,220px)}
        .homefin-startup-wrap>*{position:absolute;pointer-events:none}
        .homefin-startup-preblur{left:50%;top:50%;width:220%;height:220%;margin:-110% 0 0 -110%;border-radius:50%;background:radial-gradient(circle,rgba(17,66,170,.32),rgba(8,30,82,.12) 35%,transparent 70%);filter:blur(18px);opacity:.25;animation:homefinPreblur 1.2s ease-out forwards}
        .homefin-startup-flash{left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:#d8f5ff;box-shadow:0 0 18px 8px #268cff,0 0 60px 28px rgba(22,103,255,.9);opacity:0;transform:scale(.1);animation:homefinFlash 1.15s cubic-bezier(.16,.8,.2,1) .45s forwards}
        .homefin-startup-line{left:50%;top:50%;width:100vw;height:3px;margin:-1.5px 0 0 -50vw;background:linear-gradient(90deg,transparent,#65caff 35%,#e4f8ff 50%,#65caff 65%,transparent);box-shadow:0 0 14px 4px rgba(50,145,255,.9);opacity:0;transform:scaleX(.02);animation:homefinLine 1.1s ease-out .95s forwards}
        .homefin-startup-frame{inset:-23%;border:2px solid rgba(70,153,255,0);border-radius:27%;opacity:0;transform:scale(.68);animation:homefinFrame 1.3s ease-out 1.15s forwards}
        .homefin-startup-logo{inset:0;border-radius:22.5%;overflow:hidden;opacity:0;transform:translateZ(0) scale(.38);-webkit-transform:translateZ(0) scale(.38);box-shadow:0 0 28px 12px rgba(35,125,255,.8),0 0 90px 35px rgba(24,92,235,.45);-webkit-animation:homefinLogoIn 1.1s cubic-bezier(.18,.85,.25,1) 1.45s both;animation:homefinLogoIn 1.1s cubic-bezier(.18,.85,.25,1) 1.45s both;will-change:transform,opacity}
        .homefin-startup-logo img{display:block;width:100%;height:100%;object-fit:cover}
        .homefin-startup-logo:after{content:"";position:absolute;inset:-20% auto -20% -70%;width:42%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.75),transparent);transform:skewX(-18deg);opacity:0;animation:homefinShine 1.1s ease-in-out 2.5s forwards}
        .homefin-startup-halo{left:50%;top:50%;width:210%;height:210%;margin:-105% 0 0 -105%;border-radius:50%;background:radial-gradient(circle,rgba(40,125,255,.75),rgba(23,93,230,.3) 42%,transparent 72%);filter:blur(12px);opacity:0;-webkit-animation:homefinHalo 1.4s ease-out 1.35s both,homefinHaloPulse 2.8s ease-in-out 3s infinite alternate;animation:homefinHalo 1.4s ease-out 1.35s both,homefinHaloPulse 2.8s ease-in-out 3s infinite alternate;will-change:transform,opacity}
        .homefin-startup-tag{font-size:15px;letter-spacing:.02em;color:#bcd8ff;text-shadow:0 0 14px rgba(70,160,255,.65);opacity:0;transform:translate3d(0,8px,0);white-space:nowrap;-webkit-animation:homefinTagIn .8s ease-out 2.35s both;animation:homefinTagIn .8s ease-out 2.35s both;will-change:transform,opacity}
        .homefin-startup-particles{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:1}
        .homefin-startup-particles i{position:absolute;bottom:-12px;width:4px;height:4px;border-radius:50%;background:#d9f2ff;box-shadow:0 0 10px 3px rgba(80,170,255,.95);opacity:0;animation:homefinParticleRise 5s linear .2s infinite;will-change:bottom,left,opacity}
        .homefin-startup-particles i:nth-child(3n){--duration:7s}.homefin-startup-particles i:nth-child(3n + 1){--duration:5s}
        @keyframes homefinPreblur{0%{opacity:.08;transform:scale(.6);filter:blur(24px)}100%{opacity:.7;transform:scale(1);filter:blur(18px)}}
        @keyframes homefinFlash{0%{opacity:0;transform:scale(.1)}28%{opacity:1;transform:scale(1.1)}100%{opacity:0;transform:scale(13)}}
        @keyframes homefinLine{0%{opacity:0;transform:scaleX(.02)}25%{opacity:1;transform:scaleX(1)}100%{opacity:0;transform:scaleX(1.12)}}
        @keyframes homefinFrame{0%{opacity:0;transform:scale(.68);border-color:rgba(70,153,255,0);box-shadow:0 0 5px rgba(45,130,255,0)}30%{opacity:.9;border-color:rgba(70,153,255,.8);box-shadow:0 0 26px rgba(45,130,255,.7)}100%{opacity:0;transform:scale(1.5);border-color:rgba(70,153,255,0);box-shadow:0 0 50px rgba(45,130,255,0)}}
        @-webkit-keyframes homefinLogoIn{0%{opacity:0;-webkit-transform:translateZ(0) scale(.38)}65%{opacity:1;-webkit-transform:translateZ(0) scale(1.06)}100%{opacity:1;-webkit-transform:translateZ(0) scale(1)}}@keyframes homefinLogoIn{0%{opacity:0;transform:translateZ(0) scale(.38)}65%{opacity:1;transform:translateZ(0) scale(1.06)}100%{opacity:1;transform:translateZ(0) scale(1)}}
        @keyframes homefinShine{0%{opacity:0;transform:skewX(-18deg) translateX(0)}20%{opacity:1}100%{opacity:0;transform:skewX(-18deg) translateX(520%)}}
        @keyframes homefinHalo{0%{opacity:0;transform:scale(.4)}100%{opacity:.9;transform:scale(1)}}
        @keyframes homefinHaloPulse{from{opacity:.55;transform:scale(.92)}to{opacity:.95;transform:scale(1.08)}}
        @keyframes homefinTagIn{to{opacity:1;transform:translateY(0)}}
        @keyframes homefinParticleRise{0%{bottom:-12px;left:var(--start-x,0%);opacity:0}8%{opacity:.95}22%{bottom:22vh;left:calc(var(--start-x,0%) + var(--drift,0px)*-.55)}42%{bottom:44vh;left:calc(var(--start-x,0%) + var(--drift,0px)*.35);opacity:.85}62%{bottom:66vh;left:calc(var(--start-x,0%) + var(--drift,0px)*-.25);opacity:.8}82%{bottom:88vh;left:calc(var(--start-x,0%) + var(--drift,0px)*.7);opacity:.65}100%{bottom:112vh;left:calc(var(--start-x,0%) + var(--drift,0px));opacity:0}}8%{opacity:.9}24%{top:76%;transform:translate3d(calc(var(--drift,0px)*-.7),0,0) scale(.9)}48%{top:51%;transform:translate3d(calc(var(--drift,0px)*.55),0,0) scale(1.05);opacity:.8}72%{top:26%;transform:translate3d(calc(var(--drift,0px)*-.35),0,0) scale(.8);opacity:.7}92%{opacity:.5}100%{top:-8%;transform:translate3d(var(--drift,0px),0,0) scale(.45);opacity:0}}
        @media(max-width:600px){.homefin-startup-wrap{width:min(66vw,340px);height:min(66vw,340px)}.homefin-startup-center{gap:42px}.homefin-startup-tag{font-size:clamp(14px,3.7vw,19px)}}
        @media(prefers-reduced-motion:reduce){.homefin-startup-particles i{animation-duration:8s!important;animation-delay:0s!important}.homefin-startup-splash .homefin-startup-logo{-webkit-animation:homefinLogoIn .65s ease-out .1s both!important;animation:homefinLogoIn .65s ease-out .1s both!important}.homefin-startup-splash .homefin-startup-halo{-webkit-animation:homefinHalo .65s ease-out both!important;animation:homefinHalo .65s ease-out both!important}.homefin-startup-splash .homefin-startup-tag{-webkit-animation:homefinTagIn .4s ease-out .2s both!important;animation:homefinTagIn .4s ease-out .2s both!important}.homefin-startup-particles{display:block!important}}
      `}</style>
    </div>
  );
};

export default StartupSplash;
