// OCM Filmes — quadros estilo Trello / ClickUp / Monday, com dados na nuvem (Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { abertura } from './abertura.js?v=25';

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (v) => BRL.format(Number(v) || 0);
const moneyInput = (v) => (v === '' || v == null ? '' : (Number(v) || 0).toFixed(2).replace('.', ','));
function parseMoney(s) {
  s = String(s ?? '').trim().replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s) || 0;
}
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const iniciais = (nome) => String(nome || '').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const today = () => isoDate(new Date());
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d); };
const diffDays = (iso) => Math.round((parseISO(iso) - parseISO(today())) / 86400000);
const fmtDate = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}` + (Number(y) !== new Date().getFullYear() ? `/${y.slice(2)}` : ''); };
const fmtDateFull = (iso) => (iso ? parseISO(iso).toLocaleDateString('pt-BR') : '');
const monthLabel = (ym) => cap(parseISO(ym + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
const shiftMonth = (ym, n) => { const d = parseISO(ym + '-01'); d.setMonth(d.getMonth() + n); return isoDate(d).slice(0, 7); };

const agoraHHMM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function prazoTxt(iso, done, hora) {
  if (!iso) return '';
  const h = hora ? ' ' + hora : '';
  if (done) return `<span class="kd ok">✓ ${fmtDate(iso)}</span>`;
  const n = diffDays(iso);
  if (n < 0) return `<span class="kd late">${fmtDate(iso)}${h} · atrasado</span>`;
  if (n === 0) return `<span class="kd ${hora && hora < agoraHHMM() ? 'late' : 'hoje'}">Hoje${h}</span>`;
  if (n === 1) return `<span class="kd prox">Amanhã${h}</span>`;
  return `<span class="kd">${fmtDate(iso)}${h}</span>`;
}
const quando = (c) => (c.prazo || '9999-99-99') + ' ' + (c.hora || '99:99');

/* =========================================================
   Cores e ícones
   ========================================================= */
const CORES = [
  { nome: 'Cinza', v: '#7c818c' }, { nome: 'Roxo', v: '#8a5cf5' }, { nome: 'Azul', v: '#2f7cf6' },
  { nome: 'Ciano', v: '#0ea5b7' }, { nome: 'Verde', v: '#1fa56a' }, { nome: 'Amarelo', v: '#d9a400' },
  { nome: 'Laranja', v: '#f07c12' }, { nome: 'Rosa', v: '#e2489a' }, { nome: 'Vermelho', v: '#e2483d' },
];
const COR = Object.fromEntries(CORES.map((c) => [c.nome, c.v]));
const LEMBRETES = [{ value: '', label: 'Sem lembrete' }, { value: '0', label: 'Na hora' }, { value: '5', label: '5 min antes' }, { value: '15', label: '15 min antes' }, { value: '30', label: '30 min antes' }, { value: '60', label: '1 hora antes' }, { value: '120', label: '2 horas antes' }, { value: '1440', label: '1 dia antes' }];
const PRIO = { Urgente: COR.Vermelho, Alta: COR.Laranja, Média: COR.Azul, Baixa: COR.Cinza };
const corDe = (s) => CORES[1 + (hash(s) % (CORES.length - 1))].v;

const ICON = {
  home: '<svg class="i" viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  boards: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 7v8M12 7v4M16 7v10"/></svg>',
  money: '<svg class="i" viewBox="0 0 24 24"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  mac: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  back: '<svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  more: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>',
  grupo: '<svg class="i" viewBox="0 0 24 24" width="16" height="16"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M17 14c2.5 0 4 1.8 4 4.5"/></svg>',
  text: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
};

/* =========================================================
   Dados
   ========================================================= */
const col = (nome, cor, extra = {}) => ({ id: uid(), nome, cor: COR[cor], ...extra });
const MODELOS = {
  simples: { nome: 'Simples (A fazer · Fazendo · Feito)', tipo: 'livre', cols: () => [col('A fazer', 'Cinza'), col('Fazendo', 'Azul'), col('Feito', 'Verde', { concluida: true })] },
  producao: { nome: 'Produção de vídeo', tipo: 'livre', cols: () => [col('A iniciar', 'Cinza'), col('Pré-produção', 'Roxo'), col('Captação', 'Azul'), col('Edição', 'Ciano'), col('Aprovação', 'Laranja'), col('Ajustes', 'Rosa'), col('Entregue', 'Verde', { concluida: true })] },
  orcamentos: { nome: 'Orçamentos', tipo: 'orcamentos', cols: () => [col('Rascunho', 'Cinza'), col('Enviado', 'Azul'), col('Negociando', 'Laranja'), col('Aprovado', 'Verde', { concluida: true }), col('Recusado', 'Vermelho', { concluida: true })] },
};

function novoCard(quadro, colunaId, titulo, extra = {}, ordem = 0) {
  return {
    id: uid(), quadroId: quadro.id, colunaId, ordem, titulo,
    descricao: '', area: 'trabalho', clienteId: '', prazo: '', prioridade: '', responsavel: '', link: '',
    checklist: [], hora: '', lembreteMin: '', numero: '', itens: [], desconto: 0, data: '', validade: '', condicoes: '', lancado: false,
    tipo: semAcento(quadro.nome || '').trim() === 'producao' ? 'projeto' : '', paiId: '', origem: 'manual',
    criadoEm: new Date().toISOString(), ...extra,
  };
}

/* ---------- nuvem (Supabase) ---------- */
const SUPA_URL = 'https://vckdipuixrsozkqlwzlf.supabase.co';
// chave pública (anon): só funciona junto com o login e as regras de acesso do banco
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZja2RpcHVpeHJzb3prcWx3emxmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0MjEzMDAsImV4cCI6MjEwOTk5NzMwMH0.Gubeo8H9RbiVUALk2gEt7qT4DlJ57pYE4w0E6calfoY';
const sb = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const TABELAS = {
  clientes: { id: 'id', nome: 'nome', contato: 'contato', email: 'email', telefone: 'telefone', obs: 'obs', area: 'area' },
  quadros: { id: 'id', nome: 'nome', cor: 'cor', tipo: 'tipo', posicao: 'posicao', colunas: 'colunas' },
  cards: {
    id: 'id', quadroId: 'quadro_id', colunaId: 'coluna_id', ordem: 'ordem', titulo: 'titulo', descricao: 'descricao',
    clienteId: 'cliente_id', prazo: 'prazo', prioridade: 'prioridade', responsavel: 'responsavel', link: 'link',
    checklist: 'checklist', numero: 'numero', itens: 'itens', desconto: 'desconto', data: 'data', validade: 'validade',
    condicoes: 'condicoes', lancado: 'lancado', hora: 'hora', lembreteMin: 'lembrete_min', area: 'area',
    tipo: 'tipo', paiId: 'pai_id', origem: 'origem',
  },
  lancamentos: { id: 'id', tipo: 'tipo', descricao: 'descricao', valor: 'valor', data: 'data', categoria: 'categoria', clienteId: 'cliente_id', pago: 'pago', cardId: 'card_id', conta: 'conta', origem: 'origem', conferir: 'conferir', waRef: 'wa_ref' },
};
const ORDEM = ['clientes', 'quadros', 'cards', 'lancamentos'];
const ANULAVEIS = new Set(['cliente_id', 'prazo', 'data', 'validade', 'card_id', 'numero', 'hora', 'lembrete_min', 'wa_ref', 'tipo', 'pai_id', 'origem']);
const NUMEROS = new Set(['desconto', 'valor', 'ordem', 'posicao']);
const estavel = (v) => (Array.isArray(v) ? `[${v.map(estavel).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + estavel(v[k])).join(',')}}` : JSON.stringify(v ?? null));

let sessao = null;      // login atual
// com login guardado no aparelho, a tela de entrar só aparece se o Supabase disser que a sessão acabou
// (antes ela piscava enquanto ele conferia a sessão guardada, às vezes renovando pela internet)
let sessaoConhecida = (() => { try { return !localStorage.getItem(`sb-${new URL(SUPA_URL).hostname.split('.')[0]}-auth-token`); } catch { return true; } })();
let ws = null;          // workspace (OCM Filmes)
let carregado = false;
let db = { clientes: [], quadros: [], cards: [], lancamentos: [] };
let snap = { clientes: new Map(), quadros: new Map(), cards: new Map(), lancamentos: new Map() };
let syncEstado = 'ok';  // ok | salvando | erro

function paraLinha(nome, o) {
  const r = { workspace_id: ws };
  for (const [k, c] of Object.entries(TABELAS[nome])) {
    let v = o[k];
    if (v === undefined) continue;
    if (ANULAVEIS.has(c) && (v === '' || v == null)) v = null;
    else if (c === 'lembrete_min') v = Number(v);
    if (NUMEROS.has(c)) v = Number(v) || 0;
    r[c] = v;
  }
  return r;
}
function deLinha(nome, r) {
  const o = {};
  for (const [k, c] of Object.entries(TABELAS[nome])) {
    let v = r[c];
    if (ANULAVEIS.has(c) && v == null) v = '';
    else if (c === 'hora') v = String(v).slice(0, 5);
    else if (c === 'lembrete_min') v = String(v);
    if (NUMEROS.has(c)) v = Number(v) || 0;
    o[k] = v;
  }
  if (r.criado_em) o.criadoEm = r.criado_em;
  if (r.atualizado_em) o.atualizadoEm = r.atualizado_em;
  return o;
}
const assinatura = (nome, o) => estavel(paraLinha(nome, o));

function marcarSync(estado) {
  syncEstado = estado;
  $$('.sync').forEach((el) => { el.className = 'sync ' + estado; el.title = { ok: 'Tudo salvo', salvando: 'Salvando…', erro: 'Sem conexão — tentando de novo' }[estado]; });
}

let syncTimer = null, syncando = false, syncDeNovo = false;
function save() { marcarSync('salvando'); clearTimeout(syncTimer); syncTimer = setTimeout(sincronizar, 300); }
function temPendente() {
  return ORDEM.some((n) => db[n].length !== snap[n].size || db[n].some((o) => snap[n].get(o.id) !== assinatura(n, o)));
}
async function sincronizar() {
  if (!ws) return;
  if (syncando) { syncDeNovo = true; return; }
  syncando = true;
  try {
    // limpa referências a coisas que foram apagadas
    const cardIds = new Set(db.cards.map((c) => c.id)), cliIds = new Set(db.clientes.map((c) => c.id)), qIds = new Set(db.quadros.map((q) => q.id));
    db.cards = db.cards.filter((c) => qIds.has(c.quadroId));
    db.cards.forEach((c) => { if (c.clienteId && !cliIds.has(c.clienteId)) c.clienteId = ''; });
    db.lancamentos.forEach((l) => { if (l.cardId && !cardIds.has(l.cardId)) l.cardId = ''; if (l.clienteId && !cliIds.has(l.clienteId)) l.clienteId = ''; });

    const mudou = {}, sumiu = {};
    for (const n of ORDEM) {
      const atual = new Map(db[n].map((o) => [o.id, assinatura(n, o)]));
      mudou[n] = [...atual].filter(([id, a]) => snap[n].get(id) !== a);
      sumiu[n] = [...snap[n].keys()].filter((id) => !atual.has(id));
    }
    for (const n of ORDEM) {
      if (!mudou[n].length) continue;
      const linhas = mudou[n].map(([id]) => paraLinha(n, db[n].find((o) => o.id === id)));
      const { error } = await sb.from(n).upsert(linhas);
      if (error) throw error;
      mudou[n].forEach(([id, a]) => snap[n].set(id, a));
    }
    for (const n of [...ORDEM].reverse()) {
      if (!sumiu[n].length) continue;
      const { error } = await sb.from(n).delete().in('id', sumiu[n]);
      if (error) throw error;
      sumiu[n].forEach((id) => snap[n].delete(id));
    }
    marcarSync('ok');
  } catch (e) {
    console.error('sincronizar', e);
    marcarSync('erro');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(sincronizar, 5000);
  } finally {
    syncando = false;
    if (syncDeNovo) { syncDeNovo = false; sincronizar(); }
  }
}

async function carregarTudo() {
  const novo = {};
  for (const n of ORDEM) {
    const { data, error } = await sb.from(n).select('*').eq('workspace_id', ws);
    if (error) throw error;
    novo[n] = data.map((r) => deLinha(n, r));
  }
  novo.quadros.sort((a, b) => a.posicao - b.posicao);
  db = novo;
  const { data: rs } = await sb.from('resumos').select('*').eq('workspace_id', ws).order('criado_em', { ascending: false }).limit(5);
  resumos = rs || [];
  try { const { data: cp, error: ce } = await sb.from('capas').select('*').eq('workspace_id', ws); capas = ce ? [] : (cp || []); } catch { capas = []; } // fora do snapshot e da sincronização
  // pasta do projeto gravada pelo OCM Tempo (fluxo oficial); lida à parte para nunca ser apagada ao salvar o card
  try { const { data: pj } = await sb.from('cards').select('id,projeto').eq('workspace_id', ws).not('projeto', 'is', null); projetos = new Map((pj || []).map((r) => [r.id, r.projeto])); } catch { projetos = new Map(); }
  await carregarTempos();
  await carregarMac().catch(() => {});
  for (const n of ORDEM) snap[n] = new Map(db[n].map((o) => [o.id, assinatura(n, o)]));
  carregado = true;
}

let canal = null;
let resumos = [];
let tempos = new Map(); // card_id -> segundos (vindo do rastreador do Mac)
let ultimos = new Map(); // card_id -> última vez que o Mac contou tempo nele
async function carregarTempos() {
  let { data, error } = await sb.from('tempo_por_card').select('card_id,segundos,ultimo').eq('workspace_id', ws);
  if (error) ({ data } = await sb.from('tempo_por_card').select('card_id,segundos').eq('workspace_id', ws));
  tempos = new Map((data || []).map((t) => [t.card_id, t.segundos]));
  ultimos = new Map((data || []).filter((t) => t.ultimo).map((t) => [t.card_id, t.ultimo]));
}
let tempoTimer = null;
const tempoMudou = () => { clearTimeout(tempoTimer); tempoTimer = setTimeout(async () => { await carregarTempos(); atualizarTela(); }, 2500); };
function duracao(seg) {
  const m = Math.round((seg || 0) / 60);
  if (m < 60) return m + 'min';
  return Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
}
function assinarAoVivo() {
  canal?.unsubscribe();
  canal = sb.channel('ws-' + ws);
  for (const n of ORDEM) {
    canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: n, filter: `workspace_id=eq.${ws}` }, (p) => chegou(n, p.new));
    canal.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: n, filter: `workspace_id=eq.${ws}` }, (p) => chegou(n, p.new));
    canal.on('postgres_changes', { event: 'DELETE', schema: 'public', table: n }, (p) => saiu(n, p.old?.id));
  }
  canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'resumos', filter: `workspace_id=eq.${ws}` }, (p) => { resumos.unshift(p.new); resumos = resumos.slice(0, 5); atualizarTela(); });
  canal.on('postgres_changes', { event: '*', schema: 'public', table: 'tempos', filter: `workspace_id=eq.${ws}` }, tempoMudou);
  canal.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'resumos' }, (p) => { resumos = resumos.filter((r) => r.id !== p.old?.id); atualizarTela(); });
  canal.on('postgres_changes', { event: '*', schema: 'public', table: 'mac_estado', filter: `workspace_id=eq.${ws}` }, (p) => macChegou(p.new));
  canal.on('postgres_changes', { event: '*', schema: 'public', table: 'aprovacoes', filter: `workspace_id=eq.${ws}` }, (p) => { aprovChegou(p.new?.id ? p.new : p.old, p.eventType === 'DELETE'); atualizarTela(); });
  canal.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'comandos', filter: `workspace_id=eq.${ws}` }, (p) => { if (['ok', 'erro', 'expirado'].includes(p.new?.status)) esperando.get(p.new.id)?.(p.new); });
  canal.subscribe();
}
function chegou(n, row) {
  const o = deLinha(n, row);
  const a = assinatura(n, o);
  if (snap[n].get(o.id) === a) return; // é o eco da nossa própria alteração
  const i = db[n].findIndex((x) => x.id === o.id);
  if (i >= 0) Object.assign(db[n][i], o); else db[n].push(o);
  if (n === 'quadros') db.quadros.sort((x, y) => x.posicao - y.posicao);
  snap[n].set(o.id, a);
  atualizarTela();
}
function saiu(n, id) {
  if (!id || !snap[n].has(id)) return;
  db[n] = db[n].filter((x) => x.id !== id);
  snap[n].delete(id);
  atualizarTela();
}
// não redesenha com a busca de conversas em uso (fecharia o teclado no meio da digitação)
function atualizarTela() { if (!sheet.open && !drag && document.activeElement?.id !== 'waBusca') render('leve'); }

async function iniciarSessao() {
  boasVindas(); // a abertura cobre o carregamento (antes vinha depois e o app piscava antes do "OCM")
  try {
    const { data, error } = await sb.rpc('entrar');
    if (error) throw error;
    ws = data;
    await carregarTudo();
    assinarAoVivo();
  } catch (e) {
    console.error(e);
    alert('Não consegui carregar seus dados: ' + (e.message || e));
  }
  render();
}

const quadro = (id) => db.quadros.find((q) => q.id === id);
const coluna = (q, id) => q?.colunas.find((c) => c.id === id);
const cliente = (id) => db.clientes.find((c) => c.id === id);
const cardsDe = (colId) => db.cards.filter((c) => c.colunaId === colId).sort((a, b) => a.ordem - b.ordem);
const concluido = (c) => !!coluna(quadro(c.quadroId), c.colunaId)?.concluida;
const orcTotal = (c) => (c.itens || []).reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.valor) || 0), 0) - (Number(c.desconto) || 0);
const clienteOpts = () => [{ value: '', label: 'Sem cliente' }, ...[...db.clientes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => ({ value: c.id, label: c.nome })), { value: '__novo', label: '+ Novo cliente…' }];
function novoCliente() {
  const nome = (prompt('Nome do novo cliente') || '').trim();
  if (!nome) return '';
  const c = { id: uid(), nome, contato: '', email: '', telefone: '', obs: '', area: ui.area === 'tudo' ? 'trabalho' : ui.area };
  db.clientes.push(c);
  return c.id;
}
function criarCard(q, colunaId, titulo, extra = {}) {
  const ordem = Math.max(-1, ...cardsDe(colunaId).map((c) => c.ordem)) + 1;
  const c = novoCard(q, colunaId, titulo, { area: areaInicial(extra.clienteId), ...extra }, ordem);
  if (q.tipo === 'orcamentos') {
    Object.assign(c, { data: today(), validade: addDays(today(), 15) });
    sb.rpc('proximo_orcamento', { ws }).then(({ data }) => {
      if (!data) return;
      c.numero = data; save();
      const chip = $('#numOrc'); if (chip) chip.textContent = ' · nº ' + data;
      atualizarTela();
    });
  }
  db.cards.push(c);
  save();
  return c;
}

/* =========================================================
   Folha (sheet) e formulários simples
   ========================================================= */
const sheet = $('#sheet');
const sheetForm = $('#sheetForm');
let aoFecharSheet = null;
sheet.addEventListener('close', () => { if (sheet.open) return; soltarVcapas(sheetForm); const f = aoFecharSheet; aoFecharSheet = null; f?.(); agendarVcapas(); });

const opts = (o) => (typeof o === 'function' ? o() : o).map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
function fieldHTML(f, v) {
  const id = 'f_' + f.name;
  const val = v ?? f.default ?? '';
  let input;
  switch (f.type) {
    case 'textarea': input = `<textarea id="${id}" name="${f.name}" rows="3">${esc(val)}</textarea>`; break;
    case 'select': input = `<select id="${id}" name="${f.name}">${opts(f.options).map((o) => `<option value="${esc(o.value)}"${o.value === val ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`; break;
    case 'checkbox': return `<label class="chk"><input type="checkbox" name="${f.name}"${val ? ' checked' : ''}> ${esc(f.label)}</label>`;
    case 'money': input = `<input id="${id}" name="${f.name}" inputmode="decimal" placeholder="0,00" value="${esc(moneyInput(val))}">`; break;
    case 'cor': return `<div class="field"><span>${esc(f.label)}</span><div class="colors">${CORES.map((c) => `<label title="${c.nome}"><input type="radio" name="${f.name}" value="${c.v}"${c.v === val ? ' checked' : ''}><span style="--c:${c.v}"></span></label>`).join('')}</div></div>`;
    default: input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(val)}"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}>`;
  }
  return `<label class="field" for="${id}"><span>${esc(f.label)}</span>${input}</label>`;
}
function readForm(form, fields) {
  const d = {};
  for (const f of fields) {
    const el = form.elements[f.name];
    if (!el) continue;
    if (f.type === 'checkbox') d[f.name] = el.checked;
    else if (f.type === 'money') d[f.name] = parseMoney(el.value);
    else if (f.type === 'cor') d[f.name] = el.value;
    else d[f.name] = el.value.trim();
  }
  return d;
}
function openForm({ title, fields, values = {}, onSave, onDelete, deleteLabel = 'Excluir' }) {
  soltarVcapas(sheetForm);
  sheetForm.innerHTML = `
    <div class="sheet-head"><button type="button" class="link" data-act="cancel">Cancelar</button><h2>${esc(title)}</h2><button type="submit" class="link strong">Salvar</button></div>
    <div class="sheet-body">${fields.map((f) => fieldHTML(f, values[f.name])).join('')}
      ${onDelete ? `<button type="button" class="btn danger block" data-act="delete" style="margin-top:24px">${esc(deleteLabel)}</button>` : ''}</div>`;
  sheetForm.onclick = (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'cancel') sheet.close();
    if (a === 'delete' && confirm('Tem certeza? Não dá para desfazer.')) { onDelete(); save(); sheet.close(); render(); }
  };
  sheetForm.oninput = sheetForm.onchange = null;
  sheetForm.onsubmit = (e) => {
    e.preventDefault();
    const data = readForm(sheetForm, fields);
    const falta = fields.filter((f) => f.required && !data[f.name]);
    if (falta.length) return alert('Preencha: ' + falta.map((f) => f.label).join(', '));
    if (data.clienteId === '__novo') data.clienteId = novoCliente();
    onSave(data); save(); sheet.close(); render();
  };
  aoFecharSheet = null;
  sheet.showModal();
}
function openChooser(title, itens) {
  soltarVcapas(sheetForm);
  sheetForm.innerHTML = `<div class="sheet-head"><button type="button" class="link" data-act="cancel">Fechar</button><h2>${esc(title)}</h2><span></span></div>
    <div class="sheet-body"><div class="choose">${itens.map((it, i) => `<button type="button" class="btn${it.danger ? ' danger' : ''}" data-i="${i}">${it.cor ? `<span class="sq" style="background:${it.cor}"></span>` : ''}${esc(it.label)}</button>`).join('')}</div></div>`;
  sheetForm.onclick = (e) => {
    if (e.target.closest('[data-act=cancel]')) return sheet.close();
    const i = e.target.closest('[data-i]')?.dataset.i;
    if (i != null) { sheet.close(); itens[i].run(); }
  };
  sheetForm.oninput = sheetForm.onchange = null;
  sheetForm.onsubmit = (e) => e.preventDefault();
  aoFecharSheet = null;
  sheet.showModal();
}

/* =========================================================
   Detalhe do cartão (salva sozinho, como no Trello)
   ========================================================= */
function itemRowHTML(it = {}) {
  return `<div class="item-row">
    <input name="it_desc" placeholder="Descrição" value="${esc(it.desc || '')}">
    <input name="it_qtd" inputmode="decimal" aria-label="Quantidade" value="${esc(it.qtd ?? 1)}">
    <input name="it_valor" inputmode="decimal" placeholder="Valor un." value="${esc(moneyInput(it.valor))}">
    <button type="button" class="iconbtn" data-act="rm-item" aria-label="Remover item">×</button></div>`;
}
function checklistHTML(c) {
  const ck = c.checklist || [];
  const feitos = ck.filter((i) => i.feito).length;
  return `${ck.length ? `<div class="ck-progress"><div style="width:${Math.round((feitos / ck.length) * 100)}%"></div></div>` : ''}
    ${ck.map((i) => `<div class="ck-item${i.feito ? ' feito' : ''}"><input type="checkbox" data-ck="${i.id}"${i.feito ? ' checked' : ''}><span>${esc(i.texto)}</span><button type="button" class="iconbtn" data-ck-rm="${i.id}" aria-label="Remover">×</button></div>`).join('')}
    <input class="ck-add" placeholder="+ Adicionar item e Enter" enterkeyhint="done" data-ck-add>`;
}

function openCard(id) {
  const c = db.cards.find((x) => x.id === id);
  if (!c) return;
  const q = quadro(c.quadroId);
  const isOrc = q.tipo === 'orcamentos';
  const colAtual = coluna(q, c.colunaId);
  const capaFicha = capaImg(c);
  // campos extras: os já preenchidos aparecem direto; os vazios ficam em "Mais opções"
  const extras = [
    { cheio: !!c.prioridade, html: fieldHTML({ name: 'prioridade', label: 'Prioridade', type: 'select', options: [{ value: '', label: 'Nenhuma' }, ...Object.keys(PRIO)] }, c.prioridade) },
    { cheio: !!c.responsavel, html: fieldHTML({ name: 'responsavel', label: 'Responsável', placeholder: 'Nome' }, c.responsavel) },
    { cheio: !!c.link, html: `${fieldHTML({ name: 'link', label: 'Link (Drive, Frame.io…)', type: 'url', placeholder: 'https://' }, c.link)}${c.link ? `<p style="margin:-6px 2px 14px"><a href="${esc(c.link)}" target="_blank" rel="noopener" class="pilula" style="margin-top:0">Abrir link ↗</a></p>` : ''}` },
    { cheio: !!c.checklist?.length, html: `<div class="field"><span>Checklist</span><div id="ck">${checklistHTML(c)}</div></div>` },
  ];

  soltarVcapas(sheetForm);
  sheetForm.innerHTML = `
    <div class="sheet-head">
      <span class="chipc" style="--c:${q.cor}">${esc(q.nome)}<span id="numOrc">${c.numero ? ` · nº ${esc(c.numero)}` : ''}</span></span>
      <span class="sh-origem">${isOrc ? '' : ORIGEM_NOME[origemDe(c)]}</span>
      <button type="button" class="sh-x vidro toque" data-act="close" aria-label="Fechar">${T3IC.x}</button>
    </div>
    <div class="sheet-body">
      ${capaFicha ? `<div class="sh-capa">${imgTag(capaFicha)}</div>` : ''}
      ${pastaDe(c) ? `<button type="button" class="pilula cheia sh-premiere" data-act="abrir-premiere">Abrir no Premiere</button>` : ''}
      <textarea class="card-title" name="titulo" rows="1" placeholder="Título do cartão">${esc(c.titulo)}</textarea>
      <label class="field status-big" style="--c:${colAtual?.cor}"><span>Status</span>
        <select name="colunaId" aria-label="Status">${q.colunas.map((k) => `<option value="${k.id}"${k.id === c.colunaId ? ' selected' : ''}>${esc(k.nome)}</option>`).join('')}</select></label>
      ${tempos.get(c.id) >= 60 ? `<p class="tempo-ficha">${duracao(tempos.get(c.id)).replace(/(\d)min/, '$1 min')} registrados</p>` : ''}
      <div class="field"><span>Área</span>${segHTML('data-act="area" data-v', AREAS.slice(1), areaDe(c), ' full')}</div>
      ${isOrc ? '' : `<div class="field"><span>Tipo</span>${segHTML('data-act="tipo" data-v', TIPOS, c.tipo || '', ' full tipos')}</div><div id="tipoBloco">${tipoBlocoHTML(c)}</div>`}
      <div class="grid3">
        ${fieldHTML({ name: 'prazo', label: isOrc ? 'Retorno até' : 'Prazo', type: 'date' }, c.prazo)}
        ${fieldHTML({ name: 'hora', label: 'Hora', type: 'time' }, c.hora)}
        ${fieldHTML({ name: 'lembreteMin', label: 'Lembrete', type: 'select', options: LEMBRETES }, c.lembreteMin)}
      </div>
      ${fieldHTML({ name: 'clienteId', label: 'Cliente', type: 'select', options: clienteOpts }, c.clienteId)}
      ${isOrc ? `
        <div class="field"><span>Itens do orçamento (descrição · qtd · valor unitário)</span>
          <div class="itens">${(c.itens?.length ? c.itens : [{}]).map(itemRowHTML).join('')}</div>
          <button type="button" class="btn sm" data-act="add-item">+ Item</button>
          <div class="itens-total" id="itensTotal"></div></div>
        <div class="grid2">
          ${fieldHTML({ name: 'desconto', label: 'Desconto (R$)', type: 'money' }, c.desconto)}
          ${fieldHTML({ name: 'validade', label: 'Proposta válida até', type: 'date' }, c.validade)}
        </div>
        ${fieldHTML({ name: 'condicoes', label: 'Condições de pagamento e prazos (vai no PDF)', type: 'textarea' }, c.condicoes)}
        <div class="actions">
          <button type="button" class="btn primary" data-act="pdf">Gerar PDF</button>
          <button type="button" class="btn" data-act="lancar"${c.lancado ? ' disabled' : ''}>${c.lancado ? '✓ Lançado no financeiro' : 'Lançar como a receber'}</button>
          <button type="button" class="btn" data-act="duplicar">Duplicar</button>
        </div>` : ''}
      ${fieldHTML({ name: 'descricao', label: isOrc ? 'Observações internas' : 'Descrição', type: 'textarea' }, c.descricao)}
      ${aprovacaoHTML(c)}
      ${extras.filter((x) => x.cheio).map((x) => x.html).join('')}
      ${extras.some((x) => !x.cheio) ? `<details class="mais"><summary>Mais opções</summary>${extras.filter((x) => !x.cheio).map((x) => x.html).join('')}</details>` : ''}
      <button type="button" class="btn danger block" data-act="delete" style="margin-top:28px">Excluir cartão</button>
    </div>`;

  const ta = $('.card-title', sheetForm);
  const autosize = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };

  const readItens = () => $$('.item-row', sheetForm).map((r) => ({
    desc: $('[name=it_desc]', r).value.trim(), qtd: parseMoney($('[name=it_qtd]', r).value) || 1, valor: parseMoney($('[name=it_valor]', r).value),
  })).filter((i) => i.desc || i.valor);

  const sync = () => {
    const f = sheetForm.elements;
    c.titulo = f.titulo.value.trim() || c.titulo;
    if (f.clienteId.value === '__novo') {
      const nid = novoCliente();
      f.clienteId.innerHTML = clienteOpts().map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
      f.clienteId.value = nid;
    }
    if (c.colunaId !== f.colunaId.value) {
      c.colunaId = f.colunaId.value;
      c.ordem = Math.max(-1, ...cardsDe(c.colunaId).filter((x) => x.id !== c.id).map((x) => x.ordem)) + 1;
      $('.status-big', sheetForm).style.setProperty('--c', coluna(q, c.colunaId).cor);
    }
    if (f.hora.value && !f.prazo.value) f.prazo.value = today();
    if (f.hora.value && !c.hora && !f.lembreteMin.value) f.lembreteMin.value = '30';
    if (!f.hora.value) f.lembreteMin.value = '';
    if (f.paiId) c.paiId = f.paiId.value;
    Object.assign(c, { hora: f.hora.value, lembreteMin: f.lembreteMin.value, clienteId: f.clienteId.value, prazo: f.prazo.value, prioridade: f.prioridade.value, responsavel: f.responsavel.value.trim(), descricao: f.descricao.value, link: f.link.value.trim() });
    if (isOrc) {
      Object.assign(c, { itens: readItens(), desconto: parseMoney(f.desconto.value), validade: f.validade.value, condicoes: f.condicoes.value });
      $('#itensTotal', sheetForm).textContent = `Total: ${money(orcTotal(c))}`;
    }
    save();
  };

  sheetForm.oninput = (e) => { if (e.target === ta) autosize(); if (!e.target.matches('[data-ck-add]')) sync(); };
  sheetForm.onchange = (e) => {
    const ck = e.target.closest('[data-ck]');
    if (ck) { const it = c.checklist.find((i) => i.id === ck.dataset.ck); it.feito = ck.checked; save(); $('#ck', sheetForm).innerHTML = checklistHTML(c); return; }
    if (!e.target.matches('[data-ck-add]')) sync();
  };
  sheetForm.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-ck-add]')) {
      e.preventDefault();
      const texto = e.target.value.trim();
      if (!texto) return;
      (c.checklist ||= []).push({ id: uid(), texto, feito: false });
      save();
      $('#ck', sheetForm).innerHTML = checklistHTML(c);
      $('[data-ck-add]', sheetForm).focus();
    }
    if (e.key === 'Enter' && e.target === ta) { e.preventDefault(); ta.blur(); }
  };
  sheetForm.onclick = (e) => {
    const rm = e.target.closest('[data-ck-rm]');
    if (rm) { c.checklist = c.checklist.filter((i) => i.id !== rm.dataset.ckRm); save(); $('#ck', sheetForm).innerHTML = checklistHTML(c); return; }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (!a) return;
    if (a === 'close') sheet.close();
    if (a === 'area') {
      c.area = e.target.closest('[data-v]').dataset.v; save();
      $$('[data-act=area]', sheetForm).forEach((b) => b.classList.toggle('on', b.dataset.v === c.area));
    }
    if (a === 'tipo') {
      const v = e.target.closest('[data-v]').dataset.v;
      c.tipo = c.tipo === v ? '' : v;
      if (c.tipo === 'projeto') c.paiId = '';
      save();
      $$('[data-act=tipo]', sheetForm).forEach((b) => b.classList.toggle('on', b.dataset.v === c.tipo));
      $('#tipoBloco', sheetForm).innerHTML = tipoBlocoHTML(c);
    }
    if (a === 'abrir-ligado') { const id = e.target.closest('[data-id]').dataset.id; sheet.close(); setTimeout(() => openCard(id), 50); }
    if (a === 'aprov-copiar') { navigator.clipboard?.writeText(e.target.dataset.link).then(() => { e.target.textContent = '✓ Copiado'; }, () => prompt('Copie o link:', e.target.dataset.link)); }
    if (a === 'abrir-premiere') {
      const b = e.target.closest('button'); b.disabled = true; b.textContent = 'Abrindo no Mac…';
      macCmd('abrir', { caminho: pastaDe(c) }).then((r) => { b.textContent = r.status === 'ok' ? '✓ ' + respTxt(r) : respTxt(r); b.disabled = false; setTimeout(() => { b.textContent = 'Abrir no Premiere'; }, 5000); });
    }
    if (a === 'aprov-premiere') {
      const b = e.target; b.disabled = true; b.textContent = 'Mandando ao Mac…';
      macCmd('marcadores', { card_id: c.id }).then((r) => { b.textContent = r.status === 'ok' ? '✓ ' + respTxt(r) : respTxt(r); b.disabled = false; });
    }
    if (a === 'add-item') { $('.itens', sheetForm).insertAdjacentHTML('beforeend', itemRowHTML()); $('.item-row:last-child input', sheetForm).focus(); }
    if (a === 'rm-item') { e.target.closest('.item-row').remove(); sync(); }
    if (a === 'pdf') { sync(); imprimirOrcamento(c); }
    if (a === 'lancar') {
      sync();
      if (!orcTotal(c)) return alert('O orçamento está sem valor.');
      db.lancamentos.push({ id: uid(), tipo: 'Entrada', descricao: `${c.titulo} (orç. ${c.numero})`, valor: orcTotal(c), data: c.prazo || today(), categoria: 'Projeto', clienteId: c.clienteId, pago: false, cardId: c.id, conta: 'empresa', origem: 'app', conferir: false, waRef: '' });
      c.lancado = true; save();
      e.target.textContent = '✓ Lançado no financeiro'; e.target.disabled = true;
    }
    if (a === 'duplicar') {
      sync();
      const novo = criarCard(q, q.colunas[0].id, c.titulo + ' (cópia)', { clienteId: c.clienteId, descricao: c.descricao, prioridade: c.prioridade, area: c.area });
      Object.assign(novo, { itens: structuredClone(c.itens || []), desconto: c.desconto, condicoes: c.condicoes });
      save(); sheet.close(); setTimeout(() => openCard(novo.id), 50);
    }
    if (a === 'delete' && confirm('Excluir este cartão? Não dá para desfazer.')) {
      db.cards = db.cards.filter((x) => x.id !== c.id); save(); sheet.close();
    }
  };
  sheetForm.onsubmit = (e) => e.preventDefault();
  aoFecharSheet = () => render('leve');
  sheet.showModal();
  autosize();
  capasPos();
  agendarVcapas(0);
  carregarComentarios(c);
  if (isOrc) $('#itensTotal', sheetForm).textContent = `Total: ${money(orcTotal(c))}`;
  $('.sheet-body', sheetForm).scrollTop = 0;
  if (!c.titulo) ta.focus();
}

/* =========================================================
   Formulários de quadro, coluna, cliente, lançamento
   ========================================================= */
function novoQuadro() {
  openForm({
    title: 'Novo quadro',
    fields: [
      { name: 'nome', label: 'Nome do quadro', required: true, placeholder: 'Ex.: Projeto do cliente X' },
      { name: 'modelo', label: 'Colunas iniciais', type: 'select', options: Object.entries(MODELOS).map(([k, m]) => ({ value: k, label: m.nome })) },
      { name: 'cor', label: 'Cor', type: 'cor' },
    ],
    values: { cor: CORES[1 + (db.quadros.length % (CORES.length - 1))].v },
    onSave: (d) => {
      const m = MODELOS[d.modelo];
      const q = { id: uid(), nome: d.nome, cor: d.cor || COR.Azul, tipo: m.tipo, colunas: m.cols(), posicao: Math.max(-1, ...db.quadros.map((x) => x.posicao || 0)) + 1 };
      db.quadros.push(q);
      setTimeout(() => { location.hash = '#quadro/' + q.id; });
    },
  });
}
function editarQuadro(q) {
  openForm({
    title: 'Editar quadro',
    fields: [{ name: 'nome', label: 'Nome', required: true }, { name: 'cor', label: 'Cor', type: 'cor' }],
    values: q,
    onSave: (d) => Object.assign(q, d),
    deleteLabel: 'Excluir quadro e todos os cartões',
    onDelete: () => {
      db.cards = db.cards.filter((c) => c.quadroId !== q.id);
      db.quadros = db.quadros.filter((x) => x.id !== q.id);
      setTimeout(() => { location.hash = '#quadros'; });
    },
  });
}
function editarColuna(q, colId) {
  const k = colId ? coluna(q, colId) : null;
  openForm({
    title: k ? 'Editar coluna' : 'Nova coluna',
    fields: [
      { name: 'nome', label: 'Nome', required: true },
      { name: 'cor', label: 'Cor', type: 'cor' },
      { name: 'concluida', label: 'Cartões aqui contam como concluídos', type: 'checkbox' },
      ...(k ? [{ name: 'posicao', label: 'Posição', type: 'select', options: q.colunas.map((_, i) => ({ value: String(i), label: `${i + 1}ª coluna` })) }] : []),
    ],
    values: k ? { ...k, posicao: String(q.colunas.indexOf(k)) } : { cor: COR.Cinza },
    onSave: (d) => {
      if (!k) { q.colunas.push({ id: uid(), nome: d.nome, cor: d.cor || COR.Cinza, concluida: d.concluida }); return; }
      Object.assign(k, { nome: d.nome, cor: d.cor || k.cor, concluida: d.concluida });
      const i = Number(d.posicao);
      q.colunas = q.colunas.filter((x) => x !== k);
      q.colunas.splice(i, 0, k);
    },
    deleteLabel: 'Excluir coluna',
    onDelete: k ? () => {
      if (q.colunas.length === 1) return alert('O quadro precisa de pelo menos uma coluna.');
      const destino = q.colunas.find((x) => x !== k);
      db.cards.filter((c) => c.colunaId === k.id).forEach((c) => { c.colunaId = destino.id; });
      q.colunas = q.colunas.filter((x) => x !== k);
    } : null,
  });
}
const F_CLIENTE = [
  { name: 'nome', label: 'Nome', required: true },
  { name: 'contato', label: 'Pessoa de contato' },
  { name: 'telefone', label: 'Telefone / WhatsApp', type: 'tel' },
  { name: 'email', label: 'E-mail', type: 'email' },
  { name: 'area', label: 'Área', type: 'select', options: [{ value: 'trabalho', label: 'Trabalho' }, { value: 'pessoal', label: 'Pessoal' }, { value: 'rec', label: 'REC (cartões novos dele nascem REC)' }] },
  { name: 'obs', label: 'Observações', type: 'textarea' },
];
function editarCliente(id) {
  const c = id ? cliente(id) : null;
  openForm({
    title: c ? 'Editar cliente' : 'Novo cliente', fields: F_CLIENTE, values: c || { area: ui.area === 'tudo' ? 'trabalho' : ui.area },
    onSave: (d) => (c ? Object.assign(c, d) : db.clientes.push({ id: uid(), ...d })),
    onDelete: c ? () => {
      db.clientes = db.clientes.filter((x) => x.id !== id);
      db.cards.forEach((k) => { if (k.clienteId === id) k.clienteId = ''; });
    } : null,
  });
}
const CATEGORIAS = ['Projeto', 'Diária', 'Edição', 'Equipe/freela', 'Equipamento', 'Software', 'Transporte', 'Alimentação', 'Impostos', 'Outros'];
function editarLancamento(id, defaults = {}) {
  const l = id ? db.lancamentos.find((x) => x.id === id) : null;
  openForm({
    title: l ? 'Editar lançamento' : 'Novo lançamento',
    fields: [
      { name: 'tipo', label: 'Tipo', type: 'select', options: ['Entrada', 'Saída'] },
      { name: 'descricao', label: 'Descrição', required: true },
      { name: 'valor', label: 'Valor (R$)', type: 'money', required: true },
      { name: 'data', label: 'Data (vencimento ou pagamento)', type: 'date' },
      { name: 'categoria', label: 'Categoria', type: 'select', options: CATEGORIAS },
      { name: 'clienteId', label: 'Cliente', type: 'select', options: clienteOpts },
      { name: 'conta', label: 'Conta', type: 'select', options: [{ value: 'empresa', label: 'Empresa' }, { value: 'pessoal', label: 'Pessoal' }] },
      { name: 'pago', label: 'Já recebido / pago', type: 'checkbox' },
    ],
    values: l || { tipo: 'Entrada', data: today(), categoria: 'Projeto', conta: 'empresa', ...defaults },
    // editar um lançamento "para conferir" já conta como conferido
    onSave: (d) => (l ? Object.assign(l, d, { conferir: false }) : db.lancamentos.push({ id: uid(), origem: 'app', conferir: false, waRef: '', ...d })),
    onDelete: l ? () => { db.lancamentos = db.lancamentos.filter((x) => x.id !== id); } : null,
  });
}

/* =========================================================
   Peças de interface
   ========================================================= */
function kcardHTML(c, q) {
  const cli = cliente(c.clienteId);
  const ck = c.checklist || [];
  const feitos = ck.filter((i) => i.feito).length;
  const done = !!coluna(q, c.colunaId)?.concluida;
  const valor = q.tipo === 'orcamentos' && orcTotal(c) ? money(orcTotal(c)) : '';
  const areaChip = ui.area === 'tudo' && areaDe(c) !== 'trabalho' ? `<span class="kd area">${AREA_NOME[areaDe(c)]}</span>` : '';
  const im = capaImg(c);
  const thumb = im ? `<div class="kth">${imgTag(im)}</div>` : `<div class="kth sem">${esc(iniciais(cli?.nome || rotulo(c).who) || '·')}</div>`;
  return `<article class="kcard${done ? ' done' : ''}${c.prazo === today() && !done ? ' hoje' : ''}" data-card="${c.id}">
    ${thumb}
    <div class="kb">
      ${c.prioridade || c.numero ? `<div class="labels">${c.numero ? `<span class="knum">Nº ${esc(c.numero)}</span>` : ''}${c.prioridade ? `<span class="label" style="--c:${PRIO[c.prioridade]}">${esc(c.prioridade)}</span>` : ''}</div>` : ''}
      <div class="kt">${esc(c.titulo)}</div>
      ${valor ? `<div class="kval">${valor}</div>` : ''}
      ${ck.length ? `<div class="kck"><span style="width:${Math.round((feitos / ck.length) * 100)}%"></span></div>` : ''}
      <div class="km">${[
        c.tipo && c.tipo !== 'projeto' && c.tipo !== 'tarefa' ? `<span class="kd tipo t-${c.tipo}">${TIPO_NOME[c.tipo]}</span>` : '',
        prazoTxt(c.prazo, done, c.hora),
        areaChip,
        tempos.get(c.id) >= 60 ? `<span class="kd tempo" title="Tempo registrado no Mac">${T3IC.relogio}${duracao(tempos.get(c.id)).replace(/(\d)min/, '$1 min')}</span>` : '',
        ck.length ? `<span class="kd${feitos === ck.length ? ' ok' : ''}">${feitos}/${ck.length}</span>` : '',
        c.descricao ? `<span class="kd" title="Tem descrição">${ICON.text}</span>` : '',
        cli ? `<span class="kcli">${esc(cli.nome)}</span>` : '',
      ].join('')}</div>
    </div>
    ${c.responsavel ? `<span class="resp" title="${esc(c.responsavel)}">${esc(iniciais(c.responsavel))}</span>` : ''}
  </article>`;
}

/* =========================================================
   Telas
   ========================================================= */
const lerLS = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const gravaLS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem storage */ } };
const ui = { modo: {}, filtroCli: {}, mes: today().slice(0, 7), area: lerLS('ocm-area', 'tudo'), conta: lerLS('ocm-conta', 'empresa'), waBusca: '', waTodas: false, atrTodos: false, waAberto: false, areaMenu: false, apMenu: false, antes: new Map() };
const AREAS = [{ value: 'tudo', label: 'Tudo' }, { value: 'trabalho', label: 'Trabalho' }, { value: 'pessoal', label: 'Pessoal' }, { value: 'rec', label: 'REC' }];
const AREA_NOME = { trabalho: 'Trabalho', pessoal: 'Pessoal', rec: 'REC' };
const areaDe = (c) => c.area || 'trabalho';
const noFiltro = (c) => ui.area === 'tudo' || areaDe(c) === ui.area;
const areaInicial = (clienteId) => (ui.area !== 'tudo' ? ui.area : cliente(clienteId)?.area || 'trabalho');
// tipos de card: o projeto de vídeo é o principal; captação, reunião e tarefa podem ficar ligados a ele
const TIPOS = [{ value: 'projeto', label: 'Projeto' }, { value: 'captacao', label: 'Captação' }, { value: 'reuniao', label: 'Reunião' }, { value: 'alteracao', label: 'Alteração' }, { value: 'tarefa', label: 'Tarefa' }];
const TIPO_NOME = Object.fromEntries(TIPOS.map((t) => [t.value, t.label]));
const ORIGEM_NOME = { whatsapp: 'Veio do WhatsApp', tempo: 'Criado pelo OCM Tempo', manual: 'Criado por você' };
const origemDe = (c) => c.origem || (/^via WhatsApp/.test(c.descricao || '') ? 'whatsapp' : /^Criado sozinho pelo OCM Tempo/.test(c.descricao || '') ? 'tempo' : 'manual');
const projetosAbertos = (fora) => db.cards.filter((x) => x.tipo === 'projeto' && x.id !== fora && !concluido(x)).sort((a, b) => rotulo(a).who.localeCompare(rotulo(b).who) || a.titulo.localeCompare(b.titulo));
function tipoBlocoHTML(c) {
  if (c.tipo === 'projeto') {
    const filhos = db.cards.filter((x) => x.paiId === c.id).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9'));
    if (!filhos.length) return '';
    return `<div class="field"><span>Ligados a este projeto</span><div class="ligados">${filhos.map((x) => `<button type="button" class="ligado${concluido(x) ? ' feito' : ''}" data-act="abrir-ligado" data-id="${x.id}"><em>${esc(TIPO_NOME[x.tipo] || 'Card')}</em><b>${esc(rotulo(x).titulo)}</b><span>${esc([x.prazo ? fmtDate(x.prazo) : '', x.hora ? fmtHora(x.hora) : ''].filter(Boolean).join(' · '))}</span></button>`).join('')}</div></div>`;
  }
  const pai = c.paiId && db.cards.find((x) => x.id === c.paiId);
  const lista = projetosAbertos(c.id);
  if (pai && !lista.includes(pai)) lista.unshift(pai);
  return fieldHTML({ name: 'paiId', label: 'Projeto', type: 'select', options: [{ value: '', label: '— nenhum —' }, ...lista.map((x) => ({ value: x.id, label: [rotulo(x).who, rotulo(x).titulo].filter(Boolean).join(' · ') }))] }, c.paiId || '');
}
const segHTML = (attr, itens, atual, extra = '') => `<div class="seg${extra}">${itens.map((i) => `<button type="button" class="${i.value === atual ? 'on' : ''}" ${attr}="${i.value}">${esc(i.label)}</button>`).join('')}</div>`;
const CONTAS = [{ value: 'empresa', label: 'Empresa' }, { value: 'pessoal', label: 'Pessoal' }, { value: 'tudo', label: 'Tudo' }];
const contaOk = (l) => ui.conta === 'tudo' || (l.conta || 'empresa') === ui.conta;
const relativo = (iso) => {
  if (!iso) return 'sem atividade';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.floor(m / 60)} h`;
  if (m < 10080) return `há ${Math.floor(m / 1440)} d`;
  return fmtDate(isoDate(new Date(iso)));
};
const hhmm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/* ---------- peças do visual v3 das outras telas (telas.css) ---------- */
const T3IC = {
  x: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  voltar: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  avanca: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  pontos: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>',
  relogio: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  lupa: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 6.1"/><path d="M20 4v7h-7"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  pasta: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  exportar: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  sol: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cadeado: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  lua: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5z"/></svg>',
  aviao: '<svg viewBox="0 0 24 24"><path d="M21 3L3 10.5l7 2.5 2.5 7z"/><path d="M21 3L10 13"/></svg>',
  prancheta: '<svg viewBox="0 0 24 24"><rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5h6V7H9z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8.5 5v14M15.5 5v14"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7.5 4.5v15l12-7.5z"/></svg>',
};
// filtro de área das outras telas: a mesma pílula do Início, mas no fluxo da página (estado de aberto próprio: ui.apMenu)
const areaPillHTML = () => `<div class="ap-wrap"><button type="button" class="ap vidro toque" data-i3="ap-menu" aria-label="Filtrar por área"><span>${esc(AREAS.find((a) => a.value === ui.area)?.label || 'Tudo')}</span>${I3IC.baixo}</button>
  <div class="ap-menu"${ui.apMenu ? '' : ' hidden'}>${AREAS.map((a) => `<button type="button" data-area="${a.value}" class="${a.value === ui.area ? 'on' : ''}">${esc(a.label)}${I3IC.ok}</button>`).join('')}</div></div>`;
const secH = (t, n) => `<div class="sec-h">${t}${n != null && n !== '' ? `<span class="cnt">${n}</span>` : ''}</div>`;
const estadoP = (t) => `<div class="i3 pg"><p class="estado-p">${t}</p></div>`;
// prazo em texto simples (mesma regra do prazoTxt): t = texto, k = late | hoje | prox | ok | ''
function prazoPlano(iso, done, hora) {
  if (!iso) return null;
  const h = hora ? ' ' + hora : '';
  if (done) return { t: '✓ ' + fmtDate(iso), k: 'ok' };
  const n = diffDays(iso);
  if (n < 0) return { t: `${fmtDate(iso)}${h} · atrasado`, k: 'late' };
  if (n === 0) return { t: 'Hoje' + h, k: hora && hora < agoraHHMM() ? 'late' : 'hoje' };
  if (n === 1) return { t: 'Amanhã' + h, k: 'prox' };
  return { t: fmtDate(iso) + h, k: '' };
}
const durTxt = (seg) => duracao(seg).replace(/(\d)min/, '$1 min');
// capas das outras telas e da folha: preenche o que já está em cache e busca o resto
function capasPos() {
  preencherImgs();
  const ps = $$('#view img[data-capa], #sheet img[data-capa]').map((im) => im.dataset.capa);
  if (ps.some((p) => !capaUrls.has(p))) resolverCapas(ps).then(preencherImgs);
}

function resumoMes(ym) {
  const ls = db.lancamentos.filter((l) => !l.conferir && contaOk(l) && (l.data || '').startsWith(ym));
  const soma = (f) => ls.filter(f).reduce((s, l) => s + (Number(l.valor) || 0), 0);
  return { ls, entRec: soma((l) => l.tipo === 'Entrada' && l.pago), entPrev: soma((l) => l.tipo === 'Entrada'), saiPag: soma((l) => l.tipo === 'Saída' && l.pago), saiPrev: soma((l) => l.tipo === 'Saída') };
}

/* =========================================================
   Início premium v3 (portado do protótipo inicio-premium-v3)
   O topo (ambiente, borda, avatar, pílula de área e destaque) vive em #i3-topo, fora do #view,
   e é criado uma vez; as seções ficam no #view e podem ser redesenhadas à vontade.
   ========================================================= */
const CAPTURA = new URLSearchParams(location.search).has('captura');
if (CAPTURA) document.documentElement.classList.add('captura');
// rolagem presa no CSS (Safari 26+, Chrome): a faixa de vídeos e a paralaxe andam junto com o dedo, sem esperar o JS
let SD = !CAPTURA && !!window.CSS?.supports?.('animation-timeline', '--x') && CSS.supports('timeline-scope', '--x') && CSS.supports('animation-range', '0px 1000px') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
if (SD) document.documentElement.classList.add('sd');
const I3IC = {
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  nota: '<svg viewBox="0 0 24 24"><path d="M13 3.2a.9.9 0 0 1 1.2-.85l4.3 1.45c.6.2 1 .76 1 1.4v2.1a.9.9 0 0 1-1.2.85L14.8 7v10.2c0 2.2-1.9 3.8-4.1 3.8-2 0-3.5-1.3-3.5-3 0-1.9 1.8-3.3 4-3.3.7 0 1.3.1 1.8.4z"/></svg>',
  chev: '<svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>',
  baixo: '<svg viewBox="0 0 16 16"><path d="M3 6l5 5 5-5"/></svg>',
};
const I3 = {
  el: null, hero: null, palco: null, faixa: null, trilho: null, pontosEl: null, borda: null, amb: null, pill: null, menu: null, ini: null,
  slides: [], key: null, videos: [], pontos: [], fills: [], dados: null,
  atual: 0, decorrido: 0, ultimo: 0, segurando: false, indo: false, noAr: true, tempoIndo: 0, suf: null,
  ativo: false, raf: 0, pedido: false, assenta: 0, aVal: '', tfVal: null,
};

/* ---------- textos e nomes ---------- */
const normT = (s) => semAcento(s).replace(/\s+/g, ' ').trim();
const fmtHora = (h) => { if (!h) return ''; const [hh, mm] = h.split(':'); return Number(hh) + 'h' + (mm && mm !== '00' ? mm : ''); };
const porHora = (a, b) => (a.hora || '99:99').localeCompare(b.hora || '99:99');
const porPrazo = (a, b) => a.prazo.localeCompare(b.prazo) || porHora(a, b);
const DIAS_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_LONGO = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const mesLongo = (iso) => parseISO(iso).toLocaleDateString('pt-BR', { month: 'long' });
const diaLocal = (iso) => (iso ? isoDate(new Date(iso)) : '');

// nome de exibição: "Cliente: título" e "Cliente - título" viram só o título; o cliente vai para a linha de baixo
function rotulo(c) {
  const cn = cliente(c.clienteId)?.nome || '';
  let titulo = c.titulo || 'Sem título', label = '';
  let m = titulo.match(/^([^:]{2,30}):\s+(.+)$/);
  if (m && (!cn || normT(m[1]) === normT(cn))) { label = m[1].trim(); titulo = cap(m[2].trim()); }
  else if ((m = titulo.match(/^(.+?)\s+[-–—]\s+(.+)$/))) {
    const esq = normT(m[1]);
    if ([cn, label].filter(Boolean).some((a) => esq.includes(normT(a)))) titulo = cap(m[2].trim());
  }
  const who = cn || label || capaDe(c)?.nome || quadro(c.quadroId)?.nome || '';
  return { titulo, who };
}

/* ---------- capas (tabela public.capas + bucket privado "capas") ---------- */
let capas = [];
let projetos = new Map(); // card → pasta do projeto no HD
// pasta do Premiere do card; captação, reunião e tarefa ligadas usam a do projeto de cima
const pastaDe = (c) => projetos.get(c.id) || (c.paiId ? projetos.get(c.paiId) : '') || '';
const capaUrls = new Map();   // caminho -> endereço usável (blob do cache ou link assinado)
const capaPend = new Map();   // caminho -> promessa em andamento
const capaFalhou = new Map(); // caminho -> quando falhou (não insiste por 1 min)
const CACHE_CAPAS = 'ocm-capas-v1';
const chaveCapa = (p) => `${location.origin}/__capa/${p}`;
const tipar = (p, blob) => (/\.mp4$/i.test(p) && blob.type !== 'video/mp4' ? new Blob([blob], { type: 'video/mp4' }) : blob);
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function capaDe(c) {
  let k = capas.find((x) => x.card_id === c.id);
  if (k) return k;
  if (c.clienteId && (k = capas.find((x) => x.cliente_id === c.clienteId))) return k;
  const alvos = [semAcento(cliente(c.clienteId)?.nome || ''), semAcento(c.titulo || '')];
  let melhor = null, tam = 0;
  for (const x of capas) {
    const n = x.nome ? semAcento(x.nome).trim() : '';
    if (!n || n.length <= tam) continue;
    const re = new RegExp('(^|[^a-z0-9])' + escRe(n) + '([^a-z0-9]|$)');
    if (alvos.some((a) => re.test(a))) { melhor = x; tam = n.length; }
  }
  return melhor;
}
const capaCaminhos = (k) => (k ? [k.mp4, k.jpg, k.mp4_h, k.jpg_h].filter(Boolean) : []);
const midiaDe = (k, larga) => {
  if (!k) return { mp4: '', jpg: '' };
  return larga ? { mp4: k.mp4_h || '', jpg: k.jpg_h || k.jpg || '' } : { mp4: k.mp4 || k.mp4_h || '', jpg: k.jpg || k.jpg_h || '' };
};
const capaImg = (c) => { const k = capaDe(c); const p = k && (k.jpg_h || k.jpg); return p ? { p, logo: !!k.logo, v: k.logo ? '' : (k.mp4_h || k.mp4 || '') } : null; };

async function resolverCapas(paths) {
  const agora = Date.now();
  const novos = [...new Set(paths.filter(Boolean))].filter((p) => !capaUrls.has(p) && !(capaFalhou.get(p) > agora - 60e3));
  if (!novos.length) return;
  const esperar = [], livres = [];
  novos.forEach((p) => (capaPend.has(p) ? esperar.push(capaPend.get(p)) : livres.push(p)));
  if (livres.length) {
    const lote = (async () => {
      let cache = null;
      try { cache = window.caches ? await caches.open(CACHE_CAPAS) : null; } catch { cache = null; }
      const faltam = [];
      for (const p of livres) {
        const r = cache ? await cache.match(chaveCapa(p)).catch(() => null) : null;
        if (r) capaUrls.set(p, URL.createObjectURL(tipar(p, await r.blob()))); else faltam.push(p);
      }
      if (!faltam.length) return;
      const { data } = await sb.storage.from('capas').createSignedUrls(faltam, 604800);
      const assinadas = new Map((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
      await Promise.all(faltam.map(async (p) => {
        const u = assinadas.get(p);
        if (!u) { capaFalhou.set(p, Date.now()); return; }
        if (!cache) { capaUrls.set(p, u); return; }
        try {
          const r = await fetch(u);
          if (!r.ok) throw new Error('capa ' + r.status);
          await cache.put(chaveCapa(p), r.clone());
          capaUrls.set(p, URL.createObjectURL(tipar(p, await r.blob())));
        } catch { capaUrls.set(p, u); }
      }));
    })().catch(() => livres.forEach((p) => capaFalhou.set(p, Date.now()))).finally(() => livres.forEach((p) => capaPend.delete(p)));
    livres.forEach((p) => capaPend.set(p, lote));
    esperar.push(lote);
  }
  await Promise.all(esperar);
}
const preencherImgs = () => $$('#view img[data-capa], #sheet img[data-capa]').forEach((im) => { const u = capaUrls.get(im.dataset.capa); if (u && im.getAttribute('src') !== u) im.src = u; });
const imgTag = (im, video = true) => `<img${im.logo ? ' class="contem"' : ''} alt="" decoding="async" data-capa="${esc(im.p)}"${capaUrls.has(im.p) ? ` src="${esc(capaUrls.get(im.p))}"` : ''}>${video && im.v && VCAPA_OK ? `<video class="vcapa" data-vcapa="${esc(im.v)}" muted playsinline loop preload="none" disablepictureinpicture disableremoteplayback aria-hidden="true" tabindex="-1"></video>` : ''}`;

/* ---------- vídeo nas miniaturas: só toca o que está na tela (até 4 no celular, 8 no Mac) e só depois que a rolagem para ---------- */
const VCAPA_OK = !CAPTURA && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData && 'IntersectionObserver' in window;
const vcapaMax = () => (innerWidth >= 900 ? 8 : 4);
let vcapaT = 0;
const vcapaIO = VCAPA_OK ? new IntersectionObserver((ens) => {
  ens.forEach((en) => {
    const v = en.target;
    if (!v.isConnected) { vcapaIO.unobserve(v); v._obs = false; }
    v._vis = en.isIntersecting && en.intersectionRatio >= .5;
    if (!en.isIntersecting) desligarVcapa(v);
  });
  agendarVcapas();
}, { threshold: [0, .5] }) : null;
function agendarVcapas(ms = 220) { if (!vcapaIO) return; clearTimeout(vcapaT); vcapaT = setTimeout(regerVcapas, ms); }
function regerVcapas() {
  vcapaT = 0;
  if (!vcapaIO) return;
  const todos = $$('video.vcapa');
  todos.forEach((v) => { if (!v._obs) { v._obs = true; vcapaIO.observe(v); } });
  if (document.hidden) { todos.forEach(desligarVcapa); return; }
  const ficha = sheet.open;  // com a ficha aberta, só toca o que está nela
  const quer = todos.filter((v) => v._vis && !v._erro && (!ficha || sheet.contains(v)))
    .sort((a, b) => (b._toca ? 1 : 0) - (a._toca ? 1 : 0)).slice(0, vcapaMax());
  todos.forEach((v) => { if (!quer.includes(v)) desligarVcapa(v); });
  quer.forEach(ligarVcapa);
}
function ligarVcapa(v) {
  const p = v.dataset.vcapa, u = capaUrls.get(p);
  if (!u) {  // baixa uma vez e fica guardado no aparelho
    if (!v._baixando) { v._baixando = true; resolverCapas([p]).catch(() => {}).finally(() => { v._baixando = false; if (capaUrls.has(p)) agendarVcapas(60); else v._erro = true; }); }
    return;
  }
  clearTimeout(v._solta); v._toca = true;
  if (!v._ev) {
    v._ev = true; v.muted = true; v.defaultMuted = true;
    v.addEventListener('playing', () => { if (v._toca) v.classList.add('on'); });
    v.addEventListener('error', () => { if (!v.getAttribute('src')) return; v._erro = true; desligarVcapa(v); });
  }
  if (v.dataset.cur !== u) { v.dataset.cur = u; v.src = u; }
  if (v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
}
function desligarVcapa(v) {
  if (!v._toca) return;
  v._toca = false; v.classList.remove('on'); v.pause();
  clearTimeout(v._solta);
  v._solta = setTimeout(() => { if (!v._toca && v.dataset.cur) { delete v.dataset.cur; v.removeAttribute('src'); v.load(); } }, 500);  // depois de esmaecer, solta da memória
}
function soltarVcapas(el) {
  if (!vcapaIO || !el) return;
  const vs = el.matches?.('video.vcapa') ? [el] : el.querySelectorAll('video.vcapa');
  vs.forEach((v) => {
    vcapaIO.unobserve(v); v._obs = false; v._toca = false; clearTimeout(v._solta);
    if (v.dataset.cur) { v.pause(); delete v.dataset.cur; v.removeAttribute('src'); v.load(); }
  });
}
addEventListener('scroll', () => { if (vcapaT) agendarVcapas(); }, { capture: true, passive: true });  // rolando qualquer coisa: espera parar
document.addEventListener('visibilitychange', () => agendarVcapas(document.hidden ? 0 : 300));
addEventListener('resize', () => agendarVcapas());
// iPhone no modo economia: o 1º toque destrava os vídeos que estão na tela
const destravarVcapas = () => { if (!vcapaIO) return; $$('video.vcapa').forEach((v) => { if (v._toca && v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } }); };
addEventListener('touchend', destravarVcapas, { passive: true }); addEventListener('click', destravarVcapas);

/* ---------- dados da página (cada cartão aparece uma vez; vale a primeira seção) ---------- */
function dadosInicio() {
  const t = today(), agora = Date.now();
  const cacheR = new Map();
  const rot = (c) => { let r = cacheR.get(c.id); if (!r) { r = rotulo(c); cacheR.set(c.id, r); } return r; };
  const mapa = new Map();
  for (const c of db.cards.filter(noFiltro)) {
    const k = normT(rot(c).titulo) + '|' + (c.prazo || '');
    const o = mapa.get(k);
    if (!o || (c.atualizadoEm || c.criadoEm || '') > (o.atualizadoEm || o.criadoEm || '')) mapa.set(k, c);
  }
  const base = [...mapa.values()];
  const abertos = base.filter((c) => !concluido(c));
  const usados = new Set();
  const livre = (lista) => lista.filter((c) => !usados.has(c.id));
  const marca = (lista) => { lista.forEach((c) => usados.add(c.id)); return lista; };
  const rec = (c) => { const u = ultimos.get(c.id); return u ? new Date(u).getTime() || 0 : 0; };

  const h1 = abertos.filter((c) => c.prazo === t).sort(porHora);
  const h2 = abertos.filter((c) => c.prazo && c.prazo < t && c.prazo >= addDays(t, -7)).sort((a, b) => b.prazo.localeCompare(a.prazo) || porHora(a, b));
  const h3 = abertos.filter((c) => c.prazo > t && c.prazo <= addDays(t, 7)).sort(porPrazo);
  const h4 = abertos.filter((c) => rec(c) && agora - rec(c) <= 14 * 864e5).sort((a, b) => rec(b) - rec(a));
  const heroCards = marca([...new Map([...h1, ...h2, ...h3, ...h4].map((c) => [c.id, c])).values()].slice(0, 3));

  const hoje = marca(livre(base.filter((c) => c.prazo === t && (!concluido(c) || diaLocal(c.atualizadoEm) === t))).sort(porHora));
  const edicao = marca(livre(abertos).filter((c) => (tempos.get(c.id) || 0) >= 60).sort((a, b) => rec(b) - rec(a)).slice(0, 10));
  const atrasados = marca(livre(abertos).filter((c) => c.prazo && c.prazo < t).sort((a, b) => b.prazo.localeCompare(a.prazo) || porHora(a, b)));
  const agenda = marca(livre(abertos).filter((c) => c.prazo > t && c.prazo <= addDays(t, 14)).sort(porPrazo));
  const entregues = marca(livre(base).filter((c) => concluido(c) && areaDe(c) !== 'pessoal' && diaLocal(c.atualizadoEm).slice(0, 7) === t.slice(0, 7))
    .sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || '')).slice(0, 12));
  const aReceber = db.lancamentos.filter((l) => l.tipo === 'Entrada' && !l.pago && !l.conferir && contaOk(l)).reduce((s, l) => s + (Number(l.valor) || 0), 0);
  return { t, rot, heroCards, hoje, edicao, atrasados, agenda, entregues, aReceber };
}

function macStatus() {
  const e = macEstado;
  if (!e) return null;
  const on = macOnline();
  const hd = (e.hds || []).filter((h) => !h.cartao && h.nome !== 'Mac').sort((a, b) => b.total - a.total)[0];
  const partes = [
    e.cartao?.copiando ? `copiando cartão ${e.cartao.pct}%` : '',
    e.renders?.length ? 'renderizando' : '',
    hd ? `${hd.nome}: ${tam(hd.livre)} livres` : '',
    e.pausado ? 'contagem pausada' : '',
  ].filter(Boolean);
  return { on, txt: on ? partes.join(' · ') || 'online' : 'desligado ou sem internet' };
}

function viewInicio() {
  const d = (I3.dados = dadosInicio());
  const { rot } = d;
  const cardsC = (lista, peq) => lista.map((c) => {
    const r = rot(c), im = capaImg(c), ck = c.checklist || [];
    const prog = !peq && ck.length ? `<div class="prog"><i style="width:${Math.round((ck.filter((i) => i.feito).length / ck.length) * 100)}%"></i></div>` : '';
    const sub = peq ? r.who : `${r.who} · ${duracao(tempos.get(c.id))}`;
    return `<div class="c${peq ? ' p' : ''} toque" data-open-card="${c.id}"><div class="img${im ? '' : ' sem'}">${im ? imgTag(im) : `<small>${esc(r.who)}</small>`}${prog}</div><b>${esc(r.titulo)}</b><span>${esc(sub)}</span></div>`;
  }).join('');
  const secoes = [];
  if (d.hoje.length) {
    secoes.push(`<section class="sec"><div class="sec-h">Para hoje</div><div class="linhas">${d.hoje.map((c) => {
      const r = rot(c);
      return `<div class="ln${concluido(c) ? ' feito' : ''}" data-open-card="${c.id}"><div class="check" data-i3="check" data-id="${c.id}">${I3IC.ok}</div><div class="tx"><b>${esc(r.titulo)}</b><span>${esc(r.who)}</span></div><span class="lado">${fmtHora(c.hora)}</span></div>`;
    }).join('')}</div></section>`);
  }
  if (d.edicao.length) {
    secoes.push(`<section class="sec"><a class="sec-h toque" href="#quadros">Continue editando ${I3IC.chev}</a><div class="trilho">${cardsC(d.edicao, false)}</div></section>`);
  }
  if (d.atrasados.length) {
    const lista = ui.atrTodos ? d.atrasados : d.atrasados.slice(0, 4);
    secoes.push(`<section class="sec"><div class="sec-h toque${ui.atrTodos ? ' aberto' : ''}" data-i3="atr-toggle">Atrasados ${I3IC.chev}</div><div class="linhas" style="--rec:70px">${lista.map((c) => {
      const r = rot(c), im = capaImg(c);
      return `<div class="ln toque" data-open-card="${c.id}">${im ? `<div class="thumb">${imgTag(im)}</div>` : `<div class="thumb nota">${I3IC.nota}</div>`}<div class="tx"><b>${esc(r.titulo)}</b><span class="atr">${esc([r.who, fmtDate(c.prazo)].filter(Boolean).join(' · '))}</span></div></div>`;
    }).join('')}</div></section>`);
  }
  if (d.agenda.length) {
    secoes.push(`<section class="sec"><div class="sec-h">Agenda</div><div class="linhas" style="--rec:58px">${d.agenda.map((c) => {
      const r = rot(c), dt = parseISO(c.prazo);
      return `<div class="ln toque" data-open-card="${c.id}"><div class="dia"><small>${DIAS_CURTO[dt.getDay()]}</small><b>${dt.getDate()}</b></div><div class="tx"><b>${esc(r.titulo)}</b><span>${esc([r.who, fmtHora(c.hora)].filter(Boolean).join(' · '))}</span></div></div>`;
    }).join('')}</div></section>`);
  }
  const rs = resumos[0];
  if (rs) {
    const tit = String(rs.titulo || '').replace(/^📲\s*/, '').replace(/^WhatsApp\s*·\s*/i, '');
    secoes.push(`<section class="sec"><div class="sec-h">WhatsApp<span class="rel">${esc(relativo(rs.criado_em))}</span></div><div class="wa${ui.waAberto ? ' aberto' : ''}" data-i3="wa"><b>${esc(tit)}</b><p>${esc(rs.texto)}</p></div></section>`);
  }
  const mac = macStatus();
  secoes.push(`<section class="sec"><div class="linhas" style="--rec:0px">
    ${mac ? `<a class="ln toque" href="#mac"><div class="tx"><b>Mac</b><span><i class="pt${mac.on ? ' on' : ''}"></i>${esc(mac.txt)}</span></div>${I3IC.chev}</a>` : ''}
    <a class="ln toque" href="#financeiro"><div class="tx"><b>A receber</b></div><span class="lado">${money(d.aReceber)}</span>${I3IC.chev}</a>
  </div></section>`);
  if (d.entregues.length) {
    secoes.push(`<section class="sec"><a class="sec-h toque" href="#quadros">Entregues em ${esc(mesLongo(d.t))} ${I3IC.chev}</a><div class="trilho">${cardsC(d.entregues, true)}</div></section>`);
  }
  return `<div class="i3${d.heroCards.length ? '' : ' sem-hero'}">${secoes.join('')}<div class="borda-baixo"></div></div>`;
}

/* ---------- destaque ---------- */
const VIDEO_HTML = '<video muted playsinline loop preload="auto" disablepictureinpicture disableremoteplayback></video>';
const larguraI3 = () => I3.hero.clientWidth > I3.hero.clientHeight * 1.15;

function estadoDe(c) {
  const t = today();
  if (!c.prazo) return { e: 'Em andamento', k: '' };
  if (c.prazo === t) return { e: (/entreg/i.test(c.titulo || '') ? 'Entrega hoje' : 'Para hoje') + (c.hora ? ', ' + fmtHora(c.hora) : ''), k: 'hoje' };
  if (c.prazo < t) return { e: 'Atrasado', k: 'atr' };
  if (c.prazo === addDays(t, 1)) return { e: 'Amanhã', k: '' };
  const d = parseISO(c.prazo);
  return { e: `${DIAS_LONGO[d.getDay()]}, ${d.getDate()} de ${mesLongo(c.prazo)}`, k: '' };
}
function heroTexto(r) {
  let t = r.titulo, extra = '';
  const m = t.match(/\s*\(([^()]+)\)\s*$/);
  if (m && t.slice(0, m.index).trim()) { t = t.slice(0, m.index).trim(); extra = m[1].trim(); }
  return { t, cli: [r.who, extra].filter(Boolean).join(' · ') };
}
function linkDe(c) {
  const a = aprovs.find((x) => x.card_id === c.id && x.token);
  if (a) return new URL('aprovar.html?t=' + a.token, location.href).href;
  return (c.link || '').trim();
}
const colConcluida = (c) => quadro(c.quadroId)?.colunas.find((k) => k.concluida);
const acoesHTML = (c) => `<button class="abrir toque" data-i3="abrir">Abrir</button>${linkDe(c) ? `<button class="circ vidro toque" data-i3="link" aria-label="Link de aprovação">${I3IC.link}</button>` : ''}${colConcluida(c) ? `<button class="circ vidro toque" data-i3="concluir" aria-label="Concluir">${I3IC.ok}</button>` : ''}`;
const flagsAcoes = (c) => (linkDe(c) ? 'L' : '') + (colConcluida(c) ? 'C' : '');
function slideHTML(s) {
  const { e, k } = estadoDe(s.c), x = heroTexto(s.r);
  return `<article class="slide" data-id="${s.c.id}"><div class="info">
    <div class="estado ${k}">${esc(e)}</div><h2>${esc(x.t)}</h2><div class="cli">${esc(x.cli)}</div>
    <div class="acoes" data-flags="${flagsAcoes(s.c)}">${acoesHTML(s.c)}</div>
  </div></article>`;
}
function atualizarHeroTextos(lista) {
  lista.forEach((s, i) => {
    const el = I3.trilho.children[i];
    if (!el) return;
    const { e, k } = estadoDe(s.c), x = heroTexto(s.r);
    const est = el.querySelector('.estado'), h2 = el.querySelector('h2'), cli = el.querySelector('.cli'), ac = el.querySelector('.acoes');
    if (est.textContent !== e) est.textContent = e;
    if (est.className !== 'estado ' + k) est.className = 'estado ' + k;
    if (h2.textContent !== x.t) h2.textContent = x.t;
    if (cli.textContent !== x.cli) cli.textContent = x.cli;
    if (ac.dataset.flags !== flagsAcoes(s.c)) { ac.dataset.flags = flagsAcoes(s.c); ac.innerHTML = acoesHTML(s.c); }
  });
}
function tocar(v) {
  if (CAPTURA || !I3.ativo || !v || !v.dataset.cur) return;
  const p = v.play(); if (p && p.catch) p.catch(() => {}); // sem autoplay (modo economia): fica o pôster até o 1º toque
}
function setAtr(v, attr, url) {
  if ((v.dataset[attr === 'src' ? 'cur' : 'pst'] || '') === url) return false;
  v.dataset[attr === 'src' ? 'cur' : 'pst'] = url;
  if (url) v[attr] = url; else { v.removeAttribute(attr); if (attr === 'src') v.load(); }
  return true;
}
// capa em pé no celular; em tela larga (Mac, iPad, celular deitado) entra a versão deitada (_h)
function formatoI3(forca) {
  if (I3.hero.hidden || !I3.videos.length) return Promise.resolve();
  const larga = larguraI3(), s = larga ? '-h' : '';
  if (!forca && s === I3.suf) return Promise.resolve();
  const troca = I3.suf !== null && s !== I3.suf; I3.suf = s;
  const faltam = [];
  let mudouAtual = false;
  I3.videos.forEach((v, i) => {
    const k = I3.slides[i]?.k, m = midiaDe(k, larga);
    v.classList.toggle('sem-capa', !capaCaminhos(k).length);
    [m.mp4, m.jpg].forEach((p) => { if (p && !capaUrls.has(p)) faltam.push(p); });
    const ch = setAtr(v, 'src', (m.mp4 && capaUrls.get(m.mp4)) || '');
    setAtr(v, 'poster', (m.jpg && capaUrls.get(m.jpg)) || '');
    if (ch && i === I3.atual) mudouAtual = true;
  });
  ambiente();
  if ((troca || mudouAtual) && I3.noAr && !I3.segurando) tocar(I3.videos[I3.atual]);
  if (!faltam.length) return Promise.resolve();
  return resolverCapas(faltam).then(() => { if (faltam.some((p) => capaUrls.has(p))) return formatoI3(true); });
}
function ambiente() {
  const m = midiaDe(I3.slides[I3.atual]?.k, larguraI3());
  const u = m.jpg && capaUrls.get(m.jpg);
  if (u) { if (I3.amb.getAttribute('src') !== u) I3.amb.src = u; } else I3.amb.removeAttribute('src');
}
function montarHero(lista) {
  I3.slides = lista;
  I3.faixa.innerHTML = lista.map(() => VIDEO_HTML).join('');
  I3.trilho.innerHTML = lista.map(slideHTML).join('');
  I3.pontosEl.innerHTML = lista.map((_, i) => `<i class="${i ? '' : 'on'}"><b></b></i>`).join('');
  I3.videos = [...I3.faixa.children]; I3.pontos = [...I3.pontosEl.children]; I3.fills = I3.pontos.map((p) => p.firstChild);
  I3.videos.forEach((v) => { v.muted = true; });
  I3.atual = 0; I3.decorrido = 0; I3.indo = false;
  I3.trilho.scrollLeft = 0; I3.faixa.style.transform = '';
  I3.faixa.style.setProperty('--n', lista.length);
  I3.suf = null;
  if (CAPTURA && I3.fills[0]) I3.fills[0].style.transform = 'scaleX(.4)';
  setTimeout(conferirSD, 600);
}
const durDe = (i) => {
  const v = I3.videos[i];
  if (!v || !v.dataset.cur) return 6000;                       // só pôster
  return Number.isFinite(v.duration) && v.duration > 0 ? v.duration * 1000 : 7000;
};
function ativar(i) {
  if (i === I3.atual) return;
  const velho = I3.videos[I3.atual], v = I3.videos[i];
  velho.pause();
  try { velho.currentTime = 0; } catch (e) { /* sem metadados ainda */ }  // volta o que saiu (já fora da tela); o que entra já está no começo
  I3.fills[I3.atual].style.transform = 'scaleX(0)';
  I3.pontos[I3.atual].classList.remove('on');
  I3.atual = i; I3.decorrido = 0; I3.indo = false;
  I3.pontos[i].classList.add('on');
  if (v.currentTime > .05) { try { v.currentTime = 0; } catch (e) { /* sem metadados ainda */ } }
  if (I3.noAr) tocar(v);
  I3.amb.style.opacity = 0;
  setTimeout(() => { ambiente(); I3.amb.style.opacity = ''; }, 320);
}
function seguir() {  // os vídeos acompanham o arrasto do texto; o destaque só troca quando a rolagem assenta
  if (!I3.ativo || !I3.videos.length) return;
  if (!SD) I3.faixa.style.transform = `translate3d(${-I3.trilho.scrollLeft}px,0,0)`;
  if (!('onscrollend' in window)) { clearTimeout(I3.assenta); I3.assenta = setTimeout(assentou, 140); }
}
function conferirSD() {  // a faixa tem que estar presa à rolagem do texto: confere a cada parada; se não estiver, volta para o JS
  if (!SD || !I3.ativo || I3.videos.length < 2 || I3.hero.hidden) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {  // mede depois que o navegador atualizou a animação
    const x = I3.trilho.scrollLeft;
    if (!SD || !I3.ativo || I3.hero.hidden || I3.segurando || x < 4) return;  // no começo a faixa fica no lugar de qualquer jeito
    const m = new DOMMatrixReadOnly(getComputedStyle(I3.faixa).transform);
    if (Math.abs(m.m41 + x) <= 4) return;
    SD = false; document.documentElement.classList.remove('sd');
    I3.faixa.style.transform = `translate3d(${-I3.trilho.scrollLeft}px,0,0)`; rolar();
  }));
}
function assentou() {
  clearTimeout(I3.assenta);
  if (!I3.ativo || !I3.videos.length || I3.segurando) return;
  const w = I3.trilho.clientWidth || 1, x = I3.trilho.scrollLeft, i = Math.min(I3.videos.length - 1, Math.max(0, Math.round(x / w)));
  if (Math.abs(x - i * w) > w * .02) { I3.assenta = setTimeout(assentou, 150); return; }  // ainda andando
  conferirSD();
  if (i !== I3.atual) ativar(i); else if (I3.noAr && I3.videos[i].paused) tocar(I3.videos[i]);
}
function avancar() {
  if (I3.videos.length < 2) {  // um destaque só: recomeça a contagem e o vídeo
    I3.decorrido = 0; I3.fills[0].style.transform = 'scaleX(0)';
    try { I3.videos[0].currentTime = 0; } catch (e) { /* sem metadados ainda */ }
    return;
  }
  I3.indo = true; I3.tempoIndo = performance.now();
  const prox = (I3.atual + 1) % I3.videos.length;
  if (prox === 0) {  // do último para o primeiro: apaga, pula, acende
    I3.hero.classList.add('troca');
    setTimeout(() => { I3.trilho.scrollLeft = 0; if (!SD) I3.faixa.style.transform = ''; ativar(0); I3.hero.classList.remove('troca'); }, 360);
  } else I3.trilho.scrollTo({ left: prox * I3.trilho.clientWidth, behavior: 'smooth' });
}
function relogio(t) {
  if (!I3.ativo) { I3.raf = 0; return; }
  const dt = I3.ultimo ? Math.min(t - I3.ultimo, 100) : 0; I3.ultimo = t;
  if (I3.indo && t - I3.tempoIndo > 1500) I3.indo = false;  // rolagem interrompida: volta a contar
  if (I3.videos.length && !I3.hero.hidden && !I3.segurando && !I3.indo && I3.noAr && !document.hidden) {
    I3.decorrido += dt;
    const p = Math.min(1, I3.decorrido / durDe(I3.atual));
    I3.fills[I3.atual].style.transform = `scaleX(${p})`;
    if (p >= 1) avancar();
  }
  I3.raf = requestAnimationFrame(relogio);
}
// rolagem da janela: paralaxe, esticar ao puxar e borda do topo
function rolar() {
  I3.pedido = false;
  if (!I3.ativo) return;
  const y = scrollY, H = I3.hero.offsetHeight;
  if (I3.hero.hidden) { I3.borda.classList.add('on'); return; }  // sem destaque a borda fica sempre
  const tf = y < 0 ? `scale(${(1 - y / H).toFixed(4)})` : SD ? '' : `translate3d(0,${(y * .4).toFixed(1)}px,0)`;
  if (I3.tfVal !== tf) { I3.tfVal = tf; I3.palco.style.transform = tf; }  // só mexe no estilo quando muda
  const a = Math.max(0, 1 - Math.max(0, y) / (H * .7)).toFixed(3);
  if (I3.aVal !== a) { I3.aVal = a; I3.hero.style.setProperty('--a', a); }
  I3.borda.classList.toggle('on', y > H - 110);
}
function entrarI3() {
  if (I3.ativo) return;
  I3.ativo = true; I3.ultimo = 0;
  if (I3.videos.length && I3.noAr) tocar(I3.videos[I3.atual]);
  if (!CAPTURA && !I3.raf) I3.raf = requestAnimationFrame(relogio);
  rolar();
}
function sairI3() {
  if (!I3.ativo) return;
  I3.ativo = false;
  cancelAnimationFrame(I3.raf); I3.raf = 0;
  I3.videos.forEach((v) => v.pause());
}

const nomeUsuario = () => equipe?.membros?.find((m) => m.user_id === sessao?.user.id)?.nome || sessao?.user.user_metadata?.nome || sessao?.user.user_metadata?.full_name || sessao?.user.user_metadata?.name || '';
function inicioPos(d) {
  I3.ini.textContent = iniciais(nomeUsuario()) || 'LA';
  I3.pill.firstElementChild.textContent = AREAS.find((a) => a.value === ui.area)?.label || 'Tudo';
  $$('button', I3.menu).forEach((b) => b.classList.toggle('on', b.dataset.area === ui.area));
  I3.menu.hidden = !ui.areaMenu;
  const lista = d.heroCards.map((c) => ({ c, r: d.rot(c), k: capaDe(c) }));
  I3.hero.hidden = !lista.length;
  const key = lista.map((s) => s.c.id + '|' + capaCaminhos(s.k).join(',')).join(';');
  let pronto = Promise.resolve();
  if (!lista.length) {
    I3.key = ''; I3.slides = []; I3.videos = []; I3.pontos = []; I3.fills = [];
    I3.faixa.innerHTML = ''; I3.trilho.innerHTML = ''; I3.pontosEl.innerHTML = ''; I3.amb.removeAttribute('src');
  }
  else if (key !== I3.key) { I3.key = key; montarHero(lista); pronto = formatoI3(true); }
  else { I3.slides = lista; atualizarHeroTextos(lista); pronto = formatoI3(true); }
  rolar();
  // primeiro a mídia do destaque, depois as imagens das seções
  pronto.then(() => {
    const k = lista[0]?.k;
    if (k && capaCaminhos(k).length) gravaLS('ocm-capa-abertura', JSON.stringify({ mp4: k.mp4 || '', jpg: k.jpg || '', mp4_h: k.mp4_h || '', jpg_h: k.jpg_h || '' }));
    preencherImgs();
    return resolverCapas($$('#view img[data-capa]').map((im) => im.dataset.capa)).then(preencherImgs);
  });
}

/* ---------- ações do destaque e das linhas ---------- */
let toastTimer = null;
function toast(texto, rotuloBt, aoClicar) {
  document.getElementById('i3-toast')?.remove();
  clearTimeout(toastTimer);
  const w = document.createElement('div');
  w.id = 'i3-toast'; w.className = 'i3';
  w.innerHTML = `<div class="toast"><span>${esc(texto)}</span>${rotuloBt ? `<button type="button">${esc(rotuloBt)}</button>` : ''}</div>`;
  w.querySelector('button')?.addEventListener('click', () => { w.remove(); aoClicar?.(); });
  document.body.append(w);
  toastTimer = setTimeout(() => w.remove(), 6000);
}
const proximaOrdem = (colId, c) => Math.max(-1, ...cardsDe(colId).filter((x) => x.id !== c.id).map((x) => x.ordem)) + 1;
function concluirCard(c) {
  const dest = colConcluida(c);
  if (!dest) { toast('Este quadro não tem coluna de concluídos.'); return false; }
  const antes = { colunaId: c.colunaId, ordem: c.ordem, atualizadoEm: c.atualizadoEm };
  ui.antes.set(c.id, antes);
  c.colunaId = dest.id; c.ordem = proximaOrdem(dest.id, c); c.atualizadoEm = new Date().toISOString();
  save();
  return antes;
}
function reabrirCard(c) {
  const q = quadro(c.quadroId), antes = ui.antes.get(c.id);
  let k = antes && coluna(q, antes.colunaId);
  if (!k || k.concluida) k = q?.colunas.find((x) => !x.concluida);
  if (!k) return;
  c.colunaId = k.id; c.ordem = antes && antes.colunaId === k.id ? antes.ordem : proximaOrdem(k.id, c);
  c.atualizadoEm = new Date().toISOString();
  save();
}
function acaoI3(x) {
  const a = x.dataset.i3;
  const cardDe = (id) => db.cards.find((c) => c.id === id);
  if (a === 'avatar') { location.hash = '#ajustes'; return; }
  if (a === 'area-menu') { ui.areaMenu = !ui.areaMenu; I3.menu.hidden = !ui.areaMenu; return; }
  if (a === 'ap-menu') { ui.apMenu = !ui.apMenu; const m = x.closest('.ap-wrap')?.querySelector('.ap-menu'); if (m) m.hidden = !ui.apMenu; return; }
  if (a === 'atr-toggle') { ui.atrTodos = !ui.atrTodos; render(); return; }
  if (a === 'wa') { ui.waAberto = !ui.waAberto; x.classList.toggle('aberto', ui.waAberto); return; }
  if (a === 'check') {
    const c = cardDe(x.dataset.id); if (!c) return;
    if (concluido(c)) reabrirCard(c); else if (!concluirCard(c)) return;
    x.closest('.ln').classList.toggle('feito', concluido(c));
    return;
  }
  const c = cardDe(x.closest('.slide')?.dataset.id);
  if (!c) return;
  if (a === 'abrir') return openCard(c.id);
  if (a === 'link') return compartilharLink(c);
  if (a === 'concluir') {
    const antes = concluirCard(c);
    if (!antes) return;
    render();
    toast('Cartão concluído', 'Desfazer', () => {
      const cc = cardDe(c.id); if (!cc) return;
      cc.colunaId = antes.colunaId; cc.ordem = antes.ordem; cc.atualizadoEm = antes.atualizadoEm;
      save(); render();
    });
  }
}
async function compartilharLink(c) {
  const url = linkDe(c);
  if (!url) return;
  if (navigator.share) { try { await navigator.share({ url }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); } catch { prompt('Copie o link:', url); return; }
  toast('Link copiado');
}

/* ---------- topo persistente: criado uma vez, nunca redesenhado ---------- */
function montarTopoI3() {
  const el = document.createElement('div');
  el.className = 'i3'; el.id = 'i3-topo'; el.hidden = true;
  el.innerHTML = `<div class="ambiente"><img alt=""></div>
    <div class="borda"><span>Início</span></div>
    <div class="i3-area">
      <button type="button" class="area-pill toque" data-i3="area-menu" aria-label="Filtrar por área"><span>Tudo</span>${I3IC.baixo}</button>
      <div class="area-menu" hidden>${AREAS.map((a) => `<button type="button" data-area="${a.value}">${esc(a.label)}${I3IC.ok}</button>`).join('')}</div>
    </div>
    <button type="button" class="avatar toque" data-i3="avatar" aria-label="Conta"><span>LA</span><span class="sync"></span></button>
    <section class="hero"><div class="fundo"><div class="palco"><div class="faixa"></div></div></div><div class="trilho-d"></div><div class="pontos"></div></section>`;
  $('#view').before(el);
  Object.assign(I3, {
    el, hero: $('.hero', el), palco: $('.palco', el), faixa: $('.faixa', el), trilho: $('.trilho-d', el), pontosEl: $('.pontos', el),
    borda: $('.borda', el), amb: $('.ambiente img', el), pill: $('.area-pill', el), menu: $('.area-menu', el), ini: $('.avatar > span', el),
  });
  I3.hero.hidden = true;
  marcarSync(syncEstado);

  // encostar o dedo segura o destaque (vídeo e contagem); soltar continua
  const segura = () => { I3.segurando = true; I3.videos[I3.atual]?.pause(); };
  const solta = () => { if (!I3.segurando) return; I3.segurando = false; I3.indo = false; clearTimeout(I3.assenta); I3.assenta = setTimeout(assentou, 60); };
  I3.trilho.addEventListener('scroll', seguir, { passive: true });
  I3.trilho.addEventListener('scrollend', assentou);
  I3.trilho.addEventListener('touchstart', segura, { passive: true });
  I3.trilho.addEventListener('touchend', solta); I3.trilho.addEventListener('touchcancel', solta);
  I3.trilho.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') segura(); });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') solta(); });
  addEventListener('resize', () => { if (!I3.ativo) return; formatoI3(); seguir(); });
  addEventListener('scroll', () => { if (I3.ativo && !I3.pedido) { I3.pedido = true; requestAnimationFrame(rolar); } }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!I3.ativo || !I3.videos.length) return;
    document.hidden ? I3.videos[I3.atual].pause() : I3.noAr && !I3.segurando && tocar(I3.videos[I3.atual]);
  });
  new IntersectionObserver(([en]) => {
    I3.noAr = en.isIntersecting;
    if (!I3.ativo || !I3.videos.length) return;
    I3.noAr ? tocar(I3.videos[I3.atual]) : I3.videos[I3.atual].pause();
  }, { threshold: .15 }).observe(I3.hero);
  // iPhone no modo economia não deixa o vídeo começar sozinho: o 1º toque em qualquer lugar destrava os vídeos
  const destravar = () => {
    if (!I3.ativo || CAPTURA) return;
    I3.videos.forEach((v, i) => {
      if (v._livre || !v.dataset.cur) return;
      v._livre = true;
      if (i === I3.atual) { if (I3.noAr && !I3.segurando) tocar(v); return; }
      const p = v.play(); if (p && p.then) p.then(() => { if (i !== I3.atual) v.pause(); }, () => {});
    });
  };
  addEventListener('touchend', destravar, { passive: true }); addEventListener('click', destravar);
  // fecha o menu de área ao tocar fora
  document.addEventListener('click', (e) => {
    if (ui.areaMenu && !e.target.closest('.i3-area')) { ui.areaMenu = false; I3.menu.hidden = true; }
    if (ui.apMenu && !e.target.closest('.ap-wrap')) { ui.apMenu = false; $$('.ap-menu').forEach((m) => { m.hidden = true; }); }
  });
}

/* ---------- barra de abas: criada uma vez; a lente desliza até a aba ativa ---------- */
const ABAS = [
  ['inicio', 'Início', '<svg viewBox="0 0 24 24"><path d="M11.3 2.85a1.1 1.1 0 0 1 1.4 0l8.6 7.2a.95.95 0 0 1-.6 1.68H19.4V20a1.5 1.5 0 0 1-1.5 1.5h-3.4v-5.1c0-.55-.45-1-1-1h-3c-.55 0-1 .45-1 1v5.1H6.1A1.5 1.5 0 0 1 4.6 20v-8.27H3.3a.95.95 0 0 1-.6-1.68Z"/></svg>'],
  ['quadros', 'Quadros', '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7.6" height="7.6" rx="2.2"/><rect x="13.4" y="3" width="7.6" height="7.6" rx="2.2"/><rect x="3" y="13.4" width="7.6" height="7.6" rx="2.2"/><rect x="13.4" y="13.4" width="7.6" height="7.6" rx="2.2"/></svg>'],
  ['financeiro', 'Financeiro', '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M4.2 5.5h15.6c1.2 0 2.2 1 2.2 2.2v8.6c0 1.2-1 2.2-2.2 2.2H4.2C3 18.5 2 17.5 2 16.3V7.7c0-1.2 1-2.2 2.2-2.2ZM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z"/></svg>'],
  ['mac', 'Mac', '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M5.6 4.5h12.8c.9 0 1.6.7 1.6 1.6V16H4V6.1c0-.9.7-1.6 1.6-1.6Zm.4 2v7.5h12V6.5Z"/><path d="M1.5 17.1h21v.4c0 1.1-.9 2-2 2h-17c-1.1 0-2-.9-2-2Z"/></svg>'],
  ['ajustes', 'Ajustes', '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M10.07 4.55L10.25 1.55A10.6 10.6 0 0 1 13.75 1.55L13.93 4.55A7.7 7.7 0 0 1 15.91 5.37L18.16 3.37A10.6 10.6 0 0 1 20.63 5.84L18.63 8.09A7.7 7.7 0 0 1 19.45 10.07L22.45 10.25A10.6 10.6 0 0 1 22.45 13.75L19.45 13.93A7.7 7.7 0 0 1 18.63 15.91L20.63 18.16A10.6 10.6 0 0 1 18.16 20.63L15.91 18.63A7.7 7.7 0 0 1 13.93 19.45L13.75 22.45A10.6 10.6 0 0 1 10.25 22.45L10.07 19.45A7.7 7.7 0 0 1 8.09 18.63L5.84 20.63A10.6 10.6 0 0 1 3.37 18.16L5.37 15.91A7.7 7.7 0 0 1 4.55 13.93L1.55 13.75A10.6 10.6 0 0 1 1.55 10.25L4.55 10.07A7.7 7.7 0 0 1 5.37 8.09L3.37 5.84A10.6 10.6 0 0 1 5.84 3.37L8.09 5.37A7.7 7.7 0 0 1 10.07 4.55ZM15.3 12A3.3 3.3 0 1 0 8.7 12A3.3 3.3 0 1 0 15.3 12Z"/></svg>'],
];
let lente = null, abaAtual = null, lenteVisivel = false;
function montarTabbar() {
  $('#tabbar').innerHTML = `<div class="lente"></div>${ABAS.map(([k, l, svg]) => `<a href="#${k}" data-k="${k}">${svg}${l}</a>`).join('')}`;
  lente = $('#tabbar .lente');
  addEventListener('resize', () => { const a = $('#tabbar a.on'); if (a) lenteEm(a, false); });
}
function lenteEm(a, anima) {
  if (!anima) lente.style.transition = 'none';
  lente.style.width = a.offsetWidth + 'px';
  lente.style.transform = `translateX(${a.offsetLeft}px)`;
  if (!anima) { lente.offsetWidth; lente.style.transition = ''; }
}
function marcarAba(k) {
  const abas = $$('#tabbar a'), a = abas.find((x) => x.dataset.k === k);
  abas.forEach((b) => b.classList.toggle('on', b === a));
  if (!a) return;
  const visivel = a.offsetWidth > 0;
  lenteEm(a, visivel && lenteVisivel && abaAtual !== null && abaAtual !== k);
  abaAtual = k; lenteVisivel = visivel;
}

function viewQuadros() {
  const blocos = db.quadros.map((q) => ({ q, cs: db.cards.filter((c) => c.quadroId === q.id && !concluido(c) && noFiltro(c)).sort((a, b) => quando(a).localeCompare(quando(b))) }));
  const n = blocos.reduce((t, b) => t + b.cs.length, 0), nq = db.quadros.length;
  const luz = blocos.flatMap((b) => b.cs).map(capaImg).find((im) => im && !im.logo); // luz ambiente: capa do primeiro cartão mostrado
  const trilho = (cs) => cs.map((c) => {
    const r = rotulo(c), im = capaImg(c);
    const sub = [r.who, tempos.get(c.id) >= 60 ? duracao(tempos.get(c.id)) : ''].filter(Boolean).join(' · ');
    return `<div class="c toque" data-open-card="${c.id}"><div class="img${im ? '' : ' sem'}">${im ? imgTag(im) : `<small>${esc(r.who)}</small>`}</div><b>${esc(r.titulo)}</b><span>${esc(sub)}</span></div>`;
  }).join('');
  return `<div class="i3 pg luz">
    ${luz ? `<div class="ambiente">${imgTag(luz, false)}</div>` : ''}
    <header class="th"><h1>Quadros</h1><p>${n} ${n === 1 ? 'cartão aberto' : 'cartões abertos'} · ${nq} ${nq === 1 ? 'quadro' : 'quadros'}</p></header>
    <div class="fl">${areaPillHTML()}</div>
    ${blocos.map(({ q, cs }) => `<section class="sec"><a class="sec-h toque" href="#quadro/${q.id}">${esc(q.nome)} ${I3IC.chev}</a>${cs.length ? `<div class="trilho">${trilho(cs)}</div>` : '<div class="vazio-q">Nenhum cartão aberto</div>'}</section>`).join('')}
    <section class="sec"><div class="linhas" style="--rec:58px"><div class="ln toque" data-novo-quadro role="button"><span class="addc"><span class="circ vidro m">${T3IC.plus}</span></span><div class="tx"><b>Novo quadro</b></div></div></div></section>
  </div>`;
}

function viewQuadro(id) {
  const q = quadro(id);
  if (!q) return `<div class="i3 pg"><p class="estado-p">Quadro não encontrado.</p><p class="estado-p" style="margin-top:12px"><a href="#quadros">Voltar</a></p></div>`;
  const modo = ui.modo[id] || 'quadro';
  const fcli = ui.filtroCli[id] || '';
  const doQuadro = db.cards.filter((c) => c.quadroId === id && noFiltro(c));
  const clis = [...new Set(doQuadro.map((c) => c.clienteId).filter(Boolean))].map(cliente).filter(Boolean);
  const passa = (c) => noFiltro(c) && (!fcli || c.clienteId === fcli);
  const isOrc = q.tipo === 'orcamentos';
  const abertos = doQuadro.filter((c) => !concluido(c)).length, nc = q.colunas.length;

  const head = `<div class="qhead">
      <div class="qrow">${segHTML('data-modo', [{ value: 'quadro', label: 'Quadro' }, { value: 'lista', label: 'Lista' }], modo)}
        <span class="qinfo">${abertos} ${abertos === 1 ? 'aberto' : 'abertos'} · ${nc} ${nc === 1 ? 'coluna' : 'colunas'}</span>
        <button type="button" class="circ vidro m pts toque" data-board-menu aria-label="Opções do quadro">${T3IC.pontos}</button></div>
      <div class="qfil">${areaPillHTML()}${clis.length ? `<div class="fchips"><button type="button" class="chip vidro${!fcli ? ' on' : ''}" data-fcli="">Todos</button>${clis.map((c) => `<button type="button" class="chip vidro${fcli === c.id ? ' on' : ''}" data-fcli="${c.id}">${esc(c.nome)}</button>`).join('')}</div>` : ''}</div>
    </div>`;

  if (modo === 'lista') {
    return `<div class="i3 qpg">${head}<div class="lista">${q.colunas.map((k) => {
      const cs = cardsDe(k.id).filter(passa);
      const linha = (c) => {
        const cli = cliente(c.clienteId), im = capaImg(c), p = prazoPlano(c.prazo, k.concluida, c.hora);
        const meta = [p ? `<i class="${p.k}">${esc(p.t)}</i>` : '', cli ? esc(cli.nome) : '', tempos.get(c.id) >= 60 ? duracao(tempos.get(c.id)) : ''].filter(Boolean).join(' · ');
        return `<div class="ln toque${k.concluida ? ' feito' : ''}" data-open-card="${c.id}">
          ${im ? `<div class="thumb">${imgTag(im)}</div>` : `<div class="thumb ini">${esc(iniciais(cli?.nome || rotulo(c).who) || '·')}</div>`}
          <div class="tx"><b>${esc(c.titulo)}</b><span>${meta || '&nbsp;'}</span></div>
          ${isOrc ? `<span class="lado">${money(orcTotal(c))}</span>` : ''}
          <span class="status-sel" style="--c:${k.cor}"><span>${esc(k.nome)}</span><select aria-label="Status" data-status="${c.id}">${q.colunas.map((x) => `<option value="${x.id}"${x.id === k.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></span>
        </div>`;
      };
      return `<section class="group" style="--c:${k.cor}">
        <div class="sec-h gh"><span class="dot"></span>${esc(k.nome)}<span class="cnt">${cs.length}</span>${isOrc && cs.length ? `<span class="soma">${money(cs.reduce((t, c) => t + orcTotal(c), 0))}</span>` : ''}</div>
        <div class="linhas" style="--rec:70px">${cs.map(linha).join('')}<form class="quick-add ln" data-quick="${k.id}"><span class="addc l"><span class="check">${T3IC.plus}</span></span><input name="t" placeholder="Adicionar cartão" enterkeyhint="done"></form></div>
      </section>`;
    }).join('')}</div></div>`;
  }

  return `<div class="i3 qpg">${head}<div class="board" id="board">${q.colunas.map((k) => {
    const cs = cardsDe(k.id).filter(passa);
    return `<section class="col" data-col="${k.id}">
      <header class="col-head" data-edit-col="${k.id}"><span class="col-dot" style="--c:${k.cor}"></span><span class="col-n">${esc(k.nome)}</span><span class="count">${cs.length}</span>${isOrc && cs.length ? `<span class="sum">${money(cs.reduce((t, c) => t + orcTotal(c), 0))}</span>` : ''}</header>
      <div class="col-cards" data-col-cards="${k.id}">${cs.map((c) => kcardHTML(c, q)).join('')}</div>
      <form class="quick-add" data-quick="${k.id}"><input name="t" placeholder="+ Adicionar" enterkeyhint="done"></form>
    </section>`;
  }).join('')}<button type="button" class="add-col vidro toque" data-add-col>Nova coluna</button></div></div>`;
}

function viewFinanceiro() {
  const ym = ui.mes, r = resumoMes(ym);
  const ls = [...r.ls].sort((a, b) => (a.data || '').localeCompare(b.data || ''));
  const pend = ls.filter((l) => !l.pago), feitos = ls.filter((l) => l.pago);
  const curto = (v) => money(v).replace(',00', '');
  const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
  const [y, m] = ym.split('-').map(Number);
  const mes = cap(new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' }));
  const saldo = r.entRec - r.saiPag;
  const dia = (iso) => {
    if (!iso) return '<div class="dia"><small>&nbsp;</small><b>–</b></div>';
    const d = parseISO(iso);
    return `<div class="dia"><small>${esc(d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))}</small><b>${d.getDate()}</b></div>`;
  };
  const valor = (l) => `<span class="lado v ${l.tipo === 'Entrada' ? 'ent' : 'sai'}">${l.tipo === 'Entrada' ? '+' : '−'}${curto(l.valor)}</span>`;
  const row = (l) => {
    const ent = l.tipo === 'Entrada';
    const atras = !l.pago && l.data && l.data < today();
    const cli = cliente(l.clienteId);
    const meta = [atras ? 'Atrasado' : '', l.categoria, cli && cli.nome].filter(Boolean).map(esc).join(' · ');
    return `<div class="ln" data-lanc="${l.id}">${dia(l.data)}
      <div class="tx"><b>${esc(l.descricao)}</b>${meta || l.origem === 'whatsapp' ? `<span${atras ? ' class="atr"' : ''}>${meta}${l.origem === 'whatsapp' ? '<i class="tag">WhatsApp</i>' : ''}</span>` : ''}</div>
      <div class="dir">${valor(l)}${l.pago ? '' : `<button type="button" class="lc-ok toque" data-pago="${l.id}" aria-label="Marcar como ${ent ? 'recebido' : 'pago'}">${ent ? 'Recebido' : 'Pago'}</button>`}</div>
    </div>`;
  };
  const conf = db.lancamentos.filter((l) => l.conferir).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const confRow = (l) => `<div class="ln conf">${dia(l.data)}
      <div class="tx"><b>${esc(l.descricao)}</b><span>${esc((l.conta || 'empresa') === 'pessoal' ? 'Pessoal' : 'Empresa')}${l.categoria ? ' · ' + esc(l.categoria) : ''}<i class="tag">WhatsApp</i></span>
        <div class="lc-acoes"><button type="button" class="lc-ok toque" data-conferido="${l.id}">Conferido</button><button type="button" class="lc-ok toque" data-lanc-edit="${l.id}">Editar</button><button type="button" class="lc-ok red toque" data-lanc-del="${l.id}">Apagar</button></div></div>
      <div class="dir">${valor(l)}</div>
    </div>`;
  const bloco = (t, v, barra) => `<div class="fb"><span class="fbl">${t}</span><b class="fv">${v}</b>${barra ? `<div class="fbar"><i style="width:${pct(barra[0], barra[1])}%"></i></div><span class="fs">de ${curto(barra[1])}</span>` : ''}</div>`;
  const secao = (titulo, n, lista, vazio) => `<section class="sec">${secH(titulo, n)}<div class="linhas" style="--rec:58px">${lista}</div>${vazio || ''}</section>`;
  return `<div class="i3 pg est">
    <header class="th"><div class="th-row"><h1>${esc(mes)} <small>${y}</small></h1><div class="nav">
      <button type="button" class="circ vidro m toque" data-mes="-1" aria-label="Mês anterior">${T3IC.voltar}</button><button type="button" class="circ vidro m toque" data-mes="1" aria-label="Próximo mês">${T3IC.avanca}</button></div></div></header>
    <div class="saldo"><div class="sl">Saldo do mês</div><div class="sv${saldo < 0 ? ' neg' : ''}">${curto(saldo)}</div><div class="sp">Previsto ${curto(r.entPrev - r.saiPrev)}</div></div>
    <div class="fseg">${segHTML('data-conta', CONTAS, ui.conta)}</div>
    <div class="fblocos">${bloco('Entrou', curto(r.entRec), [r.entRec, r.entPrev])}${bloco('Saiu', curto(r.saiPag), [r.saiPag, r.saiPrev])}${bloco('A receber', curto(r.entPrev - r.entRec))}${bloco('A pagar', curto(r.saiPrev - r.saiPag))}</div>
    ${conf.length ? secao('Para conferir', conf.length, conf.map(confRow).join('')) : ''}
    ${pend.length ? secao('Pendente', pend.length, pend.map(row).join('')) : ''}
    ${secao('Realizado', feitos.length || '', feitos.map(row).join(''), feitos.length ? '' : '<p class="vazio-t">Nada realizado neste mês ainda.</p>')}
    ${!ls.length ? '<p class="vazio-t" style="margin-top:18px">Toque em + para lançar.</p>' : ''}
  </div>`;
}

function viewAjustes() {
  const cls = [...db.clientes].sort((a, b) => a.nome.localeCompare(b.nome));
  const av = (nome, extra = '') => `<div class="thumb ini cir s${extra}">${nome}</div>`;
  const cliLinha = (c) => {
    const im = capaImg({ id: '', clienteId: c.id, titulo: c.nome });
    const meta = [c.contato, c.telefone].filter(Boolean).join(' · ');
    return `<div class="ln toque" data-cli="${c.id}">${im ? `<div class="thumb s">${imgTag(im)}</div>` : av(esc(iniciais(c.nome) || '·'))}<div class="tx"><b>${esc(c.nome)}</b>${meta ? `<span>${esc(meta)}</span>` : ''}</div>${I3IC.chev}</div>`;
  };
  const add = (attr, txt) => `<div class="ln toque" ${attr} role="button"><span class="addc"><span class="circ vidro m">${T3IC.plus}</span></span><div class="tx"><b>${txt}</b></div></div>`;
  return `<div class="i3 pg est">
    <header class="th"><h1>Ajustes</h1></header>
    <section class="sec">${secH('Clientes', cls.length)}<div class="linhas" style="--rec:58px">${cls.map(cliLinha).join('')}${add('data-novo-cli', 'Novo cliente')}</div></section>
    <section class="sec">${secH('Equipe')}<div class="linhas" style="--rec:58px">${equipe ? [
      ...equipe.membros.map((m) => `<div class="ln" style="cursor:default">${av(esc(iniciais(m.nome || 'M')))}<div class="tx"><b>${esc(m.nome || 'Membro')}</b><span>${m.papel === 'dono' ? 'Dono' : 'Membro'}${m.user_id === sessao?.user.id ? ' · você' : ''}</span></div></div>`),
      ...equipe.convites.map((c) => `<div class="ln" style="cursor:default">${av('✉︎')}<div class="tx"><b>${esc(c.email)}</b><span>Convite pendente — a pessoa cria a conta no app com este e-mail</span></div><button type="button" class="pilula sm" data-desconvidar="${esc(c.email)}">Cancelar</button></div>`),
    ].join('') : '<p class="vazio-t">Carregando…</p>'}${add('data-convidar', 'Convidar pessoa')}</div></section>
    <section class="sec">${secH('WhatsApp')}<div class="linhas" style="--rec:0px"><a class="ln toque" href="#conversas"><div class="tx"><b>Conversas</b><span>Quais conversas o assistente lê</span></div>${I3IC.chev}</a></div></section>
    <section class="sec">${secH('Notificações')}<div id="notifBox">${notifHTML()}</div></section>
    <section class="sec">${secH('Conta')}<div class="conta"><p class="cta-e">${esc(sessao?.user.email || '')}</p><div class="pilulas"><button type="button" class="pilula" data-export>Exportar backup</button></div></div>
      <div class="linhas" style="--rec:0px"><div class="ln toque sair" data-sair role="button"><div class="tx"><b>Sair</b></div></div></div></section>
  </div>`;
}

/* ---------- notificações ---------- */
const VAPID = 'BDcyCZU1dZO8zpyHwqZdVtnUvDl3Ck9-O8Q14HbXZdfsg96JUQb8C3Ng-f59WxnxtMOiOi0VWpeasDFCX2jauXg';
const ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let notifAtiva = null; // null = ainda verificando
function notifHTML() {
  const nota = (t) => `<p class="nota">${t}</p>`;
  if (ehIOS && !instalado()) return nota('Para receber avisos no iPhone, primeiro adicione o app à Tela de Início (Safari → Compartilhar → <strong>Adicionar à Tela de Início</strong>) e abra por lá.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return nota('Este navegador não aceita notificações.');
  if (Notification.permission === 'denied') return nota('As notificações foram bloqueadas. Libere em Ajustes do iPhone → Notificações → OCM.');
  if (notifAtiva === null) { checarNotif(); return nota('Verificando…'); }
  if (!notifAtiva) return nota('Receba todo dia às 8h um resumo do que está atrasado, vence hoje ou vence amanhã.') + '<div class="pilulas"><button type="button" class="pilula cheia" data-notif-ativar>Ativar notificações</button></div>';
  return nota('✓ Ativadas neste aparelho. Todo dia às 8h chega um resumo dos prazos (só quando tiver algo vencendo).') + '<div class="pilulas"><button type="button" class="pilula" data-notif-teste>Testar</button><button type="button" class="pilula" data-notif-desativar>Desativar</button></div>';
}
async function checarNotif() {
  try {
    const reg = await navigator.serviceWorker.ready;
    notifAtiva = !!(await reg.pushManager.getSubscription()) && Notification.permission === 'granted';
  } catch { notifAtiva = false; }
  const box = $('#notifBox'); if (box) box.innerHTML = notifHTML();
}
const b64u = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function ativarNotif() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { alert('Sem permissão, não dá para avisar. Você pode liberar depois nos Ajustes do aparelho.'); return checarNotif(); }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) }));
    const j = sub.toJSON();
    const { error } = await sb.from('push_inscricoes').upsert({ endpoint: j.endpoint, user_id: sessao.user.id, workspace_id: ws, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error) throw error;
    notifAtiva = true;
    const box = $('#notifBox'); if (box) box.innerHTML = notifHTML();
  } catch (e) { alert('Não consegui ativar: ' + (e.message || e)); }
}
async function testarNotif() {
  const { data, error } = await sb.functions.invoke('avisos', { body: { teste: true } });
  if (error || !data?.enviados) alert('O teste não foi enviado' + (error ? ': ' + error.message : '. Tente desativar e ativar de novo.'));
}
async function desativarNotif() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) { await sb.from('push_inscricoes').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
  notifAtiva = false;
  const box = $('#notifBox'); if (box) box.innerHTML = notifHTML();
}

/* ---------- conversas do WhatsApp ---------- */
let wa = null; // { lista, lerSem } — carrega ao abrir a tela, sem tempo real
async function carregarConversas() {
  try {
    const [c, w] = await Promise.all([
      sb.from('wa_conversas').select('*').eq('workspace_id', ws).limit(1000),
      sb.from('workspaces').select('wa_ler_sem_marca').eq('id', ws).maybeSingle(),
    ]);
    if (c.error) throw c.error;
    wa = { lista: c.data || [], lerSem: w.data?.wa_ler_sem_marca !== false, erro: '' };
  } catch (e) { wa = { lista: [], lerSem: true, erro: e.message || String(e) }; }
  if (rota().r === 'conversas') atualizarTela();
}
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function waLinhaHTML(c) {
  const lendo = ['trabalho', 'pessoal', 'rec'].includes(c.escolha);
  return `<div class="ln toque" data-wa="${esc(c.id)}"><div class="thumb ini cir s">${c.grupo ? ICON.grupo : esc(iniciais(c.nome) || '?')}</div>
    <div class="tx"><b>${esc(c.nome || c.id)}</b><span>${esc(relativo(c.ultima))} · ${Number(c.msgs_30d) || 0} msgs${c.silenciada ? ' · <i class="mudo">silenciada</i>' : ''}</span></div>
    ${lendo ? `<i class="tag">${AREA_NOME[c.escolha]}</i>` : ''}${I3IC.chev}</div>`;
}
function waListaHTML() {
  const busca = semAcento(ui.waBusca.trim());
  const ordena = (a, b) => (b.msgs_30d || 0) - (a.msgs_30d || 0) || String(b.ultima || '').localeCompare(String(a.ultima || ''));
  const todas = wa.lista.filter((c) => !busca || semAcento(c.nome).includes(busca)).sort(ordena);
  const grupos = [
    ['Sem escolha', todas.filter((c) => !c.escolha), true],
    ['Lendo', todas.filter((c) => ['trabalho', 'pessoal', 'rec'].includes(c.escolha)), false],
    ['Não lê', todas.filter((c) => c.escolha === 'nao_ler'), false],
  ];
  const out = grupos.map(([nome, cs, corta]) => {
    if (!cs.length) return '';
    const mostra = corta && !ui.waTodas && !busca ? cs.slice(0, 30) : cs;
    return `<section class="sec">${secH(nome, cs.length)}<div class="linhas" style="--rec:58px">${mostra.map(waLinhaHTML).join('')}</div>${mostra.length < cs.length ? `<div class="mais-w"><button type="button" class="pilula" data-wa-todas>Mostrar todas (${cs.length})</button></div>` : ''}</section>`;
  }).join('');
  return out || `<p class="vazio-t" style="margin-top:24px">${wa.lista.length ? 'Nenhuma conversa com esse nome.' : wa.erro ? 'Não consegui carregar: ' + esc(wa.erro) : 'Nenhuma conversa ainda.'}</p>`;
}
function viewConversas() {
  if (!wa) { carregarConversas(); return estadoP('Carregando conversas…'); }
  const ult = wa.lista.reduce((m, c) => (c.atualizado_em && c.atualizado_em > m ? c.atualizado_em : m), '');
  const n = wa.lista.length;
  return `<div class="i3 pg est">
    <header class="th"><h1>Conversas</h1><p>${n} ${n === 1 ? 'conversa' : 'conversas'} do WhatsApp</p></header>
    <label class="sw"><span>Ler conversas sem escolha</span><input type="checkbox" data-wa-sem${wa.lerSem ? ' checked' : ''}></label>
    <label class="busca">${T3IC.lupa}<input id="waBusca" type="search" placeholder="Buscar conversa" value="${esc(ui.waBusca)}" autocomplete="off"></label>
    <div id="waLista">${waListaHTML()}</div>
    <p class="nota">Marque uma mensagem com ⭐ no WhatsApp e ela vira tarefa na próxima leitura (8h, 14h e 19h).</p>
    ${ult ? `<p class="nota">Lista atualizada às ${hhmm(ult)}</p>` : ''}
  </div>`;
}
function escolherConversa(id) {
  const c = wa?.lista.find((x) => x.id === id);
  if (!c) return;
  const poe = (v) => async () => {
    const antes = c.escolha;
    c.escolha = v;
    atualizarTela();
    const { error } = await sb.from('wa_conversas').update({ escolha: v }).eq('workspace_id', ws).eq('id', id);
    if (error) { c.escolha = antes; atualizarTela(); alert('Não consegui salvar: ' + error.message); }
  };
  openChooser(c.nome || 'Conversa', [
    { label: 'Trabalho', run: poe('trabalho') }, { label: 'Pessoal', run: poe('pessoal') }, { label: 'REC', run: poe('rec') },
    { label: 'Não ler', run: poe('nao_ler') }, { label: 'Limpar escolha', danger: true, run: poe(null) },
  ]);
}

let equipe = null;
async function carregarEquipe() {
  const [m, c] = await Promise.all([
    sb.from('membros').select('user_id,nome,papel').eq('workspace_id', ws).order('criado_em'),
    sb.from('convites').select('email').eq('workspace_id', ws).order('criado_em'),
  ]);
  equipe = { membros: m.data || [], convites: c.data || [] };
  if (rota().r === 'ajustes') atualizarTela();
}

function viewLogin() {
  return `<div class="login i3"><form class="login-box" id="loginForm">
    <div class="login-logo">OCM</div>
    <p class="sub">Entre para ver seus quadros</p>
    <label class="field"><span>E-mail</span><input name="email" type="email" autocomplete="username" required></label>
    <label class="field"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" minlength="6" required></label>
    <button class="btn primary block" name="acao" value="entrar">Entrar</button>
    <button class="btn block" name="acao" value="criar" style="margin-top:10px">Criar conta</button>
    <p class="login-msg" id="loginMsg"></p>
    <button type="button" class="link" data-esqueci>Esqueci a senha</button>
  </form></div>`;
}

/* =========================================================
   PDF da proposta
   ========================================================= */
function imprimirOrcamento(c) {
  const cli = cliente(c.clienteId);
  const sub = (c.itens || []).reduce((s, i) => s + i.qtd * i.valor, 0);
  $('#print').innerHTML = `
    <div class="head"><div><h1>OCM Filmes</h1><div class="muted">Proposta comercial</div></div>
      <div style="text-align:right"><div><strong>Nº ${esc(c.numero || '')}</strong></div><div class="muted">${fmtDateFull(c.data || today())}</div></div></div>
    <div><span class="muted">Cliente:</span> <strong>${esc(cli?.nome || '')}</strong>${cli?.contato ? ` · A/C ${esc(cli.contato)}` : ''}</div>
    <div><span class="muted">Projeto:</span> <strong>${esc(c.titulo)}</strong></div>
    <table><tr><th>Descrição</th><th class="r">Qtd</th><th class="r">Valor unit.</th><th class="r">Total</th></tr>
      ${(c.itens || []).map((i) => `<tr><td>${esc(i.desc)}</td><td class="r">${esc(i.qtd)}</td><td class="r">${money(i.valor)}</td><td class="r">${money(i.qtd * i.valor)}</td></tr>`).join('')}
      ${c.desconto ? `<tr><td colspan="3" class="r">Subtotal</td><td class="r">${money(sub)}</td></tr><tr><td colspan="3" class="r">Desconto</td><td class="r">− ${money(c.desconto)}</td></tr>` : ''}
      <tr class="tot"><td colspan="3" class="r">Total</td><td class="r">${money(orcTotal(c))}</td></tr></table>
    ${c.condicoes ? `<div class="block"><strong>Condições</strong><br>${esc(c.condicoes)}</div>` : ''}
    ${c.validade ? `<div class="block muted">Proposta válida até ${fmtDateFull(c.validade)}.</div>` : ''}`;
  const t = document.title;
  document.title = `Proposta ${c.numero || ''} - ${cli?.nome || 'OCM Filmes'}`;
  window.print();
  setTimeout(() => { document.title = t; }, 1000);
}

/* =========================================================
   Arrastar cartões (mouse: arraste direto · dedo: segure e arraste)
   ========================================================= */
let drag = null;
let ultimoDrop = 0;
function bloqueiaToque(e) { if (drag) e.preventDefault(); }  // só no quadro (ligado no render): o resto da tela rola sem esperar o JS

function onCardPointerDown(e) {
  const el = e.target.closest('.kcard');
  if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const sx = e.clientX, sy = e.clientY, touch = e.pointerType !== 'mouse';
  let ativo = false, cancel = false;
  const timer = touch ? setTimeout(() => { if (!cancel) { ativo = true; iniciarDrag(el, sx, sy); } }, 260) : null;
  const move = (ev) => {
    const d = Math.hypot(ev.clientX - sx, ev.clientY - sy);
    if (!ativo) {
      if (touch) { if (d > 8) { cancel = true; clearTimeout(timer); limpar(); } return; }
      if (d < 5) return;
      ativo = true; iniciarDrag(el, sx, sy);
    }
    moverDrag(ev.clientX, ev.clientY);
  };
  const up = () => {
    clearTimeout(timer); limpar();
    if (ativo) { ultimoDrop = Date.now(); soltarDrag(); }
  };
  function limpar() { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

function iniciarDrag(el, x, y) {
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.querySelectorAll('video').forEach((v) => v.remove());  // o fantasma leva só a foto
  Object.assign(ghost.style, { width: r.width + 'px', left: '0px', top: '0px' });
  document.body.appendChild(ghost);
  const ph = document.createElement('div');
  ph.className = 'placeholder';
  ph.style.height = r.height + 'px';
  el.after(ph);
  el.style.display = 'none';
  document.body.classList.add('dragging');
  navigator.vibrate?.(12);
  drag = { el, ghost, ph, dx: x - r.left, dy: y - r.top, x, y, raf: 0 };
  posicionar();
  const loop = () => { if (!drag) return; autoScroll(); drag.raf = requestAnimationFrame(loop); };
  drag.raf = requestAnimationFrame(loop);
}
function posicionar() {
  const { ghost, dx, dy, x, y, ph } = drag;
  ghost.style.transform = `translate(${x - dx}px, ${y - dy}px) scale(1.03)`;
  const alvo = document.elementFromPoint(x, y)?.closest('.col');
  if (!alvo) return;
  const lista = $('.col-cards', alvo);
  const irmaos = $$('.kcard', lista).filter((c) => c !== drag.el);
  const antes = irmaos.find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
  if (antes) { if (antes.previousElementSibling !== ph) lista.insertBefore(ph, antes); }
  else if (lista.lastElementChild !== ph) lista.appendChild(ph);
}
function moverDrag(x, y) { drag.x = x; drag.y = y; posicionar(); }
function autoScroll() {
  const board = $('#board');
  if (!board) return;
  const { x, y } = drag, b = board.getBoundingClientRect(), m = 48;
  let mexeu = false;
  if (x < b.left + m) { board.scrollLeft -= 12; mexeu = true; }
  else if (x > b.right - m) { board.scrollLeft += 12; mexeu = true; }
  const lista = drag.ph.parentElement;
  if (lista) {
    const r = lista.getBoundingClientRect();
    if (y < r.top + 30) { lista.scrollTop -= 10; mexeu = true; }
    else if (y > r.bottom - 30) { lista.scrollTop += 10; mexeu = true; }
  }
  if (mexeu) posicionar();
}
function soltarDrag() {
  const { el, ghost, ph, raf } = drag;
  cancelAnimationFrame(raf);
  const lista = ph.parentElement;
  const colId = lista.dataset.colCards;
  const ordem = [...lista.children].map((n) => (n === ph ? el.dataset.card : n === el ? null : n.dataset?.card)).filter(Boolean);
  const card = db.cards.find((c) => c.id === el.dataset.card);
  card.colunaId = colId;
  // mantém a ordem relativa dos cartões escondidos pelo filtro
  const todos = cardsDe(colId).filter((c) => !ordem.includes(c.id));
  [...ordem.map((id) => db.cards.find((c) => c.id === id)), ...todos].forEach((c, i) => { c.ordem = i; });
  ghost.remove(); ph.remove();
  document.body.classList.remove('dragging');
  drag = null;
  save();
  render();
}

/* =========================================================
   Navegação e eventos
   ========================================================= */
/* =========================================================
   Mac pelo celular (o OCM Tempo lê a fila de comandos)
   ========================================================= */
let macEstado = null, macVisto = null, aprovs = [];
const macOnline = () => !!macVisto && Date.now() - new Date(macVisto) < 3 * 60e3;
const tam = (b) => (b >= 1e12 ? (b / 1e12).toFixed(1).replace('.', ',') + ' TB' : Math.round(b / 1e9) + ' GB');
async function carregarMac() {
  const { data } = await sb.from('mac_estado').select('*').eq('workspace_id', ws).maybeSingle();
  if (data) { macEstado = data.estado; macVisto = data.visto_em; }
  const { data: ap } = await sb.from('aprovacoes').select('*').eq('workspace_id', ws).order('criado_em', { ascending: false }).limit(60);
  aprovs = ap || [];
}
function macChegou(row) {
  if (!row) return;
  const mudou = JSON.stringify(row.estado) !== JSON.stringify(macEstado) || macOnline() !== (Date.now() - new Date(row.visto_em) < 3 * 60e3);
  const r = rota().r, antes = r === 'inicio' ? JSON.stringify(macStatus()) : '';
  macEstado = row.estado; macVisto = row.visto_em;
  if (!mudou || !['inicio', 'mac'].includes(r)) return;
  if (r === 'inicio' && JSON.stringify(macStatus()) === antes) return;  // no Início só aparece o resumo do Mac: se ele não mudou, nem redesenha
  atualizarTela();
}
function aprovChegou(row, apagou) {
  aprovs = aprovs.filter((a) => a.id !== row.id);
  if (!apagou) aprovs.unshift(row);
}

const esperando = new Map();
async function macCmd(tipo, args = {}, espera = 60) {
  const id = uid();
  const { error } = await sb.from('comandos').insert({ id, workspace_id: ws, tipo, args, status: 'pendente' });
  if (error) return { status: 'erro', resposta: { erro: error.message } };
  return new Promise((res) => {
    let n = 0, t;
    const fim = (row) => { clearInterval(t); esperando.delete(id); res(row); };
    esperando.set(id, fim);
    t = setInterval(async () => {
      n += 2;
      const { data } = await sb.from('comandos').select('status,resposta').eq('id', id).maybeSingle();
      if (data && ['ok', 'erro', 'expirado'].includes(data.status)) fim(data);
      else if (n >= espera) fim({ status: 'erro', resposta: { erro: 'O Mac não respondeu. Ele está ligado, com o OCM Tempo aberto?' } });
    }, 2000);
  });
}
const respTxt = (r) => (r.status === 'ok' ? r.resposta?.texto || 'Feito ✓' : r.status === 'expirado' ? 'O Mac não pegou o pedido a tempo.' : r.resposta?.erro || 'Não deu certo.');

function viewMac() {
  const e = macEstado || {};
  const on = macOnline();
  const vd = macVisto ? new Date(macVisto) : null;
  const visto = vd ? (vd.toDateString() === new Date().toDateString() ? `visto às ${hhmm(macVisto)}` : 'visto ' + vd.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) : '';
  const hds = (e.hds || []).slice().sort((a, b) => (a.cartao - b.cartao) || (b.total - a.total));
  const c = e.cartao || {};
  const pre = e.premiere ? (e.ponte ? 'Premiere aberto' : 'Premiere aberto — feche e abra de novo para ligar a ponte') : 'Premiere fechado';
  const b = (tipo, ic, txt, sub, args) => `<button type="button" class="mb toque" data-mac="${tipo}"${args ? ` data-args="${esc(JSON.stringify(args))}"` : ''}${on ? '' : ' disabled'}><span class="mi">${T3IC[ic]}</span><b>${txt}</b><small>${sub}</small></button>`;
  const ate = e.pausado_ate ? new Date(e.pausado_ate) : null;
  const ateTxt = ate && ate > new Date() ? (ate.toDateString() === new Date().toDateString() ? '' : ate.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') + ' ') + hhmm(e.pausado_ate) : '';
  const ex = e.ultimo_export;
  const kv = (k, v) => `<div class="ln mac-kv"><div class="tx"><b>${k}</b></div><span class="lado">${v}</span></div>`;
  const sub = [on ? 'Online' : 'Offline', visto, on ? (e.pausado ? 'contagem de tempo pausada' : e.agora ? 'agora: ' + e.agora : 'contando tempo') : 'ligue o Mac ou abra o OCM Tempo'].filter(Boolean).map(esc).join(' · ');
  return `<div class="i3 pg est">
    <header class="th"><h1>Mac</h1><p class="mac-sub"><i class="pt${on ? ' on' : ''}"></i>${sub}</p></header>
    <div class="mlive">
    ${c.copiando ? `<div class="mblk"><b class="mt">Copiando cartão${c.arquivos ? ' · ' + esc(c.arquivos) : ''}</b><div class="mp">${c.pct}%</div><div class="mbar"><i style="width:${c.pct}%"></i></div><small>${esc(c.atual || '')} — não tire o cartão</small></div>` : ''}
    ${!c.copiando && c.ultimo ? `<div class="mblk"><b class="mt">Último cartão</b><small>${esc(c.ultimo)}</small></div>` : ''}
    ${e.renders?.length ? `<div class="mblk"><b class="mt">Renderizando</b>${e.renders.map((r) => `<small>${esc(r)}</small>`).join('')}<small class="mut">Aviso no celular quando terminar.</small></div>` : ''}
    </div>
    <div class="linhas" style="--rec:0px;margin-top:18px">
      ${kv('Contagem de tempo', ateTxt ? `Pausado até ${ateTxt}` : e.pausado ? 'Pausada' : 'Contando')}
      ${kv('Mac acordado', e.acordado ? 'Sim, não dorme' : 'Não')}
      ${kv('Dormir ao terminar', e.dormir_ao_terminar ? 'Sim' : 'Não')}
      ${kv('Último export', ex ? `${esc(ex.nome)}${ex.quando ? ' ' + relativo(ex.quando) : ''}` : 'nenhum ainda')}
    </div>
    <section class="sec">${secH('Ações')}
    <div class="mgrid">
      ${b('estado', 'refresh', 'Atualizar', 'status agora')}
      ${b('print', 'camera', 'Print da tela', 'ver o que está aberto')}
      ${b('projetos', 'pasta', 'Abrir projeto', 'Premiere / After')}
      ${b('exportar', 'exportar', 'Exportar', 'sequência aberta · _FINAL')}
      ${b('acordado', 'sol', e.acordado ? 'Deixar dormir' : 'Manter acordado', e.acordado ? 'desligar' : 'o Mac não dorme', { ligar: !e.acordado })}
      ${b('bloquear', 'cadeado', 'Bloquear tela', 'trava o Mac')}
      ${e.renders?.length ? b('dormir_ao_terminar', 'lua', 'Dormir ao terminar', e.dormir_ao_terminar ? 'ligado, toque para cancelar' : 'quando o render acabar', { ligar: !e.dormir_ao_terminar }) : ''}
      ${b('aprovar_ultimo', 'aviao', 'Mandar para aprovação', ex ? esc(ex.nome) : 'último export')}
      ${b('colar', 'prancheta', 'Colar no Mac', 'envia um texto')}
      <button type="button" class="mb toque" data-mac-pausar${on ? '' : ' disabled'}><span class="mi">${T3IC.pause}</span><b>Pausar</b><small>contagem de tempo</small></button>
      ${b('retomar', 'play', 'Retomar', 'contagem de tempo')}
    </div>
    <div id="macRes">${ui.macRes || ''}</div></section>
    <section class="sec">${secH('Discos')}
    <div class="hds">${hds.length ? hds.map((h) => { const p = Math.round((1 - h.livre / h.total) * 100); return `<div class="hd"><div class="hd-t"><b>${esc(h.nome)}</b>${h.cartao ? '<i class="tag">cartão</i>' : ''}</div><span class="hd-m">${tam(h.livre)} livres de ${tam(h.total)}</span><div class="mbar${p > 90 ? ' cheio' : ''}"><i style="width:${p}%"></i></div></div>`; }).join('') : '<p class="vazio-t">Sem informação ainda.</p>'}</div></section>
    <section class="sec">${secH('Premiere')}
    <div class="linhas agenda" style="--rec:0px"><div class="ln ag"><span class="ag-h">${e.premiere ? '●' : '○'}</span><span class="ag-t">${pre}</span></div>
      ${(e.ultimos_renders || []).slice().reverse().map((r) => `<div class="ln ag"><span class="ag-h">${new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span class="ag-t">✓ ${esc(r.nome)}</span><span class="ag-m">render</span></div>`).join('')}</div></section>
    ${(e.hoje || []).length ? `<section class="sec">${secH('Tempo hoje')}<div class="linhas agenda" style="--rec:0px">${e.hoje.map((h) => `<div class="ln ag"><span class="ag-h">${duracao(h.seg)}</span><span class="ag-t">${esc(h.titulo)}</span></div>`).join('')}</div></section>` : ''}
  </div>`;
}

function macPausar() {
  const p = (rotulo, args) => ({ label: rotulo, run: () => macAcao('pausar', args) });
  openChooser('Pausar por quanto tempo?', [p('30 min', { horas: 0.5 }), p('1 hora', { horas: 1 }), p('2 horas', { horas: 2 }), p('Até amanhã', { ate: 'amanha' })]);
}
async function macAcao(tipo, extra = {}) {
  const msgs = { estado: 'Perguntando ao Mac…', print: 'Tirando print…', projetos: 'Buscando projetos…', exportar: 'Mandando exportar…', pausar: 'Pausando…', retomar: 'Retomando…', abrir: 'Abrindo…', acordado: 'Mudando…', bloquear: 'Bloqueando…', dormir_ao_terminar: 'Mudando…', aprovar_ultimo: 'Mandando para aprovação…', colar: 'Colando…' };
  if (tipo === 'exportar' && !confirm('Exportar a sequência aberta no Premiere em H.264, com _FINAL no nome?')) return;
  if (tipo === 'aprovar_ultimo' && !confirm(`Mandar ${macEstado?.ultimo_export?.nome ? '"' + macEstado.ultimo_export.nome + '"' : 'o último export'} para aprovação do cliente?`)) return;
  if (tipo === 'colar') {
    const texto = prompt('Texto para colar no Mac');
    if (!texto) return;
    extra = { texto };
  }
  const mostrar = (h) => { ui.macRes = h; const el = $('#macRes'); if (el) el.innerHTML = h; };
  mostrar(`<div class="mac-res mut">${msgs[tipo] || 'Enviando…'}</div>`);
  const r = await macCmd(tipo, extra, tipo === 'print' ? 45 : 60);
  if (r.status !== 'ok') return mostrar(`<div class="mac-res erro">${esc(respTxt(r))}</div>`);
  const d = r.resposta || {};
  if (tipo === 'estado') { macEstado = d; macVisto = new Date().toISOString(); ui.macRes = ''; return render(); }
  if (tipo === 'pausar' || tipo === 'retomar') {
    const pausou = d.pausado ?? tipo === 'pausar';
    if (macEstado) { macEstado.pausado = !!pausou; macEstado.pausado_ate = pausou ? d.pausado_ate ?? null : null; }
    ui.macRes = `<div class="mac-res">${d.texto ? esc(d.texto) : pausou ? 'Contagem pausada.' : 'Contagem retomada.'}</div>`; return render();
  }
  if (tipo === 'acordado' || tipo === 'dormir_ao_terminar') {
    if (macEstado) macEstado[tipo === 'acordado' ? 'acordado' : 'dormir_ao_terminar'] = d.ligado ?? d.acordado ?? d.dormir_ao_terminar ?? !!extra.ligar;
    ui.macRes = `<div class="mac-res ok">${esc(respTxt(r))}</div>`; return render();
  }
  if (tipo === 'aprovar_ultimo') {
    return mostrar(`<div class="mac-res ok">${esc(d.texto || 'Enviado para aprovação.')}${d.link ? `<br><small class="mut">${esc(d.link)}</small><br><button type="button" class="pilula sm" style="margin-top:10px" data-copiar="${esc(d.link)}">Copiar link</button>` : ''}</div>`);
  }
  if (tipo === 'print') return mostrar(`<div class="mac-res"><img class="print" src="${d.img}" alt="Tela do Mac"><small class="mut">${agoraHHMM()} · toque e segure para salvar</small></div>`);
  if (tipo === 'projetos') {
    const ps = d.projetos || [];
    return mostrar(`<div class="mac-res lista-r"><div class="linhas agenda" style="--rec:0px">${ps.length ? ps.map((p) => `<button type="button" class="ln ag toque" data-abrir="${esc(p.caminho)}"><span class="ag-h">${p.caminho.endsWith('.aep') ? 'AE' : 'PR'}</span><span class="ag-t">${esc(p.nome)}</span><span class="ag-m">${new Date(p.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span></button>`).join('') : '<p class="vazio-t">Nenhum projeto nos últimos 90 dias.</p>'}</div></div>`);
  }
  mostrar(`<div class="mac-res ok">${esc(respTxt(r))}</div>`);
}

/* Aprovação do cliente, dentro do cartão */
function aprovacaoHTML(c) {
  const a = aprovs.find((x) => x.card_id === c.id);
  if (!a) return '';
  const link = new URL('aprovar.html?t=' + a.token, location.href).href;
  const st = { enviando: 'Enviando o vídeo…', aguardando: 'Aguardando o cliente', aprovado: '✓ Aprovado', ajustes: 'Ajustes pedidos', expirado: 'Vídeo expirado (45 dias)' }[a.status] || a.status;
  return `<div class="field"><span>Aprovação do cliente</span><div class="aprov ${a.status}">
    <div class="aprov-top"><b>${st}</b><span class="m2">${esc(a.titulo)}${a.decidido_por ? ' · ' + esc(a.decidido_por) : ''}</span></div>
    ${a.mensagem ? `<p class="aprov-msg">${esc(a.mensagem)}</p>` : ''}
    <div id="aprovComs"><span class="m2">Carregando comentários…</span></div>
    <div class="actions">
      <button type="button" class="btn sm" data-act="aprov-copiar" data-link="${esc(link)}">Copiar link</button>
      <a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Abrir ↗</a>
      <button type="button" class="btn sm" data-act="aprov-premiere">Levar ao Premiere</button>
    </div></div></div>`;
}
async function carregarComentarios(c) {
  const a = aprovs.find((x) => x.card_id === c.id);
  const el = $('#aprovComs', sheetForm);
  if (!a || !el) return;
  const { data } = await sb.from('aprovacao_comentarios').select('tempo,texto,autor').eq('aprovacao_id', a.id).order('tempo');
  const mmss = (t) => `${Math.floor(t / 60)}:${pad(Math.floor(t % 60))}`;
  el.innerHTML = data?.length
    ? data.map((k) => `<div class="aprov-com"><span class="m2">${mmss(k.tempo)}</span><span>${esc(k.texto)}${k.autor ? `<small> — ${esc(k.autor)}</small>` : ''}</span></div>`).join('')
    : '<span class="m2">Sem comentários ainda.</span>';
}

/* =========================================================
   Abertura animada (uma vez por sessão do app)
   ========================================================= */
function boasVindas() {
  try { if (sessionStorage.getItem('ocm-oi')) return; sessionStorage.setItem('ocm-oi', '1'); } catch { /* sem storage: mostra mesmo assim */ }
  const q = new URLSearchParams(location.search);
  if (q.has('semabertura') || CAPTURA) return;
  abertura(); // a moeda do OCM num gesto só, vídeo de 4 s (a versão com a capa dentro das letras está em guardado/abertura-ocm-branco/)
}
async function capaAbertura() {
  if (!window.caches) return null;
  const g = JSON.parse(lerLS('ocm-capa-abertura', 'null'));
  if (!g) return null;
  const larga = innerWidth > innerHeight * 1.15;
  const caminhos = larga ? { mp4: g.mp4_h, jpg: g.jpg_h || g.jpg } : { mp4: g.mp4 || g.mp4_h, jpg: g.jpg || g.jpg_h };
  const cache = await caches.open(CACHE_CAPAS);
  const url = async (p) => {
    if (!p) return '';
    if (capaUrls.has(p)) return capaUrls.get(p);
    const r = await cache.match(chaveCapa(p));
    if (!r) return '';
    const u = URL.createObjectURL(tipar(p, await r.blob()));
    capaUrls.set(p, u);
    return u;
  };
  const [mp4, jpg] = await Promise.all([url(caminhos.mp4), url(caminhos.jpg)]);
  return mp4 || jpg ? { mp4, jpg } : null;
}

function rota() {
  const [r, arg] = (location.hash.slice(1) || 'inicio').split('/');
  return ['inicio', 'quadros', 'quadro', 'financeiro', 'ajustes', 'mac', 'conversas'].includes(r) ? { r, arg } : { r: 'inicio' };
}

// redesenho leve (dado que chegou sozinho, ficha fechada): troca só o que mudou e mantém a rolagem das fileiras, as fotos e os vídeos
const DIFF_ROTAS = new Set(['inicio', 'quadros', 'quadro']);
function trocar(vivo, novo) { if (vivo.nodeType === 1) soltarVcapas(vivo); vivo.replaceWith(document.importNode(novo, true)); }
function remendar(vivo, antes, novo, fundo) {
  const vs = vivo.childNodes, as = antes.childNodes, ns = novo.childNodes;
  if (vs.length !== as.length) return false;  // mexeram por fora: quem chamou troca inteiro
  if (as.length !== ns.length) { soltarVcapas(vivo); vivo.replaceChildren(...[...ns].map((n) => document.importNode(n, true))); return true; }  // fica o elemento (e a rolagem dele)
  for (let i = 0; i < ns.length; i++) {
    const a = as[i], n = ns[i], v = vs[i];
    if (a.isEqualNode(n)) continue;
    if (v.nodeName !== a.nodeName || a.nodeName !== n.nodeName) { trocar(v, n); continue; }
    if (n.nodeType === 3 || n.nodeType === 8) { if (v.nodeValue !== n.nodeValue) v.nodeValue = n.nodeValue; continue; }
    if (n.nodeType !== 1 || fundo <= 0 || n.nodeName === 'VIDEO') { trocar(v, n); continue; }
    for (const { name, value } of n.attributes) if (a.getAttribute(name) !== value && v.getAttribute(name) !== value) v.setAttribute(name, value);
    for (const { name } of a.attributes) if (!n.hasAttribute(name)) v.removeAttribute(name);
    if (!remendar(v, a, n, fundo - 1)) trocar(v, n);
  }
  return true;
}

function render(modo) {
  if (drag) return;
  const { r, arg } = rota();
  const main = $('#view');
  document.body.classList.toggle('deslogado', !sessao);
  if (!sessao || !carregado) {
    main.className = '';
    main.dataset.rota = '';
    soltarVcapas(main); main._html = main._antes = null;
    main.innerHTML = !sessao ? (sessaoConhecida ? viewLogin() : '') : estadoP('Carregando seus quadros…');
    document.body.classList.remove('inicio');
    sairI3(); I3.el.hidden = true;
    $('#topbar').hidden = true; $('#topbar').innerHTML = ''; $('#topbar')._html = ''; $('#tabbar').hidden = true;
    $('#fab').hidden = true;
    return;
  }
  if (r === 'ajustes' && !equipe) carregarEquipe();
  if (r !== 'conversas') wa = null;
  const q = r === 'quadro' ? quadro(arg) : null;
  const boardAntes = $('#board'), scrollBoard = boardAntes?.scrollLeft || 0;
  const mesmaTela = main.dataset.rota === location.hash;
  const inicio = r === 'inicio';

  // Início rola a janela e não tem barra de título (tem a borda do protótipo); as outras telas rolam o #view sob a barra de vidro
  document.body.classList.toggle('inicio', inicio);
  I3.el.hidden = !inicio;
  $('#topbar').hidden = inicio;
  $('#tabbar').hidden = false;

  const cls = q && (ui.modo[q.id] || 'quadro') ? 'board-mode' : '';
  if (main.className !== cls) main.className = cls;
  main.style.setProperty('--b', q?.cor || 'transparent');
  const html = { inicio: viewInicio, quadros: viewQuadros, quadro: () => viewQuadro(arg), financeiro: viewFinanceiro, ajustes: viewAjustes, mac: viewMac, conversas: viewConversas }[r]();
  const leve = modo === 'leve' && mesmaTela;
  if (!(leve && main._html === html)) {  // nada mudou: não mexe em nada
    const t = document.createElement('template');
    t.innerHTML = html;
    if (!(leve && DIFF_ROTAS.has(r) && main._antes && remendar(main, main._antes, t.content, 10))) {
      soltarVcapas(main);
      main.replaceChildren(document.importNode(t.content, true));
    }
    main._antes = t.content; main._html = html;
  }
  main.dataset.rota = location.hash;
  const board = $('#board');
  if (mesmaTela && board && board !== boardAntes) board.scrollLeft = scrollBoard;

  // topo (outras telas): barra transparente que ganha fundo ao rolar, voltar de vidro à esquerda e o mesmo avatar do Início à direita
  if (!inicio) {
    const titulo = { quadros: 'Quadros', financeiro: 'Financeiro', mac: 'Mac', ajustes: 'Ajustes', conversas: 'Conversas' }[r] || q?.nome || 'Quadro';
    const voltar = r === 'conversas' ? '#ajustes' : r === 'quadro' ? '#quadros' : '';
    const s = `<div class="i3"><div class="borda"><span>${esc(titulo)}</span></div>
      ${voltar ? `<a class="voltar vidro toque" href="${voltar}" aria-label="Voltar">${T3IC.voltar}</a>` : ''}
      <button type="button" class="avatar toque" data-i3="avatar" aria-label="Conta"><span>${esc(iniciais(nomeUsuario()) || 'LA')}</span><span class="sync"></span></button></div>`;
    const tb = $('#topbar');
    if (tb._html !== s) { tb.innerHTML = s; tb._html = s; }
    marcarSync(syncEstado);
    topoPos();
  }

  // abas: o Quadro aberto conta como Quadros e as Conversas como Ajustes
  marcarAba(r === 'quadro' ? 'quadros' : r === 'conversas' ? 'ajustes' : r);

  $('#fab').hidden = r === 'inicio' || r === 'quadros' || r === 'mac' || r === 'conversas';
  $('#board')?.addEventListener('pointerdown', onCardPointerDown);
  $('#board')?.addEventListener('touchmove', bloqueiaToque, { passive: false });

  if (inicio) { inicioPos(I3.dados); entrarI3(); } else { sairI3(); capasPos(); }
  agendarVcapas(120);
}

// a barra do topo (outras telas) só ganha fundo depois de rolar; o quadro aberto não tem título grande, então o nome fica sempre visível
function topoPos() {
  const b = $('#topbar .borda');
  if (!b) return;
  b.classList.toggle('on', rota().r === 'quadro' || $('#view').scrollTop > 30);
}
$('#view').addEventListener('scroll', topoPos, { passive: true });

$('#fab').onclick = () => {
  const { r, arg } = rota();
  if (r === 'financeiro') return editarLancamento(null, { data: ui.mes === today().slice(0, 7) ? today() : ui.mes + '-01' });
  if (r === 'ajustes') return editarCliente(null);
  const criarEm = (q) => { const c = criarCard(q, q.colunas[0].id, ''); openCard(c.id); };
  if (r === 'quadro' && quadro(arg)) return criarEm(quadro(arg));
  openChooser('Novo cartão em…', db.quadros.map((q) => ({ label: q.nome, cor: q.cor, run: () => criarEm(q) })));
};

document.addEventListener('click', (e) => {
  const el = (s) => e.target.closest(s);
  let x;
  if ((x = el('[data-i3]'))) return acaoI3(x);
  if (el('[data-novo-quadro]')) return novoQuadro();
  if ((x = el('[data-area]'))) { ui.area = x.dataset.area; ui.areaMenu = false; ui.apMenu = false; gravaLS('ocm-area', ui.area); return render(); }
  if ((x = el('[data-conta]'))) { ui.conta = x.dataset.conta; gravaLS('ocm-conta', ui.conta); return render(); }
  if ((x = el('[data-copiar]'))) { const l = x.dataset.copiar; return navigator.clipboard?.writeText(l).then(() => { x.textContent = '✓ Copiado'; }, () => prompt('Copie o link:', l)) || prompt('Copie o link:', l); }
  if ((x = el('[data-wa]'))) return escolherConversa(x.dataset.wa);
  if (el('[data-wa-todas]')) { ui.waTodas = true; return render(); }
  if ((x = el('[data-conferido]'))) { const l = db.lancamentos.find((t) => t.id === x.dataset.conferido); if (l) { l.conferir = false; save(); render(); } return; }
  if ((x = el('[data-lanc-edit]'))) return editarLancamento(x.dataset.lancEdit);
  if ((x = el('[data-lanc-del]'))) {
    if (confirm('Apagar este lançamento? Não dá para desfazer.')) { db.lancamentos = db.lancamentos.filter((t) => t.id !== x.dataset.lancDel); save(); render(); }
    return;
  }
  if (el('[data-mac-pausar]') && !el('[data-mac-pausar]').disabled) return macPausar();
  if ((x = el('[data-mac]')) && !x.disabled) return macAcao(x.dataset.mac, x.dataset.args ? JSON.parse(x.dataset.args) : {});
  if ((x = el('[data-abrir]'))) return macAcao('abrir', { caminho: x.dataset.abrir });
  if ((x = el('.kcard[data-card]')) && Date.now() - ultimoDrop > 400) return openCard(x.dataset.card);
  if ((x = el('[data-open-card]')) && !el('select')) return openCard(x.dataset.openCard);
  const { r, arg } = rota();
  const q = r === 'quadro' ? quadro(arg) : null;
  if ((x = el('[data-modo]')) && q) { ui.modo[q.id] = x.dataset.modo; return render(); }
  if ((x = el('[data-fcli]')) && q) { ui.filtroCli[q.id] = x.dataset.fcli; return render(); }
  if (el('[data-board-menu]') && q) {
    return openChooser(q.nome, [
      { label: 'Renomear / mudar cor', run: () => editarQuadro(q) },
      { label: '+ Nova coluna', run: () => editarColuna(q) },
      ...q.colunas.map((k) => ({ label: `Editar coluna “${k.nome}”`, cor: k.cor, run: () => editarColuna(q, k.id) })),
    ]);
  }
  if ((x = el('[data-edit-col]')) && q) return editarColuna(q, x.dataset.editCol);
  if (el('[data-add-col]') && q) return editarColuna(q);
  if ((x = el('[data-pago]'))) { const l = db.lancamentos.find((t) => t.id === x.dataset.pago); l.pago = true; save(); return render(); }
  if ((x = el('[data-lanc]'))) return editarLancamento(x.dataset.lanc);
  if ((x = el('[data-mes]'))) { ui.mes = shiftMonth(ui.mes, Number(x.dataset.mes)); return render(); }
  if ((x = el('[data-cli]'))) return editarCliente(x.dataset.cli);
  if (el('[data-novo-cli]')) return editarCliente(null);
  if (el('[data-notif-ativar]')) return ativarNotif();
  if (el('[data-notif-teste]')) return testarNotif();
  if (el('[data-notif-desativar]')) return desativarNotif();
  if (el('[data-sair]') && confirm('Sair da conta neste aparelho?')) return sb.auth.signOut();
  if (el('[data-convidar]')) {
    const email = (prompt('E-mail da pessoa que você quer convidar') || '').trim().toLowerCase();
    if (!email) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return alert('E-mail inválido.');
    sb.from('convites').insert({ email, workspace_id: ws }).then(({ error }) => {
      if (error && error.code !== '23505') return alert('Não consegui convidar: ' + error.message);
      alert(`Convite criado. Mande o link do app para ${email} e peça para tocar em "Criar conta" com esse e-mail.`);
      carregarEquipe();
    });
    return;
  }
  if ((x = el('[data-desconvidar]'))) {
    sb.from('convites').delete().eq('workspace_id', ws).eq('email', x.dataset.desconvidar).then(() => carregarEquipe());
    return;
  }
  if (el('[data-esqueci]')) {
    const email = $('#loginForm')?.elements.email.value.trim() || (prompt('Seu e-mail') || '').trim();
    if (!email) return;
    sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(({ error }) => {
      $('#loginMsg').textContent = error ? 'Erro: ' + error.message : 'Enviamos um link para criar uma senha nova. Veja seu e-mail.';
    });
    return;
  }
  if (el('[data-export]')) {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `ocm-backup-${today()}.json` });
    document.body.appendChild(a); a.click(); a.remove();
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'loginForm') {
    e.preventDefault();
    const f = e.target, msg = $('#loginMsg');
    const email = f.elements.email.value.trim(), senha = f.elements.senha.value;
    const acao = e.submitter?.value || 'entrar';
    msg.textContent = 'Aguarde…';
    if (acao === 'criar') {
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) { msg.textContent = traduzErro(error); return; }
      if (!data.session) msg.textContent = 'Conta criada! Abra o e-mail que enviamos, toque no link de confirmação e depois volte aqui e toque em Entrar.';
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) msg.textContent = traduzErro(error);
    }
    return;
  }
  const f = e.target.closest('[data-quick]');
  if (!f) return;
  e.preventDefault();
  const t = f.elements.t.value.trim();
  if (!t) return;
  const q = quadro(rota().arg);
  const fcli = ui.filtroCli[q.id];
  criarCard(q, f.dataset.quick, t, fcli ? { clienteId: fcli } : {});
  render();
  const novo = $(`[data-quick="${f.dataset.quick}"] input`);
  novo?.focus();
  const lista = $(`[data-col-cards="${f.dataset.quick}"]`);
  if (lista) lista.scrollTop = lista.scrollHeight;
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'waBusca') { ui.waBusca = e.target.value; const l = $('#waLista'); if (l && wa) l.innerHTML = waListaHTML(); }
});

document.addEventListener('change', async (e) => {
  if (e.target.matches('[data-wa-sem]') && wa) {
    const v = e.target.checked, antes = wa.lerSem;
    wa.lerSem = v;
    const { error } = await sb.from('workspaces').update({ wa_ler_sem_marca: v }).eq('id', ws);
    if (error) { wa.lerSem = antes; e.target.checked = antes; alert('Não consegui salvar: ' + error.message); }
    return;
  }
  const s = e.target.closest('[data-status]');
  if (s) {
    const c = db.cards.find((x) => x.id === s.dataset.status);
    c.colunaId = s.value;
    c.ordem = Math.max(-1, ...cardsDe(s.value).filter((x) => x.id !== c.id).map((x) => x.ordem)) + 1;
    save(); return render();
  }
});

function traduzErro(e) {
  const m = String(e.message || e);
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Falta confirmar o e-mail: abra o link que enviamos e tente de novo.';
  if (/already registered/i.test(m)) return 'Esse e-mail já tem conta. Toque em Entrar.';
  if (/at least 6/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  return 'Erro: ' + m;
}

window.addEventListener('hashchange', () => { $('#view').scrollTop = 0; scrollTo(0, 0); render(); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !ws || sheet.open || drag || temPendente()) return;
  try { await carregarTudo(); render('leve'); } catch { /* sem conexão: fica com o que já tem */ }
});
window.addEventListener('online', () => save());

montarTopoI3();
montarTabbar();

sb.auth.onAuthStateChange((evento, s) => {
  sessaoConhecida = true;
  const antes = sessao?.user.id;
  sessao = s;
  if (evento === 'PASSWORD_RECOVERY') {
    setTimeout(async () => {
      const nova = prompt('Digite sua senha nova (mínimo 6 caracteres)');
      if (nova) { const { error } = await sb.auth.updateUser({ password: nova }); alert(error ? traduzErro(error) : 'Senha alterada!'); }
    }, 300);
  }
  if (!s) { ws = null; carregado = false; equipe = null; wa = null; canal?.unsubscribe(); db = { clientes: [], quadros: [], cards: [], lancamentos: [] }; render(); return; }
  if (s.user.id !== antes) { carregado = false; render(); setTimeout(iniciarSessao, 0); }
});
render();
// garantia: se o Supabase demorar demais (sem internet, renovando o login), mostra a tela de entrar como antes
if (!sessaoConhecida) setTimeout(() => { if (!sessaoConhecida) { sessaoConhecida = true; render(); } }, 6000);

if ('serviceWorker' in navigator && window.isSecureContext) {
  // quando sai versão nova do app, recarrega sozinho uma vez
  const tinhaVersao = !!navigator.serviceWorker.controller;
  let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinhaVersao && !recarregou && !sheet.open) { recarregou = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}
