const CDP = 'http://127.0.0.1:9223';
const APP = 'http://localhost:5173';

let falhas = 0;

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
    throw new Error(resultado.exceptionDetails.text ?? 'Erro ao avaliar expressão');
  }
  return resultado.result.value;
}

async function esperarAvaliacao(expressao, limite = 10000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limite) {
    if (await avaliar(expressao)) return true;
    await dormir(400);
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
    const definidor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    definidor.call(elemento, ${JSON.stringify(valor)});
    elemento.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
}

await comando('Page.enable');
await comando('Runtime.enable');

await navegar(`${APP}/login`);
checar('pagina de login renderizada', await esperarAvaliacao("document.getElementById('email') !== null && document.getElementById('senha') !== null"));

await preencher('email', 'teste@exemplo.com');
await preencher('senha', 'SenhaErrada');
await avaliar("document.querySelector('form').requestSubmit()");
const erroApareceu = await esperarAvaliacao("document.body.innerText.includes('E-mail ou senha inválidos.')");
checar('login invalido mostra mensagem da API', erroApareceu, await avaliar('document.body.innerText'));
checar('continua na pagina de login apos 401', (await avaliar('location.pathname')) === '/login', await avaliar('location.pathname'));

await preencher('email', 'teste@exemplo.com');
await preencher('senha', 'Senha@123');
await avaliar("document.querySelector('form').requestSubmit()");
checar('login valido redireciona para o quadro', await esperarAvaliacao("location.pathname === '/'", 12000), await avaliar('location.pathname'));
checar('quadro renderiza conteudo protegido', await esperarAvaliacao("document.body.innerText.includes('Seu quadro')", 8000), await avaliar('document.body.innerText'));
const textoQuadro = await avaliar('document.body.innerText');
checar('header mostra o nome do usuario', textoQuadro.includes('Usuário Demo'));
checar('header mostra nivel e XP', textoQuadro.includes('Nível 3') && textoQuadro.includes('530 XP'), textoQuadro);
checar('token salvo no localStorage', (await avaliar("Boolean(localStorage.getItem('token'))")) === true);

await comando('Page.reload');
await dormir(1500);
checar(
  'sessao persiste apos recarregar',
  await esperarAvaliacao("location.pathname === '/' && document.body.innerText.includes('Usuário Demo')", 10000),
  await avaliar('location.pathname')
);

const clicouSair = await avaliar(`(() => {
  const botao = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Sair');
  if (!botao) return false;
  botao.click();
  return true;
})()`);
checar('botao sair encontrado', clicouSair === true);
checar('logout redireciona para login', await esperarAvaliacao("location.pathname === '/login'", 8000), await avaliar('location.pathname'));
checar('token removido no logout', (await avaliar("localStorage.getItem('token') === null")) === true);

await navegar(`${APP}/`);
checar(
  'rota protegida sem token redireciona para login',
  await esperarAvaliacao("location.pathname === '/login' && document.getElementById('email') !== null", 8000),
  await avaliar('location.pathname')
);

await navegar(`${APP}/cadastro`);
checar(
  'pagina de cadastro renderizada',
  await esperarAvaliacao("document.getElementById('nome') !== null && document.getElementById('confirmarSenha') !== null", 8000)
);

await preencher('nome', 'Usuario E2E');
await preencher('email', 'e2e-teste@exemplo.com');
await preencher('senha', 'Senha@123');
await preencher('confirmarSenha', 'Senha@123');
await avaliar("document.querySelector('form').requestSubmit()");
checar(
  'cadastro valido redireciona para o quadro',
  await esperarAvaliacao("location.pathname === '/'", 12000),
  await avaliar('location.pathname')
);
checar(
  'quadro mostra o novo usuario',
  await esperarAvaliacao("document.body.innerText.includes('Olá, Usuario E2E.')", 8000),
  await avaliar('document.body.innerText')
);

ws.close();

console.log(falhas === 0 ? 'RESULTADO: E2E OK' : `RESULTADO: ${falhas} FALHA(S)`);
process.exit(falhas === 0 ? 0 : 1);
