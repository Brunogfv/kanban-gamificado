const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const EMAIL = 'teste@exemplo.com';
const SENHA = 'Senha@123';

let falhas = 0;
let token = null;
let projetoId = null;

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

async function api(metodo, caminho, corpo) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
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

async function esperarAvaliacao(expressao, limite = 12000) {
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

function preencher(id, valor) {
  return avaliar(`(() => {
    const elemento = document.getElementById(${JSON.stringify(id)});
    if (!elemento) return false;
    const prototipo = elemento.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const definidor = Object.getOwnPropertyDescriptor(prototipo, 'value').set;
    definidor.call(elemento, ${JSON.stringify(valor)});
    elemento.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
}

function clicarBotao(texto) {
  return avaliar(`(() => {
    const botao = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === ${JSON.stringify(texto)});
    if (!botao) return false;
    botao.click();
    return true;
  })()`);
}

function clicarLink(texto) {
  return avaliar(`(() => {
    const link = [...document.querySelectorAll('a')].find((item) => item.textContent.trim() === ${JSON.stringify(texto)});
    if (!link) return false;
    link.click();
    return true;
  })()`);
}

const contar = (status) =>
  `document.querySelectorAll('[data-coluna="${status}"] [data-tarefa-id]').length`;

try {
  const login = await api('POST', '/auth/login', { email: EMAIL, senha: SENHA });
  checar(
    'login demo funciona',
    login.status === 200 && Boolean(login.dados?.token) && login.dados?.usuario?.nome === 'Usuário Demo',
    login
  );
  token = login.dados?.token ?? null;
  if (!token) throw new Error('Sem token do usuario demo');

  const me = await api('GET', '/auth/me');
  checar(
    'usuario demo com 530 XP, nivel 3 e streak 4',
    me.dados?.usuario?.xpTotal === 530 &&
      me.dados?.usuario?.nivel === 3 &&
      me.dados?.usuario?.streakAtual === 4,
    me.dados?.usuario
  );

  const lista = await api('GET', '/tarefas');
  const principais = lista.dados ?? [];
  const projeto = principais.find((tarefa) => tarefa.titulo === 'Entregar projeto de Web 2');
  projetoId = projeto?.id ?? null;
  checar(
    'quadro tem 12 tarefas principais',
    lista.status === 200 && principais.length === 12 && Boolean(projeto),
    principais.map((tarefa) => tarefa.titulo)
  );
  checar(
    'projeto em andamento com progresso 2/4',
    projeto?.status === 'em_andamento' &&
      projeto?.progresso.totalSubtarefas === 4 &&
      projeto?.progresso.subtarefasConcluidas === 2 &&
      projeto?.etiquetas.length === 2,
    projeto
  );

  const perfil = await api('GET', '/gamificacao/perfil');
  const desbloqueadas = (perfil.dados?.conquistas ?? []).filter((item) => item.desbloqueada);
  checar(
    'perfil demo com 5 de 6 conquistas',
    perfil.dados?.conquistas?.length === 6 &&
      desbloqueadas.length === 5 &&
      perfil.dados?.melhorStreak === 4 &&
      perfil.dados?.contadores?.tarefasConcluidas === 10 &&
      perfil.dados?.contadores?.urgentesConcluidas === 1,
    perfil.dados
  );

  const resumo = await api('GET', '/relatorios/resumo');
  const status = Object.fromEntries(
    (resumo.dados?.porStatus ?? []).map((item) => [item.status, item.total])
  );
  checar(
    'API de resumo com dados do seed',
    status.a_fazer === 6 &&
      status.em_andamento === 2 &&
      status.concluida === 10 &&
      resumo.dados?.atrasadas?.length === 1 &&
      resumo.dados?.concluidasNaSemana === 10,
    resumo.dados
  );

  const xp = await api('GET', '/relatorios/xp-por-dia?dias=30');
  const somaXp = (xp.dados ?? []).reduce((soma, item) => soma + item.xp, 0);
  const somaTarefas = (xp.dados ?? []).reduce((soma, item) => soma + item.tarefas, 0);
  checar(
    'API de XP por dia com 4 dias',
    xp.dados?.length === 4 && somaXp === 310 && somaTarefas === 10,
    xp.dados
  );

  const atividades = await api('GET', '/relatorios/atividades-por-tipo?dias=30');
  const atividadesMapa = Object.fromEntries(
    (atividades.dados ?? []).map((item) => [item.tipo, item.total])
  );
  checar(
    'API de atividades do seed',
    atividadesMapa.criou === 18 &&
      atividadesMapa.concluiu === 10 &&
      atividadesMapa.editou === 8 &&
      atividadesMapa.moveu === 1,
    atividades.dados
  );

  const config = await api('GET', '/config/quadro');
  checar(
    'configuracao padrao do seed',
    config.dados?.tema === 'claro' &&
      config.dados?.mostrarConcluidas === true &&
      config.dados?.ordenacaoPadrao === 'posicao' &&
      config.dados?.limiteWip === 5,
    config.dados
  );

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
    'quadro demo carrega 3 / 1 / 8',
    await esperarAvaliacao(
      `${contar('a_fazer')} === 3 && ${contar('em_andamento')} === 1 && ${contar('concluida')} === 8`
    ),
    {
      aFazer: await avaliar(contar('a_fazer')),
      emAndamento: await avaliar(contar('em_andamento')),
      concluida: await avaliar(contar('concluida')),
    }
  );

  const headerTexto = await avaliar("document.querySelector('header')?.innerText ?? ''");
  const corpoQuadro = await avaliar('document.body.innerText');
  checar(
    'header com nivel 3, 530 XP, streak 4 e usuario',
    headerTexto.includes('Nível 3') &&
      headerTexto.includes('530 XP') &&
      headerTexto.includes('🔥 4') &&
      corpoQuadro.includes('Olá, Usuário Demo.'),
    { header: headerTexto, inicioCorpo: corpoQuadro.slice(0, 200) }
  );

  checar(
    'cartao do projeto mostra 2/4 e etiquetas',
    await esperarAvaliacao(
      `(() => {
        const card = document.querySelector('[data-tarefa-id="${projetoId}"]');
        if (!card) return false;
        const texto = card.innerText;
        return texto.includes('Entregar projeto de Web 2') && texto.includes('2/4') && texto.includes('Faculdade') && texto.includes('Trabalho');
      })()`
    ),
    await avaliar(`document.querySelector('[data-tarefa-id="${projetoId}"]')?.innerText`)
  );

  checar(
    'cartao atrasado em vermelho',
    await esperarAvaliacao(
      "(() => { const card = [...document.querySelectorAll('[data-tarefa-id]')].find((item) => item.innerText.includes('Revisar o pull request do parceiro')); return Boolean(card && card.innerText.includes('Atrasada:') && card.querySelector('.text-red-600')); })()"
    ),
    await avaliar("document.body.innerText.includes('Atrasada:')")
  );

  await avaliar(`document.querySelector('[data-tarefa-id="${projetoId}"]').click()`);
  checar(
    'modal do projeto abre',
    await esperarAvaliacao(
      "document.getElementById('titulo-modal-tarefa')?.textContent.trim() === 'Entregar projeto de Web 2'"
    )
  );
  checar('aba detalhes com titulo editavel', (await avaliar("document.getElementById('detalhe-titulo')?.value")) === 'Entregar projeto de Web 2');

  await clicarBotao('Subtarefas');
  checar(
    'subtarefas do projeto aparecem',
    await esperarAvaliacao(
      "['Modelar o banco','Criar a API','Montar o front-end','Preparar a apresentação'].every((titulo) => document.body.innerText.includes(titulo))"
    ),
    await avaliar("document.body.innerText.slice(0, 900)")
  );

  await clicarBotao('Anotações');
  checar(
    'anotacao do projeto aparece',
    await esperarAvaliacao(
      "document.body.innerText.includes('Checklist da entrega final') && document.body.innerText.includes('Montar o front-end')"
    ),
    await avaliar("document.body.innerText.slice(0, 900)")
  );

  await clicarBotao('Histórico');
  checar(
    'historico do projeto aparece',
    await esperarAvaliacao(
      "document.body.innerText.includes('Criou a tarefa') && document.body.innerText.includes('Moveu a tarefa')"
    ),
    await avaliar("document.body.innerText.slice(0, 900)")
  );

  await avaliar("document.querySelector('button[aria-label=\"Fechar\"]')?.click()");
  checar(
    'modal fecha',
    await esperarAvaliacao("document.getElementById('titulo-modal-tarefa') === null", 8000)
  );

  checar('link Perfil encontrado', (await clicarLink('Perfil')) === true);
  checar(
    'perfil demo carrega 5 de 6',
    await esperarAvaliacao(
      "document.body.innerText.includes('5 de 6') && document.body.innerText.includes('Conquistas')"
    ),
    await avaliar("document.body.innerText.slice(0, 800)")
  );

  const textoPerfil = await avaliar('document.body.innerText');
  const perfilMin = textoPerfil.toLowerCase();
  checar(
    'perfil com nivel 3, XP 530, streak e contadores',
    textoPerfil.includes('Nível 3') &&
      textoPerfil.includes('530 XP') &&
      textoPerfil.includes('4 dia(s)') &&
      perfilMin.includes('tarefas concluídas') &&
      perfilMin.includes('urgentes concluídas')
  );
  checar(
    'conquistas desbloqueadas e bloqueada',
    ['Primeiro passo', 'Bombeiro', 'Em chamas', 'Máquina de produtividade', 'Veterano', 'Constância'].every(
      (nome) => textoPerfil.includes(nome)
    ) &&
      textoPerfil.includes('Desbloqueada em') &&
      textoPerfil.includes('Bloqueada'),
    textoPerfil.slice(0, 1200)
  );

  checar('link Relatórios encontrado', (await clicarLink('Relatórios')) === true);
  checar(
    'relatorios demo carregam',
    await esperarAvaliacao("document.body.innerText.includes('XP por dia')", 12000),
    await avaliar('document.body.innerText.slice(0, 500)')
  );

  const textoRelatorios = await avaliar('document.body.innerText');
  const relatoriosMin = textoRelatorios.toLowerCase();
  checar(
    'relatorios com 4 graficos e dados do seed',
    (await avaliar("document.querySelectorAll('.recharts-wrapper').length")) >= 4 &&
      relatoriosMin.includes('concluídas na semana') &&
      textoRelatorios.includes('Revisar o pull request do parceiro'),
    textoRelatorios.slice(0, 1000)
  );
  checar(
    'relatorios no tema claro',
    await avaliar("!document.documentElement.classList.contains('dark')")
  );

  checar('botao Ajustes encontrado', (await clicarBotao('Ajustes')) === true);
  checar(
    'configuracoes mostram os padroes do seed',
    await esperarAvaliacao(
      "document.getElementById('config-tema')?.value === 'claro' && document.getElementById('config-mostrar-concluidas')?.checked === true && document.getElementById('config-ordenacao')?.value === 'posicao' && document.getElementById('config-limite-wip')?.value === '5'",
      8000
    ),
    await avaliar('document.body.innerText.slice(0, 400)')
  );
  await clicarBotao('Cancelar');
  checar('modal de configuracoes fecha', await esperarAvaliacao("document.getElementById('config-tema') === null", 8000));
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

console.log(falhas === 0 ? 'RESULTADO: DEMO FINAL OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
