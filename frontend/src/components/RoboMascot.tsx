import { useState } from "react";

const CSS = `
.rb-hop{animation:rb-hop .7s ease-out}
@keyframes rb-hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-20px)}}
.rb-float{animation:rb-float 3.2s ease-in-out infinite}
.rb-fast .rb-float{animation-duration:1.2s}
@keyframes rb-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.rb-shadow{transform-box:fill-box;transform-origin:center;animation:rb-shadow 3.2s ease-in-out infinite}
@keyframes rb-shadow{0%,100%{transform:scaleX(1);opacity:.25}50%{transform:scaleX(.8);opacity:.12}}
.rb-eye{transform-box:fill-box;transform-origin:center;animation:rb-blink 4s infinite}
@keyframes rb-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.rb-wave{transform-origin:138px 128px;animation:rb-wave 1.4s ease-in-out infinite}
@keyframes rb-wave{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(16deg)}}
.rb-heart{transform-box:fill-box;transform-origin:center;animation:rb-beat 1.2s ease-in-out infinite}
@keyframes rb-beat{0%,100%{transform:scale(1)}20%{transform:scale(1.2)}40%{transform:scale(1)}}
.rb-led{animation:rb-led 1.6s ease-in-out infinite}
.rb-fast .rb-led{animation-duration:.5s}
@keyframes rb-led{0%,100%{opacity:1}50%{opacity:.3}}
.rb-star{transform-box:fill-box;transform-origin:center;animation:rb-twinkle 2.4s ease-in-out infinite}
@keyframes rb-twinkle{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1);opacity:1}}
.rb-dot{animation:rb-dot 1s ease-in-out infinite}
@keyframes rb-dot{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-4px);opacity:1}}
@media (prefers-reduced-motion: reduce){
  .rb-hop,.rb-float,.rb-shadow,.rb-eye,.rb-wave,.rb-heart,.rb-led,.rb-star,.rb-dot{animation:none}
}
`;

const STAR = "M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5 Z";

export default function RoboMascot({ thinking = false }: { thinking?: boolean }) {
  const [hop, setHop] = useState(false);

  const jump = () => {
    setHop(true);
    setTimeout(() => setHop(false), 700);
  };

  return (
    <button
      type="button"
      onClick={jump}
      aria-label="RoseCheck"
      className="mx-auto block h-36 w-36 cursor-pointer lg:h-40 lg:w-40"
    >
      <style>{CSS}</style>
      <svg viewBox="0 0 200 200" className={`h-full w-full ${thinking ? "rb-fast" : ""}`}>
        <defs>
          <linearGradient id="rbBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f472b6" />
            <stop offset="1" stopColor="#be185d" />
          </linearGradient>
        </defs>

        <ellipse className="rb-shadow" cx="100" cy="192" rx="34" ry="5" fill="#9d174d" />

        {[[30, 44, "0s"], [172, 66, "0.8s"], [22, 124, "1.5s"], [178, 150, "0.4s"]].map(([x, y, d]) => (
          <path
            key={`${x}-${y}`}
            className="rb-star"
            d={STAR}
            transform={`translate(${x} ${y})`}
            fill="#f9a8d4"
            style={{ animationDelay: String(d) }}
          />
        ))}

        <g className={hop ? "rb-hop" : ""}>
          <g className="rb-float">
            {/* flamme sous le corps */}
            <ellipse className="rb-led" cx="100" cy="178" rx="14" ry="5" fill="#f9a8d4" />

            {/* antenne */}
            <line x1="100" y1="38" x2="100" y2="24" stroke="#ec4899" strokeWidth="4" strokeLinecap="round" />
            <circle className="rb-led" cx="100" cy="19" r="6" fill="#ec4899" />

            {/* oreilles */}
            <rect x="42" y="62" width="9" height="26" rx="4.5" fill="#f472b6" />
            <rect x="149" y="62" width="9" height="26" rx="4.5" fill="#f472b6" />

            {/* tête */}
            <rect x="50" y="38" width="100" height="70" rx="28" fill="#ffffff" stroke="#ec4899" strokeWidth="4" />
            <rect x="62" y="50" width="76" height="46" rx="20" fill="#fdf2f8" stroke="#f9a8d4" strokeWidth="2" />

            {/* yeux */}
            <g style={{ transform: thinking ? "translateY(-3px)" : "none", transition: "transform .3s" }}>
              <ellipse className="rb-eye" cx="82" cy="72" rx="7" ry="9" fill="#be185d" />
              <ellipse className="rb-eye" cx="118" cy="72" rx="7" ry="9" fill="#be185d" />
              <circle cx="84.5" cy="68.5" r="2.2" fill="#ffffff" />
              <circle cx="120.5" cy="68.5" r="2.2" fill="#ffffff" />
            </g>
            <circle cx="70" cy="86" r="5" fill="#f9a8d4" opacity=".6" />
            <circle cx="130" cy="86" r="5" fill="#f9a8d4" opacity=".6" />
            {thinking ? (
              <ellipse cx="100" cy="87" rx="4" ry="3.5" fill="none" stroke="#be185d" strokeWidth="3" />
            ) : (
              <path d="M90 84 Q100 93 110 84" fill="none" stroke="#be185d" strokeWidth="3" strokeLinecap="round" />
            )}

            {/* corps */}
            <rect x="62" y="114" width="76" height="56" rx="22" fill="url(#rbBody)" />
            <path
              className="rb-heart"
              d="M100 158 C84 147 84 131 94 131 C98 131 100 134 100 136 C100 134 102 131 106 131 C116 131 116 147 100 158 Z"
              fill="#ffffff"
            />

            {/* bras gauche (statique) */}
            <line x1="62" y1="130" x2="44" y2="152" stroke="#f472b6" strokeWidth="10" strokeLinecap="round" />
            <circle cx="44" cy="152" r="7" fill="#ffffff" stroke="#f472b6" strokeWidth="3" />

            {/* bras droit (salue) */}
            <g className="rb-wave">
              <line x1="138" y1="128" x2="162" y2="104" stroke="#f472b6" strokeWidth="10" strokeLinecap="round" />
              <circle cx="162" cy="104" r="7" fill="#ffffff" stroke="#f472b6" strokeWidth="3" />
            </g>

            {/* bulle de réflexion */}
            {thinking && (
              <g>
                <rect x="140" y="8" width="48" height="26" rx="13" fill="#ffffff" stroke="#f9a8d4" strokeWidth="2" />
                {[154, 164, 174].map((x, i) => (
                  <circle
                    key={x}
                    className="rb-dot"
                    cx={x}
                    cy="21"
                    r="3"
                    fill="#ec4899"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </g>
            )}
          </g>
        </g>
      </svg>
    </button>
  );
}