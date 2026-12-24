import { LETTERS } from "./letters";

const INK = "#241547";
/** Petal flower, the one ornament of the painted truck. */
const FLOWER = [0, 60, 120, 180, 240, 300];

function Flower({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r * 1.5} fill={INK} />
      {FLOWER.map((a) => (
        <circle key={a} r={r * 0.52} cx={Math.cos((a * Math.PI) / 180) * r * 0.78} cy={Math.sin((a * Math.PI) / 180) * r * 0.78} fill={color} />
      ))}
      <circle r={r * 0.42} fill="#fff4df" />
    </g>
  );
}

/** One painted word: ink body with a hard lower edge, solid face, and a lighter painted line inside each letter. */
function Word({ letters, face, shade, from }: { letters: readonly string[]; face: string; shade: string; from: number }) {
  return (
    <>
      <g fill={INK} stroke={INK} strokeWidth="26" strokeLinejoin="round">
        {letters.map((d, i) => (
          <path key={i} d={d} className="mark-letter" style={{ animationDelay: `${from + i * 45}ms` }} />
        ))}
        {letters.map((d, i) => (
          <g key={i} transform="translate(0 13)">
            <path d={d} className="mark-letter" style={{ animationDelay: `${from + i * 45}ms` }} />
          </g>
        ))}
      </g>
      {letters.map((d, i) => (
        <g key={i} className="mark-letter" style={{ animationDelay: `${from + i * 45}ms` }}>
          <path d={d} fill={shade} stroke={shade} strokeWidth="9" strokeLinejoin="round" transform="translate(0 6)" />
          <path d={d} fill={face} stroke={face} strokeWidth="9" strokeLinejoin="round" />
        </g>
      ))}
    </>
  );
}

/** The game's name, painted like the back of a truck. Decorative: the heading next to it carries the words. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-42 4 724 484" aria-hidden="true" className={`mark overflow-visible ${className}`}>
      <Word letters={LETTERS.auto} face="#ffb21a" shade="#c97a00" from={80} />
      <Word letters={LETTERS.chaos} face="#ff3d8b" shade="#c2145c" from={240} />
      <g className="mark-ribbon">
        <path d="M62 34q258-24 516 0l26 34-18 28q-266-26-532 0L36 68Z" fill={INK} transform="translate(0 9)" />
        <path d="M62 34q258-24 516 0l26 34-18 28q-266-26-532 0L36 68Z" fill="#0b7f7c" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
        <path d={LETTERS.top} fill="#fff4df" />
      </g>
      <Flower x={26} y={66} r={17} color="#ff3d8b" />
      <Flower x={614} y={66} r={17} color="#ff3d8b" />
    </svg>
  );
}
