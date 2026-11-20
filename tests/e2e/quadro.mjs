const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const EMAIL = 'e2e-drag@exemplo.com';
const SENHA = 'Senha@123';

let falhas = 0;
let token = null;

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

async function api(metodo, caminho, corpo, usarToken = true) {
  const headers = {};
  if (usarToken && token) headers.Authorization = `Bearer ${token}`;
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

async function retangulo(seletor) {
  return avaliar(`(() => {
    const elemento = document.querySelector(${JSON.stringify(seletor)});
    if (!elemento) return null;
    const r = elemento.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom };
  })()`);
}

async function arrastar(de, para) {
  await comando('Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    x: de.x,
    y: de.y,
    pointerType: 'mouse',
  });
  await comando('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: de.x,
    y: de.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
    pointerType: 'mouse',
  });

  const passos = 14;
  for (let i = 1; i <= passos; i += 1) {
    const x = de.x + ((para.x - de.x) * i) / passos;
    const y = de.y + ((para.y - de.y) * i) / passos;
    await comando('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'left',
      buttons: 1,
      pointerType: 'mouse',
    });
    await dormir(30);
  }

  await comando('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: para.x,
    y: para.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
    pointerType: 'mouse',
  });
}

const contar = (status) =>
  `document.querySelectorAll('[data-coluna="${status}"] [data-tarefa-id]').length`;

try {
  const cadastro = await api(
    'POST',
    '/auth/cadastro',
    { nome: 'E2E Drag', email: EMAIL, senha: SENHA },
    false
  );
  checar('cadastro do usuario de drag', cadastro.status === 201, cadastro);
  token = cadastro.dados?.token ?? null;
  if (!token) throw new Error('Sem token do usuario de drag');

  const tarefa1 = await api('POST', '/tarefas', { titulo: 'E2E Drag 1', prioridade: 'media' });
  const tarefa2 = await api('POST', '/tarefas', { titulo: 'E2E Drag 2', prioridade: 'baixa' });
  checar(
    'tarefas de drag criadas',
    tarefa1.status === 201 && tarefa2.status === 201,
    { tarefa1, tarefa2 }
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
    'quadro com 2 tarefas em A fazer',
    await esperarAvaliacao(
      `${contar('a_fazer')} === 2 && ${contar('em_andamento')} === 0 && ${contar('concluida')} === 0`,
      12000
    ),
    {
      aFazer: await avaliar(contar('a_fazer')),
      emAndamento: await avaliar(contar('em_andamento')),
    }
  );

  const tarefaId = tarefa1.dados.id;
  const cardRect = await retangulo(`[data-tarefa-id="${tarefaId}"]`);
  const emRect = await retangulo('[data-coluna="em_andamento"]');
  checar('retangulos do cartao e da coluna', Boolean(cardRect && emRect), { cardRect, emRect });

  await arrastar(
    { x: cardRect.x, y: cardRect.y },
    { x: emRect.x, y: emRect.top + 20 }
  );

  checar(
    'arrastar move o cartao para Em andamento',
    await esperarAvaliacao(
      `document.querySelector('[data-coluna="em_andamento"] [data-tarefa-id="${tarefaId}"]') !== null`,
      10000
    ),
    await avaliar("document.querySelector('[data-coluna=\\\"em_andamento\\\"]')?.innerText")
  );

  const aposMover = await api('GET', `/tarefas/${tarefaId}`);
  checar('API persistiu o status em_andamento', aposMover.dados?.status === 'em_andamento', aposMover.dados);

  await comando('Page.reload');
  await dormir(1500);
  checar(
    'cartao permanece em Em andamento apos recarregar',
    await esperarAvaliacao(
      `document.querySelector('[data-coluna="em_andamento"] [data-tarefa-id="${tarefaId}"]') !== null`,
      10000
    )
  );

  const cardRect2 = await retangulo(`[data-tarefa-id="${tarefaId}"]`);
  const aFazerRect = await retangulo('[data-coluna="a_fazer"]');
  await arrastar(
    { x: cardRect2.x, y: cardRect2.y },
    { x: aFazerRect.x, y: aFazerRect.top + 20 }
  );

  checar(
    'arrastar de volta move o cartao para A fazer',
    await esperarAvaliacao(
      `document.querySelector('[data-coluna="a_fazer"] [data-tarefa-id="${tarefaId}"]') !== null`,
      10000
    ),
    await avaliar("document.querySelector('[data-coluna=\\\"a_fazer\\\"]')?.innerText")
  );

  const aposVoltar = await api('GET', `/tarefas/${tarefaId}`);
  checar('API persistiu o retorno para a_fazer', aposVoltar.dados?.status === 'a_fazer', aposVoltar.dados);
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

console.log(falhas === 0 ? 'RESULTADO: QUADRO DRAG OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
