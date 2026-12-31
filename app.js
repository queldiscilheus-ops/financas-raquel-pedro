(() => {
  'use strict';

  const STORAGE_KEY = 'frp_finance_data_v2';

  const POTE_COLORS = [
    '#059669', // Esmeralda
    '#2563EB', // Azul
    '#D97706', // Âmbar
    '#4F46E5', // Índigo
    '#0891B2', // Ciano
    '#16A34A', // Verde
    '#EA580C', // Laranja
    '#7C3AED', // Violeta
    '#475569'  // Ardósia
  ];

  const INVOICE_CATEGORIES = [
    'Alimentação e Casa',
    'Construção / Reforma',
    'Saúde',
    'Lazer',
    'Assinaturas',
    'Outros (Assinaturas + Saída)',
    'Pessoal / Roupa',
    'Transporte (Uber/99)',
    'Estudos / Pós-graduação',
    'Amazon Presente / Diversos',
    'Compra Contestada (Alerta)'
  ];

  const isLivreAlloc = (a) => a && (a.id === 'r-livre' || a.id === 'pe-livre' || a.id === 'pe7' || /\blivre\b/i.test(String(a.nome || '')));

  const TAB_SUBTITLES = {
    panoramica: 'Visão Panorâmica · Planejamento mensal e reserva',
    potes: 'Potes (Nubank / CDI) · Liquidez diária e reservas',
    salarios: 'Salários e Divisão · Entradas, VA e alocações fixas',
    contas: 'Contas e Cartões · Checklist de vencimentos (10/01/2027)',
    faturas: 'Faturas e Categorias · Lançamentos Inter, Nubank e casa',
    backup: 'Importar Mês (JSON) · Colar lançamentos e dados locais'
  };

  // =========================
  // UTILITÁRIOS
  // =========================
  const fmtBRL = (val) => {
    const num = Number(val) || 0;
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const parseBRLInput = (raw) => {
    if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, raw) : 0;
    let s = String(raw || '').replace(/[^\d.,]/g, '').trim();
    if (!s) return 0;
    const hasComma = s.includes(',');
    const hasDot = s.includes('.');
    if (hasComma && hasDot) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      s = s.replace(',', '.');
    } else if (hasDot) {
      const parts = s.split('.');
      if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3)) {
        s = s.replace(/\./g, '');
      }
    }
    const num = parseFloat(s);
    return Number.isFinite(num) ? Math.max(0, num) : 0;
  };

  function bindCurrencyInput(inputEl, onValueChange) {
    if (!inputEl) return;
    inputEl.onfocus = () => {
      inputEl.select();
    };
    inputEl.oninput = () => {
      const val = parseBRLInput(inputEl.value);
      if (onValueChange) onValueChange(val, false);
    };
    inputEl.onchange = () => {
      const val = parseBRLInput(inputEl.value);
      if (onValueChange) onValueChange(val, true);
    };
    inputEl.onpaste = () => {
      setTimeout(() => {
        const val = parseBRLInput(inputEl.value);
        inputEl.value = fmtBRL(val);
        if (onValueChange) onValueChange(val, true);
      }, 0);
    };
    inputEl.onblur = () => {
      const val = parseBRLInput(inputEl.value);
      inputEl.value = fmtBRL(val);
      if (onValueChange) onValueChange(val, true);
    };
  }

  function bindModalCurrencyInputs() {
    document.querySelectorAll('#modal-body [data-currency]').forEach((el) => {
      bindCurrencyInput(el, null);
    });
  }

  const uid = () => Math.random().toString(36).slice(2, 10);

  const escapeHtml = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // =========================
  // DADOS INICIAIS DE REFERÊNCIA
  // =========================
  function createDefaultData() {
    return {
      currentMonth: '2027-01',
      potes: [
        { id: 'p1', nome: 'Poupança Emergência', valor: 8390.00, cor: POTE_COLORS[0] },
        { id: 'p2', nome: 'Filhos', valor: 2196.00, cor: POTE_COLORS[1] },
        { id: 'p3', nome: 'Alimentação (reserva mensal)', valor: 1000.00, cor: POTE_COLORS[2] },
        { id: 'p4', nome: 'Contas', valor: 500.00, cor: POTE_COLORS[3] },
        { id: 'p5', nome: 'Estudos', valor: 105.00, cor: POTE_COLORS[4] },
        { id: 'p6', nome: 'Oferta', valor: 95.00, cor: POTE_COLORS[5] },
        { id: 'p7', nome: 'Lazer', valor: 0.00, cor: POTE_COLORS[6] },
        { id: 'p8', nome: 'Outros', valor: 0.00, cor: POTE_COLORS[7] },
        { id: 'p9', nome: 'Amortização', valor: 0.00, cor: POTE_COLORS[8] }
      ],
      meses: {
        '2027-01': {
          label: 'Janeiro 2027 (base dez/2026)',
          notas: '',
          va: {
            santaCasa: 200.00,
            unimed: 300.00,
            debitoAlimentacao: 1000.00
          },
          raquel: {
            salario: 2100.00,
            entradasExtras: [],
            alocacoes: [
              { id: 'r1', nome: 'Dízimo', valor: 210.00, pago: false },
              { id: 'r2', nome: 'Oferta', valor: 95.00, pago: false },
              { id: 'r3', nome: 'Inter', valor: 1000.00, pago: false },
              { id: 'r4', nome: 'OAB', valor: 116.00, pago: false },
              { id: 'r5', nome: 'INSS Raquel', valor: 178.00, pago: false },
              { id: 'r6', nome: 'Pote Contas', valor: 300.00, pago: false },
              { id: 'r-livre', nome: 'Livre Raquel', valor: 0.00, pago: false }
            ]
          },
          pedro: {
            santaCasa: 0.00,
            unimed: 0.00,
            entradasExtras: [],
            alocacoes: [
              { id: 'pe1', nome: 'Dízimo', valor: 600.00, pago: false },
              { id: 'pe2', nome: 'Oferta', valor: 243.00, pago: false },
              { id: 'pe3', nome: 'Casa/Financiamento', valor: 1460.00, pago: false },
              { id: 'pe4', nome: 'Alimentação', valor: 1000.00, pago: false },
              { id: 'pe5', nome: 'Reposição', valor: 386.00, pago: true },
              { id: 'pe6', nome: 'Contas', valor: 900.00, pago: false },
              { id: 'pe-livre', nome: 'Livre Pedro', valor: 0.00, pago: false }
            ]
          },
          contas: [
            { id: 'c1', nome: 'Financiamento Casa', valor: 1460.00, vencimento: '10/01/2027', pago: false },
            { id: 'c2', nome: 'Condomínio', valor: 681.00, vencimento: '10/01/2027', pago: false },
            { id: 'c3', nome: 'Luz', valor: 308.00, vencimento: '10/01/2027', pago: false },
            { id: 'c4', nome: 'Vivo', valor: 190.00, vencimento: '10/01/2027', pago: false },
            { id: 'c5', nome: 'Gás', valor: 21.27, vencimento: '10/01/2027', pago: false },
            { id: 'c6', nome: 'Netflix', valor: 9.00, vencimento: '10/01/2027', pago: false },
            { id: 'c7', nome: 'Apple', valor: 5.90, vencimento: '10/01/2027', pago: false },
            { id: 'c8', nome: 'Disney + HBO', valor: 13.10, vencimento: '10/01/2027', pago: false },
            { id: 'c9', nome: 'Cartão de Todos (Nubank)', valor: 39.00, vencimento: '10/01/2027', pago: false },
            { id: 'c10', nome: 'Google Pro (Nubank)', valor: 24.00, vencimento: '10/01/2027', pago: false },
            { id: 'c11', nome: 'Fatura Inter', valor: 2450.00, vencimento: '10/01/2027', pago: false },
            { id: 'c12', nome: 'Fatura Nubank', valor: 749.00, vencimento: '10/01/2027', pago: false }
          ],
          faturas: {
            inter: [
              { id: 'fi1', descricao: 'Construção', categoria: 'Construção / Reforma', valor: 621.00, alerta: false },
              { id: 'fi2', descricao: 'Alimentação', categoria: 'Alimentação e Casa', valor: 522.00, alerta: false },
              { id: 'fi3', descricao: 'Amazon', categoria: 'Alimentação e Casa', valor: 353.00, alerta: false },
              { id: 'fi4', descricao: 'Farmácia + Exames', categoria: 'Saúde', valor: 396.00, alerta: false },
              { id: 'fi5', descricao: 'Lazer', categoria: 'Lazer', valor: 378.00, alerta: false },
              { id: 'fi6', descricao: 'Compra Contestada', categoria: 'Compra Contestada (Alerta)', valor: 166.00, alerta: true }
            ],
            nubank: [
              { id: 'fn1', descricao: 'Pós-graduação', categoria: 'Estudos / Pós-graduação', valor: 70.00, alerta: false },
              { id: 'fn2', descricao: 'Utensílios de Casa', categoria: 'Alimentação e Casa', valor: 281.15, alerta: false },
              { id: 'fn3', descricao: 'Roupa Raquel', categoria: 'Pessoal / Roupa', valor: 108.94, alerta: false },
              { id: 'fn4', descricao: 'Amazon Presente/Diversos', categoria: 'Amazon Presente / Diversos', valor: 48.42, alerta: false },
              { id: 'fn5', descricao: 'Uber/99', categoria: 'Transporte (Uber/99)', valor: 78.00, alerta: false },
              { id: 'fn6', descricao: 'Outros / Assinaturas + Saída', categoria: 'Outros (Assinaturas + Saída)', valor: 100.00, alerta: false },
              { id: 'fn7', descricao: 'Cartão de Todos', categoria: 'Saúde', valor: 39.00, alerta: false },
              { id: 'fn8', descricao: 'Google Pro', categoria: 'Assinaturas', valor: 24.00, alerta: false }
            ]
          }
        }
      }
    };
  }

  let state = loadState();
  let activePoteId = null;

  const CATEGORY_MIGRATIONS = {
    'Lazer / Assinaturas': 'Outros (Assinaturas + Saída)',
    'Casa / Reforma': 'Construção / Reforma',
    'Estudos': 'Estudos / Pós-graduação',
    'Pessoal': 'Pessoal / Roupa',
    'Diversos': 'Amazon Presente / Diversos',
    'Transporte': 'Transporte (Uber/99)',
    'Contestação / Alerta': 'Compra Contestada (Alerta)'
  };

  function normalizeMonthData(m, ensureLivre = false) {
    if (!m || typeof m !== 'object') return m;

    if (typeof m.notas !== 'string') m.notas = '';

    // Vale-Alimentação
    if (!m.va || typeof m.va !== 'object') m.va = {};
    m.va.santaCasa = Number(m.va.santaCasa) || 0;
    m.va.unimed = Number(m.va.unimed) || 0;

    // Raquel
    if (!m.raquel || typeof m.raquel !== 'object') m.raquel = {};
    m.raquel.salario = Number(m.raquel.salario) || 0;
    if (!Array.isArray(m.raquel.entradasExtras)) {
      m.raquel.entradasExtras = [];
    } else {
      m.raquel.entradasExtras = m.raquel.entradasExtras.map((e) => ({
        id: e.id || uid(),
        nome: typeof e.nome === 'string' ? e.nome : '',
        valor: Number(e.valor) || 0
      }));
    }
    if (!Array.isArray(m.raquel.alocacoes)) m.raquel.alocacoes = [];

    // Pedro (salários separados + extras)
    if (!m.pedro || typeof m.pedro !== 'object') m.pedro = {};
    if (!Array.isArray(m.pedro.entradasExtras)) {
      m.pedro.entradasExtras = [];
    } else {
      m.pedro.entradasExtras = m.pedro.entradasExtras.map((e) => ({
        id: e.id || uid(),
        nome: typeof e.nome === 'string' ? e.nome : '',
        valor: Number(e.valor) || 0
      }));
    }

    if (m.pedro.santaCasa === undefined && m.pedro.unimed === undefined) {
      const legacySal = Number(m.pedro.salario) || 0;
      m.pedro.santaCasa = 0;
      m.pedro.unimed = 0;
      if (legacySal > 0) {
        m.pedro.entradasExtras.push({
          id: 'legacy-pedro-sal',
          nome: 'Salário anterior (dividir em Santa Casa / Unimed)',
          valor: legacySal
        });
      }
    } else {
      m.pedro.santaCasa = Number(m.pedro.santaCasa) || 0;
      m.pedro.unimed = Number(m.pedro.unimed) || 0;
    }
    delete m.pedro.salario;

    if (!Array.isArray(m.pedro.alocacoes)) m.pedro.alocacoes = [];

    // Garante os campos editáveis "Livre Raquel" e "Livre Pedro" nas alocações fixas (migração/criação)
    if (ensureLivre) {
      if (!m.raquel.alocacoes.some(isLivreAlloc)) {
        m.raquel.alocacoes.push({ id: 'r-livre', nome: 'Livre Raquel', valor: 0.00, pago: false });
      }
      if (!m.pedro.alocacoes.some(isLivreAlloc)) {
        m.pedro.alocacoes.push({ id: 'pe-livre', nome: 'Livre Pedro', valor: 0.00, pago: false });
      }
    }

    // Pote Alimentação editável por mês, sem fallback fixo
    if (m.va.debitoAlimentacao === undefined || m.va.debitoAlimentacao === null) {
      const alimItem = m.pedro.alocacoes.find((a) => /alimenta/i.test(a.nome));
      m.va.debitoAlimentacao = alimItem ? (Number(alimItem.valor) || 0) : 0;
    } else {
      m.va.debitoAlimentacao = Number(m.va.debitoAlimentacao) || 0;
    }

    if (!Array.isArray(m.contas)) m.contas = [];
    if (!m.faturas || typeof m.faturas !== 'object') m.faturas = { inter: [], nubank: [] };
    if (!Array.isArray(m.faturas.inter)) m.faturas.inter = [];
    if (!Array.isArray(m.faturas.nubank)) m.faturas.nubank = [];

    return m;
  }

  function migrateCategories(data) {
    if (!data || !data.meses) return data;
    Object.values(data.meses).forEach((m) => {
      normalizeMonthData(m, true);
      if (!m.faturas) return;
      ['inter', 'nubank'].forEach((card) => {
        (m.faturas[card] || []).forEach((item) => {
          if (CATEGORY_MIGRATIONS[item.categoria]) {
            item.categoria = CATEGORY_MIGRATIONS[item.categoria];
          }
        });
      });
    });
    return data;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.potes && parsed.meses) return migrateCategories(parsed);
      }
    } catch (e) {
      console.warn('Erro ao ler localStorage, usando dados iniciais.', e);
    }
    const def = createDefaultData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(def));
    return def;
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getMonthData() {
    if (!state.meses[state.currentMonth]) {
      state.currentMonth = Object.keys(state.meses)[0];
    }
    return state.meses[state.currentMonth];
  }

  // =========================
  // CÁLCULOS FINANCEIROS
  // =========================
  function calcMonthMetrics(m) {
    normalizeMonthData(m, false);
    const totalPotes = state.potes.reduce((s, p) => s + (Number(p.valor) || 0), 0);
    const totalVA = (Number(m.va.santaCasa) || 0) + (Number(m.va.unimed) || 0);

    const raquelSalario = Number(m.raquel.salario) || 0;
    const raquelExtras = m.raquel.entradasExtras.reduce((s, e) => s + (Number(e.valor) || 0), 0);
    const raquelEntradas = raquelSalario + raquelExtras;

    const pedroSantaCasa = Number(m.pedro.santaCasa) || 0;
    const pedroUnimed = Number(m.pedro.unimed) || 0;
    const pedroExtras = m.pedro.entradasExtras.reduce((s, e) => s + (Number(e.valor) || 0), 0);
    const pedroEntradas = pedroSantaCasa + pedroUnimed + pedroExtras;

    const totalSalarios = raquelEntradas + pedroEntradas;
    const totalEntradas = totalSalarios + totalVA;
    const totalContas = m.contas.reduce((s, c) => s + (Number(c.valor) || 0), 0);

    const raquelAloc = m.raquel.alocacoes.reduce((s, a) => s + (Number(a.valor) || 0), 0);
    const raquelLivre = m.raquel.alocacoes.filter(isLivreAlloc).reduce((s, a) => s + (Number(a.valor) || 0), 0);
    const raquelRestante = raquelEntradas - raquelAloc;

    const pedroAloc = m.pedro.alocacoes.reduce((s, a) => s + (Number(a.valor) || 0), 0);
    const pedroLivre = m.pedro.alocacoes.filter(isLivreAlloc).reduce((s, a) => s + (Number(a.valor) || 0), 0);
    const pedroRestante = pedroEntradas - pedroAloc;

    const debitoAlimValor = Number(m.va.debitoAlimentacao) || 0;
    const verbaAlimentacao = totalVA + debitoAlimValor;

    return {
      totalPotes,
      totalVA,
      raquelEntradas,
      pedroEntradas,
      totalSalarios,
      totalEntradas,
      totalContas,
      raquelAloc,
      raquelLivre,
      raquelRestante,
      pedroAloc,
      pedroLivre,
      pedroRestante,
      restanteCasal: raquelRestante + pedroRestante,
      saldoLivreTotal: raquelLivre + pedroLivre,
      debitoAlimValor,
      verbaAlimentacao
    };
  }

  // =========================
  // RENDERIZAÇÃO GERAL + KPIS SUPERIORES
  // =========================
  function renderAll() {
    renderMonthSelector();
    renderHeaderKPIs();
    renderPanoramica();
    renderPotesTab();
    renderSalariosTab();
    renderChecklistTab();
    renderFaturasTab();
  }

  function renderMonthSelector() {
    const sel = document.getElementById('global-month-select');
    const keys = Object.keys(state.meses).sort();
    sel.innerHTML = keys
      .map((k) => `<option value="${k}" ${k === state.currentMonth ? 'selected' : ''}>${escapeHtml(state.meses[k].label)}</option>`)
      .join('');
  }

  function renderHeaderKPIs() {
    const m = getMonthData();
    const metrics = calcMonthMetrics(m);

    document.getElementById('kpi-total-potes').textContent = fmtBRL(metrics.totalPotes);
    document.getElementById('kpi-potes-sub').textContent = `${state.potes.length} potes ativos`;

    document.getElementById('kpi-total-entradas').textContent = fmtBRL(metrics.totalEntradas);
    document.getElementById('kpi-entradas-sub').textContent = `Raquel ${fmtBRL(metrics.raquelEntradas)} · Pedro ${fmtBRL(metrics.pedroEntradas)} · VA ${fmtBRL(metrics.totalVA)}`;

    document.getElementById('kpi-total-saidas').textContent = fmtBRL(metrics.totalContas);
    const pagas = m.contas.filter((c) => c.pago).length;
    document.getElementById('kpi-saidas-sub').textContent = `${pagas} de ${m.contas.length} contas pagas`;

    const kpiSaldoEl = document.getElementById('kpi-saldo-livre');
    kpiSaldoEl.textContent = fmtBRL(metrics.saldoLivreTotal);
    kpiSaldoEl.classList.toggle('text-danger', metrics.saldoLivreTotal < 0);
    document.getElementById('kpi-saldo-sub').textContent = `Raquel ${fmtBRL(metrics.raquelLivre)} · Pedro ${fmtBRL(metrics.pedroLivre)}`;
  }

  // =========================
  // ABA 1: VISÃO PANORÂMICA
  // =========================
  function renderPanoramica() {
    const m = getMonthData();
    const metrics = calcMonthMetrics(m);

    document.getElementById('infographic-month-badge').textContent = m.label;
    document.getElementById('chart-total-badge').textContent = fmtBRL(metrics.totalPotes);

    renderHouseInfographic(metrics);
    renderPanoramicaComplementar(m);
    renderMonthNotes(m);
    renderFeaturedPotes(metrics.totalPotes);
  }

  function renderPanoramicaComplementar(m) {
    const container = document.getElementById('panoramica-resumo-complementar');
    if (!container) return;

    const totalCount = m.contas.length;
    const paidCount = m.contas.filter((c) => c.pago).length;
    const paidTotal = m.contas.filter((c) => c.pago).reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const allTotal = m.contas.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const remainingTotal = allTotal - paidTotal;
    const pct = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

    const interTotal = (m.faturas.inter || []).reduce((s, i) => s + (Number(i.valor) || 0), 0);
    const nubankTotal = (m.faturas.nubank || []).reduce((s, i) => s + (Number(i.valor) || 0), 0);
    const faturasTotal = interTotal + nubankTotal;

    container.innerHTML = `
      <div class="complement-box">
        <div class="complement-title">
          <span>✅ Progresso do Checklist</span>
          <span class="badge badge-emerald num">${paidCount}/${totalCount} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
        <div class="complement-stats num">
          <span>Pago: <strong class="text-emerald">${fmtBRL(paidTotal)}</strong></span>
          <span>Falta: <strong class="text-danger">${fmtBRL(remainingTotal)}</strong></span>
        </div>
      </div>

      <div class="complement-box">
        <div class="complement-title">
          <span>💳 Resumo das Faturas do Mês</span>
          <span class="badge badge-blue num">${fmtBRL(faturasTotal)}</span>
        </div>
        <div class="complement-stats num">
          <span>Cartão Inter: <strong>${fmtBRL(interTotal)}</strong></span>
          <span>Cartão Nubank: <strong>${fmtBRL(nubankTotal)}</strong></span>
        </div>
        <div class="complement-stats num">
          <span>Lançamentos: <strong>${(m.faturas.inter || []).length + (m.faturas.nubank || []).length} itens</strong></span>
        </div>
      </div>
    `;
  }

  function renderMonthNotes(m) {
    const labelEl = document.getElementById('notas-month-label');
    const textarea = document.getElementById('month-notes-input');
    if (labelEl) labelEl.textContent = m.label;
    if (textarea && document.activeElement !== textarea) {
      textarea.value = m.notas || '';
    }
  }

  function renderHouseInfographic(metrics) {
    const container = document.getElementById('house-infographic');
    const maxRef = Math.max(metrics.totalEntradas, metrics.totalContas, metrics.verbaAlimentacao, 1);

    const barRow = (label, value, color) => {
      const pct = Math.min(100, (value / maxRef) * 100).toFixed(1);
      return `
        <div class="info-bar-row">
          <div class="info-bar-head">
            <span>${label}</span>
            <strong class="num">${fmtBRL(value)}</strong>
          </div>
          <div class="info-bar-track">
            <div class="info-bar-fill" style="width:${pct}%; background:${color};"></div>
          </div>
        </div>`;
    };

    const freeCard = (label, valor) => `
      <div class="free-balance-card">
        <span class="free-balance-label">${label}</span>
        <strong class="free-balance-value num ${valor < 0 ? 'is-negative' : ''}">${fmtBRL(valor)}</strong>
      </div>`;

    container.innerHTML = `
      <div class="info-bars-col">
        ${barRow('Entradas do Mês (Salários + VA)', metrics.totalEntradas, 'var(--blue)')}
        ${barRow('Contas Fixas + Cartões', metrics.totalContas, '#64748B')}
        ${barRow('Alimentação / Casa (VA + Pote Alimentação)', metrics.verbaAlimentacao, 'var(--emerald)')}
      </div>
      <div class="goal-box">
        <div class="goal-box-title">
          <span>Saldo Livre</span>
        </div>
        <div class="free-balance-grid">
          ${freeCard('Livre Raquel', metrics.raquelLivre)}
          ${freeCard('Livre Pedro', metrics.pedroLivre)}
        </div>
      </div>
    `;
  }

  function renderFeaturedPotes(totalPotes) {
    const svg = document.getElementById('potes-donut-svg');
    const listEl = document.getElementById('potes-featured-list');
    const centerLabel = document.querySelector('.donut-center-label');
    const centerVal = document.getElementById('donut-center-val');
    const centerPct = document.getElementById('donut-center-pct');
    const tooltip = document.getElementById('donut-tooltip');

    const radius = 108;
    const strokeWidth = 40;
    const cx = 150;
    const cy = 150;
    const circumference = 2 * Math.PI * radius;

    const nonZero = state.potes.filter((p) => (Number(p.valor) || 0) > 0);
    let offset = 0;

    if (totalPotes <= 0 || nonZero.length === 0) {
      svg.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#E2E8F0" stroke-width="${strokeWidth}" />`;
    } else {
      svg.innerHTML = nonZero
        .map((p) => {
          const val = Number(p.valor) || 0;
          const frac = val / totalPotes;
          const dash = frac * circumference;
          const gap = circumference - dash;
          const circle = `
            <circle
              class="donut-slice ${activePoteId === p.id ? 'active' : ''}"
              data-pote-id="${p.id}"
              cx="${cx}" cy="${cy}" r="${radius}"
              fill="none"
              stroke="${p.cor}"
              stroke-width="${strokeWidth}"
              stroke-dasharray="${dash} ${gap}"
              stroke-dashoffset="${-offset}"
            />`;
          offset += dash;
          return circle;
        })
        .join('');
    }

    const setCenterDefault = () => {
      centerLabel.textContent = 'Total Potes';
      centerVal.textContent = fmtBRL(totalPotes);
      centerPct.textContent = '100%';
      tooltip.classList.add('hidden');
    };

    const highlightPote = (poteId) => {
      const p = state.potes.find((x) => x.id === poteId);
      if (!p) return;
      const val = Number(p.valor) || 0;
      const pct = totalPotes > 0 ? ((val / totalPotes) * 100).toFixed(1) : '0.0';
      centerLabel.textContent = p.nome;
      centerVal.textContent = fmtBRL(val);
      centerPct.textContent = `${pct}%`;
      tooltip.textContent = `${p.nome}: ${fmtBRL(val)} (${pct}%)`;
      tooltip.classList.remove('hidden');
      svg.querySelectorAll('.donut-slice').forEach((el) => {
        el.classList.toggle('active', el.dataset.poteId === poteId);
      });
      listEl.querySelectorAll('.pote-featured-row').forEach((el) => {
        el.classList.toggle('active', el.dataset.poteId === poteId);
      });
    };

    setCenterDefault();

    listEl.innerHTML = state.potes
      .map((p) => {
        const val = Number(p.valor) || 0;
        const pct = totalPotes > 0 ? ((val / totalPotes) * 100).toFixed(1) : '0.0';
        return `
          <div class="pote-featured-row" data-pote-id="${p.id}">
            <div class="pote-featured-top">
              <div class="pote-featured-name">
                <span class="legend-dot" style="background:${p.cor}"></span>
                <span>${escapeHtml(p.nome)}</span>
              </div>
              <span class="pote-featured-pct num">${pct}%</span>
            </div>
            <div class="pote-featured-bottom">
              <span class="pote-featured-val num">${fmtBRL(val)}</span>
              <div class="pote-quick-btns">
                <button type="button" class="btn btn-primary btn-xs" data-quick-aporte="${p.id}">+ Aporte</button>
                <button type="button" class="btn-icon" data-quick-edit="${p.id}" title="Editar pote">✎</button>
              </div>
            </div>
          </div>`;
      })
      .join('');

    svg.querySelectorAll('.donut-slice').forEach((el) => {
      el.addEventListener('mouseenter', () => highlightPote(el.dataset.poteId));
      el.addEventListener('click', () => {
        activePoteId = activePoteId === el.dataset.poteId ? null : el.dataset.poteId;
        if (activePoteId) highlightPote(activePoteId);
        else setCenterDefault();
      });
      el.addEventListener('mouseleave', () => {
        if (!activePoteId) setCenterDefault();
      });
    });

    listEl.querySelectorAll('.pote-featured-row').forEach((el) => {
      el.addEventListener('mouseenter', () => highlightPote(el.dataset.poteId));
      el.addEventListener('mouseleave', () => {
        if (!activePoteId) setCenterDefault();
      });
    });

    listEl.querySelectorAll('[data-quick-aporte]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openPoteMoveModal(btn.dataset.quickAporte, 'aporte');
      };
    });

    listEl.querySelectorAll('[data-quick-edit]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openPoteEditModal(btn.dataset.quickEdit);
      };
    });
  }

  // =========================
  // ABA 2: POTES (NUBANK / CDI)
  // =========================
  function buildPoteJarSvg(pote, fillRatio) {
    const safeId = String(pote.id || uid()).replace(/[^a-zA-Z0-9_-]/g, '');
    const cor = escapeHtml(pote.cor || POTE_COLORS[0]);
    const clamped = Math.max(0, Math.min(1, fillRatio));
    const innerTop = 32;
    const innerHeight = 76; // 32 -> 108
    const visualFrac = clamped <= 0 ? 0 : Math.max(0.08, clamped * 0.92);
    const liquidH = visualFrac * innerHeight;
    const liquidY = innerTop + (innerHeight - liquidH);

    return `
      <svg class="pote-jar-svg" viewBox="0 0 96 116" role="img" aria-hidden="true">
        <defs>
          <clipPath id="jar-clip-${safeId}">
            <path d="M29 28 L67 28 C67 34 80 39 80 51 L80 96 C80 104 73 110 64 110 L32 110 C23 110 16 104 16 96 L16 51 C16 39 29 34 29 28 Z" />
          </clipPath>
        </defs>

        <!-- Tampa do pote -->
        <rect x="24" y="6" width="48" height="11" rx="4" fill="#CBD5E1" stroke="#94A3B8" stroke-width="1.5" />
        <line x1="30" y1="10" x2="66" y2="10" stroke="#F8FAFC" stroke-width="1.6" stroke-linecap="round" opacity="0.9" />
        <rect x="27" y="17" width="42" height="10" rx="2.5" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1.5" />

        <!-- Corpo de vidro (fundo) -->
        <path
          d="M29 28 L67 28 C67 34 80 39 80 51 L80 96 C80 104 73 110 64 110 L32 110 C23 110 16 104 16 96 L16 51 C16 39 29 34 29 28 Z"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          stroke-width="2"
        />

        <!-- Líquido colorido proporcional -->
        <g clip-path="url(#jar-clip-${safeId})">
          <rect
            class="pote-jar-liquid"
            x="14"
            y="${liquidY.toFixed(1)}"
            width="68"
            height="${(liquidH > 0 ? liquidH + 4 : 0).toFixed(1)}"
            fill="${cor}"
            opacity="0.88"
          />
          ${visualFrac > 0 ? `
            <rect
              x="14"
              y="${liquidY.toFixed(1)}"
              width="68"
              height="4"
              fill="#FFFFFF"
              opacity="0.28"
            />
          ` : ''}
          <!-- Reflexo sutil do vidro -->
          <path d="M24 44 L24 95" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.38" />
          <path d="M31 40 L31 54" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.26" />
        </g>

        <!-- Contorno final do vidro -->
        <path
          d="M29 28 L67 28 C67 34 80 39 80 51 L80 96 C80 104 73 110 64 110 L32 110 C23 110 16 104 16 96 L16 51 C16 39 29 34 29 28 Z"
          fill="none"
          stroke="#94A3B8"
          stroke-width="1.8"
          opacity="0.65"
        />
      </svg>`;
  }

  function renderPotesTab() {
    const grid = document.getElementById('potes-grid');
    const total = state.potes.reduce((s, p) => s + (Number(p.valor) || 0), 0);
    const maxVal = state.potes.reduce((m, p) => Math.max(m, Number(p.valor) || 0), 0);
    document.getElementById('potes-tab-total').textContent = fmtBRL(total);

    grid.innerHTML = state.potes
      .map((p) => {
        const val = Number(p.valor) || 0;
        const pctTotal = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
        const fillRatio = maxVal > 0 ? val / maxVal : 0;
        return `
          <article class="pote-card">
            <div class="pote-head">
              <div class="pote-title-wrap">
                <span class="pote-color-bar" style="background:${escapeHtml(p.cor)}"></span>
                <span>${escapeHtml(p.nome)}</span>
              </div>
              <button type="button" class="btn-icon" data-edit-pote="${p.id}" title="Editar nome/valor/cor">✎</button>
            </div>
            <div class="pote-jar-stage">
              ${buildPoteJarSvg(p, fillRatio)}
              <div class="pote-balance-block">
                <div class="pote-balance num">${fmtBRL(val)}</div>
                <div class="pote-pct-label num">${pctTotal}% do total</div>
              </div>
            </div>
            <div class="pote-actions">
              <button type="button" class="btn btn-primary btn-sm" data-aporte="${p.id}">+ Aporte</button>
              <button type="button" class="btn btn-soft btn-sm" data-retirada="${p.id}">− Retirada</button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-del-pote="${p.id}" title="Excluir pote">🗑</button>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-aporte]').forEach((btn) => {
      btn.onclick = () => openPoteMoveModal(btn.dataset.aporte, 'aporte');
    });
    grid.querySelectorAll('[data-retirada]').forEach((btn) => {
      btn.onclick = () => openPoteMoveModal(btn.dataset.retirada, 'retirada');
    });
    grid.querySelectorAll('[data-edit-pote]').forEach((btn) => {
      btn.onclick = () => openPoteEditModal(btn.dataset.editPote);
    });
    grid.querySelectorAll('[data-del-pote]').forEach((btn) => {
      btn.onclick = () => {
        if (state.potes.length <= 1) return showToast('Mantenha ao menos um pote.');
        state.potes = state.potes.filter((p) => p.id !== btn.dataset.delPote);
        saveState();
        renderAll();
        showToast('Pote removido.');
      };
    });
  }

  function openPoteMoveModal(poteId, tipo) {
    const pote = state.potes.find((p) => p.id === poteId);
    if (!pote) return;
    const isAporte = tipo === 'aporte';
    openModal(
      `${isAporte ? 'Adicionar Aporte' : 'Registrar Retirada'} — ${pote.nome}`,
      `
        <p class="card-desc" style="margin-bottom:12px;">Saldo atual: <strong class="num">${fmtBRL(pote.valor)}</strong></p>
        <div class="field-group">
          <label for="modal-move-val">Valor (R$)</label>
          <input type="text" inputmode="decimal" data-currency id="modal-move-val" placeholder="R$ 0,00" required autofocus />
        </div>
      `,
      () => {
        const val = parseBRLInput(document.getElementById('modal-move-val').value);
        if (val <= 0) return;
        pote.valor = isAporte
          ? Number(pote.valor) + val
          : Math.max(0, Number(pote.valor) - val);
        saveState();
        renderAll();
        showToast(`${isAporte ? 'Aporte' : 'Retirada'} de ${fmtBRL(val)} registrado!`);
      }
    );
  }

  function openPoteEditModal(poteId) {
    const pote = poteId ? state.potes.find((p) => p.id === poteId) : null;
    const currentCor = pote ? pote.cor : POTE_COLORS[state.potes.length % POTE_COLORS.length];
    const swatchesHtml = POTE_COLORS.map((c) => `
      <button
        type="button"
        class="color-swatch ${c.toLowerCase() === String(currentCor).toLowerCase() ? 'selected' : ''}"
        style="background:${c};"
        data-swatch-color="${c}"
        title="Selecionar cor ${c}"
        aria-label="Cor ${c}"
      ></button>
    `).join('');

    openModal(
      pote ? `Editar Pote — ${pote.nome}` : 'Novo Pote (Nubank / CDI)',
      `
        <div class="field-group">
          <label for="modal-pote-nome">Nome do Pote</label>
          <input type="text" id="modal-pote-nome" value="${pote ? escapeHtml(pote.nome) : ''}" required />
        </div>
        <div class="field-group">
          <label for="modal-pote-valor">Valor Atual (R$)</label>
          <input type="text" inputmode="decimal" data-currency id="modal-pote-valor" value="${fmtBRL(pote ? pote.valor : 0)}" required />
        </div>
        <div class="field-group">
          <label for="modal-pote-cor">Cor do Pote</label>
          <div class="color-picker-row">
            ${swatchesHtml}
            <input type="color" id="modal-pote-cor" class="color-input-native" value="${escapeHtml(currentCor)}" title="Escolher cor personalizada" />
          </div>
        </div>
        ${pote && state.potes.length > 1 ? `
          <div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:flex-start;">
            <button type="button" id="modal-pote-delete" class="btn btn-danger-outline btn-sm">🗑 Excluir este pote</button>
          </div>
        ` : ''}
      `,
      () => {
        const nome = document.getElementById('modal-pote-nome').value.trim();
        const valor = parseBRLInput(document.getElementById('modal-pote-valor').value);
        const cor = document.getElementById('modal-pote-cor').value || currentCor;
        if (!nome) return;
        if (pote) {
          pote.nome = nome;
          pote.valor = valor;
          pote.cor = cor;
        } else {
          state.potes.push({
            id: uid(),
            nome,
            valor,
            cor
          });
        }
        saveState();
        renderAll();
        showToast(pote ? 'Pote atualizado!' : 'Novo pote adicionado!');
      }
    );

    const corInput = document.getElementById('modal-pote-cor');
    const swatches = document.querySelectorAll('#modal-body [data-swatch-color]');
    swatches.forEach((btn) => {
      btn.onclick = () => {
        corInput.value = btn.dataset.swatchColor;
        swatches.forEach((s) => s.classList.toggle('selected', s === btn));
      };
    });
    corInput.oninput = () => {
      swatches.forEach((s) => s.classList.toggle('selected', s.dataset.swatchColor.toLowerCase() === corInput.value.toLowerCase()));
    };

    const delBtn = document.getElementById('modal-pote-delete');
    if (delBtn && pote) {
      delBtn.onclick = () => {
        if (state.potes.length <= 1) return showToast('Mantenha ao menos um pote.');
        state.potes = state.potes.filter((p) => p.id !== pote.id);
        if (activePoteId === pote.id) activePoteId = null;
        saveState();
        closeModal();
        renderAll();
        showToast('Pote removido.');
      };
    }
  }

  // =========================
  // ABA 3: SALÁRIOS E DIVISÃO
  // =========================
  function formatResumoPessoa(aloc, livre, restante) {
    const cls = restante < 0 ? 'text-danger' : 'text-emerald';
    return `Alocado: <strong>${fmtBRL(aloc)}</strong> · Livre: <strong style="color:var(--indigo);">${fmtBRL(livre)}</strong> · Restante: <strong class="${cls}">${fmtBRL(restante)}</strong>`;
  }

  function refreshSalariosSummaries() {
    const m = getMonthData();
    const metrics = calcMonthMetrics(m);

    document.getElementById('salarios-month-label').textContent = m.label;
    document.getElementById('salarios-tab-total').textContent = fmtBRL(metrics.totalEntradas);
    document.getElementById('va-subtotal').textContent = fmtBRL(metrics.totalVA);
    document.getElementById('va-debito-ref').textContent = fmtBRL(metrics.debitoAlimValor);
    document.getElementById('va-verba-final').textContent = fmtBRL(metrics.verbaAlimentacao);
    document.getElementById('va-total-badge').textContent = `Verba Total: ${fmtBRL(metrics.verbaAlimentacao)}`;

    document.getElementById('total-entradas-raquel').textContent = `Entradas: ${fmtBRL(metrics.raquelEntradas)}`;
    document.getElementById('subtotal-entradas-raquel').textContent = fmtBRL(metrics.raquelEntradas);
    document.getElementById('total-entradas-pedro').textContent = `Entradas: ${fmtBRL(metrics.pedroEntradas)}`;
    document.getElementById('subtotal-entradas-pedro').textContent = fmtBRL(metrics.pedroEntradas);

    document.getElementById('resumo-raquel').innerHTML = formatResumoPessoa(metrics.raquelAloc, metrics.raquelLivre, metrics.raquelRestante);
    document.getElementById('resumo-pedro').innerHTML = formatResumoPessoa(metrics.pedroAloc, metrics.pedroLivre, metrics.pedroRestante);

    document.getElementById('casal-entradas-raquel').textContent = fmtBRL(metrics.raquelEntradas);
    document.getElementById('casal-entradas-pedro').textContent = fmtBRL(metrics.pedroEntradas);
    document.getElementById('casal-entradas-total').textContent = fmtBRL(metrics.totalEntradas);

    const casalLivreEl = document.getElementById('casal-saldo-livre');
    casalLivreEl.textContent = fmtBRL(metrics.restanteCasal);
    casalLivreEl.classList.toggle('text-danger', metrics.restanteCasal < 0);
    casalLivreEl.classList.toggle('text-emerald', metrics.restanteCasal >= 0);

    renderHeaderKPIs();
    renderPanoramica();
  }

  function renderEntradasExtras(personKey, personObj) {
    const listEl = document.getElementById(`entradas-extras-${personKey}`);
    if (!listEl) return;

    const extras = personObj.entradasExtras || [];
    listEl.innerHTML = extras
      .map((entry) => `
        <div class="entry-extra-row">
          <input
            type="text"
            value="${escapeHtml(entry.nome)}"
            placeholder="${personKey === 'pedro' ? 'Ex.: Plantão, 13º, extra...' : 'Ex.: Extra, reembolso, bônus...'}"
            data-extra-name="${personKey}:${entry.id}"
          />
          <input
            type="text"
            inputmode="decimal"
            data-currency
            value="${fmtBRL(entry.valor)}"
            placeholder="R$ 0,00"
            class="num"
            data-extra-val="${personKey}:${entry.id}"
          />
          <button type="button" class="btn-icon" data-extra-del="${personKey}:${entry.id}" title="Excluir entrada">✕</button>
        </div>
      `)
      .join('');

    listEl.querySelectorAll('[data-extra-name]').forEach((inp) => {
      const updateName = () => {
        const [pk, id] = inp.dataset.extraName.split(':');
        const entry = getMonthData()[pk].entradasExtras.find((x) => x.id === id);
        if (entry) {
          entry.nome = inp.value;
          saveState();
        }
      };
      inp.oninput = updateName;
      inp.onchange = updateName;
    });

    listEl.querySelectorAll('[data-extra-val]').forEach((inp) => {
      bindCurrencyInput(inp, (val) => {
        const [pk, id] = inp.dataset.extraVal.split(':');
        const entry = getMonthData()[pk].entradasExtras.find((x) => x.id === id);
        if (entry) {
          entry.valor = val;
          saveState();
          refreshSalariosSummaries();
        }
      });
    });

    listEl.querySelectorAll('[data-extra-del]').forEach((btn) => {
      btn.onclick = () => {
        const [pk, id] = btn.dataset.extraDel.split(':');
        const m = getMonthData();
        m[pk].entradasExtras = m[pk].entradasExtras.filter((x) => x.id !== id);
        saveState();
        renderSalariosTab();
        showToast('Entrada removida.');
      };
    });
  }

  function renderSalariosTab() {
    const m = getMonthData();
    normalizeMonthData(m);

    const setValIfUnfocused = (id, value) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) {
        el.value = fmtBRL(value);
      }
    };

    setValIfUnfocused('va-santa-casa', m.va.santaCasa);
    setValIfUnfocused('va-unimed', m.va.unimed);
    setValIfUnfocused('va-debito-alimentacao', m.va.debitoAlimentacao);

    setValIfUnfocused('salario-raquel', m.raquel.salario);
    setValIfUnfocused('salario-pedro-santa-casa', m.pedro.santaCasa);
    setValIfUnfocused('salario-pedro-unimed', m.pedro.unimed);

    renderEntradasExtras('raquel', m.raquel);
    renderEntradasExtras('pedro', m.pedro);

    renderAllocList('raquel', m.raquel);
    renderAllocList('pedro', m.pedro);

    refreshSalariosSummaries();
  }

  function renderAllocList(personKey, personObj) {
    const listEl = document.getElementById(`alocacoes-${personKey}`);

    listEl.innerHTML = personObj.alocacoes
      .map((a) => `
        <div class="alloc-row ${a.pago ? 'is-paid' : ''} ${isLivreAlloc(a) ? 'is-livre' : ''}">
          <input type="text" value="${escapeHtml(a.nome)}" data-alloc-name="${personKey}:${a.id}" />
          <input type="text" inputmode="decimal" data-currency value="${fmtBRL(a.valor)}" class="num" data-alloc-val="${personKey}:${a.id}" />
          <button type="button" class="btn-pay-toggle ${a.pago ? 'paid' : ''}" data-alloc-paid="${personKey}:${a.id}">
            ${a.pago ? '✓ Pago' : 'Pendente'}
          </button>
          <button type="button" class="btn-icon" data-alloc-del="${personKey}:${a.id}" title="Remover">✕</button>
        </div>
      `)
      .join('');

    listEl.querySelectorAll('[data-alloc-name]').forEach((inp) => {
      const updateAllocName = () => {
        const [pk, id] = inp.dataset.allocName.split(':');
        const item = getMonthData()[pk].alocacoes.find((x) => x.id === id);
        if (item) {
          item.nome = inp.value;
          saveState();
          refreshSalariosSummaries();
        }
      };
      inp.oninput = updateAllocName;
      inp.onchange = updateAllocName;
    });

    listEl.querySelectorAll('[data-alloc-val]').forEach((inp) => {
      bindCurrencyInput(inp, (val) => {
        const [pk, id] = inp.dataset.allocVal.split(':');
        const m = getMonthData();
        const item = m[pk].alocacoes.find((x) => x.id === id);
        if (item) {
          item.valor = val;
          if (pk === 'pedro' && /alimenta/i.test(item.nome)) {
            const alimMatches = m.pedro.alocacoes.filter((a) => /alimenta/i.test(a.nome));
            if (alimMatches.length === 1) {
              m.va.debitoAlimentacao = val;
              const debitoInp = document.getElementById('va-debito-alimentacao');
              if (debitoInp && document.activeElement !== debitoInp) {
                debitoInp.value = fmtBRL(val);
              }
            }
          }
          saveState();
          refreshSalariosSummaries();
        }
      });
    });

    listEl.querySelectorAll('[data-alloc-paid]').forEach((btn) => {
      btn.onclick = () => {
        const [pk, id] = btn.dataset.allocPaid.split(':');
        const item = getMonthData()[pk].alocacoes.find((x) => x.id === id);
        if (item) { item.pago = !item.pago; saveState(); renderSalariosTab(); }
      };
    });

    listEl.querySelectorAll('[data-alloc-del]').forEach((btn) => {
      btn.onclick = () => {
        const [pk, id] = btn.dataset.allocDel.split(':');
        const m = getMonthData();
        m[pk].alocacoes = m[pk].alocacoes.filter((x) => x.id !== id);
        saveState();
        renderAll();
      };
    });
  }

  // =========================
  // ABA 4: CONTAS E CARTÕES
  // =========================
  function renderChecklistTab() {
    const m = getMonthData();
    const grid = document.getElementById('checklist-grid');

    const totalCount = m.contas.length;
    const paidCount = m.contas.filter((c) => c.pago).length;
    const paidTotal = m.contas.filter((c) => c.pago).reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const allTotal = m.contas.reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const remainingTotal = allTotal - paidTotal;
    const pct = totalCount > 0 ? Math.round((paidCount / totalCount) * 100) : 0;

    document.getElementById('checklist-progress-text').textContent = `${paidCount} de ${totalCount} pagas`;
    document.getElementById('checklist-paid-total').textContent = fmtBRL(paidTotal);
    document.getElementById('checklist-remaining-total').textContent = fmtBRL(remainingTotal);
    document.getElementById('checklist-all-total').textContent = fmtBRL(allTotal);
    document.getElementById('checklist-progress-bar').style.width = `${pct}%`;

    grid.innerHTML = m.contas
      .map((c) => `
        <article class="bill-card ${c.pago ? 'paid' : ''}">
          <div class="bill-info">
            <h4>${escapeHtml(c.nome)}</h4>
            <div class="bill-meta">Vencimento: ${escapeHtml(c.vencimento || '10/01/2027')}</div>
            <div class="bill-amount num">${fmtBRL(c.valor)}</div>
          </div>
          <div class="bill-actions">
            <button type="button" class="btn-pay-toggle ${c.pago ? 'paid' : ''}" data-toggle-bill="${c.id}">
              ${c.pago ? '✓ Pago' : 'Não pago'}
            </button>
            <div>
              <button type="button" class="btn-icon" data-edit-bill="${c.id}" title="Editar">✎</button>
              <button type="button" class="btn-icon" data-del-bill="${c.id}" title="Excluir">✕</button>
            </div>
          </div>
        </article>
      `)
      .join('');

    grid.querySelectorAll('[data-toggle-bill]').forEach((btn) => {
      btn.onclick = () => {
        const bill = getMonthData().contas.find((x) => x.id === btn.dataset.toggleBill);
        if (bill) {
          bill.pago = !bill.pago;
          saveState();
          renderChecklistTab();
          renderHeaderKPIs();
        }
      };
    });

    grid.querySelectorAll('[data-edit-bill]').forEach((btn) => {
      btn.onclick = () => openBillModal(btn.dataset.editBill);
    });

    grid.querySelectorAll('[data-del-bill]').forEach((btn) => {
      btn.onclick = () => {
        const mData = getMonthData();
        mData.contas = mData.contas.filter((x) => x.id !== btn.dataset.delBill);
        saveState();
        renderAll();
        showToast('Conta removida.');
      };
    });
  }

  function openBillModal(billId) {
    const bill = billId ? getMonthData().contas.find((c) => c.id === billId) : null;
    openModal(
      bill ? 'Editar Conta' : 'Nova Conta',
      `
        <div class="field-group">
          <label for="modal-bill-nome">Descrição</label>
          <input type="text" id="modal-bill-nome" value="${bill ? escapeHtml(bill.nome) : ''}" required />
        </div>
        <div class="field-group">
          <label for="modal-bill-valor">Valor (R$)</label>
          <input type="text" inputmode="decimal" data-currency id="modal-bill-valor" value="${fmtBRL(bill ? bill.valor : 0)}" required />
        </div>
        <div class="field-group">
          <label for="modal-bill-venc">Vencimento</label>
          <input type="text" id="modal-bill-venc" value="${bill ? escapeHtml(bill.vencimento) : '10/01/2027'}" />
        </div>
      `,
      () => {
        const nome = document.getElementById('modal-bill-nome').value.trim();
        const valor = parseBRLInput(document.getElementById('modal-bill-valor').value);
        const vencimento = document.getElementById('modal-bill-venc').value.trim() || '10/01/2027';
        if (!nome) return;
        if (bill) {
          bill.nome = nome;
          bill.valor = valor;
          bill.vencimento = vencimento;
        } else {
          getMonthData().contas.push({ id: uid(), nome, valor, vencimento, pago: false });
        }
        saveState();
        renderAll();
        showToast(bill ? 'Conta atualizada!' : 'Conta adicionada!');
      }
    );
  }

  // =========================
  // ABA 5: FATURAS E CATEGORIAS
  // =========================
  function buildCategoryOptionsHtml(selectedCat) {
    const current = selectedCat || 'Outros (Assinaturas + Saída)';
    const opts = INVOICE_CATEGORIES.includes(current)
      ? INVOICE_CATEGORIES
      : [...INVOICE_CATEGORIES, current];
    return opts
      .map((c) => `<option value="${escapeHtml(c)}" ${c === current ? 'selected' : ''}>${escapeHtml(c)}</option>`)
      .join('');
  }

  function refreshFaturasTotalsAndCategories() {
    const m = getMonthData();
    const totalInter = (m.faturas.inter || []).reduce((s, i) => s + (Number(i.valor) || 0), 0);
    const totalNubank = (m.faturas.nubank || []).reduce((s, i) => s + (Number(i.valor) || 0), 0);

    document.getElementById('total-fatura-inter').textContent = fmtBRL(totalInter);
    document.getElementById('total-fatura-nubank').textContent = fmtBRL(totalNubank);
    document.getElementById('total-faturas-geral').textContent = `Total: ${fmtBRL(totalInter + totalNubank)}`;

    const catGroups = {};
    [...(m.faturas.inter || []), ...(m.faturas.nubank || [])].forEach((item) => {
      const cat = item.categoria || 'Outros (Assinaturas + Saída)';
      if (!catGroups[cat]) catGroups[cat] = { total: 0, items: [] };
      catGroups[cat].total += Number(item.valor) || 0;
      catGroups[cat].items.push(item);
    });

    const catGrid = document.getElementById('categorias-resumo');
    catGrid.innerHTML = Object.entries(catGroups)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([cat, info]) => {
        const subItems = info.items
          .map((i) => `${escapeHtml(i.descricao || '(Sem descrição)')} (${fmtBRL(i.valor)})`)
          .join(' · ');
        return `
          <div class="cat-pill-card">
            <div class="cat-pill-top">
              <span><strong>${escapeHtml(cat)}</strong></span>
              <strong class="num">${fmtBRL(info.total)}</strong>
            </div>
            <div class="cat-pill-sub num">${subItems}</div>
          </div>
        `;
      })
      .join('');

    renderPanoramicaComplementar(m);
  }

  function renderFaturasTab() {
    const m = getMonthData();
    const renderCardList = (cardKey, listId) => {
      const items = m.faturas[cardKey] || [];
      document.getElementById(listId).innerHTML = items.length === 0
        ? '<p class="card-desc">Nenhum lançamento neste cartão.</p>'
        : items
            .map((item) => `
              <div class="invoice-item ${item.alerta ? 'is-alert' : ''}" data-inv-row="${cardKey}:${item.id}">
                <div class="invoice-item-row-top">
                  <input
                    type="text"
                    value="${escapeHtml(item.descricao)}"
                    placeholder="Descrição do gasto"
                    data-inv-desc="${cardKey}:${item.id}"
                    aria-label="Descrição do lançamento"
                  />
                  <input
                    type="text"
                    inputmode="decimal"
                    data-currency
                    value="${fmtBRL(item.valor)}"
                    placeholder="R$ 0,00"
                    class="num"
                    data-inv-val="${cardKey}:${item.id}"
                    aria-label="Valor do lançamento"
                  />
                  <button
                    type="button"
                    class="btn-alert-toggle ${item.alerta ? 'active' : ''}"
                    data-inv-alert="${cardKey}:${item.id}"
                    title="Marcar ou desmarcar alerta"
                    aria-label="Alternar alerta"
                  >⚠️</button>
                  <button type="button" class="btn-icon" data-del-inv="${cardKey}:${item.id}" title="Excluir">✕</button>
                </div>
                <div class="invoice-item-row-bottom">
                  <select data-inv-cat="${cardKey}:${item.id}" aria-label="Categoria do lançamento">
                    ${buildCategoryOptionsHtml(item.categoria)}
                  </select>
                </div>
              </div>
            `)
            .join('');
    };

    renderCardList('inter', 'lista-fatura-inter');
    renderCardList('nubank', 'lista-fatura-nubank');
    refreshFaturasTotalsAndCategories();

    document.querySelectorAll('[data-inv-desc]').forEach((inp) => {
      const updateDesc = () => {
        const [cardKey, id] = inp.dataset.invDesc.split(':');
        const item = (m.faturas[cardKey] || []).find((x) => x.id === id);
        if (item) {
          item.descricao = inp.value;
          saveState();
          refreshFaturasTotalsAndCategories();
        }
      };
      inp.oninput = updateDesc;
      inp.onchange = updateDesc;
    });

    document.querySelectorAll('[data-inv-val]').forEach((inp) => {
      bindCurrencyInput(inp, (val) => {
        const [cardKey, id] = inp.dataset.invVal.split(':');
        const item = (m.faturas[cardKey] || []).find((x) => x.id === id);
        if (item) {
          item.valor = val;
          saveState();
          refreshFaturasTotalsAndCategories();
        }
      });
    });

    document.querySelectorAll('[data-inv-cat]').forEach((sel) => {
      sel.onchange = () => {
        const [cardKey, id] = sel.dataset.invCat.split(':');
        const item = (m.faturas[cardKey] || []).find((x) => x.id === id);
        if (item) {
          item.categoria = sel.value;
          saveState();
          refreshFaturasTotalsAndCategories();
        }
      };
    });

    document.querySelectorAll('[data-inv-alert]').forEach((btn) => {
      btn.onclick = () => {
        const [cardKey, id] = btn.dataset.invAlert.split(':');
        const item = (m.faturas[cardKey] || []).find((x) => x.id === id);
        if (item) {
          item.alerta = !item.alerta;
          saveState();
          renderFaturasTab();
        }
      };
    });

    document.querySelectorAll('[data-del-inv]').forEach((btn) => {
      btn.onclick = () => {
        const [cardKey, id] = btn.dataset.delInv.split(':');
        m.faturas[cardKey] = m.faturas[cardKey].filter((x) => x.id !== id);
        saveState();
        renderFaturasTab();
        showToast('Lançamento removido.');
      };
    });
  }

  function openNewInvoiceItemModal(defaultCard = 'inter') {
    openModal(
      'Novo Gasto na Fatura',
      `
        <div class="field-group">
          <label for="modal-inv-card">Cartão</label>
          <select id="modal-inv-card">
            <option value="inter" ${defaultCard === 'inter' ? 'selected' : ''}>Inter</option>
            <option value="nubank" ${defaultCard === 'nubank' ? 'selected' : ''}>Nubank</option>
          </select>
        </div>
        <div class="field-group">
          <label for="modal-inv-desc">Descrição</label>
          <input type="text" id="modal-inv-desc" placeholder="Ex: Mercado, Farmácia..." required />
        </div>
        <div class="field-group">
          <label for="modal-inv-cat">Categoria</label>
          <select id="modal-inv-cat">
            ${buildCategoryOptionsHtml('Alimentação e Casa')}
          </select>
        </div>
        <div class="field-group">
          <label for="modal-inv-val">Valor (R$)</label>
          <input type="text" inputmode="decimal" data-currency id="modal-inv-val" placeholder="R$ 0,00" required />
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:600;">
          <input type="checkbox" id="modal-inv-alert" style="width:auto;" /> Marcar como destaque/alerta (ex: compra contestada)
        </label>
      `,
      () => {
        const card = document.getElementById('modal-inv-card').value;
        const descricao = document.getElementById('modal-inv-desc').value.trim();
        const categoria = document.getElementById('modal-inv-cat').value;
        const valor = parseBRLInput(document.getElementById('modal-inv-val').value);
        const alerta = document.getElementById('modal-inv-alert').checked;
        if (!descricao || valor <= 0) return;

        const m = getMonthData();
        m.faturas[card] = m.faturas[card] || [];
        m.faturas[card].push({ id: uid(), descricao, categoria, valor, alerta });
        saveState();
        renderFaturasTab();
        showToast('Gasto adicionado!');
      }
    );
  }

  // =========================
  // MODAL GENÉRICO
  // =========================
  function openModal(title, bodyHtml, onSave) {
    const backdrop = document.getElementById('modal-backdrop');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    backdrop.classList.remove('hidden');
    bindModalCurrencyInputs();

    const form = document.getElementById('modal-form');
    form.onsubmit = (e) => {
      e.preventDefault();
      onSave();
      closeModal();
    };
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  // =========================
  // EVENTOS GLOBAIS & SIDEBAR MOBILE
  // =========================
  function bindEvents() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const closeSidebar = () => {
      sidebar.classList.remove('open');
      backdrop.classList.add('hidden');
    };

    document.getElementById('btn-open-sidebar').onclick = () => {
      sidebar.classList.add('open');
      backdrop.classList.remove('hidden');
    };
    document.getElementById('btn-close-sidebar').onclick = closeSidebar;
    backdrop.onclick = closeSidebar;

    // Navegação Sidebar
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${tab}`).classList.add('active');
        document.getElementById('current-tab-subtitle').textContent = TAB_SUBTITLES[tab] || '';
        closeSidebar();
      };
    });

    // 2 Abas Centrais da Visão Panorâmica
    document.querySelectorAll('.pan-tab-btn').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.panTab;
        document.querySelectorAll('.pan-tab-btn').forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        document.querySelectorAll('.pan-subpanel').forEach((p) => p.classList.remove('active'));
        document.getElementById(`pan-tab-${target}`).classList.add('active');
      };
    });

    // Notas do Mês (salvamento automático por mês)
    const notesInput = document.getElementById('month-notes-input');
    const notesStatus = document.getElementById('notas-save-status');
    notesInput.oninput = () => {
      getMonthData().notas = notesInput.value;
      saveState();
      if (notesStatus) notesStatus.textContent = 'Salvo automaticamente';
    };
    document.getElementById('btn-clear-month-notes').onclick = () => {
      getMonthData().notas = '';
      notesInput.value = '';
      saveState();
      showToast('Notas do mês limpas.');
    };

    // Seletor de mês
    document.getElementById('global-month-select').onchange = (e) => {
      state.currentMonth = e.target.value;
      saveState();
      renderAll();
    };

    // Adicionar novo mês
    document.getElementById('btn-add-month').onclick = () => {
      openModal(
        'Adicionar Novo Mês',
        `
          <div class="field-group">
            <label for="modal-new-month-key">Código do Mês (AAAA-MM)</label>
            <input type="text" id="modal-new-month-key" value="2027-02" required />
          </div>
          <div class="field-group">
            <label for="modal-new-month-label">Nome de Exibição</label>
            <input type="text" id="modal-new-month-label" value="Fevereiro 2027" required />
          </div>
        `,
        () => {
          const key = document.getElementById('modal-new-month-key').value.trim();
          const label = document.getElementById('modal-new-month-label').value.trim();
          if (!key || !label) return;
          if (!state.meses[key]) {
            const base = JSON.parse(JSON.stringify(getMonthData()));
            base.label = label;
            base.notas = '';
            base.raquel.entradasExtras = [];
            base.pedro.entradasExtras = [];
            base.raquel.alocacoes.forEach((a) => (a.pago = false));
            base.pedro.alocacoes.forEach((a) => (a.pago = false));
            base.contas.forEach((c) => (c.pago = false));
            base.faturas = { inter: [], nubank: [] };
            state.meses[key] = normalizeMonthData(base, true);
          }
          state.currentMonth = key;
          saveState();
          renderAll();
          showToast(`Mês ${label} criado!`);
        }
      );
    };

    // Potes
    document.getElementById('btn-novo-pote').onclick = () => openPoteEditModal(null);

    // Salários, Entradas e VA (com máscara R$ e recálculo em tempo real por mês)
    bindCurrencyInput(document.getElementById('va-santa-casa'), (val) => {
      getMonthData().va.santaCasa = val;
      saveState();
      refreshSalariosSummaries();
    });
    bindCurrencyInput(document.getElementById('va-unimed'), (val) => {
      getMonthData().va.unimed = val;
      saveState();
      refreshSalariosSummaries();
    });
    bindCurrencyInput(document.getElementById('va-debito-alimentacao'), (val) => {
      const m = getMonthData();
      m.va.debitoAlimentacao = val;
      const alimMatches = m.pedro.alocacoes.filter((a) => /alimenta/i.test(a.nome));
      if (alimMatches.length === 1) {
        const alimItem = alimMatches[0];
        alimItem.valor = val;
        const allocInp = document.querySelector(`[data-alloc-val="pedro:${alimItem.id}"]`);
        if (allocInp && document.activeElement !== allocInp) {
          allocInp.value = fmtBRL(val);
        }
      }
      saveState();
      refreshSalariosSummaries();
    });
    bindCurrencyInput(document.getElementById('salario-raquel'), (val) => {
      getMonthData().raquel.salario = val;
      saveState();
      refreshSalariosSummaries();
    });
    bindCurrencyInput(document.getElementById('salario-pedro-santa-casa'), (val) => {
      getMonthData().pedro.santaCasa = val;
      saveState();
      refreshSalariosSummaries();
    });
    bindCurrencyInput(document.getElementById('salario-pedro-unimed'), (val) => {
      getMonthData().pedro.unimed = val;
      saveState();
      refreshSalariosSummaries();
    });

    document.querySelectorAll('[data-add-entrada]').forEach((btn) => {
      btn.onclick = () => {
        const pk = btn.dataset.addEntrada;
        const m = getMonthData();
        const newId = uid();
        m[pk].entradasExtras.push({ id: newId, nome: '', valor: 0 });
        saveState();
        renderSalariosTab();
        const nameInp = document.querySelector(`[data-extra-name="${pk}:${newId}"]`);
        if (nameInp) nameInp.focus();
      };
    });

    document.querySelectorAll('[data-add-alloc]').forEach((btn) => {
      btn.onclick = () => {
        const pk = btn.dataset.addAlloc;
        getMonthData()[pk].alocacoes.push({ id: uid(), nome: 'Nova alocação', valor: 0, pago: false });
        saveState();
        renderAll();
      };
    });

    // Contas & Faturas
    document.getElementById('btn-nova-conta').onclick = () => openBillModal(null);
    document.getElementById('btn-novo-lancamento').onclick = () => openNewInvoiceItemModal('inter');
    document.querySelectorAll('[data-add-inv-card]').forEach((btn) => {
      btn.onclick = () => openNewInvoiceItemModal(btn.dataset.addInvCard);
    });

    // Modal close
    document.getElementById('modal-close').onclick = closeModal;
    document.getElementById('modal-cancel').onclick = closeModal;
    document.getElementById('modal-backdrop').onclick = (e) => {
      if (e.target.id === 'modal-backdrop') closeModal();
    };

    // Backup Export / Import
    document.getElementById('btn-export-json').onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `financas-raquel-pedro-${state.currentMonth}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON exportado!');
    };

    document.getElementById('input-import-json').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.potes || !parsed.meses) throw new Error('Formato inválido');
          state = migrateCategories(parsed);
          saveState();
          renderAll();
          showToast('Backup restaurado com sucesso!');
        } catch (err) {
          showToast('Erro ao importar: arquivo JSON inválido.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };

    // Colar JSON do mês
    document.getElementById('btn-copy-template').onclick = () => {
      const template = {
        mes: '2027-02',
        label: 'Fevereiro 2027',
        va: {
          santaCasa: 200.00,
          unimed: 300.00,
          debitoAlimentacao: 1000.00
        },
        raquel: {
          salario: 2100.00,
          entradasExtras: []
        },
        pedro: {
          santaCasa: 0.00,
          unimed: 0.00,
          entradasExtras: []
        },
        faturas: {
          inter: [
            { descricao: 'Mercado Semanal', categoria: 'Alimentação e Casa', valor: 450.00, alerta: false }
          ],
          nubank: [
            { descricao: 'Pós-graduação', categoria: 'Estudos / Pós-graduação', valor: 70.00, alerta: false }
          ]
        }
      };
      document.getElementById('paste-month-json').value = JSON.stringify(template, null, 2);
      showToast('Modelo JSON preenchido!');
    };

    document.getElementById('btn-format-json').onclick = () => {
      const textarea = document.getElementById('paste-month-json');
      const statusEl = document.getElementById('json-import-status');
      const raw = textarea.value.trim();
      if (!raw) {
        statusEl.textContent = 'Cole um JSON antes de formatar.';
        statusEl.style.color = 'var(--text-muted)';
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        textarea.value = JSON.stringify(parsed, null, 2);
        statusEl.textContent = '✓ JSON válido e formatado!';
        statusEl.style.color = 'var(--emerald)';
        showToast('JSON formatado com sucesso!');
      } catch (err) {
        statusEl.textContent = `✕ JSON inválido: ${err.message}`;
        statusEl.style.color = 'var(--danger)';
      }
    };

    document.getElementById('btn-apply-month-json').onclick = () => {
      const raw = document.getElementById('paste-month-json').value.trim();
      const statusEl = document.getElementById('json-import-status');
      try {
        const data = JSON.parse(raw);
        const mesKey = data.mes || state.currentMonth;
        if (!state.meses[mesKey]) {
          const base = JSON.parse(JSON.stringify(getMonthData()));
          base.label = data.label || mesKey;
          base.notas = '';
          base.raquel.entradasExtras = [];
          base.pedro.entradasExtras = [];
          base.raquel.alocacoes.forEach((a) => (a.pago = false));
          base.pedro.alocacoes.forEach((a) => (a.pago = false));
          base.contas.forEach((c) => (c.pago = false));
          base.faturas = { inter: [], nubank: [] };
          state.meses[mesKey] = normalizeMonthData(base);
        }
        const target = state.meses[mesKey];
        if (data.label) target.label = data.label;
        if (typeof data.notas === 'string') target.notas = data.notas;
        if (data.va) target.va = { ...target.va, ...JSON.parse(JSON.stringify(data.va)) };
        if (data.raquel) target.raquel = { ...target.raquel, ...JSON.parse(JSON.stringify(data.raquel)) };
        if (data.pedro) {
          const incomingPedro = JSON.parse(JSON.stringify(data.pedro));
          const hasSplit = incomingPedro.santaCasa !== undefined || incomingPedro.unimed !== undefined;
          if (!hasSplit && incomingPedro.salario !== undefined) {
            target.pedro = {
              alocacoes: target.pedro.alocacoes || [],
              entradasExtras: [],
              ...incomingPedro
            };
          } else {
            target.pedro = { ...target.pedro, ...incomingPedro };
          }
        }
        if (data.contas) target.contas = JSON.parse(JSON.stringify(data.contas));
        if (data.faturas) {
          if (data.faturas.inter) {
            target.faturas.inter = data.faturas.inter.map((i) => ({ id: i.id || uid(), ...i }));
          }
          if (data.faturas.nubank) {
            target.faturas.nubank = data.faturas.nubank.map((i) => ({ id: i.id || uid(), ...i }));
          }
        }
        normalizeMonthData(target, true);
        state.currentMonth = mesKey;
        saveState();
        renderAll();
        statusEl.textContent = `✓ Aplicado em ${target.label}!`;
        statusEl.style.color = 'var(--emerald)';
        showToast(`Dados de ${target.label} atualizados!`);
      } catch (err) {
        statusEl.textContent = '✕ JSON inválido. Verifique a formatação.';
        statusEl.style.color = 'var(--danger)';
      }
    };

    // Reset
    document.getElementById('btn-reset-demo').onclick = () => {
      if (!confirm('Deseja restaurar todos os dados iniciais de referência? Isso substituirá alterações locais.')) return;
      state = createDefaultData();
      saveState();
      renderAll();
      showToast('Dados iniciais restaurados.');
    };
  }

  // Inicialização direta (sem tela de bloqueio)
  bindEvents();
  renderAll();
})();
