const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const EMAIL = 'e2e-fase9@exemplo.com';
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

function acharNo(nos, titulo) {
  for (const no of nos ?? []) {
    if (no.titulo === titulo) return no;
    const encontrado = acharNo(no.subtarefas, titulo);
    if (encontrado) return encontrado;
  }
  return null;
}

async function detalhe() {
  const resposta = await chamar('GET', `/tarefas/${tarefaId}`);
  return resposta.dados;
}

async function concluirNo(nome) {
  const dados = await detalhe();
  const no = acharNo(dados.subtarefas, nome);
  if (!no) return false;
  const elemento = await avaliar(`(() => {
    const card = document.querySelector('[data-subtarefa-id="${no.id}"]');
    const checkbox = card?.querySelector('input[type="checkbox"]');
    if (!checkbox) return false;
    checkbox.click();
    return true;
  })()`);
  return elemento;
}

try {
  const cadastro = await chamar(
    'POST',
    '/auth/cadastro',
    { nome: 'E2E Fase9', email: EMAIL, senha: SENHA },
    false
  );
  checar('cadastro do usuario de teste', cadastro.status === 201, cadastro);
  token = cadastro.dados?.token ?? null;
  if (!token) throw new Error('Sem token do usuario de teste');

  const criada = await chamar('POST', '/tarefas', {
    titulo: 'E2E Tarefa',
    descricao: 'Descricao original',
    prioridade: 'alta',
  });
  tarefaId = criada.dados?.id ?? null;
  checar('tarefa criada para o teste', criada.status === 201 && Number.isInteger(tarefaId), criada.dados);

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
    'cartao da tarefa aparece no quadro',
    await esperarAvaliacao(`document.querySelector('[data-tarefa-id="${tarefaId}"]') !== null`, 12000)
  );

  await avaliar(`document.querySelector('[data-tarefa-id="${tarefaId}"]').click()`);
  checar(
    'clique no cartao abre o modal da tarefa',
    await esperarAvaliacao(
      `document.getElementById('titulo-modal-tarefa')?.textContent.trim() === 'E2E Tarefa'`,
      10000
    ),
    await avaliar("document.body.innerText.slice(0, 300)")
  );

  checar(
    'abas detalhes, subtarefas, anotacoes e historico',
    await esperarAvaliacao(
      "['Detalhes','Subtarefas','Anotações','Histórico'].every((rotulo) => [...document.querySelectorAll('button')].some((botao) => botao.textContent.trim() === rotulo))",
      5000
    )
  );

  await preencher('detalhe-titulo', 'E2E Tarefa Editada');
  await preencher('detalhe-descricao', 'Descricao editada');
  await selecionar('detalhe-prioridade', 'urgente');
  await clicarBotao('Salvar alterações');

  checar(
    'edicao atualiza o titulo no modal',
    await esperarAvaliacao(
      "document.getElementById('titulo-modal-tarefa')?.textContent.trim() === 'E2E Tarefa Editada'",
      10000
    )
  );
  checar(
    'edicao persistida na API',
    await esperarApi(async () => {
      const dados = await detalhe();
      return dados?.titulo === 'E2E Tarefa Editada' && dados?.prioridade === 'urgente' && dados?.xpRecompensa === 60;
    }),
    await detalhe()
  );

  await preencher('nova-etiqueta-nome', 'E2E Modal');
  const criouEtiqueta = await clicarBotao('Criar');
  checar('botao criar etiqueta encontrado', criouEtiqueta === true);
  checar(
    'etiqueta nova fica selecionada',
    await esperarAvaliacao(
      "Boolean([...document.querySelectorAll('button[aria-pressed=\"true\"]')].find((botao) => botao.textContent.includes('E2E Modal')))",
      10000
    )
  );

  await clicarBotao('Salvar alterações');
  checar(
    'etiqueta vinculada a tarefa',
    await esperarApi(async () => {
      const dados = await detalhe();
      return (dados?.etiquetas ?? []).some((etiqueta) => etiqueta.nome === 'E2E Modal');
    }),
    await detalhe()
  );

  await clicarBotao('Subtarefas');
  checar('aba subtarefas abre', await esperarAvaliacao("Boolean(document.getElementById('nova-subtarefa-raiz') || [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Adicionar subtarefa'))", 8000));

  async function adicionarSubtarefaRaiz(titulo) {
    const abriu = await clicarBotao('+ Adicionar subtarefa');
    if (!abriu) return false;
    await esperarAvaliacao("document.getElementById('nova-subtarefa-raiz') !== null", 5000);
    await preencher('nova-subtarefa-raiz', titulo);
    await avaliar("document.getElementById('nova-subtarefa-raiz').closest('form').requestSubmit()");
    return esperarAvaliacao(`document.body.innerText.includes(${JSON.stringify(titulo)})`, 10000);
  }

  checar('adicionar Subtarefa A', await adicionarSubtarefaRaiz('Subtarefa A'));
  checar('adicionar Subtarefa B', await adicionarSubtarefaRaiz('Subtarefa B'));

  const detalheComFilhos = await detalhe();
  const a = acharNo(detalheComFilhos.subtarefas, 'Subtarefa A');
  const b = acharNo(detalheComFilhos.subtarefas, 'Subtarefa B');
  checar('subtarefas A e B criadas', Boolean(a && b), detalheComFilhos.subtarefas);
  checar(
    'progresso 0/2 no modal',
    await esperarAvaliacao("document.body.innerText.includes('0/2')", 8000)
  );

  const abriuFormA = await avaliar(`(() => {
    const card = document.querySelector('[data-subtarefa-id="${a.id}"]');
    const botao = card ? [...card.querySelectorAll('button')].find((item) => item.textContent.includes('+ Adicionar subtarefa')) : null;
    if (!botao) return false;
    botao.click();
    return true;
  })()`);
  checar('abre formulario de subtarefa dentro de A', abriuFormA === true);
  await esperarAvaliacao(`document.getElementById('nova-subtarefa-${a.id}') !== null`, 5000);
  await preencher(`nova-subtarefa-${a.id}`, 'Sub-subtarefa A1');
  await avaliar(`document.getElementById('nova-subtarefa-${a.id}').closest('form').requestSubmit()`);
  checar(
    'adicionar Sub-subtarefa A1',
    await esperarAvaliacao("document.body.innerText.includes('Sub-subtarefa A1')", 10000)
  );

  const detalheComNeto = await detalhe();
  const a1 = acharNo(detalheComNeto.subtarefas, 'Sub-subtarefa A1');
  checar('Sub-subtarefa A1 criada', Boolean(a1), detalheComNeto.subtarefas);

  checar(
    'botao de adicionar oculto no terceiro nivel',
    await avaliar(`(() => {
      const card = document.querySelector('[data-subtarefa-id="${a1.id}"]');
      if (!card) return false;
      return ![...card.querySelectorAll('button')].some((botao) => botao.textContent.includes('Adicionar subtarefa'));
    })()`)
  );

  const clicouConcluirAntes = await clicarBotao('Concluir tarefa');
  checar('botao concluir tarefa encontrado com subtarefas abertas', clicouConcluirAntes === true);
  checar(
    'concluir principal com subtarefas abertas mostra o erro',
    await esperarAvaliacao("document.body.innerText.includes('Conclua todas as subtarefas')", 10000),
    await avaliar("document.body.innerText.slice(0, 500)")
  );
  checar('tarefa principal continua em a_fazer', (await detalhe())?.status !== 'concluida');

  const xpAntes = (await chamar('GET', '/auth/me')).dados?.usuario?.xpTotal ?? 0;

  checar('concluir Sub-subtarefa A1', (await concluirNo('Sub-subtarefa A1')) === true);
  checar(
    'A1 concluida na API',
    await esperarApi(async () => {
      const dados = await detalhe();
      return acharNo(dados.subtarefas, 'Sub-subtarefa A1')?.status === 'concluida';
    }),
    await detalhe()
  );
  checar(
    'conclusao de subtarefa concede XP',
    await esperarApi(async () => {
      const me = await chamar('GET', '/auth/me');
      return (me.dados?.usuario?.xpTotal ?? 0) > xpAntes;
    }),
    (await chamar('GET', '/auth/me')).dados?.usuario
  );

  checar('concluir Subtarefa A', (await concluirNo('Subtarefa A')) === true);
  checar(
    'A concluida na API',
    await esperarApi(async () => {
      const dados = await detalhe();
      return acharNo(dados.subtarefas, 'Subtarefa A')?.status === 'concluida';
    }),
    await detalhe()
  );

  checar('concluir Subtarefa B', (await concluirNo('Subtarefa B')) === true);
  checar(
    'B concluida e progresso 2/2',
    await esperarApi(async () => {
      const dados = await detalhe();
      return (
        acharNo(dados.subtarefas, 'Subtarefa B')?.status === 'concluida' &&
        dados.progresso?.subtarefasConcluidas === 2 &&
        dados.progresso?.totalSubtarefas === 2
      );
    }),
    await detalhe()
  );
  checar(
    'progresso 2/2 no modal',
    await esperarAvaliacao("document.body.innerText.includes('2/2')", 8000)
  );

  const clicouConcluir = await clicarBotao('Concluir tarefa');
  checar('botao concluir tarefa encontrado', clicouConcluir === true);
  checar(
    'concluir tarefa principal',
    await esperarApi(async () => (await detalhe())?.status === 'concluida', 12000),
    await detalhe()
  );

  await clicarBotao('Detalhes');
  checar(
    'detalhes somente leitura apos concluir',
    await esperarAvaliacao(
      "document.body.innerText.includes('Tarefa concluída: os detalhes são somente leitura.') && document.getElementById('detalhe-titulo') === null",
      8000
    ),
    await avaliar("document.body.innerText.slice(0, 500)")
  );

  await clicarBotao('Anotações');
  checar('aba anotacoes abre', await esperarAvaliacao("document.getElementById('anotacao-texto') !== null", 8000));
  await preencher('anotacao-texto', 'Nota E2E');
  await preencher('anotacao-item', 'Item 1');
  await clicarBotao('Adicionar item');
  await clicarBotao('Salvar anotação');
  checar(
    'anotacao criada e exibida',
    await esperarAvaliacao("document.body.innerText.includes('Nota E2E') && document.body.innerText.includes('Item 1')", 10000),
    await avaliar("document.body.innerText.slice(0, 500)")
  );
  checar(
    'anotacao persistida na API',
    await esperarApi(async () => {
      const resposta = await chamar('GET', `/tarefas/${tarefaId}/anotacoes`);
      return (resposta.dados ?? []).some((anotacao) => anotacao.texto === 'Nota E2E');
    })
  );

  await clicarBotao('Histórico');
  checar(
    'historico mostra criacao e conclusao',
    await esperarAvaliacao(
      "document.body.innerText.includes('Criou a tarefa') && document.body.innerText.includes('Concluiu a tarefa')",
      10000
    ),
    await avaliar("document.body.innerText.slice(0, 800)")
  );

  await avaliar("document.querySelector('button[aria-label=\"Fechar\"]')?.click()");
  checar(
    'modal fecha',
    await esperarAvaliacao("document.getElementById('titulo-modal-tarefa') === null", 8000)
  );

  checar(
    'cartao concluido no quadro com etiqueta e progresso',
    await esperarAvaliacao(
      `(() => {
        const card = document.querySelector('[data-coluna="concluida"] [data-tarefa-id="${tarefaId}"]');
        if (!card) return false;
        const texto = card.innerText;
        return texto.includes('E2E Tarefa Editada') && texto.includes('E2E Modal') && texto.includes('2/2');
      })()`,
      12000
    ),
    await avaliar(`document.querySelector('[data-tarefa-id="${tarefaId}"]')?.innerText`)
  );

  const final = await detalhe();
  checar(
    'API final: tarefa concluida, 2 subtarefas e 1 etiqueta',
    final?.status === 'concluida' &&
      final?.progresso?.subtarefasConcluidas === 2 &&
      final?.progresso?.totalSubtarefas === 2 &&
      final?.etiquetas?.length === 1 &&
      (final?.subtarefas ?? []).length === 2,
    final
  );

  const meFinal = await chamar('GET', '/auth/me');
  checar('XP final positivo', (meFinal.dados?.usuario?.xpTotal ?? 0) > 0, meFinal.dados?.usuario);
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

console.log(falhas === 0 ? 'RESULTADO: MODAL E SUBTAREFAS OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
