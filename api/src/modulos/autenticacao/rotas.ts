// Módulo Autenticação · US01, US02 (cadastro), US03 (login) · RF01, RF02, RF03
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../../config.js';
import { consulta } from '../../db.js';
import { ErroHttp } from '../../erros.js';
import {
  autenticar,
  conferirSenhaSemRevelar,
  exigirPerfil,
  gerarHash,
  gerarToken,
  sessaoDe,
  textosIguais,
  type Perfil,
} from './seguranca.js';

export const rotasAutenticacao = Router();

interface UsuarioCompleto {
  id: number;
  nome: string;
  email: string;
  perfil: Perfil;
  dias_de_estudo: number | null;
  turma: { id: number; nome: string; codigo: string } | null;
  estudados: string[];
}

/** RNF08: devolve só nome, e-mail, perfil, turma e progresso do próprio usuário. */
async function carregarUsuario(id: number): Promise<UsuarioCompleto> {
  const [usuario] = await consulta<UsuarioCompleto>(
    `select u.id, u.nome, u.email, u.perfil, u.dias_de_estudo,
            case when t.id is null then null
                 else json_build_object('id', t.id, 'nome', t.nome, 'codigo', t.codigo) end as turma,
            coalesce((select json_agg(p.assunto_id order by p.assunto_id)
                        from progresso_assunto p where p.aluno_id = u.id), '[]'::json) as estudados
       from usuario u
       left join turma t on t.id = u.turma_id
      where u.id = $1`,
    [id],
  );
  if (!usuario) throw new ErroHttp(401, 'Conta não encontrada. Entre de novo.');
  return usuario;
}

async function respostaDeLogin(id: number) {
  const usuario = await carregarUsuario(id);
  return { token: gerarToken({ id: usuario.id, perfil: usuario.perfil }), usuario };
}

async function buscarTurmaPorCodigo(codigo: string): Promise<number> {
  const [turma] = await consulta<{ id: number }>('select id from turma where codigo = $1', [codigo]);
  if (!turma) throw new ErroHttp(404, 'Código de turma não encontrado. Confira com o professor.');
  return turma.id;
}

const codigoTurma = z
  .string({
    error: (issue) => (issue.input === undefined ? 'Informe o código da turma que o professor passou.' : undefined),
  })
  .trim()
  .toUpperCase()
  .length(6, 'O código da turma tem 6 caracteres.');

const esquemaCadastro = z.object({
  perfil: z.enum(['aluno', 'professor'], { error: 'Escolha se você é aluno ou professor.' }),
  nome: z.string().trim().min(2, 'Informe seu nome.').max(80, 'Nome muito longo.'),
  email: z.string().trim().toLowerCase().pipe(z.email('Informe um e-mail válido.')),
  senha: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.').max(72, 'Senha muito longa.'),
  codigoTurma: codigoTurma.optional(),
  codigoProfessor: z.string().trim().max(100, 'Código de professor inválido.').optional(),
});

// US01 / US02 · cadastro de aluno (com código da turma) ou de professor
rotasAutenticacao.post('/cadastro', async (req, res) => {
  const dados = esquemaCadastro.parse(req.body);

  let turmaId: number | null = null;
  if (dados.perfil === 'aluno') {
    if (!dados.codigoTurma) throw new ErroHttp(400, 'Informe o código da turma que o professor passou.');
    turmaId = await buscarTurmaPorCodigo(dados.codigoTurma);
  }
  // Com CODIGO_PROFESSOR definido, só cria conta de professor quem recebeu o código da coordenação
  if (dados.perfil === 'professor' && config.codigoProfessor) {
    if (!dados.codigoProfessor) throw new ErroHttp(400, 'Informe o código de professor que a coordenação passou.');
    if (!textosIguais(dados.codigoProfessor, config.codigoProfessor)) {
      throw new ErroHttp(403, 'Código de professor incorreto. Confira com a coordenação.');
    }
  }

  const [existente] = await consulta('select 1 from usuario where lower(email) = $1', [dados.email]);
  if (existente) throw new ErroHttp(409, 'Já existe uma conta com este e-mail. Tente entrar.');

  const [novo] = await consulta<{ id: number }>(
    `insert into usuario (nome, email, senha_hash, perfil, turma_id)
     values ($1, $2, $3, $4, $5) returning id`,
    [dados.nome, dados.email, await gerarHash(dados.senha), dados.perfil, turmaId],
  );
  res.status(201).json(await respostaDeLogin(novo.id));
});

// US03 · login por e-mail e senha
rotasAutenticacao.post('/login', async (req, res) => {
  const { email, senha } = z
    .object({
      email: z.string().trim().toLowerCase().min(1, 'Informe o e-mail.'),
      senha: z.string().min(1, 'Informe a senha.'),
    })
    .parse(req.body);

  const [usuario] = await consulta<{ id: number; senha_hash: string }>(
    'select id, senha_hash from usuario where lower(email) = $1',
    [email],
  );
  // Confere a senha mesmo sem usuário, para o tempo de resposta não revelar se o e-mail existe
  if (!(await conferirSenhaSemRevelar(senha, usuario?.senha_hash)) || !usuario) {
    throw new ErroHttp(401, 'E-mail ou senha incorretos.');
  }
  res.json(await respostaDeLogin(usuario.id));
});

// Dados do usuário logado (usado ao abrir o app com internet)
rotasAutenticacao.get('/me', autenticar, async (_req, res) => {
  res.json(await carregarUsuario(sessaoDe(res).id));
});

// RN04 · o aluno troca de turma informando o novo código
rotasAutenticacao.put('/me/turma', autenticar, exigirPerfil('aluno'), async (req, res) => {
  const { codigo } = z.object({ codigo: codigoTurma }).parse(req.body);
  const turmaId = await buscarTurmaPorCodigo(codigo);
  const { id } = sessaoDe(res);
  await consulta('update usuario set turma_id = $1 where id = $2', [turmaId, id]);
  res.json(await carregarUsuario(id));
});
