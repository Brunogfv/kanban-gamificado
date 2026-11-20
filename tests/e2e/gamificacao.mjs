const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const EMAIL = 'e2e-fase10@exemplo.com';
const SENHA = 'Senha@123';

let falhas = 0;
let token = null;
let tarefaId = null;

function checar(nome, condicao, extra) {
  if (condicao) {
    console.log(`OK      ${nome}`);
  } else {
    falhas += 1;
    console.log(`FALHOU  ${nome}`);
    if (extra !== undefined) console.log('        ', JSON.stringify(extra));
  }
}

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function obterAlvo() {
  for (let i = 0; i < 20; i += 1) {
    try {
      const alvos = await (await fetch(`${CDP}/json/list`)).json();
      const pagina = alvos.find((alvo) => alvo.type === 'page');
      if (pagina) return pagina;
    } catch {
      // tenta de novo
    }
    await dormir(500);
  }
  return null;
}

async function chamar(metodo, caminho, corpo, usarToken = true) {
  const headers = {};
  if (usarToken) headers.Authorization = `Bearer ${token}`;
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';

  const resposta = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

  const texto = await resposta.text();
  let dados = null;
  if (texto) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = texto;
    }
  }

  return { status: resposta.status, dados };
}

const pagina = await obterAlvo();
checar('pagina do Edge acessivel via CDP', Boolean(pagina));
if (!pagina) process.exit(1);

const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let proximoId = 0;
const pendentes = new Map();

ws.addEventListener('message', (evento) => {
  const mensagem = JSON.parse(evento.data);
  if (!mensagem.id) return;
  const pendente = pendentes.get(mensagem.id);
  if (!pendente) return;
  pendentes.delete(mensagem.id);
  if (mensagem.error) pendente.reject(new Error(mensagem.error.message));
  else pendente.resolve(mensagem.result);
});

function comando(method, params = {}) {
  const id = ++proximoId;
  return new Promise((resolve, reject) => {
    pendentes.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function avaliar(expressao) {
  const resultado = await comando('Runtime.evaluate', {
    expression: expressao,
    returnByValue: true,
    awaitPromise: true,
  });
  if (resultado.exceptionDetails) {
    throw new Error(resultado.exceptionDetails.text ?? 'Erro ao avaliar expressao');
  }
  return resultado.result.value;
}

async function esperarAvaliacao(expressao, limite = 10000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limite) {
    if (await avaliar(expressao)) return true;
    await dormir(300);
  }
  return false;
}

async function navegar(url) {
  await comando('Page.navigate', { url });
  await dormir(1500);
}

function clicarBotao(texto) {
  return avaliar(`(() => {
    const botao = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === ${JSON.stringify(texto)});
    if (!botao) return false;
    botao.click();
    return true;
  })()`);
}

const EXPR_TOASTER =
  "(() => { const el = document.querySelector('[data-rht-toaster]'); return el ? el.innerText : document.body.innerText; })()";

const exprToasterContemTudo = (textos) =>
  `(() => {
    const el = document.querySelector('[data-rht-toaster]');
    const t = el ? el.innerText : document.body.innerText;
    return ${JSON.stringify(textos)}.every((texto) => t.includes(texto));
  })()`;

try {
  const cadastro = await chamar(
    'POST',
    '/auth/cadastro',
    { nome: 'E2E Fase10', email: EMAIL, senha: SENHA },
    false
  );
  checar('cadastro do usuario de teste', cadastro.status === 201, cadastro);
  token = cadastro.dados?.token ?? null;
  if (!token) throw new Error('Sem token do usuario de teste');

  const criada = await chamar('POST', '/tarefas', {
    titulo: 'E2E Nivel',
    prioridade: 'urgente',
  });
  tarefaId = criada.dados?.id ?? null;
  checar('tarefa urgente criada', criada.status === 201 && Number.isInteger(tarefaId), criada.dados);

  await comando('Page.enable');
  await comando('Runtime.enable');
  await comando('Emulation.setDeviceMetricsOverride', {
    width: 1400,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await navegar(`${APP}/login`);
  await avaliar(`localStorage.setItem('token', ${JSON.stringify(token)})`);
  await navegar(`${APP}/`);

  checar(
    'cartao da tarefa aparece',
    await esperarAvaliacao(`document.querySelector('[data-tarefa-id="${tarefaId}"]') !== null`, 12000)
  );

  await avaliar(`document.querySelector('[data-tarefa-id="${tarefaId}"]').click()`);
  checar(
    'modal da tarefa aberto',
    await esperarAvaliacao(
      `document.getElementById('titulo-modal-tarefa')?.textContent.trim() === 'E2E Nivel'`,
      10000
    )
  );

  checar('botao concluir tarefa encontrado', (await clicarBotao('Concluir tarefa')) === true);
  checar(
    'tarefa concluida na API',
    await (async () => {
      const inicio = Date.now();
      while (Date.now() - inicio < 12000) {
        const resposta = await chamar('GET', `/tarefas/${tarefaId}`);
        if (resposta.dados?.status === 'concluida') return true;
        await dormir(300);
      }
      return false;
    })()
  );

  const textosToasts = [
    '+60 XP',
    'Você chegou ao nível 2!',
    'Primeiro passo',
    'Bombeiro',
    '+10 XP de bônus',
    '+30 XP de bônus',
  ];

  checar(
    'toasts de XP, nivel e conquistas',
    await esperarAvaliacao(exprToasterContemTudo(textosToasts), 10000),
    await avaliar(EXPR_TOASTER)
  );

  checar(
    'cabecalho atualiza nivel e XP',
    await esperarAvaliacao(
      "(() => { const h = document.querySelector('header'); return Boolean(h && h.innerText.includes('Nível 2') && h.innerText.includes('100 XP')); })()",
      12000
    ),
    await avaliar("document.querySelector('header')?.innerText")
  );

  const perfil = await chamar('GET', '/gamificacao/perfil');
  const p = perfil.dados;
  const desbloqueadas = (p?.conquistas ?? []).filter((conquista) => conquista.desbloqueada);
  checar(
    'API do perfil com XP, nivel, streak e contadores',
    perfil.status === 200 &&
      p.xpTotal === 100 &&
      p.nivel === 2 &&
      p.xpNivelAtual === 100 &&
      p.xpProximoNivel === 400 &&
      p.streakAtual === 1 &&
      p.melhorStreak === 1 &&
      p.contadores.tarefasConcluidas === 1 &&
      p.contadores.urgentesConcluidas === 1,
    p
  );
  checar(
    'API do perfil com 6 conquistas e 2 desbloqueadas',
    p?.conquistas?.length === 6 &&
      desbloqueadas.length === 2 &&
      desbloqueadas.every((conquista) => Boolean(conquista.desbloqueadaEm)),
    p?.conquistas
  );

  await navegar(`${APP}/perfil`);
  checar(
    'pagina de perfil carrega',
    await esperarAvaliacao("document.body.innerText.includes('Conquistas')", 12000),
    await avaliar('document.body.innerText.slice(0, 500)')
  );

  const textoPerfil = await avaliar('document.body.innerText');
  const perfilMinusculo = textoPerfil.toLowerCase();
  checar(
    'perfil mostra nivel e XP',
    textoPerfil.includes('Nível 2') && textoPerfil.includes('100 XP'),
    textoPerfil.slice(0, 400)
  );
  checar(
    'perfil mostra sequencia e contadores',
    perfilMinusculo.includes('sequência') &&
      perfilMinusculo.includes('melhor sequência') &&
      textoPerfil.includes('1 dia(s)') &&
      perfilMinusculo.includes('tarefas concluídas') &&
      perfilMinusculo.includes('urgentes concluídas'),
    textoPerfil.slice(0, 600)
  );
  checar(
    'perfil lista as 6 conquistas',
    ['Primeiro passo', 'Máquina de produtividade', 'Bombeiro', 'Em chamas', 'Constância', 'Veterano'].every(
      (nome) => textoPerfil.includes(nome)
    ),
    textoPerfil.slice(0, 900)
  );
  checar(
    'conquistas desbloqueadas com data e bloqueadas visiveis',
    textoPerfil.includes('2 de 6') &&
      textoPerfil.includes('Desbloqueada em') &&
      textoPerfil.includes('Bloqueada'),
    textoPerfil.slice(0, 900)
  );
  checar(
    'cabecalho do perfil com nivel e XP',
    await avaliar(
      "(() => { const h = document.querySelector('header'); return Boolean(h && h.innerText.includes('Nível 2') && h.innerText.includes('100 XP')); })()"
    ),
    await avaliar("document.querySelector('header')?.innerText")
  );
} catch (erro) {
  falhas += 1;
  console.error('ERRO NO TESTE:', erro.message);
} finally {
  try {
    ws.close();
    await dormir(300);
  } catch {
    // fecha a conexao do CDP
  }
}

console.log(falhas === 0 ? 'RESULTADO: GAMIFICACAO OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
