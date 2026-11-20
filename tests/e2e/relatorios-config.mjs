const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const EMAIL_A = 'e2e-fase11@exemplo.com';
const EMAIL_B = 'e2e-fase11-vazio@exemplo.com';
const SENHA = 'Senha@123';

let falhas = 0;
let tokenA = null;
let tokenB = null;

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

async function api(metodo, caminho, corpo, token = tokenA) {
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

async function esperarAvaliacao(expressao, limite = 10000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limite) {
    if (await avaliar(expressao)) return true;
    await dormir(300);
  }
  return false;
}

async function esperarApi(condicao, limite = 10000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limite) {
    if (await condicao()) return true;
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

function selecionar(id, valor) {
  return avaliar(`(() => {
    const elemento = document.getElementById(${JSON.stringify(id)});
    if (!elemento) return false;
    const definidor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    definidor.call(elemento, ${JSON.stringify(String(valor))});
    elemento.dispatchEvent(new Event('change', { bubbles: true }));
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

function contarColuna(status) {
  return `document.querySelectorAll('[data-coluna="${status}"] [data-tarefa-id]').length`;
}

try {
  const cadastroA = await api('POST', '/auth/cadastro', { nome: 'E2E Fase11', email: EMAIL_A, senha: SENHA }, null);
  checar('cadastro do usuario com dados', cadastroA.status === 201, cadastroA);
  tokenA = cadastroA.dados?.token ?? null;
  if (!tokenA) throw new Error('Sem token do usuario com dados');

  const atrasada = await api('POST', '/tarefas', {
    titulo: 'E2E Atrasada',
    prioridade: 'baixa',
    prazo: '2020-01-01T00:00:00.000Z',
  });
  const semPrazo = await api('POST', '/tarefas', { titulo: 'E2E Sem prazo', prioridade: 'media' });
  const and1 = await api('POST', '/tarefas', { titulo: 'E2E Andamento 1', prioridade: 'media' });
  const and2 = await api('POST', '/tarefas', { titulo: 'E2E Andamento 2', prioridade: 'alta' });
  const concluida = await api('POST', '/tarefas', { titulo: 'E2E Concluida', prioridade: 'urgente' });
  checar(
    'tarefas de relatorio criadas',
    [atrasada, semPrazo, and1, and2, concluida].every((tarefa) => tarefa.status === 201)
  );

  await api('PATCH', `/tarefas/${and1.dados.id}/mover`, { status: 'em_andamento', posicao: 0 });
  await api('PATCH', `/tarefas/${and2.dados.id}/mover`, { status: 'em_andamento', posicao: 1 });
  await api('POST', `/tarefas/${concluida.dados.id}/concluir`);

  await comando('Page.enable');
  await comando('Runtime.enable');
  await comando('Emulation.setDeviceMetricsOverride', {
    width: 1400,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await navegar(`${APP}/login`);
  await avaliar(`localStorage.setItem('token', ${JSON.stringify(tokenA)})`);
  await navegar(`${APP}/`);

  checar(
    'quadro carrega com 2 / 2 / 1',
    await esperarAvaliacao(
      `${contarColuna('a_fazer')} === 2 && ${contarColuna('em_andamento')} === 2 && ${contarColuna('concluida')} === 1`,
      12000
    ),
    {
      aFazer: await avaliar(contarColuna('a_fazer')),
      emAndamento: await avaliar(contarColuna('em_andamento')),
      concluida: await avaliar(contarColuna('concluida')),
    }
  );

  const resumoA = await api('GET', '/relatorios/resumo');
  const statusA = Object.fromEntries(
    (resumoA.dados?.porStatus ?? []).map((item) => [item.status, item.total])
  );
  const prioridadeA = Object.fromEntries(
    (resumoA.dados?.porPrioridade ?? []).map((item) => [item.prioridade, item.total])
  );
  checar(
    'API resumo reflete as tarefas',
    resumoA.status === 200 &&
      statusA.a_fazer === 2 &&
      statusA.em_andamento === 2 &&
      statusA.concluida === 1 &&
      prioridadeA.baixa === 1 &&
      prioridadeA.media === 2 &&
      prioridadeA.alta === 1 &&
      prioridadeA.urgente === 1 &&
      resumoA.dados.atrasadas.length === 1 &&
      resumoA.dados.concluidasNaSemana === 1,
    resumoA.dados
  );

  const xpA = await api('GET', '/relatorios/xp-por-dia?dias=30');
  checar(
    'API xp-por-dia',
    xpA.dados?.length === 1 && xpA.dados[0].xp === 60 && xpA.dados[0].tarefas === 1,
    xpA.dados
  );

  const atividadesA = await api('GET', '/relatorios/atividades-por-tipo?dias=30');
  const atividadesMapa = Object.fromEntries(
    (atividadesA.dados ?? []).map((item) => [item.tipo, item.total])
  );
  checar(
    'API atividades por tipo',
    atividadesMapa.criou === 5 && atividadesMapa.moveu === 2 && atividadesMapa.concluiu === 1,
    atividadesA.dados
  );

  checar('botao Ajustes encontrado', (await clicarBotao('Ajustes')) === true);
  checar('modal de configuracoes abre', await esperarAvaliacao("document.getElementById('config-tema') !== null", 8000));

  checar(
    'configuracao padrao no formulario',
    (await avaliar("document.getElementById('config-tema').value")) === 'claro' &&
      (await avaliar("document.getElementById('config-mostrar-concluidas').checked")) === true &&
      (await avaliar("document.getElementById('config-ordenacao').value")) === 'posicao' &&
      (await avaliar("document.getElementById('config-limite-wip').value")) === '5'
  );

  await selecionar('config-tema', 'escuro');
  await avaliar("document.getElementById('config-mostrar-concluidas').click()");
  await selecionar('config-ordenacao', 'prazo');
  await preencher('config-limite-wip', '1');
  await clicarBotao('Salvar');

  checar('modal fecha ao salvar', await esperarAvaliacao("document.getElementById('config-tema') === null", 8000));
  checar(
    'config persistida na API',
    await esperarApi(async () => {
      const resposta = await api('GET', '/config/quadro');
      return (
        resposta.dados?.tema === 'escuro' &&
        resposta.dados?.mostrarConcluidas === false &&
        resposta.dados?.ordenacaoPadrao === 'prazo' &&
        resposta.dados?.limiteWip === 1
      );
    })
  );

  checar(
    'tema escuro aplicado',
    await esperarAvaliacao("document.documentElement.classList.contains('dark')", 10000)
  );
  checar(
    'coluna Concluido oculta',
    await esperarAvaliacao("document.querySelector('[data-coluna=\"concluida\"]') === null", 10000)
  );
  checar(
    'aviso WIP usa o novo limite',
    await esperarAvaliacao(
      "document.querySelector('[data-coluna=\"em_andamento\"]').innerText.includes('Limite WIP ultrapassado: 2 de 1')",
      10000
    ),
    await avaliar("document.querySelector('[data-coluna=\\\"em_andamento\\\"]')?.innerText")
  );
  checar(
    'ordenacao por prazo deixa a atrasada primeiro',
    await esperarAvaliacao(
      "(() => { const primeiro = document.querySelector('[data-coluna=\"a_fazer\"] [data-tarefa-id]'); return Boolean(primeiro && primeiro.innerText.includes('E2E Atrasada')); })()",
      10000
    ),
    await avaliar("document.querySelector('[data-coluna=\\\"a_fazer\\\"]')?.innerText")
  );

  await comando('Page.reload');
  await dormir(1500);
  checar(
    'preferencias persistem apos recarregar',
    await esperarAvaliacao(
      "document.documentElement.classList.contains('dark') && document.querySelector('[data-coluna=\"concluida\"]') === null && document.querySelector('[data-coluna=\"em_andamento\"]').innerText.includes('Limite WIP ultrapassado: 2 de 1')",
      12000
    ),
    await avaliar('document.body.innerText.slice(0, 400)')
  );

  await navegar(`${APP}/relatorios`);
  checar(
    'pagina de relatorios carrega',
    await esperarAvaliacao("document.body.innerText.includes('XP por dia')", 12000),
    await avaliar('document.body.innerText.slice(0, 500)')
  );

  const textoRelatorios = await avaliar('document.body.innerText');
  const relatoriosMin = textoRelatorios.toLowerCase();
  checar(
    'relatorios mostram os quatro graficos',
    ['XP por dia', 'Atividades por tipo', 'Tarefas por status', 'Tarefas por prioridade'].every((titulo) =>
      textoRelatorios.includes(titulo)
    ) && (await avaliar("document.querySelectorAll('.recharts-wrapper').length")) >= 4,
    await avaliar("document.querySelectorAll('.recharts-wrapper').length")
  );
  checar(
    'relatorios refletem os dados',
    relatoriosMin.includes('concluídas na semana') &&
      relatoriosMin.includes('tarefas atrasadas') &&
      textoRelatorios.includes('E2E Atrasada'),
    textoRelatorios.slice(0, 900)
  );
  checar(
    'relatorios no tema escuro',
    await avaliar("document.documentElement.classList.contains('dark')")
  );

  const cadastroB = await api('POST', '/auth/cadastro', { nome: 'E2E Vazio', email: EMAIL_B, senha: SENHA }, null);
  checar('cadastro do usuario vazio', cadastroB.status === 201, cadastroB);
  tokenB = cadastroB.dados?.token ?? null;
  if (!tokenB) throw new Error('Sem token do usuario vazio');

  await avaliar(`localStorage.setItem('token', ${JSON.stringify(tokenB)})`);
  await navegar(`${APP}/relatorios`);

  checar(
    'relatorios vazios mostram estados vazios',
    await esperarAvaliacao(
      "document.body.innerText.includes('Sem XP registrado no período.') && document.body.innerText.includes('Sem atividades no período.') && document.body.innerText.includes('Sem tarefas cadastradas.') && document.body.innerText.includes('Nenhuma tarefa atrasada.')",
      12000
    ),
    await avaliar('document.body.innerText.slice(0, 800)')
  );
  checar(
    'usuario vazio permanece no tema claro',
    await esperarAvaliacao("!document.documentElement.classList.contains('dark')", 10000)
  );

  const configVazia = await api('GET', '/config/quadro', undefined, tokenB);
  checar(
    'config do usuario vazio usa padroes',
    configVazia.dados?.tema === 'claro' &&
      configVazia.dados?.mostrarConcluidas === true &&
      configVazia.dados?.ordenacaoPadrao === 'posicao' &&
      configVazia.dados?.limiteWip === 5,
    configVazia.dados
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

console.log(falhas === 0 ? 'RESULTADO: RELATORIOS E CONFIG OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
