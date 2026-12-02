// Busca no topo: procura nos resumos já salvos no celular, por isso funciona sem internet.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ir } from '../estado/ganchos';
import { listarResumosBaixados } from '../servicos/estudo';
import { nomeDaArea, type Assunto } from '../tipos';
import { Icone } from './Icone';
import { iconeDoAssunto, normalizar } from './visual';

const MAXIMO = 8;

export function Busca() {
  const idLista = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [aberta, setAberta] = useState(false);
  const [expandida, setExpandida] = useState(false); // celular: o campo abre por cima do topo
  const [assuntos, setAssuntos] = useState<Assunto[] | null>(null);
  const [destaque, setDestaque] = useState(0);

  // Carrega os resumos do celular quando a busca é usada pela primeira vez
  useEffect(() => {
    if (!aberta || assuntos) return;
    listarResumosBaixados()
      .then(setAssuntos)
      .catch(() => setAssuntos([]));
  }, [aberta, assuntos]);

  // Fecha ao tocar fora
  useEffect(() => {
    if (!aberta && !expandida) return;
    const aoTocar = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) {
        setAberta(false);
        setExpandida(false);
      }
    };
    document.addEventListener('pointerdown', aoTocar);
    return () => document.removeEventListener('pointerdown', aoTocar);
  }, [aberta, expandida]);

  const termo = normalizar(texto.trim());
  const resultados = useMemo(() => {
    if (!termo || !assuntos) return [];
    return assuntos
      .filter((a) => normalizar(`${a.titulo} ${a.resumo} ${nomeDaArea(a.area)}`).includes(termo))
      .slice(0, MAXIMO);
  }, [termo, assuntos]);

  function abrir(assunto: Assunto) {
    setTexto('');
    setAberta(false);
    setExpandida(false);
    campo.current?.blur();
    ir(`assunto/${assunto.id}`);
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDestaque((d) => Math.min(d + 1, resultados.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDestaque((d) => Math.max(d - 1, 0));
    } else if (e.key === 'Enter' && resultados[destaque]) {
      e.preventDefault();
      abrir(resultados[destaque]);
    } else if (e.key === 'Escape') {
      setAberta(false);
      setExpandida(false);
    }
  }

  const mostrarPainel = aberta && termo.length > 0;

  return (
    <div className={`busca${expandida ? ' expandida' : ''}`} ref={raiz}>
      <button
        type="button"
        className="busca-abrir"
        aria-label="Pesquisar"
        onClick={() => {
          setExpandida(true);
          window.setTimeout(() => campo.current?.focus(), 0);
        }}
      >
        <Icone nome="pesquisa" />
      </button>
      <div className="busca-campo">
        <Icone nome="pesquisa" tamanho={22} />
        <input
          ref={campo}
          type="search"
          role="combobox"
          aria-label="Pesquisar nos resumos"
          aria-expanded={mostrarPainel}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={mostrarPainel && resultados[destaque] ? `${idLista}-${destaque}` : undefined}
          placeholder="Pesquisar no Rumo ENEM…"
          autoComplete="off"
          value={texto}
          onFocus={() => setAberta(true)}
          onChange={(e) => {
            setTexto(e.target.value);
            setDestaque(0);
            setAberta(true);
          }}
          onKeyDown={aoTeclar}
        />
        {expandida && (
          <button
            type="button"
            className="busca-fechar"
            aria-label="Fechar pesquisa"
            onClick={() => {
              setTexto('');
              setExpandida(false);
              setAberta(false);
            }}
          >
            <Icone nome="fechar" tamanho={20} />
          </button>
        )}
      </div>

      {mostrarPainel && (
        <div className="busca-painel">
          {assuntos === null ? (
            <p className="busca-vazio">Procurando…</p>
          ) : !assuntos.length ? (
            <p className="busca-vazio">
              Nenhum resumo salvo neste celular ainda. Abra <a href="#/estudar">Resumos</a> com internet para baixar.
            </p>
          ) : !resultados.length ? (
            <p className="busca-vazio">Nenhum resumo encontrado para “{texto.trim()}”.</p>
          ) : (
            <ul id={idLista} role="listbox" aria-label="Resumos encontrados">
              {resultados.map((a, i) => (
                <li
                  key={a.id}
                  id={`${idLista}-${i}`}
                  role="option"
                  aria-selected={i === destaque}
                  className={i === destaque ? 'ativo' : ''}
                  onPointerEnter={() => setDestaque(i)}
                  onClick={() => abrir(a)}
                >
                  <span className="busca-icone" aria-hidden="true">
                    <Icone nome={iconeDoAssunto(a.id, a.area)} tamanho={18} />
                  </span>
                  <span className="busca-texto">
                    <b>{a.titulo}</b>
                    <small>
                      {nomeDaArea(a.area)} · {a.minutos} min
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
