{
// =========================================================
// BOLSO - FINANÇAS PESSOAIS (versão 2)
//
// Tudo fica salvo no localStorage do navegador.
// Valores em centavos (inteiros) para não ter erro de arredondamento.
// =========================================================

const CHAVE = "bolso:v2";
const CHAVE_V1 = "bolso:v1";

const CATEGORIAS = {
    gasto: [
        "Moradia", "Mercado", "Alimentação fora", "Transporte", "Contas da casa",
        "Cartão de crédito", "Saúde", "Educação", "Lazer", "Assinaturas", "Compras", "Outros"
    ],
    receita: ["Salário", "Renda extra", "Outros"]
};

const CORES_ROSCA = ["#c6f135", "#9fc426", "#7a9a1e", "#58701a", "#d9d9cf", "#8d9085"];

const MESES = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
];

const VISTAS = {
    inicio: "Início",
    transacoes: "Transações",
    vencimentos: "Vencimentos",
    calendario: "Calendário",
    relatorios: "Relatórios",
    configuracoes: "Configurações"
};

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatoDia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);


// =========================================================
// DATAS (sempre no fuso do computador)
// =========================================================

const dois = (n) => String(n).padStart(2, "0");

const isoDe = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const hojeISO = () => isoDe(new Date());
const mesDe = (iso) => iso.slice(0, 7);
const mesAtual = () => mesDe(hojeISO());

function paraData(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d);
}

function somarDias(iso, n) {
    const d = paraData(iso);
    d.setDate(d.getDate() + n);
    return isoDe(d);
}

function somarMeses(mes, n) {
    const [ano, m] = mes.split("-").map(Number);
    const total = ano * 12 + (m - 1) + n;
    return `${Math.floor(total / 12)}-${dois((total % 12) + 1)}`;
}

function diferencaMeses(de, ate) {
    const [a1, m1] = de.split("-").map(Number);
    const [a2, m2] = ate.split("-").map(Number);
    return (a2 - a1) * 12 + (m2 - m1);
}

function diasNoMes(mes) {
    const [a, m] = mes.split("-").map(Number);
    return new Date(a, m, 0).getDate();
}

const diasEntre = (de, ate) => Math.round((paraData(ate) - paraData(de)) / 86400000);
const nomeMes = (mes) => MESES[Number(mes.slice(5, 7)) - 1];
const mesCurto = (mes) => `${nomeMes(mes).slice(0, 3)}/${mes.slice(2, 4)}`;
const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);


// =========================================================
// DINHEIRO E TEXTO
// =========================================================

// Aceita "45", "45,90", "1.234,56" e "1234.56". Devolve centavos.
function lerValor(texto) {
    let t = String(texto).trim().replace(/[R$\s]/g, "");
    if (!t) return NaN;

    if (t.includes(",")) {
        t = t.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
        t = t.replace(/\./g, "");
    }

    const n = Number(t);
    return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

const real = (c) => moeda.format((Number(c) || 0) / 100);
const paraCampo = (c) => ((Number(c) || 0) / 100).toFixed(2).replace(".", ",");

// Todo texto digitado passa por aqui antes de virar HTML
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const semAcento = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const icone = (nome) => `<svg class="ic"><use href="#i-${nome}"/></svg>`;


// =========================================================
// CONTAS (fixas e parceladas)
// =========================================================

// Lista as contas que vencem em um mês, já dizendo se foram pagas
function contasDoMes(e, mes) {
    const itens = [];

    for (const conta of e.contas) {
        const n = diferencaMeses(conta.inicio, mes);

        if (n < 0) continue;
        if (conta.tipo === "parcelada" && n >= conta.parcelas) continue;

        const chave = `${conta.id}|${mes}`;
        const idPago = e.pagamentos[chave];
        const pago = idPago ? e.lancamentos.find((l) => l.id === idPago) : null;

        itens.push({
            conta,
            mes,
            chave,
            vencimento: `${mes}-${dois(Math.min(conta.dia, diasNoMes(mes)))}`,
            parcela: conta.tipo === "parcelada" ? n + 1 : null,
            pago: pago || null
        });
    }

    return itens.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

// Pagar uma conta cria um gasto ligado a ela
function pagarConta(e, conta, mes, valor, data) {
    const item = contasDoMes(e, mes).find((i) => i.conta.id === conta.id);
    if (!item || item.pago) return;

    const lancamento = {
        id: novoId(),
        tipo: "gasto",
        valor,
        descricao: item.parcela ? `${conta.nome} (${item.parcela}/${conta.parcelas})` : conta.nome,
        categoria: conta.categoria,
        data,
        contaChave: item.chave
    };

    if (conta.exemplo) lancamento.exemplo = true;

    e.lancamentos.push(lancamento);
    e.pagamentos[item.chave] = lancamento.id;
}

function apagarLancamento(e, id) {
    const l = e.lancamentos.find((x) => x.id === id);
    if (!l) return;
    if (l.contaChave) delete e.pagamentos[l.contaChave];
    e.lancamentos = e.lancamentos.filter((x) => x.id !== id);
}

// Situação de uma conta no dia de hoje
function situacao(item) {
    const diff = diasEntre(hojeISO(), item.vencimento);
    const antecedencia = Number(estado.config.antecedencia) || 0;

    if (item.pago) return { classe: "paga", texto: `Paga em ${diaMes(item.pago.data)}`, selo: "Paga" };
    if (diff < 0) return { classe: "atrasada", texto: diff === -1 ? "Venceu ontem" : `Venceu há ${-diff} dias`, selo: "Atrasada" };
    if (diff === 0) return { classe: "hoje", texto: "Vence hoje", selo: "Vence hoje" };
    if (diff === 1) return { classe: "breve", texto: "Vence amanhã", selo: "Vence amanhã" };
    if (diff <= antecedencia) return { classe: "breve", texto: `Vence em ${diff} dias`, selo: `Em ${diff} dias` };
    return { classe: "pendente", texto: `Vence em ${diff} dias`, selo: "Pendente" };
}

// Link do Google Agenda com a conta repetindo todo mês
function linkAgenda(conta) {
    const hoje = mesAtual();
    let mes = conta.inicio;
    let restantes = null;

    if (diferencaMeses(mes, hoje) > 0) mes = hoje;

    if (conta.tipo === "parcelada") {
        restantes = conta.parcelas - diferencaMeses(conta.inicio, mes);
        if (restantes <= 0) return null;
    }

    // Evento às 9h do dia do vencimento: assim o Google Agenda manda
    // a notificação no celular (eventos de dia inteiro avisam menos)
    const dia = `${mes}-${dois(Math.min(conta.dia, diasNoMes(mes)))}`.replace(/-/g, "");
    const inicio = `${dia}T090000`;
    const fim = `${dia}T093000`;
    const fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";

    let regra = "RRULE:FREQ=MONTHLY";
    if (conta.dia >= 31) regra += ";BYMONTHDAY=-1";
    if (restantes) regra += `;COUNT=${restantes}`;

    const params = new URLSearchParams({
        action: "TEMPLATE",
        text: `Vence: ${conta.nome}`,
        dates: `${inicio}/${fim}`,
        details: `Valor: ${real(conta.valor)}\nLembrete criado no Bolso.`,
        recur: regra,
        ctz: fuso
    });

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
}


// =========================================================
// RESUMO DE UM MÊS
// =========================================================

function resumo(e, mes) {
    const doMes = e.lancamentos.filter((l) => mesDe(l.data) === mes);
    const soma = (lista) => lista.reduce((s, l) => s + (Number(l.valor) || 0), 0);

    const gastos = doMes.filter((l) => l.tipo === "gasto");
    const entrou = soma(doMes.filter((l) => l.tipo === "receita"));
    const saiu = soma(gastos);

    const abertas = contasDoMes(e, mes).filter((i) => !i.pago);
    const aPagar = abertas.reduce((s, i) => s + i.conta.valor, 0);

    const porCategoria = {};
    for (const g of gastos) {
        porCategoria[g.categoria] = (porCategoria[g.categoria] || 0) + (Number(g.valor) || 0);
    }

    return { doMes, entrou, saiu, aPagar, abertas: abertas.length, sobra: entrou - saiu - aPagar, porCategoria };
}


// =========================================================
// DADOS DE EXEMPLO (montados em volta do mês atual)
// =========================================================

function dadosExemplo() {
    const hoje = hojeISO();
    const m = mesAtual();
    const ant = somarMeses(m, -1);
    const diaHoje = Number(hoje.slice(8));

    const dia = (mes, d) => `${mes}-${dois(mes === m ? Math.min(d, diaHoje) : Math.min(d, diasNoMes(mes)))}`;

    const L = (tipo, valor, descricao, categoria, data) =>
        ({ id: novoId(), tipo, valor, descricao, categoria, data, exemplo: true });

    const C = (nome, valor, diaVenc, categoria, tipo, inicio, parcelas) =>
        ({ id: novoId(), nome, valor, dia: diaVenc, categoria, tipo, inicio, parcelas: parcelas || null, exemplo: true });

    const e = {
        versao: 2,
        exemplo: true,
        config: { nome: "", antecedencia: 1, sistema: false },
        dispensados: {},
        vistos: {},
        avisadosSistema: {},
        lancamentos: [
            L("receita", 320000, "Salário", "Salário", dia(m, 5)),
            L("receita", 35000, "Serviço extra", "Renda extra", dia(m, 18)),
            L("gasto", 41235, "Mercado do mês", "Mercado", dia(m, 6)),
            L("gasto", 3890, "Almoço", "Alimentação fora", dia(m, 9)),
            L("gasto", 12000, "Combustível", "Transporte", dia(m, 10)),
            L("gasto", 6400, "Cinema", "Lazer", dia(m, 14)),
            L("gasto", 8760, "Feira e padaria", "Mercado", dia(m, 20)),
            L("gasto", 5240, "Pizza", "Alimentação fora", dia(m, 22)),
            L("gasto", 4680, "Farmácia", "Saúde", dia(m, 24)),

            L("receita", 320000, "Salário", "Salário", dia(ant, 5)),
            L("gasto", 38020, "Mercado do mês", "Mercado", dia(ant, 7)),
            L("gasto", 15000, "Combustível", "Transporte", dia(ant, 12)),
            L("gasto", 21000, "Presente de aniversário", "Compras", dia(ant, 19))
        ],
        contas: [
            C("Aluguel", 95000, 10, "Moradia", "fixa", somarMeses(m, -3)),
            C("Internet", 9990, 15, "Contas da casa", "fixa", somarMeses(m, -3)),
            C("Energia", 14000, Math.max(1, diaHoje - 6), "Contas da casa", "fixa", somarMeses(m, -3)),
            C("Cartão de crédito", 85000, diaHoje, "Cartão de crédito", "fixa", somarMeses(m, -3)),
            C("Streaming", 3990, 8, "Assinaturas", "fixa", somarMeses(m, -3)),
            C("Notebook", 28990, 12, "Compras", "parcelada", somarMeses(m, -3), 10),
            C("Curso de inglês", 12000, 2, "Educação", "parcelada", ant, 6)
        ],
        pagamentos: {}
    };

    // Mês passado: tudo pago no vencimento
    for (const item of contasDoMes(e, ant)) {
        pagarConta(e, item.conta, ant, item.conta.valor, item.vencimento);
    }

    // Mês atual: só energia (atrasada) e cartão (vence hoje) ficam em aberto
    for (const item of contasDoMes(e, m)) {
        if (["Energia", "Cartão de crédito"].includes(item.conta.nome)) continue;
        pagarConta(e, item.conta, m, item.conta.valor, item.vencimento < hoje ? item.vencimento : hoje);
    }

    return e;
}


// =========================================================
// SALVAR E CARREGAR
// =========================================================

let podeSalvar = true;

function valido(e) {
    return Boolean(
        e && Array.isArray(e.lancamentos) && Array.isArray(e.contas) &&
        e.pagamentos && typeof e.pagamentos === "object" &&
        e.lancamentos.every((l) => l && typeof l.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(l.data)) &&
        e.contas.every((c) => c && typeof c.id === "string" && /^\d{4}-\d{2}$/.test(c.inicio))
    );
}

// Completa campos que versões antigas não tinham
function completar(e) {
    e.versao = 2;
    e.config = Object.assign({ nome: "", antecedencia: 1, sistema: false }, e.config || {});
    e.dispensados = e.dispensados && typeof e.dispensados === "object" ? e.dispensados : {};
    e.avisadosSistema = e.avisadosSistema && typeof e.avisadosSistema === "object" ? e.avisadosSistema : {};
    e.vistos = e.vistos && typeof e.vistos === "object" ? e.vistos : {};

    // Avisos dispensados valem só para o dia
    const hoje = hojeISO();
    for (const mapa of [e.dispensados, e.vistos, e.avisadosSistema]) {
        for (const k of Object.keys(mapa)) if (!k.endsWith(`|${hoje}`)) delete mapa[k];
    }

    return e;
}

function lerChave(chave) {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return null;
    const e = JSON.parse(bruto);
    return valido(e) ? e : null;
}

function carregar() {
    try {
        const atual = lerChave(CHAVE);
        if (atual) return completar(atual);

        // Traz dados da versão 1, se a pessoa já tinha lançado algo dela
        const antigo = lerChave(CHAVE_V1);
        if (antigo && [...antigo.lancamentos, ...antigo.contas].some((x) => !x.exemplo)) {
            return completar(antigo);
        }
    } catch (erro) {
        podeSalvar = false;
    }

    return dadosExemplo();
}

function salvar() {
    if (!podeSalvar) return;

    try {
        localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch (erro) {
        podeSalvar = false;
        $("#backup-texto").textContent =
            "Este navegador não deixou salvar os dados. Use o backup para não perder o que lançou.";
    }
}


// =========================================================
// ESTADO DA TELA
// =========================================================

let estado = carregar();
let mesVisto = mesAtual();
let diaEscolhido = hojeISO();
let ultimoDia = hojeISO();

let editandoLancamento = null;
let editandoConta = null;
let pagando = null;

let acaoDesfazer = null;
let timerToast = null;


// Toda mudança passa por aqui: guarda como estava, aplica, salva e redesenha
function mudar(acao, mensagem) {
    const antes = JSON.stringify(estado);

    acao();
    salvar();
    renderizar();

    if (mensagem) {
        mostrarToast(mensagem, () => {
            estado = JSON.parse(antes);
            salvar();
            renderizar();
        });
    }
}

function mostrarToast(texto, desfazer) {
    acaoDesfazer = desfazer || null;

    $("#toast-texto").textContent = texto;
    $("#toast-desfazer").hidden = !desfazer;
    $("#toast").hidden = false;

    clearTimeout(timerToast);
    timerToast = setTimeout(() => { $("#toast").hidden = true; }, 6000);
}

const vistaAtual = () => (VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : "inicio");


// =========================================================
// DESENHAR A TELA
// =========================================================

function renderizar() {
    const vista = vistaAtual();
    const r = resumo(estado, mesVisto);
    const mes = nomeMes(mesVisto);
    const nome = estado.config.nome.trim();

    // Menus
    $$("[data-vista]").forEach((a) => a.classList.toggle("ativo", a.dataset.vista === vista));
    for (const v of Object.keys(VISTAS)) $(`#vista-${v}`).hidden = v !== vista;

    // Cabeçalho
    const titulos = {
        inicio: [nome ? `Olá, ${nome}!` : "Olá!", `Seu painel de ${mes}`],
        transacoes: ["Transações", `Tudo o que entrou e saiu em ${mes}`],
        vencimentos: ["Vencimentos", `Contas fixas e parcelas de ${mes}`],
        calendario: ["Calendário", `Vencimentos e gastos de ${mes}, dia a dia`],
        relatorios: ["Relatórios", `Os 6 meses até ${mes}`],
        configuracoes: ["Configurações", "Seu nome, avisos e backup"]
    };

    $("#titulo").textContent = titulos[vista][0];
    $("#subtitulo").textContent = titulos[vista][1];
    $("#mes-titulo").textContent = `${maiuscula(mes)}, ${mesVisto.slice(0, 4)}`;
    $("#seletor-mes").hidden = vista === "configuracoes";
    $("#aviso-exemplo").hidden = !estado.exemplo;

    $("#perfil-nome").textContent = nome || "Seu nome";
    $("#avatar").textContent = nome ? nome.charAt(0).toUpperCase() : "?";

    desenharInicio(r);
    desenharTransacoes(r.doMes);
    desenharVencimentos();
    desenharCalendario();
    desenharRelatorios();
    desenharConfiguracoes();
    desenharAvisos();
}


// ---------- Itens de lista reaproveitados ----------

function itemLancamento(l, comAcoes) {
    const sinal = l.tipo === "receita" ? "+ " : "− ";
    const meta = l.contaChave ? `${l.categoria} · conta paga` : l.categoria;

    return `
        <li class="item">
            <div class="item-texto">
                <span class="item-desc">${esc(l.descricao)}</span>
                <span class="item-meta">${esc(meta)}</span>
            </div>
            <span class="item-valor ${l.tipo === "receita" ? "receita" : ""}">${sinal}${real(l.valor)}</span>
            ${comAcoes ? `
            <div class="item-acoes">
                <button type="button" class="mini" data-editar="${esc(l.id)}">Editar</button>
                <button type="button" class="mini" data-apagar="${esc(l.id)}">Apagar</button>
            </div>` : "<span></span>"}
        </li>`;
}

function itemVencimento(i) {
    const s = situacao(i);
    const link = linkAgenda(i.conta);
    const parcela = i.parcela ? ` · parcela ${i.parcela}/${i.conta.parcelas}` : "";
    const valor = i.pago ? i.pago.valor : i.conta.valor;

    const acao = i.pago
        ? `<button type="button" class="mini" data-despagar="${esc(i.chave)}">Desfazer pagamento</button>`
        : `<button type="button" class="btn-contorno pequeno" data-pagar="${esc(i.conta.id)}" data-mes="${esc(i.mes)}">Pagar</button>`;

    const agenda = link
        ? `<a class="btn-agenda" href="${esc(link)}" target="_blank" rel="noopener" title="Adicionar ao Google Agenda" aria-label="Adicionar ${esc(i.conta.nome)} ao Google Agenda">${icone("agenda")}</a>`
        : "";

    return `
        <li class="item venc">
            <div class="item-texto">
                <span class="item-desc">${esc(i.conta.nome)}</span>
                <span class="item-meta">Vencimento: ${diaMes(i.vencimento)} · ${real(valor)}${esc(parcela)}</span>
            </div>
            <span class="selo ${s.classe}">${s.classe === "paga" ? icone("check") : ""}${esc(s.selo)}</span>
            <div class="item-acoes">${acao}${agenda}</div>
        </li>`;
}


// ---------- Início ----------

function desenharInicio(r) {
    $(".cartao.destaque").classList.toggle("negativo", r.sobra < 0);
    $("#c-sobra").textContent = real(r.sobra);
    $("#c-entradas").textContent = real(r.entrou);
    $("#c-saidas").textContent = real(r.saiu);
    $("#c-apagar").textContent = real(r.aPagar);

    $("#c-sobra-nota").textContent =
        r.sobra < 0 && r.entrou === 0 ? "Ainda não entrou dinheiro neste mês." :
        r.sobra < 0 ? "As saídas e as contas passam do que entrou." :
        r.aPagar > 0 ? "Já descontando as contas em aberto." :
        "Entradas menos saídas do mês.";

    $("#c-apagar-nota").textContent =
        r.abertas === 0 ? "Nenhuma conta em aberto" :
        r.abertas === 1 ? "1 conta em aberto" : `${r.abertas} contas em aberto`;

    desenharFaisca(r.doMes);
    desenharRosca(r);

    // Próximos vencimentos: primeiro o que está em aberto
    const itens = contasDoMes(estado, mesVisto);
    const abertas = itens.filter((i) => !i.pago);

    $("#proximos").innerHTML = abertas.length
        ? abertas.slice(0, 5).map(itemVencimento).join("")
        : `<li class="vazio">${itens.length ? `Todas as contas de ${nomeMes(mesVisto)} estão pagas.` : `Nenhuma conta vence em ${nomeMes(mesVisto)}.`}</li>`;

    const ultimos = [...r.doMes].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5);

    $("#ultimos").innerHTML = ultimos.length
        ? ultimos.map((l) => itemLancamento(l, false)).join("")
        : `<li class="vazio">Nenhum lançamento em ${nomeMes(mesVisto)}.</li>`;
}

// Linha do saldo acumulado dia a dia
function desenharFaisca(doMes) {
    const hoje = hojeISO();
    const ultimo = mesVisto === mesDe(hoje) ? Number(hoje.slice(8)) : diasNoMes(mesVisto);
    const pontos = [];
    let acumulado = 0;

    for (let d = 1; d <= Math.max(ultimo, 2); d++) {
        const data = `${mesVisto}-${dois(d)}`;
        for (const l of doMes) {
            if (l.data === data) acumulado += l.tipo === "receita" ? l.valor : -l.valor;
        }
        pontos.push(acumulado);
    }

    const min = Math.min(0, ...pontos);
    const max = Math.max(0, ...pontos);
    const faixa = max - min || 1;

    const xy = pontos.map((v, i) => [
        ((i / (pontos.length - 1)) * 120).toFixed(1),
        (40 - ((v - min) / faixa) * 34).toFixed(1)
    ]);

    const linha = xy.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

    $("#faisca").innerHTML = `
        <defs>
            <linearGradient id="g-faisca" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#c6f135" stop-opacity="0.35"/>
                <stop offset="1" stop-color="#c6f135" stop-opacity="0"/>
            </linearGradient>
        </defs>
        <path d="${linha} L120 44 L0 44 Z" fill="url(#g-faisca)"/>
        <path d="${linha}" fill="none" stroke="#c6f135" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
              vector-effect="non-scaling-stroke" style="filter: drop-shadow(0 0 5px rgba(198,241,53,.55))"/>`;
}

function desenharRosca(r) {
    let linhas = Object.entries(r.porCategoria).sort((a, b) => b[1] - a[1]);

    // No máximo 6 fatias: o resto vira "Outras"
    if (linhas.length > 6) {
        const resto = linhas.slice(5).reduce((s, [, v]) => s + v, 0);
        linhas = [...linhas.slice(0, 5), ["Outras categorias", resto]];
    }

    $("#rosca-total").textContent = real(r.saiu);
    $("#rosca-sub").textContent = `Gastos de ${nomeMes(mesVisto)}`;

    let acumulado = 0;
    let fatias = `<circle cx="100" cy="100" r="78" stroke="#1e1f1a" stroke-width="26" pathLength="100"/>`;

    linhas.forEach(([, valor], i) => {
        const pct = (valor / r.saiu) * 100;
        const desenho = Math.max(pct - (linhas.length > 1 ? 0.8 : 0), 0.2);
        fatias += `<circle cx="100" cy="100" r="78" stroke="${CORES_ROSCA[i]}" stroke-width="26" pathLength="100"
                    stroke-dasharray="${desenho.toFixed(2)} ${(100 - desenho).toFixed(2)}" stroke-dashoffset="${(-acumulado).toFixed(2)}"/>`;
        acumulado += pct;
    });

    $("#rosca").innerHTML = fatias;

    $("#legenda").innerHTML = linhas.length
        ? linhas.map(([categoria, valor], i) => `
            <li>
                <i style="background:${CORES_ROSCA[i]}"></i>
                <span class="leg-nome">${esc(categoria)}</span>
                <span class="leg-valor">${real(valor)}</span>
                <small>${Math.round((valor / r.saiu) * 100)}% dos gastos</small>
            </li>`).join("")
        : `<li class="vazio">Nenhum gasto em ${nomeMes(mesVisto)}.</li>`;
}


// ---------- Transações ----------

function desenharTransacoes(doMes) {
    const busca = semAcento($("#busca").value.trim());
    const tipo = document.querySelector('input[name="filtro-tipo"]:checked').value;

    const lista = doMes
        .filter((l) => tipo === "todos" || l.tipo === tipo)
        .filter((l) => !busca || semAcento(`${l.descricao} ${l.categoria}`).includes(busca))
        .sort((a, b) => b.data.localeCompare(a.data));

    if (!lista.length) {
        $("#lista-transacoes").innerHTML = `<li class="vazio">${
            busca || tipo !== "todos" ? "Nada encontrado com esses filtros." : `Nenhum lançamento em ${nomeMes(mesVisto)}.`
        }</li>`;
        return;
    }

    const hoje = hojeISO();
    let html = "";
    let diaAtual = "";

    for (const l of lista) {
        if (l.data !== diaAtual) {
            diaAtual = l.data;
            const diff = diasEntre(l.data, hoje);
            const titulo = diff === 0 ? "Hoje" : diff === 1 ? "Ontem" : maiuscula(formatoDia.format(paraData(l.data)));
            html += `<li class="dia">${esc(titulo)}</li>`;
        }
        html += itemLancamento(l, true);
    }

    $("#lista-transacoes").innerHTML = html;
}


// ---------- Vencimentos ----------

function desenharVencimentos() {
    const itens = contasDoMes(estado, mesVisto);

    $("#agenda-titulo").textContent = `Contas de ${nomeMes(mesVisto)}`;

    $("#agenda").innerHTML = itens.length
        ? itens.map(itemVencimento).join("")
        : `<li class="vazio">Nenhuma conta vence em ${nomeMes(mesVisto)}.</li>`;

    if (!estado.contas.length) {
        $("#cadastro-contas").innerHTML = `<li class="vazio">Nenhuma conta cadastrada. Use o botão "Nova conta".</li>`;
        return;
    }

    $("#cadastro-contas").innerHTML = estado.contas.map((c) => {
        const detalhe = c.tipo === "parcelada"
            ? `${c.parcelas}x, dia ${c.dia} · de ${mesCurto(c.inicio)} a ${mesCurto(somarMeses(c.inicio, c.parcelas - 1))}`
            : `Todo mês, dia ${c.dia} · desde ${mesCurto(c.inicio)}`;
        const link = linkAgenda(c);

        return `
            <li class="item">
                <div class="item-texto">
                    <span class="item-desc">${esc(c.nome)}</span>
                    <span class="item-meta">${esc(c.categoria)} · ${esc(detalhe)}</span>
                </div>
                <span class="item-valor">${real(c.valor)}</span>
                <div class="item-acoes">
                    <button type="button" class="mini" data-editar-conta="${esc(c.id)}">Editar</button>
                    <button type="button" class="mini" data-remover-conta="${esc(c.id)}">Remover</button>
                    ${link ? `<a class="btn-contorno pequeno" href="${esc(link)}" target="_blank" rel="noopener" aria-label="Adicionar ${esc(c.nome)} ao Google Agenda">${icone("agenda")}Google Agenda</a>` : ""}
                </div>
            </li>`;
    }).join("");
}


// ---------- Calendário ----------

function desenharCalendario() {
    if (mesDe(diaEscolhido) !== mesVisto) {
        diaEscolhido = mesVisto === mesAtual() ? hojeISO() : `${mesVisto}-01`;
    }

    const hoje = hojeISO();
    const [a, m] = mesVisto.split("-").map(Number);
    const primeiroDiaSemana = new Date(a, m - 1, 1).getDay();
    const contas = contasDoMes(estado, mesVisto);
    const gastos = estado.lancamentos.filter((l) => l.tipo === "gasto" && mesDe(l.data) === mesVisto);

    let html = "";

    for (let i = 0; i < primeiroDiaSemana; i++) html += `<span class="cal-dia fora" aria-hidden="true"></span>`;

    for (let d = 1; d <= diasNoMes(mesVisto); d++) {
        const data = `${mesVisto}-${dois(d)}`;
        const doDia = contas.filter((c) => c.vencimento === data);
        const gastoDia = gastos.filter((g) => g.data === data).reduce((s, g) => s + g.valor, 0);

        const fichas = doDia.slice(0, 2).map((c) =>
            `<span class="cal-conta ${situacao(c).classe}">${esc(c.conta.nome)}</span>`).join("");
        const mais = doDia.length > 2 ? `<span class="cal-conta pendente">+${doDia.length - 2}</span>` : "";
        const pontos = doDia.map((c) => `<i class="ponto ${situacao(c).classe}"></i>`).join("");

        const classes = ["cal-dia", data === hoje ? "hoje-cal" : "", data === diaEscolhido ? "escolhido" : ""].join(" ");
        const rotulo = `${d} de ${nomeMes(mesVisto)}: ${doDia.length} conta(s), ${real(gastoDia)} em gastos`;

        html += `
            <button type="button" class="${classes}" data-dia="${data}" aria-label="${esc(rotulo)}" aria-pressed="${data === diaEscolhido}">
                <span class="cal-num">${d}</span>
                ${fichas}${mais}
                <span class="cal-pontos">${pontos}</span>
                ${gastoDia ? `<span class="cal-gasto">− ${real(gastoDia)}</span>` : ""}
            </button>`;
    }

    $("#cal-grade").innerHTML = html;

    // Detalhe do dia escolhido
    const contasDia = contas.filter((c) => c.vencimento === diaEscolhido);
    const jaMostrados = new Set(contasDia.filter((c) => c.pago).map((c) => c.pago.id));
    const lancDia = estado.lancamentos.filter((l) => l.data === diaEscolhido && !jaMostrados.has(l.id));

    $("#dia-titulo").textContent = maiuscula(formatoDia.format(paraData(diaEscolhido)));
    $("#dia-lista").innerHTML = contasDia.length || lancDia.length
        ? contasDia.map(itemVencimento).join("") + lancDia.map((l) => itemLancamento(l, true)).join("")
        : `<li class="vazio">Nada neste dia.</li>`;
}


// ---------- Relatórios ----------

function desenharRelatorios() {
    const meses = Array.from({ length: 6 }, (_, i) => somarMeses(mesVisto, i - 5));
    const dados = meses.map((mes) => ({ mes, ...resumo(estado, mes) }));
    const maior = Math.max(1, ...dados.map((d) => Math.max(d.entrou, d.saiu)));

    $("#rel-sub").textContent = `De ${nomeMes(meses[0])} a ${nomeMes(mesVisto)}`;

    $("#rel-grafico").innerHTML = dados.map((d) => `
        <div class="col-mes ${d.mes === mesVisto ? "atual" : ""}" title="${esc(`${maiuscula(nomeMes(d.mes))}: entrou ${real(d.entrou)}, saiu ${real(d.saiu)}`)}">
            <div class="col-barra entrada" style="height:${((d.entrou / maior) * 100).toFixed(1)}%"></div>
            <div class="col-barra" style="height:${((d.saiu / maior) * 100).toFixed(1)}%"></div>
            <span class="col-rotulo">${nomeMes(d.mes).slice(0, 3)}</span>
        </div>`).join("");

    $("#rel-tabela").innerHTML = `
        <thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Resultado</th></tr></thead>
        <tbody>${[...dados].reverse().map((d) => {
            const res = d.entrou - d.saiu;
            return `<tr><td>${maiuscula(nomeMes(d.mes))}/${d.mes.slice(0, 4)}</td><td>${real(d.entrou)}</td><td>${real(d.saiu)}</td><td class="${res < 0 ? "neg" : ""}">${real(res)}</td></tr>`;
        }).join("")}</tbody>`;

    const comDados = dados.filter((d) => d.entrou || d.saiu);
    $("#rel-media").textContent = comDados.length
        ? `Média de saídas: ${real(comDados.reduce((s, d) => s + d.saiu, 0) / comDados.length)} por mês (${comDados.length} ${comDados.length === 1 ? "mês" : "meses"} com lançamentos).`
        : "Ainda não há lançamentos nesses meses.";
}


// ---------- Configurações ----------

function desenharConfiguracoes() {
    if (document.activeElement !== $("#cfg-nome")) $("#cfg-nome").value = estado.config.nome;
    $("#cfg-antecedencia").value = String(estado.config.antecedencia);

    const temNotificacao = "Notification" in window;
    let status = "";

    if (!temNotificacao) status = "Este navegador não tem notificações do sistema.";
    else if (Notification.permission === "granted" && estado.config.sistema) status = "Notificações do navegador ativadas.";
    else if (Notification.permission === "denied") status = "O navegador bloqueou as notificações para esta página.";

    $("#cfg-sistema-status").textContent = status;
    $("#cfg-sistema").hidden = !temNotificacao || (Notification.permission === "granted" && estado.config.sistema);
}


// =========================================================
// AVISOS DE VENCIMENTO
// =========================================================

// Contas em aberto que venceram ou vão vencer dentro da antecedência escolhida
function avisosAtivos() {
    const hoje = hojeISO();
    const limite = somarDias(hoje, Number(estado.config.antecedencia) || 0);
    const m = mesDe(hoje);
    const lista = [];

    for (const mes of [somarMeses(m, -1), m, somarMeses(m, 1)]) {
        for (const i of contasDoMes(estado, mes)) {
            if (!i.pago && i.vencimento <= limite) lista.push(i);
        }
    }

    return lista.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

function textoAviso(i) {
    const s = situacao(i);
    const nome = i.conta.nome;

    const titulo =
        s.classe === "hoje" ? `Aviso: ${nome} vence hoje` :
        s.classe === "atrasada" ? `${nome} está atrasada` :
        `${nome} ${s.texto.toLowerCase()}`;

    const corpo = s.classe === "atrasada"
        ? `${s.texto} · ${real(i.conta.valor)}`
        : `${real(i.conta.valor)} · vencimento ${diaMes(i.vencimento)}`;

    return { titulo, corpo, classe: s.classe };
}

function desenharAvisos() {
    const hoje = hojeISO();
    const ativos = avisosAtivos();
    const naoVistos = ativos.filter((i) => !estado.vistos[`${i.chave}|${hoje}`]);
    const novos = naoVistos.filter((i) => !estado.dispensados[`${i.chave}|${hoje}`]);

    // Sino: o número conta só os avisos que a pessoa ainda não viu hoje
    $("#sino-contador").hidden = !naoVistos.length;
    $("#sino-contador").textContent = String(naoVistos.length);

    $("#lista-sino").innerHTML = ativos.length
        ? ativos.map((i) => {
            const t = textoAviso(i);
            return `
                <li>
                    <strong>${esc(t.titulo)}</strong>
                    <div class="item-meta">${esc(t.corpo)}</div>
                    <div class="acoes"><button type="button" class="btn-contorno pequeno" data-pagar="${esc(i.conta.id)}" data-mes="${esc(i.mes)}">Marcar como paga</button></div>
                </li>`;
        }).join("")
        : `<li class="vazio">Nenhuma conta vencendo. Tudo em dia!</li>`;

    // Avisos no canto: só acrescenta os novos e tira os que sumiram (sem repetir a animação)
    const caixa = $("#notificacoes");
    const limite = window.matchMedia("(max-width: 600px)").matches ? 1 : 3;
    const visiveis = novos.slice(0, limite);
    const chaves = new Set(visiveis.map((i) => i.chave));

    caixa.querySelectorAll(".notificacao").forEach((n) => {
        if (!chaves.has(n.dataset.chave)) n.remove();
    });

    for (const i of visiveis) {
        if (caixa.querySelector(`.notificacao[data-chave="${CSS.escape(i.chave)}"]`)) continue;

        const t = textoAviso(i);
        const div = document.createElement("div");
        div.className = `notificacao ${t.classe}`;
        div.dataset.chave = i.chave;
        div.setAttribute("role", "alert");
        div.innerHTML = `
            <span class="sino-icone">${icone("sino")}</span>
            <div>
                <strong>${esc(t.titulo)}</strong>
                <p>${esc(t.corpo)}</p>
            </div>
            <button type="button" class="icone-btn fechar" data-dispensar="${esc(i.chave)}" aria-label="Dispensar aviso">${icone("x")}</button>
            <div class="acoes">
                <button type="button" class="btn-lima pequeno" data-pagar="${esc(i.conta.id)}" data-mes="${esc(i.mes)}">Marcar como paga</button>
                <button type="button" class="btn-link" data-dispensar="${esc(i.chave)}">Lembrar amanhã</button>
            </div>`;
        caixa.appendChild(div);
    }

    const extra = caixa.querySelector(".mais-avisos");
    if (extra) extra.remove();

    if (novos.length > limite) {
        const p = document.createElement("button");
        p.type = "button";
        p.className = "btn-contorno pequeno mais-avisos";
        p.textContent = novos.length - limite === 1 ? "Mais 1 aviso no sino" : `Mais ${novos.length - limite} avisos no sino`;
        p.dataset.abrirSino = "1";
        caixa.appendChild(p);
    }

    notificarSistema(novos);
}

// Notificação do próprio sistema (só quando o navegador permite)
function notificarSistema(novos) {
    if (!estado.config.sistema || !("Notification" in window) || Notification.permission !== "granted") return;

    const hoje = hojeISO();
    let mudou = false;

    for (const i of novos) {
        const chave = `${i.chave}|${hoje}`;
        if (estado.avisadosSistema[chave]) continue;

        const t = textoAviso(i);
        try {
            new Notification(t.titulo, { body: t.corpo, tag: chave });
        } catch (erro) {
            return;
        }
        estado.avisadosSistema[chave] = true;
        mudou = true;
    }

    if (mudou) salvar();
}


// =========================================================
// JANELAS (lançamento, conta e pagamento)
// =========================================================

function preencherCategorias(select, tipo, selecionada) {
    select.innerHTML = CATEGORIAS[tipo]
        .map((c) => `<option ${c === selecionada ? "selected" : ""}>${esc(c)}</option>`)
        .join("");
}

const tipoEscolhido = () => document.querySelector('input[name="tipo"]:checked').value;
const dataPadrao = () => (mesVisto === mesAtual() ? hojeISO() : `${mesVisto}-01`);

function abrirLancamento(id) {
    const l = id ? estado.lancamentos.find((x) => x.id === id) : null;
    editandoLancamento = l ? l.id : null;

    const tipo = l ? l.tipo : "gasto";
    document.querySelector(`input[name="tipo"][value="${tipo}"]`).checked = true;
    preencherCategorias($("#l-categoria"), tipo, l ? l.categoria : undefined);

    $("#l-valor").value = l ? paraCampo(l.valor) : "";
    $("#l-data").value = l ? l.data : dataPadrao();
    $("#l-descricao").value = l ? l.descricao : "";
    $("#l-erro").textContent = "";
    $("#ml-titulo").textContent = l ? "Editar lançamento" : "Novo lançamento";
    $("#l-salvar").textContent = l ? "Salvar alterações" : "Adicionar";

    $("#modal-lancamento").showModal();
    $("#l-valor").focus();
}

function abrirConta(id) {
    const c = id ? estado.contas.find((x) => x.id === id) : null;
    editandoConta = c ? c.id : null;

    preencherCategorias($("#c-categoria"), "gasto", c ? c.categoria : undefined);
    $("#c-nome").value = c ? c.nome : "";
    $("#c-valor").value = c ? paraCampo(c.valor) : "";
    $("#c-dia").value = c ? c.dia : 10;
    $("#c-tipo").value = c ? c.tipo : "fixa";
    $("#c-parcelas").value = c && c.parcelas ? c.parcelas : 10;
    $("#c-inicio").value = c ? c.inicio : mesVisto;
    $("#campo-parcelas").hidden = $("#c-tipo").value !== "parcelada";
    $("#c-erro").textContent = "";
    $("#mc-titulo").textContent = c ? "Editar conta" : "Nova conta";
    $("#c-salvar").textContent = c ? "Salvar alterações" : "Adicionar conta";

    $("#modal-conta").showModal();
    $("#c-nome").focus();
}

function abrirPagar(contaId, mes) {
    const item = contasDoMes(estado, mes).find((i) => i.conta.id === contaId);
    if (!item || item.pago) return;

    pagando = { contaId, mes };
    const parcela = item.parcela ? `Parcela ${item.parcela} de ${item.conta.parcelas}. ` : "";

    $("#mp-titulo").textContent = `Pagar ${item.conta.nome}`;
    $("#mp-texto").textContent =
        `${parcela}Vencimento em ${diaMes(item.vencimento)}. Confira o valor: contas como cartão e energia mudam todo mês.`;
    $("#p-valor").value = paraCampo(item.conta.valor);
    $("#p-data").value = hojeISO();
    $("#p-erro").textContent = "";

    $("#painel-sino").hidden = true;
    $("#modal-pagar").showModal();
    $("#p-valor").focus();
}

$("#form-lancamento").addEventListener("submit", (ev) => {
    ev.preventDefault();

    const valor = lerValor($("#l-valor").value);
    const data = $("#l-data").value;
    const tipo = tipoEscolhido();
    const categoria = $("#l-categoria").value;
    const descricao = $("#l-descricao").value.trim() || categoria;

    if (!(valor > 0)) {
        $("#l-erro").textContent = "Digite um valor maior que zero, por exemplo 45,90.";
        $("#l-valor").focus();
        return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        $("#l-erro").textContent = "Escolha a data do lançamento.";
        $("#l-data").focus();
        return;
    }

    const id = editandoLancamento;
    const outroMes = mesDe(data) !== mesVisto ? ` em ${nomeMes(mesDe(data))}` : "";

    $("#modal-lancamento").close();

    if (id) {
        mudar(() => {
            const l = estado.lancamentos.find((x) => x.id === id);
            if (l) Object.assign(l, { valor, data, tipo, categoria, descricao });
        }, "Lançamento atualizado");
    } else {
        mudar(() => {
            estado.lancamentos.push({ id: novoId(), tipo, valor, descricao, categoria, data });
        }, `${tipo === "gasto" ? "Gasto" : "Receita"} de ${real(valor)} ${tipo === "gasto" ? "adicionado" : "adicionada"}${outroMes}`);
    }
});

$("#form-conta").addEventListener("submit", (ev) => {
    ev.preventDefault();

    const nome = $("#c-nome").value.trim();
    const valor = lerValor($("#c-valor").value);
    const dia = Number($("#c-dia").value);
    const tipo = $("#c-tipo").value;
    const parcelas = Number($("#c-parcelas").value);
    const inicio = $("#c-inicio").value;
    const erro = $("#c-erro");

    if (!nome) { erro.textContent = "Dê um nome para a conta."; return; }
    if (!(valor > 0)) { erro.textContent = "Digite o valor da conta (ou da parcela)."; return; }
    if (!(dia >= 1 && dia <= 31)) { erro.textContent = "O dia de vencimento vai de 1 a 31."; return; }
    if (tipo === "parcelada" && !(parcelas >= 2 && parcelas <= 72)) { erro.textContent = "O número de parcelas vai de 2 a 72."; return; }
    if (!/^\d{4}-\d{2}$/.test(inicio)) { erro.textContent = "Escolha o primeiro mês."; return; }

    const dados = {
        nome,
        valor,
        dia: Math.floor(dia),
        categoria: $("#c-categoria").value,
        tipo,
        inicio,
        parcelas: tipo === "parcelada" ? Math.floor(parcelas) : null
    };

    const id = editandoConta;
    $("#modal-conta").close();

    if (id) {
        mudar(() => {
            const c = estado.contas.find((x) => x.id === id);
            if (c) Object.assign(c, dados);
        }, `${nome} atualizada`);
    } else {
        mudar(() => estado.contas.push({ id: novoId(), ...dados }), `${nome} adicionada às contas`);
    }
});

$("#form-pagar").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!pagando) return;

    const valor = lerValor($("#p-valor").value);
    const data = $("#p-data").value;

    if (!(valor > 0)) { $("#p-erro").textContent = "Digite o valor que você pagou."; return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { $("#p-erro").textContent = "Escolha a data do pagamento."; return; }

    const { contaId, mes } = pagando;
    const conta = estado.contas.find((c) => c.id === contaId);
    pagando = null;
    $("#modal-pagar").close();

    if (conta) mudar(() => pagarConta(estado, conta, mes, valor, data), `${conta.nome} marcada como paga`);
});

document.querySelectorAll('input[name="tipo"]').forEach((radio) => {
    radio.addEventListener("change", () => preencherCategorias($("#l-categoria"), tipoEscolhido()));
});

$("#c-tipo").addEventListener("change", () => {
    $("#campo-parcelas").hidden = $("#c-tipo").value !== "parcelada";
});

// Fechar janelas: botão, Cancelar ou clique fora
$$("dialog").forEach((d) => {
    d.addEventListener("click", (ev) => {
        if (ev.target === d || ev.target.closest("[data-fechar]")) d.close();
    });
});


// =========================================================
// CLIQUES EM TODA A PÁGINA
// =========================================================

document.addEventListener("click", (ev) => {
    const alvo = (s) => ev.target.closest(s);
    let el;

    if ((el = alvo("[data-novo]"))) {
        if (el.dataset.novo === "conta") abrirConta();
        else abrirLancamento();
        return;
    }

    if ((el = alvo("[data-pagar]"))) { abrirPagar(el.dataset.pagar, el.dataset.mes || mesVisto); return; }

    if ((el = alvo("[data-despagar]"))) {
        const id = estado.pagamentos[el.dataset.despagar];
        mudar(() => apagarLancamento(estado, id), "Pagamento desfeito");
        return;
    }

    if ((el = alvo("[data-editar]"))) { abrirLancamento(el.dataset.editar); return; }

    if ((el = alvo("[data-apagar]"))) {
        const id = el.dataset.apagar;
        mudar(() => apagarLancamento(estado, id), "Lançamento apagado");
        return;
    }

    if ((el = alvo("[data-editar-conta]"))) { abrirConta(el.dataset.editarConta); return; }

    if ((el = alvo("[data-remover-conta]"))) {
        const id = el.dataset.removerConta;
        const conta = estado.contas.find((c) => c.id === id);

        // Os pagamentos já feitos continuam como gastos
        mudar(() => {
            estado.contas = estado.contas.filter((c) => c.id !== id);
            for (const chave of Object.keys(estado.pagamentos)) {
                if (chave.startsWith(`${id}|`)) delete estado.pagamentos[chave];
            }
            for (const l of estado.lancamentos) {
                if (l.contaChave && l.contaChave.startsWith(`${id}|`)) delete l.contaChave;
            }
        }, `${conta ? conta.nome : "Conta"} removida`);
        return;
    }

    if ((el = alvo("[data-dispensar]"))) {
        estado.dispensados[`${el.dataset.dispensar}|${hojeISO()}`] = true;
        salvar();
        desenharAvisos();
        return;
    }

    if ((el = alvo("[data-dia]"))) {
        diaEscolhido = el.dataset.dia;
        desenharCalendario();
        return;
    }

    if (alvo("[data-abrir-sino]")) { alternarSino(true); return; }

    if (!alvo(".sino-area")) $("#painel-sino").hidden = true;
});

function alternarSino(abrir) {
    const painel = $("#painel-sino");
    painel.hidden = abrir === undefined ? !painel.hidden : !abrir;
    $("#btn-sino").setAttribute("aria-expanded", String(!painel.hidden));

    if (!painel.hidden) marcarAvisosVistos();
}

// Ao abrir o sino, os avisos de hoje contam como vistos.
// Se a conta continuar em aberto, o aviso volta amanhã.
function marcarAvisosVistos() {
    const hoje = hojeISO();
    let mudou = false;

    for (const i of avisosAtivos()) {
        const chave = `${i.chave}|${hoje}`;
        if (!estado.vistos[chave]) {
            estado.vistos[chave] = true;
            mudou = true;
        }
    }

    if (mudou) {
        salvar();
        desenharAvisos();
    }
}

$("#btn-sino").addEventListener("click", (ev) => {
    ev.stopPropagation();
    alternarSino();
});

document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") alternarSino(false);
});


// =========================================================
// MÊS, FILTROS, CONFIGURAÇÕES E BACKUP
// =========================================================

function irParaMes(n) {
    mesVisto = somarMeses(mesVisto, n);
    renderizar();
}

$("#mes-anterior").addEventListener("click", () => irParaMes(-1));
$("#mes-proximo").addEventListener("click", () => irParaMes(1));

window.addEventListener("hashchange", () => {
    renderizar();
    window.scrollTo(0, 0);
});

$("#busca").addEventListener("input", () => desenharTransacoes(resumo(estado, mesVisto).doMes));
$$('input[name="filtro-tipo"]').forEach((r) => r.addEventListener("change", () => desenharTransacoes(resumo(estado, mesVisto).doMes)));

let timerNome = null;
$("#cfg-nome").addEventListener("input", () => {
    clearTimeout(timerNome);
    timerNome = setTimeout(() => {
        estado.config.nome = $("#cfg-nome").value.trim().slice(0, 30);
        salvar();
        renderizar();
    }, 300);
});

$("#cfg-antecedencia").addEventListener("change", () => {
    estado.config.antecedencia = Number($("#cfg-antecedencia").value);
    salvar();
    renderizar();
});

$("#cfg-sistema").addEventListener("click", async () => {
    try {
        const resposta = await Notification.requestPermission();
        if (resposta === "granted") {
            estado.config.sistema = true;
            salvar();
            mostrarToast("Notificações do navegador ativadas");
        } else {
            $("#cfg-sistema-status").textContent =
                "O navegador não deixou. Os avisos continuam aparecendo no canto da tela.";
            return;
        }
    } catch (erro) {
        $("#cfg-sistema-status").textContent =
            "Aqui não deu para ativar. Quando o Bolso estiver no seu próprio site (como o GitHub Pages), vai funcionar.";
        return;
    }
    renderizar();
});

$("#limpar-exemplo").addEventListener("click", () => {
    mudar(() => {
        const idsExemplo = new Set(estado.lancamentos.filter((l) => l.exemplo).map((l) => l.id));
        estado.lancamentos = estado.lancamentos.filter((l) => !l.exemplo);
        estado.contas = estado.contas.filter((c) => !c.exemplo);
        for (const [chave, id] of Object.entries(estado.pagamentos)) {
            if (idsExemplo.has(id)) delete estado.pagamentos[chave];
        }
        estado.exemplo = false;
    }, "Exemplo apagado. Agora é com você!");
});

let timerApagar = null;
$("#apagar-tudo").addEventListener("click", () => {
    const botao = $("#apagar-tudo");

    if (!botao.classList.contains("confirmar")) {
        botao.classList.add("confirmar");
        botao.textContent = "Clique de novo para apagar tudo";
        clearTimeout(timerApagar);
        timerApagar = setTimeout(() => {
            botao.classList.remove("confirmar");
            botao.textContent = "Apagar tudo";
        }, 4000);
        return;
    }

    clearTimeout(timerApagar);
    botao.classList.remove("confirmar");
    botao.textContent = "Apagar tudo";

    mudar(() => {
        estado.lancamentos = [];
        estado.contas = [];
        estado.pagamentos = {};
        estado.exemplo = false;
    }, "Tudo apagado");
});

$("#copiar-backup").addEventListener("click", async () => {
    const texto = JSON.stringify(estado);

    try {
        await navigator.clipboard.writeText(texto);
        mostrarToast("Backup copiado. Cole num arquivo e guarde.");
    } catch (erro) {
        const campo = $("#texto-backup");
        campo.value = texto;
        campo.select();
        mostrarToast("Selecione o texto do backup e copie com Ctrl+C.");
    }
});

$("#restaurar-backup").addEventListener("click", () => {
    let novo;
    try { novo = JSON.parse($("#texto-backup").value); } catch (erro) { novo = null; }

    if (!valido(novo)) {
        $("#b-erro").textContent = "Esse texto não parece um backup do Bolso.";
        return;
    }

    $("#b-erro").textContent = "";
    mudar(() => { estado = completar(novo); }, "Backup restaurado");
    $("#texto-backup").value = "";
});

$("#toast-desfazer").addEventListener("click", () => {
    if (acaoDesfazer) acaoDesfazer();
    acaoDesfazer = null;
    $("#toast").hidden = true;
});


// =========================================================
// VIRADA DO DIA (app aberto de um dia para o outro)
// =========================================================

function conferirDia() {
    const hoje = hojeISO();
    if (hoje === ultimoDia) return;

    ultimoDia = hoje;
    completar(estado);
    salvar();
    renderizar();
}

setInterval(conferirDia, 60000);
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) conferirDia();
});


// =========================================================
// INÍCIO
// =========================================================

// App instalável: o service worker só funciona em site publicado (http/https)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
}

salvar();
renderizar();
}
