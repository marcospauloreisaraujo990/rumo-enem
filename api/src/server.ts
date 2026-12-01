import { criarApp } from './app.js';
import { config } from './config.js';

criarApp().listen(config.porta, () => {
  console.log(`API do Rumo ENEM rodando em http://localhost:${config.porta}/api/saude`);
});
