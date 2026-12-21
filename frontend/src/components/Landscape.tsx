// Layered ridgelines shared by the sign-in page and overview.
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 700 480"
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-[55%] w-full"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fffce2" />
          <stop offset="1" stopColor="#ffcd9f" />
        </linearGradient>
        <radialGradient id="light">
          <stop stopColor="#ffc9ae" stopOpacity=".9" />
          <stop offset="1" stopColor="#ffb493" stopOpacity="0" />
        </radialGradient>
        <path
          id="tree"
          d="M0 -35L-5 -20H-3L-9 -10H-6L-13 0H13L6 -10H9L3 -20H5Z"
        />
      </defs>
      <circle cx="458" cy="184" r="235" fill="url(#light)" />
      <circle cx="458" cy="184" r="87" fill="url(#sun)" />
      {Array.from({ length: 45 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 167) % 700}
          cy={(i * i * 29) % 124}
          r={i % 3 === 0 ? 1.6 : 1}
          fill="#ffffff99"
        />
      ))}
      <path
        d="M86 105h95m-62 -8h22m420 21h105m-35 9h54M300 161h98m-33 -6h54"
        stroke="#fff7"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        fill="#b090dc"
        d="M0 185L107 141L146 161L185 149L279 209L324 190L395 220L465 171L485 177L537 141L700 202V480H0Z"
      />
      <path
        fill="#846ad0"
        d="M0 253L115 207L150 209L235 162L259 176L278 173L384 263L534 217L625 166L700 197V480H0Z"
      />
      <path
        fill="#604db3"
        d="M0 132L76 177L104 179L201 241L262 249L403 326L549 236L700 178V480H0Z"
      />
      <path
        fill="#403489"
        d="M700 183L586 223L556 245L451 275L380 306L265 339L0 388V480H700Z"
      />
      <path fill="#30276f" d="M0 235Q100 252 205 313T540 396L700 400V480H0Z" />
      <path fill="#1c1a50" d="M0 328Q150 353 304 420Q543 357 700 293V480H0Z" />
      {Array.from({ length: 96 }, (_, i) => {
        const x = i * 7.5;
        const y = x < 304 ? 330 + x * 0.32 : 425 - (x - 304) * 0.31;
        const scale =
          (0.45 + ((i * 41) % 29) / 23) * (1 + Math.abs(310 - x) / 340);
        return (
          <use
            key={i}
            href="#tree"
            transform={`translate(${x} ${y + 9}) scale(${scale})`}
            fill="#1c1a50"
          />
        );
      })}
      <path fill="#121338" d="M0 377Q105 378 326 455Q512 395 700 365V480H0Z" />
      {Array.from({ length: 44 }, (_, i) => {
        const x = i * 17;
        return (
          <use
            key={i}
            href="#tree"
            fill="#121338"
            transform={`translate(${x} ${466 - Math.abs(x - 326) * 0.23}) scale(${0.3 + (((i * 11) % 17) / 1200) * Math.abs(x - 326)})`}
          />
        );
      })}
    </svg>
  );
}
