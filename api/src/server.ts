import { criarApp } from './app.js';
import { config } from './config.js';
import { aplicarMigracoes } from './migracoes.js';

try {
  await aplicarMigracoes();
} catch (erro) {
  console.error('Não foi possível preparar o banco. A API não vai subir.', erro);
  process.exit(1);
}

criarApp().listen(config.porta, () => {
  console.log(`API do Rumo ENEM rodando em http://localhost:${config.porta}/api/saude`);
});
