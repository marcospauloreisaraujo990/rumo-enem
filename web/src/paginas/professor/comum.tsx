import { useState } from 'react';
import { Dialogo, Marca } from '../../componentes/comuns';
import { Icone } from '../../componentes/Icone';
import { useSessao, useUsuario } from '../../estado/sessao';

export function CabecalhoProfessor() {
  const usuario = useUsuario();
  const { sair } = useSessao();
  const [confirmar, setConfirmar] = useState(false);
  return (
    <header className="cabecalho-professor">
      <a href="#/turmas" className="cabecalho-marca" aria-label="Minhas turmas">
        <Marca pequena />
      </a>
      <div className="cabecalho-usuario">
        <span>{usuario.nome}</span>
        <button className="botao simples pequeno" onClick={() => setConfirmar(true)}>
          <Icone nome="sair" tamanho={18} /> Sair
        </button>
      </div>
      {confirmar && (
        <Dialogo
          titulo="Sair da conta?"
          aoFechar={() => setConfirmar(false)}
          acoes={[
            { texto: 'Sair', tipo: 'perigo', aoClicar: () => void sair() },
            { texto: 'Cancelar', aoClicar: () => setConfirmar(false) },
          ]}
        />
      )}
    </header>
  );
}

export function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sem permissão de área de transferência: o código já está visível na tela
    }
  }
  return (
    <button className="botao secundario pequeno" onClick={() => void copiar()}>
      <Icone nome={copiado ? 'check' : 'copiar'} tamanho={18} /> {copiado ? 'Copiado' : 'Copiar código'}
    </button>
  );
}
