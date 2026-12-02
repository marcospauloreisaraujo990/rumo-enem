// Ilustrações em SVG embutido: leves, nítidas em qualquer tela e disponíveis offline.
// São decorativas (aria-hidden): nenhuma informação depende delas.
import { useId } from 'react';

/** Capelo do logotipo. */
export function Capelo({ tamanho = 44 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho * 0.82} viewBox="0 0 64 52" aria-hidden="true" focusable="false">
      <path d="M32 4 2 17l30 13 30-13z" fill="currentColor" />
      <path d="M14 24v12c0 5 8 9 18 9s18-4 18-9V24L32 32z" fill="currentColor" />
      <path d="M32 17h20v18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="48.5" y="33" width="7" height="12" rx="2.5" fill="currentColor" />
    </svg>
  );
}

function Livro({
  y,
  largura,
  x,
  capa,
  lombada,
}: {
  y: number;
  largura: number;
  x: number;
  capa: string;
  lombada: string;
}) {
  return (
    <g>
      <rect x={x} y={y} width={largura} height="38" rx="7" fill={capa} />
      <rect x={x + 14} y={y + 7} width={largura - 22} height="24" rx="3" fill="#f6ead2" />
      {[12, 17, 22].map((d) => (
        <line key={d} x1={x + 18} x2={x + largura - 12} y1={y + d} y2={y + d} stroke="#dccaa4" strokeWidth="1.4" />
      ))}
      <rect x={x} y={y} width="22" height="38" rx="7" fill={lombada} />
      <rect x={x} y={y + 30} width={largura} height="8" rx="4" fill="#000" opacity="0.18" />
    </g>
  );
}

/** Página inicial: capelo sobre uma pilha de livros. */
export function IlustracaoFormatura({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 400 300" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a4566" />
          <stop offset="1" stopColor="#0f1426" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#151b30" />
          <stop offset="0.5" stopColor="#2d3550" />
          <stop offset="1" stopColor="#121729" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd84d" />
          <stop offset="1" stopColor="#e0a100" />
        </linearGradient>
      </defs>
      <ellipse cx="205" cy="286" rx="170" ry="12" fill="#0b1530" opacity="0.12" />
      <Livro x={40} y={240} largura={330} capa="#1d2335" lombada="#0f1322" />
      <Livro x={62} y={202} largura={300} capa="#3b2a1e" lombada="#2a1d14" />
      <Livro x={48} y={164} largura={310} capa="#262c40" lombada="#151a2b" />
      {/* calota */}
      <path d="M128 112h160v44c0 14-36 24-80 24s-80-10-80-24z" fill={`url(#${id}c)`} />
      {/* tampo */}
      <path d="M208 34 40 96l168 58 168-58z" fill={`url(#${id}t)`} />
      <path d="M40 96l168 58 168-58v6l-168 58L40 102z" fill="#0a0e1c" />
      {/* borla */}
      <circle cx="208" cy="94" r="9" fill={`url(#${id}b)`} />
      <path
        d="M208 94c40 6 80 14 118 26v74"
        fill="none"
        stroke={`url(#${id}b)`}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <rect x="315" y="186" width="22" height="16" rx="5" fill="#e8ac00" />
      <path d="M317 200h18l4 74c-8 6-18 6-26 0z" fill={`url(#${id}b)`} />
      {[320, 325, 330, 335].map((x) => (
        <line key={x} x1={x} x2={x} y1="210" y2="268" stroke="#c98f00" strokeWidth="1.2" opacity="0.7" />
      ))}
    </svg>
  );
}

/** Praticar questões: alvo com flecha. */
export function IlustracaoAlvo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 300 300" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}a`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#3156c4" />
          <stop offset="1" stopColor="#14275f" />
        </radialGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd84d" />
          <stop offset="1" stopColor="#f0a800" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="282" rx="96" ry="10" fill="#0b1530" opacity="0.14" />
      <circle cx="146" cy="156" r="118" fill="#0f1f4d" />
      <circle cx="140" cy="150" r="118" fill={`url(#${id}a)`} />
      <circle cx="140" cy="150" r="96" fill="#f4f6fb" />
      <circle cx="140" cy="150" r="74" fill={`url(#${id}a)`} />
      <circle cx="140" cy="150" r="52" fill="#f4f6fb" />
      <circle cx="140" cy="150" r="30" fill={`url(#${id}b)`} />
      <path d="M140 150 252 38" stroke="#14275f" strokeWidth="9" strokeLinecap="round" />
      <path d="m140 150 22-4-18-18z" fill="#14275f" />
      <path d="M238 52l18-34 8 24 24 8-34 18z" fill={`url(#${id}b)`} />
      <path d="M244 46l20-20" stroke="#c98f00" strokeWidth="2" />
    </svg>
  );
}

/** Simulados: prancheta com checklist e cronômetro. */
export function IlustracaoPrancheta({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 320 300" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3156c4" />
          <stop offset="1" stopColor="#14275f" />
        </linearGradient>
        <linearGradient id={`${id}y`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd84d" />
          <stop offset="1" stopColor="#f0a800" />
        </linearGradient>
      </defs>
      <ellipse cx="170" cy="286" rx="130" ry="10" fill="#0b1530" opacity="0.12" />
      <g transform="rotate(-8 140 150)">
        <rect x="52" y="34" width="176" height="232" rx="16" fill={`url(#${id}p)`} />
        <rect x="66" y="52" width="148" height="200" rx="8" fill="#fff" />
        <rect x="102" y="22" width="76" height="30" rx="10" fill="#0f1f4d" />
        <rect x="118" y="16" width="44" height="14" rx="7" fill="#0f1f4d" />
        {[84, 128, 172, 216].map((y, i) => (
          <g key={y}>
            <rect x="80" y={y} width="22" height="22" rx="5" fill={i < 3 ? '#16a34a' : '#e5e9f2'} />
            {i < 3 && (
              <path
                d={`M85 ${y + 11}l4.5 4.5L98 ${y + 6}`}
                stroke="#fff"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
            )}
            <rect x="112" y={y + 4} width="86" height="6" rx="3" fill="#cfd6e6" />
            <rect x="112" y={y + 14} width="58" height="5" rx="2.5" fill="#e5e9f2" />
          </g>
        ))}
      </g>
      <circle cx="252" cy="218" r="52" fill="#0f1f4d" />
      <rect x="243" y="152" width="18" height="16" rx="4" fill="#0f1f4d" />
      <rect x="238" y="144" width="28" height="10" rx="4" fill={`url(#${id}y)`} />
      <circle cx="252" cy="218" r="42" fill={`url(#${id}y)`} />
      <circle cx="252" cy="218" r="34" fill="#fff" />
      <path d="M252 218V194M252 218l14 10" stroke="#0f1f4d" strokeWidth="5" strokeLinecap="round" />
      <circle cx="252" cy="218" r="4" fill="#0f1f4d" />
    </svg>
  );
}

/** Conta → Tema: notebook com a marca. */
export function IlustracaoNotebook({ className, escuro = true }: { className?: string; escuro?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 360 220" aria-hidden="true" focusable="false">
      <ellipse cx="180" cy="210" rx="160" ry="8" fill="#0b1530" opacity="0.14" />
      <rect x="62" y="10" width="236" height="160" rx="12" fill="#1a2238" />
      <rect x="72" y="20" width="216" height="140" rx="6" fill={escuro ? '#0d1530' : '#f4f6fb'} />
      <g transform="translate(124 70)" fill="#ffc928">
        <path d="M16 2 1 8.5 16 15l15-6.5z" />
        <path d="M7 12v6c0 2.5 4 4.5 9 4.5s9-2 9-4.5v-6L16 16z" />
      </g>
      <text
        x="162"
        y="84"
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="800"
        fontSize="17"
        fill={escuro ? '#fff' : '#0f1b3d'}
      >
        Rumo
      </text>
      <text x="162" y="103" fontFamily="Inter, system-ui, sans-serif" fontWeight="900" fontSize="19" fill="#f5b400">
        ENEM
      </text>
      <path d="M30 172h300l-14 22H44z" fill="#c9cfdc" />
      <rect x="150" y="172" width="60" height="6" rx="3" fill="#a9b1c3" />
    </svg>
  );
}

/** Ícone colorido de alvo usado no título de "Praticar questões". */
export function AlvoColorido({ tamanho = 64 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle cx="30" cy="34" r="26" fill="#e23b3b" />
      <circle cx="30" cy="34" r="19" fill="#fff" />
      <circle cx="30" cy="34" r="12" fill="#e23b3b" />
      <circle cx="30" cy="34" r="5" fill="#fff" />
      <path d="M30 34 54 10" stroke="#0f1f4d" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M50 8l5-6 1.5 5.5L62 9l-6 5z" fill="#f5b400" />
    </svg>
  );
}
