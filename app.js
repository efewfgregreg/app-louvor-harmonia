const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let musicas = {}, pastas = {}, carregou = false;
let filtro = memoria.ler("filtro_harmonia", "todos"), ordem = memoria.ler("ordem_harmonia", "nome"), tela = "musicas";
if (filtro === "setlist") { filtro = "todos"; tela = "setlist"; }

/* ---------- Avisos, confirmação e perguntas ---------- */
function aviso(txt, { erro, acao, aoClicar } = {}) {
  const d = document.createElement("div");
  d.className = "aviso" + (erro ? " erro" : ""); d.textContent = txt;
  if (acao) { const b = document.createElement("button"); b.textContent = acao; b.onclick = () => { d.remove(); aoClicar(); }; d.append(b); }
  const aberto = $("dialog[open]"); (aberto && !acao ? aberto : document.body).append($("#avisos"));
  $("#avisos").replaceChildren(d);
  setTimeout(() => d.remove(), acao ? 8000 : 3500);
}
const falhou = e => { console.error(e); aviso("Não deu certo. Confira a internet e tente de novo.", { erro: true }); };

function perguntar({ titulo: t, texto = "", sim = "Confirmar", ruim = false, campo = null }) {
  return new Promise(ok => {
    const d = $("#d-ok"), c = $("#ok-campo");
    $("#ok-titulo").textContent = t; $("#ok-texto").textContent = texto; $("#ok-texto").hidden = !texto;
    $("#ok-sim").textContent = sim; $("#ok-sim").className = "bt " + (ruim ? "ruim" : "cheio");
    c.hidden = campo === null; c.value = campo || "";
    d.returnValue = "nao"; d.showModal(); if (campo !== null) c.select();
    // Enter no campo confirma, em vez de acionar o primeiro botão
    c.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); d.close("sim"); } };
    d.onclose = () => ok(d.returnValue !== "sim" ? null : campo === null ? true : c.value.trim() || null);
  });
}

/* ---------- Dados derivados ---------- */
const comId = () => Object.entries(musicas).map(([id, h]) => ({ ...h, id }));
const setlist = () => comId().filter(h => h.setlist).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
const nomePasta = id => pastas[id]?.nome ? titulo(pastas[id].nome) : "";
const semPasta = h => !h.categoria || !pastas[h.categoria];
const busca = s => semAcento(s).toLowerCase();
const plural = n => n === 1 ? "1 música" : n + " músicas";

function visiveis() {
  const q = busca($("#busca").value.trim());
  let l = comId();
  if (q) {
    // A busca olha todas as pastas; quem combina pelo nome vem antes de quem combina pela letra
    const nota = h => busca(h.nome).includes(q) ? 0 : busca(h.artista).includes(q) ? 1 : busca((h.letraLeitura || "") + " " + (h.letra || "")).includes(q) ? 2 : 9;
    return l.map(h => [nota(h), h]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome, "pt")).map(x => x[1]);
  }
  if (filtro === "sem") l = l.filter(semPasta);
  else if (filtro !== "todos") l = l.filter(h => h.categoria === filtro);
  const nome = (a, b) => String(a.nome).trim().localeCompare(String(b.nome).trim(), "pt");
  return l.sort({
    nome, artista: (a, b) => busca(a.artista).localeCompare(busca(b.artista)) || nome(a, b),
    tom: (a, b) => (lerTom(a.tom) || "Z").localeCompare(lerTom(b.tom) || "Z") || nome(a, b),
    novas: (a, b) => a.id < b.id ? 1 : -1
  }[ordem] || nome);
}

/* ---------- Desenho das telas ---------- */
const idVideo = v => /^[\w-]{11}$/.test(v || "") ? v : "";
function capa(h, dentro = false) {
  const n = titulo(h.nome); let x = 0; for (const c of n) x = (x * 31 + c.charCodeAt(0)) % 360;
  const v = idVideo(h.videoID), conteudo = esc((semAcento(n).match(/[a-z0-9]/i) || ["♪"])[0].toUpperCase()) + (v ? `<img src="https://i.ytimg.com/vi/${v}/mqdefault.jpg" alt="" loading="lazy">` : "");
  return dentro ? { h: x, html: conteudo } : `<span class="capa" style="--h:${x}">${conteudo}</span>`;
}
document.addEventListener("error", e => { if (e.target.matches?.(".capa img")) e.target.remove(); }, true);
const poeCapa = (el, h) => { const c = capa(h, true); el.style.setProperty("--h", c.h); el.innerHTML = c.html; };
const selo = h => `<span class="tom">${esc(lerTom(h.tom) || (h.tom || "").trim())}</span>`;

function linha(h, i) {
  const s = i !== undefined;
  return `<li data-id="${esc(h.id)}" class="${h.id === atual ? "tocando" : ""}">${s ? `<span class="num">${i + 1}</span>` : ""}
    <button class="m" data-ac="tocar-esta">${capa(h)}<span class="txt"><b>${esc(titulo(h.nome))}</b><small>${esc(titulo(h.artista) || "Artista não informado")}</small></span>${selo(h)}</button>
    ${s ? `<button class="ic pega" aria-label="Arrastar para mudar a ordem"><i class="fas fa-grip-lines"></i></button>`
      : `<button class="ic so-pc" data-ac="palco-esta" title="Abrir no palco" aria-label="Abrir no palco"><i class="fas fa-expand"></i></button>
         <button class="ic ${h.setlist ? "on" : ""}" data-ac="setlist" title="${h.setlist ? "Tirar do setlist" : "Colocar no setlist"}" aria-label="${h.setlist ? "Tirar do setlist" : "Colocar no setlist"}"><i class="fas ${h.setlist ? "fa-circle-check" : "fa-circle-plus"}"></i></button>`}
    <button class="ic" data-ac="menu" aria-label="Mais opções"><i class="fas fa-ellipsis-vertical"></i></button></li>`;
}

function desenhar() {
  if (!carregou) return;
  const todas = comId(), conta = id => todas.filter(h => h.categoria === id).length, soltas = todas.filter(semPasta).length;
  if (filtro !== "todos" && filtro !== "sem" && !pastas[filtro]) filtro = "todos";
  const grupos = [["todos", "Todas", todas.length], ...Object.keys(pastas).map(k => [k, nomePasta(k), conta(k)]), ...(soltas ? [["sem", "Sem pasta", soltas]] : [])];
  $("#chips").innerHTML = grupos.map(([k, n, q]) => `<button data-filtro="${esc(k)}" class="${k === filtro ? "on" : ""}">${esc(n)}<small>${q}</small></button>`).join("");
  $("#pastas-lado").innerHTML = grupos.map(([k, n, q]) => `<button class="p ${k === filtro && tela === "musicas" ? "on" : ""}" data-filtro="${esc(k)}"><span>${esc(n)}</span><small>${q}</small></button>`).join("");

  const q = $("#busca").value.trim(), l = visiveis();
  $("#lista-titulo").textContent = q ? "Resultado da busca" : filtro === "todos" ? "Todas as músicas" : filtro === "sem" ? "Sem pasta" : nomePasta(filtro);
  $("#lista-n").textContent = l.length; $(".ordem").hidden = !!q;
  $("#lista").innerHTML = l.map(h => linha(h)).join("") || (q
    ? `<li class="vazio"><i class="fas fa-search"></i><h2>Nada encontrado</h2><p>Tente outra palavra do nome, do artista ou da letra.</p></li>`
    : `<li class="vazio"><i class="fas fa-music"></i><h2>Nenhuma música aqui</h2><p>${todas.length ? "Use os três pontos de uma música para trazê-la para esta pasta." : "Cadastre a primeira música do seu repertório."}</p><button class="bt cheio" data-ac="nova"><i class="fas fa-plus"></i> Nova música</button></li>`);

  const s = setlist();
  $$("[data-n-setlist]").forEach(e => e.textContent = s.length || "");
  $("#set-info").textContent = s.length ? plural(s.length) + ". Arraste para mudar a ordem." : "";
  $("#set-acoes").hidden = !s.length; $("[data-ac=menu-setlist]").hidden = !s.length;
  $("#lista-set").innerHTML = s.map(linha).join("") || `<li class="vazio"><i class="fas fa-list-ol"></i><h2>Monte o próximo culto</h2><p>Toque no + ao lado de uma música para ela entrar aqui.</p><button class="bt cheio" data-ver="musicas">Escolher músicas</button></li>`;

  $("#pastas-ajuste").innerHTML = Object.keys(pastas).map(k => `<div class="pasta-l" data-pasta="${esc(k)}"><span>${esc(nomePasta(k))}<small>${plural(conta(k))}</small></span><button class="ic" data-ac="renomear-pasta" aria-label="Mudar nome"><i class="fas fa-pen"></i></button><button class="ic" data-ac="apagar-pasta" aria-label="Apagar pasta"><i class="fas fa-trash"></i></button></div>`).join("") || "<p>Nenhuma pasta criada.</p>";
  const falta = (t, f) => `<button data-falta="${f}"><b>${todas.filter(FALTAS[f]).length}</b>${t}</button>`;
  $("#resumo").innerHTML = `<button data-filtro="todos"><b>${todas.length}</b>músicas</button>` + falta("sem tom", "tom") + falta("sem letra", "letra") + falta("sem pasta", "pasta");
  $("#conta").textContent = Dados.conta();
  mostrarTela();
}
const FALTAS = { tom: h => !lerTom(h.tom), letra: h => !(h.letra || "").trim() && !(h.letraLeitura || "").trim(), pasta: semPasta };

function mostrarTela() {
  $$(".ver").forEach(v => v.hidden = v.id !== "v-" + tela);
  $$(".menu [data-ver],.baixo [data-ver]").forEach(b => { b.classList.toggle("on", b.dataset.ver === tela); b.toggleAttribute("aria-current", b.dataset.ver === tela); });
  $(".flutua").hidden = tela !== "musicas";
}
function irPara(t) { tela = t; desenhar(); scrollTo(0, 0); }

function definirCor(c) {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return;
  document.documentElement.style.setProperty("--cor", c); memoria.gravar("tema_cor", c);
  $("#cores").innerHTML = [["#00bcd4", "Azul"], ["#bb86fc", "Lilás"], ["#2ecc71", "Verde"], ["#ffa726", "Laranja"]].map(([x, n]) => `<button style="background:${x}" data-cor="${x}" aria-label="${n}">${x === c ? '<i class="fas fa-check"></i>' : ""}</button>`).join("");
}

/* ---------- Player ---------- */
const audio = $("#audio");
let atual = null, fila = [], yt = null, usandoYt = false, aleatorio = false, repetir = false, loopA = null, loopB = null, velocidade = 1;

const pos = () => usandoYt ? yt?.getCurrentTime?.() || 0 : audio.currentTime || 0;
const dur = () => (usandoYt ? yt?.getDuration?.() : audio.duration) || 0;
const tocando = () => usandoYt ? yt?.getPlayerState?.() === 1 : !audio.paused;
function irTempo(t) { if (usandoYt) yt?.seekTo?.(t, true); else if (dur()) audio.currentTime = t; andar(); }

function carregarYt() {
  return carregarYt.p ??= new Promise((ok, erro) => {
    window.onYouTubeIframeAPIReady = () => { yt = new YT.Player("yt", { playerVars: { playsinline: 1, rel: 0 }, events: { onReady: () => ok(), onStateChange: e => { icones(); if (e.data === 0) acabou(); } } }); };
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { carregarYt.p = null; erro(new Error("youtube")); }; document.head.append(s);
  });
}
async function tocarMusica(id, lista) {
  const h = musicas[id]; if (!h) return;
  if (lista) fila = lista;
  atual = id; limparLoop(); pararMetronomo();
  audio.pause(); if (yt?.pauseVideo) yt.pauseVideo();
  usandoYt = !h.audioUrl && !!idVideo(h.videoID);
  mostrarAtual(); desenhar();
  memoria.gravar("hino_atual", JSON.stringify({ ...h, id }));   // uma segunda janela com o palco acompanha
  try {
    if (h.audioUrl) { audio.src = h.audioUrl; audio.playbackRate = velocidade; await audio.play(); }
    else if (usandoYt) { await carregarYt(); if (atual !== id) return; yt.loadVideoById(h.videoID); yt.setPlaybackRate(velocidade); }
    else aviso("Esta música não tem áudio nem vídeo.");
  } catch (e) { if (e.name === "NotAllowedError") aviso("Toque no play para começar."); else if (e.name !== "AbortError") aviso("Não consegui abrir o áudio desta música.", { erro: true }); }
  Dados.aoVivo({ ...h, id })?.catch?.(() => {});
}
function mostrarAtual() {
  const h = musicas[atual];
  $("#player").hidden = $("#ensaio").hidden = !h; $("#ensaio-vazio").hidden = !!h;
  document.documentElement.style.setProperty("--pl", h ? (innerWidth >= 900 ? "84px" : "70px") : "0px");
  if (!h) return;
  for (const p of ["p", "en"]) { poeCapa($(`#${p}-capa`), h); $(`#${p}-nome`).textContent = titulo(h.nome); $(`#${p}-artista`).textContent = titulo(h.artista); $(`#${p}-tom`).textContent = lerTom(h.tom) || (h.tom || "").trim(); }
  $("#yt-caixa").hidden = !usandoYt; $("#en-capa").hidden = usandoYt;
  bpm = +h.bpm || 80; $("#bpm").textContent = bpm; icones();
}
function icones() {
  const t = tocando(); $$(".tocar i").forEach(i => i.className = "fas " + (t ? "fa-pause" : "fa-play"));
  $$("[data-ac=aleatorio]").forEach(b => { b.classList.toggle("on", aleatorio); b.setAttribute("aria-pressed", aleatorio); });
  $$("[data-ac=repetir]").forEach(b => { b.classList.toggle("on", repetir); b.setAttribute("aria-pressed", repetir); });
}
function passar(d) {
  const f = (fila.length ? fila : visiveis().map(h => h.id)).filter(id => musicas[id]); if (!f.length) return;
  if (d < 0 && pos() > 4) return irTempo(0);
  let i = f.indexOf(atual);
  if (aleatorio && f.length > 1) { let n; do n = Math.floor(Math.random() * f.length); while (n === i); i = n; } else i = (i + d + f.length) % f.length;
  tocarMusica(f[i]);
}
function acabou() { if (repetir) { irTempo(0); usandoYt ? yt.playVideo() : audio.play(); } else passar(1); }
function andar() {
  const d = dur(), p = pos();
  if (loopB !== null && p >= loopB) return irTempo(loopA);
  const pc = d ? p / d * 100 : 0;
  $$(".cheia").forEach(e => e.style.width = pc + "%");
  $$("[data-t-agora]").forEach(e => e.textContent = tempo(p)); $$("[data-t-fim]").forEach(e => e.textContent = tempo(d));
}
audio.ontimeupdate = andar; audio.onloadedmetadata = andar; audio.onplay = audio.onpause = icones; audio.onended = acabou;
setInterval(() => { if (usandoYt || loopB !== null) andar(); }, 250);
$$("[data-barra]").forEach(b => {
  const ir = e => { const r = b.getBoundingClientRect(); irTempo(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * dur()); };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); ir(e); b.onpointermove = ir; };
  b.onpointerup = b.onpointercancel = () => b.onpointermove = null;
  b.onkeydown = e => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); irTempo(Math.max(0, pos() + d)); } };
});

function pintarLoop() {
  const d = dur() || 1, a = loopA === null ? 0 : loopA / d * 100, b = loopB === null ? a : loopB / d * 100;
  $$(".trecho").forEach(e => { e.style.left = a + "%"; e.style.width = b - a + "%"; });
  $(".ma").style.cssText = loopA === null ? "" : `display:block;left:${a}%`; $(".mb").style.cssText = loopB === null ? "" : `display:block;left:${b}%`;
  $("[data-ac=loop-a]").classList.toggle("on", loopA !== null); $("[data-ac=loop-b]").classList.toggle("on", loopB !== null);
  $("#loop-dica").textContent = loopB !== null ? `Repetindo de ${tempo(loopA)} a ${tempo(loopB)}.` : loopA !== null ? `Início em ${tempo(loopA)}. Agora toque em Fim.` : "Toque em Início e depois em Fim, com a música tocando.";
}
function limparLoop() { loopA = loopB = null; pintarLoop(); }
function definirVeloc(v) {
  velocidade = v; audio.playbackRate = v; yt?.setPlaybackRate?.(v);
  $$("#veloc button").forEach(b => b.classList.toggle("on", +b.dataset.v === v));
}

let bpm = 80, metro = null, ctxAudio = null, toques = [];
function clique() {
  const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(); o.connect(g).connect(ctxAudio.destination);
  o.frequency.value = 1000; g.gain.exponentialRampToValueAtTime(.001, ctxAudio.currentTime + .08); o.start(); o.stop(ctxAudio.currentTime + .09);
}
function pararMetronomo() { clearInterval(metro); metro = null; const b = $("[data-ac=metronomo]"); b.classList.remove("on"); b.innerHTML = '<i class="fas fa-play"></i> Ligar'; }
function ligarMetronomo() { clearInterval(metro); ctxAudio ??= new (window.AudioContext || window.webkitAudioContext)(); ctxAudio.resume(); clique(); metro = setInterval(clique, 60000 / bpm); const b = $("[data-ac=metronomo]"); b.classList.add("on"); b.innerHTML = '<i class="fas fa-stop"></i> Parar'; }
function mudarBpm(v) { bpm = Math.min(260, Math.max(30, Math.round(v))); $("#bpm").textContent = bpm; if (metro) ligarMetronomo(); }

/* ---------- Palco ---------- */
let filaPalco = null, voltaPalco = false;
function abrirPalco(ids, i = 0) {
  const l = ids.map(id => ({ ...musicas[id], id })); if (!l.length) return;
  audio.pause(); yt?.pauseVideo?.(); pararMetronomo();
  filaPalco = { tipo: "fila", fila: l, indice: Math.max(0, i), cor: memoria.ler("tema_cor", "#00bcd4") };
  memoria.gravar("hino_atual", JSON.stringify(l[filaPalco.indice]));
  const p = $("#palco"); p.src = "hino.html?v=2"; p.hidden = false; document.body.style.overflow = "hidden";
  try { history.pushState({ palco: 1 }, ""); voltaPalco = true; } catch { voltaPalco = false; }
}
function fecharPalco() { const p = $("#palco"); if (p.hidden) return; p.hidden = true; p.src = "about:blank"; document.body.style.overflow = ""; }
addEventListener("popstate", fecharPalco);
addEventListener("message", e => {
  const p = $("#palco"); if (e.source !== p.contentWindow || !filaPalco) return;
  if (e.data === "palco-pronto") { p.contentWindow.postMessage(filaPalco, location.origin === "null" ? "*" : location.origin); p.focus(); }
  if (e.data === "palco-fechar") { if (voltaPalco) history.back(); fecharPalco(); }
});

/* ---------- Menus ---------- */
const op = (ac, ic, t, x = "", extra = "") => `<button class="op ${x}" data-ac="${ac}"><i class="fas ${ic}"></i>${esc(t)}${extra}</button>`;
let alvo = null;
function menu(html) { $("#menu-corpo").innerHTML = html; if (!$("#d-menu").open) $("#d-menu").showModal(); $("#d-menu").scrollTop = 0; }
function menuMusica(id) {
  alvo = id; const h = musicas[id];
  menu(`<header>${capa(h)}<span class="txt"><b>${esc(titulo(h.nome))}</b><small>${esc(titulo(h.artista))}</small></span>${selo(h)}</header>`
    + op("palco-esta", "fa-expand", "Abrir no palco") + op("setlist", h.setlist ? "fa-circle-minus" : "fa-circle-plus", h.setlist ? "Tirar do setlist" : "Colocar no setlist")
    + op("mover", "fa-folder", "Mudar de pasta", "", `<small>${esc(nomePasta(h.categoria) || "Sem pasta")}</small>`) + op("editar", "fa-pen", "Editar") + op("excluir", "fa-trash", "Excluir música", "apaga"));
}
async function mostrarCultos() {
  menu("<h2>Cultos salvos</h2><p style='padding:10px'>Carregando...</p>");
  try {
    const c = Object.entries(await Dados.cultos()).reverse();
    menu("<h2>Cultos salvos</h2>" + (c.map(([id, x]) => `<div class="culto" data-culto="${esc(id)}"><div><b>${esc(x.nome)}</b><small>${new Date(x.data).toLocaleDateString("pt-BR")}, ${plural(x.totalMusicas || (x.musicas || []).length)}</small></div><button class="bt" data-ac="usar-culto">Usar</button><button class="ic" data-ac="apagar-culto" aria-label="Apagar culto"><i class="fas fa-trash"></i></button></div>`).join("")
      || `<div class="vazio"><i class="fas fa-bookmark"></i><p>Nenhum culto salvo ainda. Monte o setlist e toque em Salvar culto.</p></div>`));
    mostrarCultos.dados = Object.fromEntries(c);
  } catch (e) { $("#d-menu").close(); falhou(e); }
}

/* ---------- Cadastro ---------- */
let editando = null, fotoForm = "";
const campos = () => JSON.stringify($$("#form input:not([type=file]),#form select,#form textarea").map(e => e.type === "checkbox" ? e.checked : e.value)) + ($("#f-audio").files[0]?.name || "");
const NOMES = ["Dó", "Dó sustenido", "Ré", "Ré sustenido", "Mi", "Fá", "Fá sustenido", "Sol", "Sol sustenido", "Lá", "Lá sustenido", "Si"];
$("#f-tom").innerHTML = `<option value="">Não sei</option>` + ["", "m"].map(m => `<optgroup label="${m ? "Menores" : "Maiores"}">${NOTAS.map((n, i) => `<option value="${n + m}">${n + m} (${NOMES[i]}${m ? " menor" : ""})</option>`).join("")}</optgroup>`).join("");
function aba(n) { $$("[data-aba]").forEach(b => b.classList.toggle("on", b.dataset.aba === n)); $$("[data-painel]").forEach(p => p.hidden = p.dataset.painel !== n); }
function abrirForm(id = null) {
  editando = id; const h = id ? musicas[id] : {};
  $("#form").reset(); aba("dados"); $("#form .corpo").scrollTop = 0;
  $("#form-titulo").textContent = id ? "Editar música" : "Nova música"; $("#f-salvar").textContent = id ? "Salvar alterações" : "Salvar música";
  $("#f-pasta").innerHTML = `<option value="">Sem pasta</option>` + Object.keys(pastas).map(k => `<option value="${esc(k)}">${esc(nomePasta(k))}</option>`).join("");
  $("#f-nome").value = h.nome || ""; $("#f-artista").value = h.artista || ""; $("#f-bpm").value = h.bpm || "";
  $("#f-tom").querySelector("[data-extra]")?.remove();
  const tom = lerTom(h.tom); if (h.tom?.trim() && !tom) $("#f-tom").insertAdjacentHTML("beforeend", `<option data-extra value="${esc(h.tom)}">${esc(h.tom)}</option>`);
  $("#f-tom").value = tom || (h.tom?.trim() ? h.tom : "");
  $("#f-pasta").value = id ? (semPasta(h) ? "" : h.categoria) : pastas[filtro] ? filtro : "";
  $("#f-video").value = h.videoID || ""; $("#f-letra").value = h.letra || ""; $("#f-leitura").value = h.letraLeitura || ""; $("#f-setlist").checked = !!h.setlist;
  $("#f-audio-txt").textContent = h.audioUrl ? "Áudio já enviado. Toque para trocar" : "Escolher áudio (MP3)";
  fotoForm = campos(); $("#d-form").showModal();
}
async function fecharForm() {
  if (campos() !== fotoForm && !await perguntar({ titulo: "Sair sem salvar?", texto: "O que você mudou nesta música será perdido.", sim: "Sair sem salvar", ruim: true })) return;
  $("#d-form").close();
}
$("#d-form").addEventListener("cancel", e => { e.preventDefault(); fecharForm(); });
$("#f-audio").onchange = e => { if (e.target.files[0]) $("#f-audio-txt").textContent = e.target.files[0].name; };
function lerVideo(u) { u = u.trim(); if (!u || idVideo(u)) return u; const m = u.match(/(?:youtu\.be\/|\/shorts\/|\/embed\/|\/live\/|\/v\/|[?&]v=)([\w-]{11})/); return m ? m[1] : null; }
$("#form").onsubmit = async e => {
  e.preventDefault();
  const nome = $("#f-nome").value.trim(), video = lerVideo($("#f-video").value), arq = $("#f-audio").files[0], b = $("#f-salvar"), rotulo = b.textContent;
  if (!nome) { aba("dados"); $("#f-nome").focus(); return aviso("Escreva o nome da música.", { erro: true }); }
  if (video === null) { aba("dados"); $("#f-video").focus(); return aviso("Esse link não parece ser do YouTube.", { erro: true }); }
  if (arq && (!arq.type.startsWith("audio/") || arq.size > 30e6)) return aviso("Escolha um arquivo de áudio de até 30 MB.", { erro: true });
  const antes = editando ? musicas[editando] : {}, noSet = $("#f-setlist").checked;
  b.disabled = true; b.textContent = arq ? "Enviando áudio..." : "Salvando...";
  try {
    const h = { nome: nome.toUpperCase(), artista: $("#f-artista").value.trim(), tom: $("#f-tom").value, bpm: $("#f-bpm").value, categoria: $("#f-pasta").value, videoID: video, audioUrl: arq ? await Dados.enviarAudio(arq) : antes.audioUrl || "", letra: $("#f-letra").value, letraLeitura: $("#f-leitura").value, setlist: noSet };
    if (noSet && !antes.setlist) h.ordem = proximaOrdem();
    if (editando) await Dados.atualizar(editando, h); else await Dados.nova(h);
    $("#d-form").close(); aviso(editando ? "Alterações salvas." : "Música salva.");
    if (editando === atual) mostrarAtual();
  } catch (x) { falhou(x); } finally { b.disabled = false; b.textContent = rotulo; }
};
const proximaOrdem = () => Math.max(-1, ...setlist().map(h => h.ordem || 0)) + 1;

/* ---------- Ações ---------- */
const ids = l => l.map(h => h.id);
const ACOES = {
  "nova": () => abrirForm(), "fechar-form": fecharForm,
  "tocar-esta": id => id === atual ? ACOES.tocar() : tocarMusica(id, ids(tela === "setlist" ? setlist() : visiveis())),
  "tocar": () => { if (!musicas[atual]) return; if (usandoYt) tocando() ? yt.pauseVideo() : yt.playVideo(); else tocando() ? audio.pause() : audio.play().catch(() => {}); },
  "avancar": () => passar(1), "voltar": () => passar(-1),
  "aleatorio": () => { aleatorio = !aleatorio; icones(); }, "repetir": () => { repetir = !repetir; icones(); },
  "menu": menuMusica, "editar": abrirForm,
  "palco-esta": id => { const s = ids(setlist()), l = s.includes(id) && tela === "setlist" ? s : ids(visiveis()); abrirPalco(l.includes(id) ? l : [id], l.indexOf(id)); },
  "palco-atual": () => { const l = fila.includes(atual) ? fila.filter(i => musicas[i]) : [atual]; abrirPalco(l, l.indexOf(atual)); },
  "palco-setlist": () => abrirPalco(ids(setlist())),
  "setlist": async id => { const p = !musicas[id].setlist; await Dados.atualizar(id, p ? { setlist: true, ordem: proximaOrdem() } : { setlist: false }); aviso(p ? "Entrou no setlist." : "Saiu do setlist."); },
  "mover": id => { alvo = id; const c = musicas[id].categoria; menu("<h2>Escolha a pasta</h2>" + Object.keys(pastas).map(k => op("mover-para", k === c ? "fa-circle-check" : "fa-folder", nomePasta(k), k === c ? "sel" : "").replace("<button", `<button data-pasta="${esc(k)}"`)).join("") + op("mover-para", "fa-ban", "Sem pasta").replace("<button", '<button data-pasta=""')); },
  "mover-para": async (id, b) => { await Dados.atualizar(alvo, { categoria: b.dataset.pasta }); aviso(b.dataset.pasta ? "Foi para " + nomePasta(b.dataset.pasta) + "." : "Ficou sem pasta."); },
  "excluir": async id => {
    const h = musicas[id]; if (!await perguntar({ titulo: "Excluir esta música?", texto: `${titulo(h.nome)} sai do repertório, com letra e áudio.`, sim: "Excluir", ruim: true })) return;
    await Dados.apagar(id); if (id === atual) { audio.pause(); yt?.pauseVideo?.(); atual = null; mostrarAtual(); }
    aviso("Música excluída.", { acao: "Desfazer", aoClicar: () => Dados.restaurar(id, h).catch(falhou) });
  },
  "nova-pasta": async () => { const n = await perguntar({ titulo: "Nova pasta", sim: "Criar", campo: "" }); if (n) { await Dados.criarPasta(n.toUpperCase()); aviso("Pasta criada."); } },
  "renomear-pasta": async (_, b) => { const k = b.closest("[data-pasta]").dataset.pasta, n = await perguntar({ titulo: "Mudar nome da pasta", sim: "Salvar", campo: nomePasta(k) }); if (n) await Dados.mudarPasta(k, { nome: n.toUpperCase(), fixada: true }); },
  "apagar-pasta": async (_, b) => {
    const k = b.closest("[data-pasta]").dataset.pasta, l = comId().filter(h => h.categoria === k);
    if (!await perguntar({ titulo: `Apagar a pasta ${nomePasta(k)}?`, texto: l.length ? `As ${plural(l.length)} continuam no repertório, sem pasta.`.replace("As 1 música continuam", "A música dela continua") : "Ela está vazia.", sim: "Apagar pasta", ruim: true })) return;
    if (l.length) await Dados.varios(Object.fromEntries(l.map(h => [h.id + "/categoria", ""]))); await Dados.apagarPasta(k); aviso("Pasta apagada.");
  },
  "menu-setlist": () => menu("<h2>Setlist</h2>" + op("cultos", "fa-clock-rotate-left", "Cultos salvos") + op("limpar-setlist", "fa-broom", "Limpar setlist", "apaga")),
  "limpar-setlist": async () => {
    const l = setlist(); if (!await perguntar({ titulo: "Limpar o setlist?", texto: "As músicas continuam no repertório.", sim: "Limpar", ruim: true })) return;
    await Dados.varios(Object.fromEntries(l.map(h => [h.id + "/setlist", false])));
    aviso("Setlist limpo.", { acao: "Desfazer", aoClicar: () => Dados.varios(Object.fromEntries(l.map(h => [h.id + "/setlist", true]))).catch(falhou) });
  },
  "salvar-culto": async () => {
    const l = setlist(), n = await perguntar({ titulo: "Salvar culto", texto: "Dê um nome para achar depois.", sim: "Salvar", campo: "Culto " + new Date().toLocaleDateString("pt-BR") });
    if (n) { await Dados.salvarCulto({ nome: n, data: new Date().toISOString(), musicas: l.map((h, i) => ({ id: h.id, ordem: i })), totalMusicas: l.length }); aviso("Culto salvo."); }
  },
  "cultos": mostrarCultos,
  "usar-culto": async (_, b) => {
    const c = mostrarCultos.dados[b.closest("[data-culto]").dataset.culto]; $("#d-menu").close();
    if (setlist().length && !await perguntar({ titulo: "Usar este culto?", texto: `O setlist de agora será trocado por ${c.nome}.`, sim: "Trocar" })) return;
    const m = {}; setlist().forEach(h => m[h.id + "/setlist"] = false);
    const tem = (c.musicas || []).filter(x => musicas[x.id]); tem.forEach(x => { m[x.id + "/setlist"] = true; m[x.id + "/ordem"] = x.ordem || 0; });
    await Dados.varios(m); irPara("setlist"); const f = (c.musicas || []).length - tem.length; aviso(f ? `Culto carregado. ${plural(f)} já não existe${f > 1 ? "m" : ""} no repertório.` : "Culto carregado.");
  },
  "apagar-culto": async (_, b) => { const id = b.closest("[data-culto]").dataset.culto, c = mostrarCultos.dados[id]; $("#d-menu").close(); if (await perguntar({ titulo: "Apagar culto salvo?", texto: c.nome, sim: "Apagar", ruim: true })) { await Dados.apagarCulto(id); mostrarCultos(); } },
  "whatsapp": () => { const t = "*Setlist*\n\n" + setlist().map((h, i) => `${i + 1}. *${titulo(h.nome)}*${lerTom(h.tom) ? ` (${lerTom(h.tom)})` : ""}`).join("\n"); open("https://api.whatsapp.com/send?text=" + encodeURIComponent(t), "_blank", "noopener"); },
  "loop-a": () => { loopA = pos(); loopB = null; pintarLoop(); },
  "loop-b": () => { if (loopA === null) return aviso("Marque o início primeiro."); const t = pos(); if (t <= loopA + .5) return aviso("O fim precisa vir depois do início."); loopB = t; pintarLoop(); irTempo(loopA); },
  "loop-x": limparLoop,
  "bpm-": () => mudarBpm(bpm - 1), "bpm+": () => mudarBpm(bpm + 1),
  "bpm-marcar": () => { const n = performance.now(); if (n - toques.at(-1) > 2200) toques = []; toques.push(n); toques = toques.slice(-8); if (toques.length > 2) mudarBpm(60000 * (toques.length - 1) / (n - toques[0])); },
  "bpm-salvar": async () => { await Dados.atualizar(atual, { bpm: String(bpm) }); aviso(`BPM ${bpm} guardado.`); },
  "metronomo": () => metro ? pararMetronomo() : ligarMetronomo(),
  "transpor-": () => transporForm(-1), "transpor+": () => transporForm(1),
  "copiar-letra": async () => { const de = $("#f-leitura").value.trim(); if (!de) return aviso("A aba Letra está vazia."); if ($("#f-letra").value.trim() && !await perguntar({ titulo: "Trocar o texto daqui?", texto: "O que está neste campo será substituído pela letra.", sim: "Trocar" })) return; $("#f-letra").value = de.replace(/\r/g, "").replace(/\n\s*\n/g, "\n---\n"); },
  "sair": async () => { if (await perguntar({ titulo: "Sair da conta?", sim: "Sair" })) Dados.sair(); }
};
function transporForm(p) {
  const l = $("#f-letra"), t = $("#f-tom"); if (!l.value.match(RE_ACORDE)) return aviso("Ainda não há cifras neste campo.");
  l.value = l.value.replace(RE_ACORDE, (_, a) => `[${transporAcorde(a, p)}]`); if (lerTom(t.value)) t.value = transporTom(lerTom(t.value), p);
}
document.addEventListener("click", async e => {
  if (e.target === $("#d-menu")) return $("#d-menu").close();
  const b = e.target.closest("button"); if (!b) return;
  const { ac, ver, filtro: f, falta, cor, v, aba: ab } = b.dataset;
  if (ab) return aba(ab);
  if (cor) return definirCor(cor);
  if (v) return definirVeloc(+v);
  if (ver) return irPara(ver);
  if (f !== undefined) { filtro = f; memoria.gravar("filtro_harmonia", f); $("#busca").value = ""; return irPara("musicas"); }
  if (falta) return menu(`<h2>Sem ${falta}</h2>` + (comId().filter(FALTAS[falta]).map(h => op("editar", "fa-pen", titulo(h.nome)).replace("<button", `<button data-id="${esc(h.id)}"`)).join("") || "<p style='padding:10px'>Tudo certo por aqui.</p>"));
  if (!ACOES[ac]) return;
  const id = b.dataset.id || b.closest("li[data-id]")?.dataset.id || alvo;
  if ($("#d-menu").open && !/^(mover|cultos|usar-culto|apagar-culto)$/.test(ac)) $("#d-menu").close();
  try { await ACOES[ac](id, b); } catch (x) { falhou(x); }
});
$("#busca").oninput = desenhar;
$("#ordem").value = ordem; $("#ordem").onchange = e => { ordem = e.target.value; memoria.gravar("ordem_harmonia", ordem); desenhar(); };
$("#volume").oninput = e => { audio.volume = e.target.value / 100; yt?.setVolume?.(+e.target.value); };
addEventListener("resize", () => mostrarAtual());
new Sortable($("#lista-set"), { handle: ".pega", animation: 150, onEnd: () => Dados.varios(Object.fromEntries($$("#lista-set li[data-id]").map((l, i) => [l.dataset.id + "/ordem", i]))).catch(falhou) });

definirCor(memoria.ler("tema_cor", "#00bcd4")); definirVeloc(1);
$("#lista").innerHTML = '<li class="esq"></li>'.repeat(7); mostrarTela();
Dados.iniciar(m => { musicas = m; carregou = true; desenhar(); }, p => { pastas = p; desenhar(); }, falhou);
