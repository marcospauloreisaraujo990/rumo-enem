// Tema claro/escuro: preferência do aparelho, guardada no localStorage (não vai para a API).
// O index.html aplica o tema salvo antes do React carregar, para a tela não piscar.
import { useEffect, useState } from 'react';

export type Tema = 'claro' | 'escuro';

const CHAVE = 'rumo-enem:tema';
const ouvintes = new Set<(tema: Tema) => void>();

export function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE) === 'escuro' ? 'escuro' : 'claro';
  } catch {
    return 'claro';
  }
}

function aplicar(tema: Tema) {
  document.documentElement.dataset.tema = tema;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', tema === 'escuro' ? '#0A1126' : '#13244F');
}

export function definirTema(tema: Tema) {
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    // Sem armazenamento (modo privado): o tema vale só até fechar o app
  }
  aplicar(tema);
  ouvintes.forEach((f) => f(tema));
}

export function useTema(): [Tema, (tema: Tema) => void] {
  const [tema, setTema] = useState<Tema>(temaSalvo);
  useEffect(() => {
    ouvintes.add(setTema);
    return () => {
      ouvintes.delete(setTema);
    };
  }, []);
  return [tema, definirTema];
}
