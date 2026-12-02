import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ir, useOnline, usePendencias } from '../estado/ganchos';
import { LETRAS, corDaArea, nomeDaArea, type Area, type Letra, type Questao } from '../tipos';
import { Icone, type NomeIcone } from './Icone';
import { Capelo } from './Ilustracoes';
import { iconeDaArea } from './visual';

/** Logotipo: capelo amarelo + "Rumo ENEM". `clara` = sobre fundo azul-marinho. */
export function Marca({ pequena = false, clara = false }: { pequena?: boolean; clara?: boolean }) {
  return (
    <div className={`marca${pequena ? ' marca-pequena' : ''}${clara ? ' marca-clara' : ''}`}>
      <span className="marca-capelo">
        <Capelo tamanho={pequena ? 34 : 56} />
      </span>
      <p className="marca-nome">
        Rumo <span>ENEM</span>
      </p>
    </div>
  );
}

/** Selo acima dos títulos: bolinhas do cartão-resposta + "Rumo ENEM" (ou um rótulo). */
export function SeloMarca({ rotulo }: { rotulo?: string }) {
  return (
    <p className="selo-marca">
      <span className="selo-bolhas" aria-hidden="true">
        <i className="on" />
        <i />
        <i />
        <i />
      </span>
      {rotulo ?? (
        <>
          Rumo <span>ENEM</span>
        </>
      )}
    </p>
  );
}

/**
 * Cabeçalho das páginas. Com `voltar`, mostra o botão de voltar (telas internas);
 * `icone` e `ilustracao` seguem o visual de cada página.
 */
export function Topo({
  titulo,
  voltar,
  direita,
  subtitulo,
  icone,
  ilustracao,
  selo,
}: {
  titulo: string;
  voltar?: string;
  direita?: ReactNode;
  subtitulo?: ReactNode;
  icone?: ReactNode;
  ilustracao?: ReactNode;
  selo?: ReactNode;
}) {
  return (
    <header className={`topo${ilustracao ? ' com-ilustracao' : ''}`}>
      <div className="topo-linha">
        {voltar !== undefined && (
          <button className="topo-voltar" onClick={() => ir(voltar)} aria-label="Voltar">
            <Icone nome="voltar" />
          </button>
        )}
        {icone && <span className="topo-icone">{icone}</span>}
        <div className="topo-textos">
          {selo}
          <h1 className="topo-titulo">{titulo}</h1>
          {subtitulo && <p className="topo-subtitulo">{subtitulo}</p>}
        </div>
        {direita && <div className="topo-direita">{direita}</div>}
      </div>
      {ilustracao && <div className="topo-ilustracao">{ilustracao}</div>}
    </header>
  );
}

export function EtiquetaArea({ area, comIcone = false }: { area: Area; comIcone?: boolean }) {
  return (
    <span className="etiqueta" style={{ '--cor': corDaArea(area) } as CSSProperties}>
      {comIcone && <Icone nome={iconeDaArea(area)} tamanho={15} espessura={2.4} />}
      {nomeDaArea(area)}
    </span>
  );
}

/** Quadradinho com ícone, usado nos cartões. */
export function IconeCaixa({ nome, tom = 'azul', tamanho = 24 }: { nome: NomeIcone; tom?: string; tamanho?: number }) {
  return (
    <span className={`icone-caixa ${tom}`} aria-hidden="true">
      <Icone nome={nome} tamanho={tamanho} />
    </span>
  );
}

/** Mostra se há internet e quantas coisas esperam envio (RN06). */
export function EstadoEnvio() {
  const online = useOnline();
  const pendencias = usePendencias();
  if (online && pendencias === 0) {
    return (
      <p className="estado-envio ok" role="status">
        <Icone nome="nuvem" tamanho={18} /> Tudo enviado ao professor
      </p>
    );
  }
  return (
    <p className={`estado-envio ${online ? 'enviando' : 'offline'}`} role="status">
      <Icone nome={online ? 'atualizar' : 'semSinal'} tamanho={18} />
      {online
        ? `Enviando ${pendencias} ${pendencias === 1 ? 'item' : 'itens'}…`
        : pendencias
          ? `Sem internet · ${pendencias} ${pendencias === 1 ? 'item espera' : 'itens esperam'} o sinal voltar`
          : 'Sem internet · o que você baixou continua funcionando'}
    </p>
  );
}

/** As 5 alternativas como no cartão-resposta (RN01). */
export function Alternativas({
  questao,
  marcada,
  revelar,
  aoMarcar,
  desabilitada = false,
}: {
  questao: Questao;
  marcada: Letra | null;
  revelar: boolean;
  aoMarcar: (letra: Letra) => void;
  desabilitada?: boolean;
}) {
  return (
    <div className="alternativas" role="radiogroup" aria-label="Alternativas">
      {questao.alternativas.map((texto, i) => {
        const letra = LETRAS[i];
        let estado = marcada === letra ? 'marcada' : '';
        if (revelar) {
          if (letra === questao.correta) estado = 'certa';
          else if (marcada === letra) estado = 'errada';
          else estado = 'apagada';
        }
        return (
          <button
            key={letra}
            className={`alternativa ${estado}`}
            role="radio"
            aria-checked={marcada === letra}
            disabled={desabilitada || revelar}
            onClick={() => aoMarcar(letra)}
          >
            <span className="bolha">{letra}</span>
            <span className="alternativa-texto">{texto}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Dialogo({
  titulo,
  children,
  acoes,
  aoFechar,
}: {
  titulo: string;
  children?: ReactNode;
  acoes: { texto: string; tipo?: 'primario' | 'perigo' | 'simples'; aoClicar: () => void }[];
  aoFechar?: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    caixa.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar?.();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aoFechar]);

  return (
    <div className="fundo-dialogo" onClick={aoFechar}>
      <div
        className="dialogo"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-dialogo"
        ref={caixa}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-dialogo">{titulo}</h2>
        {children}
        <div className="dialogo-acoes">
          {acoes.map((a) => (
            <button key={a.texto} className={`botao ${a.tipo ?? 'simples'}`} onClick={a.aoClicar}>
              {a.texto}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="carregando" role="status">
      <span className="girando" aria-hidden="true" />
      {texto}
    </div>
  );
}

export function Aviso({ icone = 'alerta', children }: { icone?: NomeIcone; children: ReactNode }) {
  return (
    <div className="aviso">
      <Icone nome={icone} tamanho={20} />
      <div>{children}</div>
    </div>
  );
}

export function BarraProgresso({ valor, cor, rotulo }: { valor: number; cor?: string; rotulo: string }) {
  const v = Math.max(0, Math.min(100, valor));
  return (
    <div
      className="barra"
      role="progressbar"
      aria-label={rotulo}
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: `${v}%`, ...(cor ? { background: cor } : {}) }} />
    </div>
  );
}
