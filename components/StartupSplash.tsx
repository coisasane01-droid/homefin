import React from 'react';

type StartupSplashProps = { onComplete: () => void };

const StartupSplash: React.FC<StartupSplashProps> = ({ onComplete }) => {
  const done = React.useRef(onComplete);
  done.current = onComplete;
  const [playing, setPlaying] = React.useState(false);
  React.useLayoutEffect(() => {
    // Hand off the initial HTML cover before starting the animation clock.
    document.getElementById('homefin-startup-splash')?.remove();
    let frame = 0;
    let first = 0;
    let timeout = 0;
    first = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        setPlaying(true);
        timeout = window.setTimeout(() => done.current(), 4300);
      });
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, []);
  return (
    <div className={playing ? "hf-original-splash hf-original-playing" : "hf-original-splash"} aria-label="HomeFin">
      <div className="hf-original-center">
        <div className="hf-original-wrap">
          <div className="hf-original-glow" />
          <div className="hf-original-halo" />
          <div className="hf-original-logo"><img src="/homefin-icon-512.png" alt="HomeFin" /></div>
          <div className="hf-original-ring" />
          <div className="hf-original-beam" />
          <div className="hf-original-core" />
        </div>
        <div className="hf-original-tag">Suas finanças da casa, em ordem</div>
      </div>
      {Array.from({length:16}, (_,i) => {
        const size = 2 + ((i*17)%40)/10;
        const duration = 5 + ((i*13)%61)/10;
        const phase = .15 + ((i*37)%80)/100;
        const drift = ((i*37)%81)-40;
        return <span aria-hidden="true" key={i} className="hf-original-particle" style={{
          left: ((i*37+11)%100)+'%', width:size, height:size,
          animationDuration:duration+'s', animationDelay:-(duration*phase)+'s',
          '--hf-drift':drift+'px'
        } as React.CSSProperties}/>;
      })}
      <style>{`
        .hf-original-splash{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:#020a1f;color:#e8f0ff;box-sizing:border-box}
        .hf-original-center{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:34px}
        .hf-original-wrap{position:relative;width:min(46vw,220px);height:min(46vw,220px)}
        .hf-original-wrap>*{position:absolute;pointer-events:none}
        .hf-original-glow{left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:radial-gradient(circle,rgba(40,130,255,.75) 0,rgba(31,110,255,.3) 10%,rgba(11,42,107,.12) 24%,transparent 40%);opacity:0;transform:scale(.3);animation:hforigGlow 1.4s ease-out 1s forwards}
        .hf-original-halo{left:50%;top:50%;width:190%;height:190%;margin:-95% 0 0 -95%;border-radius:50%;background:radial-gradient(circle,rgba(90,170,255,.85) 0,rgba(50,130,255,.35) 40%,transparent 70%);filter:blur(10px);opacity:0;animation:hforigFade 1s ease-out 1s forwards,hforigPulse 2.4s ease-in-out 2s infinite alternate}
        .hf-original-logo{inset:0;border-radius:22.5%;overflow:hidden;opacity:0;transform:scale(.7);box-shadow:0 0 50px 8px rgba(70,160,255,.75),0 20px 60px rgba(31,123,255,.6);animation:hforigPop 1s cubic-bezier(.2,.9,.3,1) 1s forwards,hforigFloat 3.5s ease-in-out 2.3s infinite alternate}
        .hf-original-logo img{display:block;width:100%;height:100%;object-fit:cover}
        .hf-original-logo::after{content:"";position:absolute;inset:-20% auto -20% -60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.7),transparent);transform:skewX(-18deg);opacity:0;animation:hforigShine .9s ease-in-out 2s forwards}
        .hf-original-core{left:50%;top:50%;width:140px;height:140px;margin:-70px 0 0 -70px;border-radius:50%;background:radial-gradient(circle,#fff 0,#b5dcff 25%,rgba(60,140,255,.6) 50%,transparent 70%);opacity:0;transform:scale(0);animation:hforigCore 1.3s ease-in .2s forwards}
        .hf-original-ring{inset:0;border-radius:22.5%;border:2px solid rgba(150,205,255,.9);box-shadow:0 0 20px rgba(80,170,255,.8);opacity:0;animation:hforigRing 1.1s ease-out 1.05s forwards}
        .hf-original-beam{left:50%;top:50%;width:100vw;height:2px;margin:-1px 0 0 -50vw;background:linear-gradient(90deg,transparent,#d6ecff,transparent);box-shadow:0 0 18px 4px rgba(90,170,255,.8);opacity:0;transform:scaleX(0);animation:hforigBeam 1s ease-out 1s forwards}
        .hf-original-tag{font-size:15px;letter-spacing:.02em;color:#bcd8ff;text-shadow:0 0 14px rgba(70,160,255,.9);opacity:0;transform:translateY(8px);animation:hforigTag .8s ease-out 2s forwards;text-align:center}
        .hf-original-particle{position:absolute;bottom:-20px;display:block;border-radius:50%;background:#bfe0ff;box-shadow:0 0 10px 3px rgba(80,170,255,.9);opacity:0;pointer-events:none;animation-name:hforigDrift;animation-timing-function:linear;animation-iteration-count:infinite;z-index:1}
        @keyframes hforigCore{0%{opacity:0;transform:scale(0)}55%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(9)}}
        @keyframes hforigGlow{to{opacity:1;transform:scale(1)}}
        @keyframes hforigFade{to{opacity:1}}
        @keyframes hforigPulse{from{scale:1}to{scale:1.18}}
        @keyframes hforigPop{0%{opacity:0;transform:scale(.7);filter:brightness(4)}60%{filter:brightness(1.4)}100%{opacity:1;transform:scale(1);filter:brightness(1)}}
        @keyframes hforigRing{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(2.6)}}
        @keyframes hforigBeam{0%{opacity:0;transform:scaleX(0)}30%{opacity:1;transform:scaleX(1)}100%{opacity:0;transform:scaleX(1.2)}}
        @keyframes hforigShine{0%{opacity:1;transform:skewX(-18deg) translateX(0)}100%{opacity:1;transform:skewX(-18deg) translateX(520%)}}
        @keyframes hforigFloat{from{translate:0 0}to{translate:0 -8px}}
        @keyframes hforigTag{to{opacity:1;transform:none}}
        @keyframes hforigDrift{0%{transform:translate(0,0);opacity:0}15%{opacity:.9}100%{transform:translate(var(--hf-drift),-110vh);opacity:0}}
        .hf-original-splash:not(.hf-original-playing) *,.hf-original-splash:not(.hf-original-playing) *::after{animation-play-state:paused!important}
        .hf-original-splash:not(.hf-original-playing) .hf-original-particle{visibility:hidden}
        @media(max-width:600px){.hf-original-wrap{width:min(70vw,340px);height:min(70vw,340px)}.hf-original-center{gap:42px}.hf-original-tag{font-size:clamp(14px,3.7vw,19px)}}
        @media(prefers-reduced-motion:reduce){.hf-original-logo,.hf-original-glow,.hf-original-halo,.hf-original-tag{animation:none;opacity:1;transform:none;filter:none}.hf-original-core,.hf-original-ring,.hf-original-beam,.hf-original-particle,.hf-original-logo::after{display:none}}
      `}</style>
    </div>
  );
};
export default StartupSplash;
