let musicas = {}, pastas = {}, cultos = {}, membros = {}, grupos = {}, ensaios = {}, fixos = {}, admin = false, cultoId = null, carregou = false;
let filtro = memoria.ler("filtro_harmonia", "todos"), ordem = memoria.ler("ordem_harmonia", "nome"), tela = "inicio";
let eu = memoria.ler("quem_sou", ""), grupo = memoria.ler("grupo_harmonia", "");   // escolhas guardadas em cada celular
if (filtro === "setlist") filtro = "todos";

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
const listaCultos = () => Object.entries(cultos).map(([id, c]) => ({ ...c, id, itens: c.itens || [] })).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
const doGrupo = x => !grupo || !x.grupo || x.grupo === grupo;
const proximos = () => listaCultos().filter(c => c.data >= isoDia() && doGrupo(c));
const nomeGrupo = id => grupos[id]?.nome || "";
const pastasVisiveis = () => Object.keys(pastas).filter(k => doGrupo(pastas[k]));
const gruposDe = id => Object.keys(grupos).filter(g => grupos[g].membros?.[id]);
const proximo = () => proximos()[0];
const noCulto = (c, id) => !!c?.itens.some(x => x.id === id);
const hinosDo = c => c.itens.filter(x => musicas[x.id]).map(x => ({ ...musicas[x.id], id: x.id, cantor: membros[x.cantor] ? x.cantor : "" }));
// O tom do cantor vale mais que o tom geral da música
const tomDe = (h, quem) => lerTom(h.tons?.[quem]) || lerTom(h.tom) || (h.tom || "").trim();
const cantores = () => Object.entries(membros).filter(([, m]) => m.canta).map(([id, m]) => ({ ...m, id })).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
// Quem entra com o login do grupo só vê; quem protege de verdade são as regras do banco
const pode = () => admin;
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
  if (filtro === "todos" && grupo) l = l.filter(h => pastas[h.categoria]?.grupo === grupo);
  else if (filtro === "sem") l = l.filter(semPasta);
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

function linha(h) {
  const no = noCulto(proximo(), h.id), t = no ? "Tirar do próximo culto" : "Colocar no próximo culto";
  return `<li data-id="${esc(h.id)}" class="${h.id === atual ? "tocando" : ""}">
    <button class="m" data-ac="palco-esta">${capa(h)}<span class="txt"><b>${esc(titulo(h.nome))}</b><small>${esc(titulo(h.artista) || "Artista não informado")}</small></span>${selo(h)}</button>
    <button class="ic so-pc" data-ac="tocar-esta" title="Ouvir" aria-label="Ouvir"><i class="fas fa-play"></i></button>
    ${pode() ? `<button class="ic ${no ? "on" : ""}" data-ac="setlist" title="${t}" aria-label="${t}"><i class="fas ${no ? "fa-circle-check" : "fa-circle-plus"}"></i></button>` : ""}
    <button class="ic" data-ac="menu" aria-label="Mais opções"><i class="fas fa-ellipsis-vertical"></i></button></li>`;
}

// Hino dentro de um culto: um toque abre a letra no tom de quem canta
function linhaCulto(h, i, c, editar) {
  const quem = membros[h.cantor], nome = quem ? (h.cantor === eu ? "Você" : quem.nome) : "Sem cantor", tom = tomDe(h, h.cantor);
  return `<li data-id="${esc(h.id)}" data-culto="${esc(c.id)}"><span class="num">${i + 1}</span>
    <button class="m" data-ac="letra-culto"><span class="txt"><b>${esc(titulo(h.nome))}</b>${editar ? "" : `<small class="${h.cantor === eu ? "voce" : ""}">${esc(nome)}</small>`}</span>${editar ? "" : `<span class="tom">${esc(tom)}</span>`}</button>
    ${editar ? `<button class="quem" data-ac="cantor" aria-label="Escolher quem canta">${esc(nome)}${tom ? `<b>${esc(tom)}</b>` : ""}</button><button class="ic pega" aria-label="Arrastar para mudar a ordem"><i class="fas fa-grip-lines"></i></button><button class="ic" data-ac="menu" aria-label="Mais opções"><i class="fas fa-ellipsis-vertical"></i></button>` : ""}</li>`;
}
const cartaoCulto = c => { const d = dataDe(c); return `<button class="culto-l" data-ac="abrir-culto" data-culto="${esc(c.id)}"><span class="dia ${c.data === isoDia() ? "hoje" : ""}"><b>${d.getDate()}</b>${d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span><span class="txt"><b>${esc(c.nome)}</b><small>${esc([quando(c).split(",")[0].replace("-feira", "") + " às " + c.hora, nomeGrupo(c.grupo), plural(hinosDo(c).length)].filter(Boolean).join(", "))}</small></span><i class="fas fa-chevron-right"></i></button>`; };

const seletorGrupo = () => {
  const l = Object.entries(grupos), b = (ac, k, n, c = "") => `<button data-ac="${ac}" data-grupo="${esc(k)}" class="${c}">${n}</button>`;
  if (!l.length && !pode()) return "";
  return `<div class="chips grupos">${l.length ? b("ver-grupo", "", "Todos os grupos", grupo ? "" : "on") : ""}${l.map(([k, g]) => b("ver-grupo", k, esc(g.nome), k === grupo ? "on" : "")).join("")}${pode() ? b(l.length ? "editar-grupos" : "novo-grupo", "", l.length ? '<i class="fas fa-pen"></i> Editar grupos' : '<i class="fas fa-plus"></i> Criar grupo') : ""}</div>`;
};
function desenharInicio() {
  const c = proximo(), l = c ? hinosDo(c) : [], hoje = c?.data === isoDia(), m = membros[eu];
  $("#v-inicio").innerHTML = `<header class="cab"><h1>${m ? "Olá, " + esc(m.nome.split(" ")[0]) : "Harmonia"}</h1></header>` + seletorGrupo()
    + (m || !Object.keys(membros).length ? "" : `<button class="quem-sou" data-ac="quem-sou"><i class="fas fa-user"></i><span><b>Quem é você?</b>Escolha o seu nome para destacar os hinos que você canta.</span><i class="fas fa-chevron-right"></i></button>`)
    + (c ? `<section class="destaque"><p class="q">${esc(hoje ? "Hoje" : quando(c))} às ${esc(c.hora)}</p><h2>${hoje ? "Hinos de hoje" : "Próximo culto"}</h2><p class="nome-culto">${esc(c.nome)}${c.grupo ? ", " + esc(nomeGrupo(c.grupo)) : ""}</p>
        <ul class="lista">${l.map((h, i) => linhaCulto(h, i, c)).join("") || `<li class="vazio"><p>${pode() ? "Este culto ainda não tem hinos." : "Os hinos ainda não foram escolhidos."}</p></li>`}</ul>${equipeDe(c).length ? `<div class="esc-ini">${linhasEscala(c)}</div>` : ""}
        <div class="acoes">${l.length ? `<button class="bt cheio" data-ac="letras-culto" data-culto="${esc(c.id)}"><i class="fas fa-align-left"></i> Abrir as letras</button>` : ""}<button class="bt" data-ac="abrir-culto" data-culto="${esc(c.id)}">${pode() ? "Montar culto" : "Ver culto"}</button></div></section>`
      : `<div class="vazio"><i class="fas fa-calendar-plus"></i><h2>Nenhum culto marcado</h2><p>${pode() ? "Crie o próximo culto e escolha os hinos. As letras vão abrir por aqui." : "Quando o próximo culto for criado, os hinos aparecem aqui."}</p>${pode() ? '<button class="bt cheio" data-ac="novo-culto">Criar culto</button>' : ""}</div>`)
    + (proximos().length > 1 ? `<h2 class="sub">Depois</h2>${proximos().slice(1, 4).map(cartaoCulto).join("")}` : "");
}

let ordenavel = null;
function desenharCultos() {
  const c = listaCultos().find(x => x.id === cultoId), v = $("#v-cultos"); ordenavel?.destroy(); ordenavel = null;
  if (!c) {
    cultoId = null; const p = proximos(), ant = listaCultos().filter(x => x.data < isoDia() && doGrupo(x)).reverse();
    v.innerHTML = `<header class="cab"><h1>Cultos</h1>${pode() ? '<button class="bt cheio" data-ac="novo-culto"><i class="fas fa-plus"></i> Novo culto</button>' : ""}</header>` + seletorGrupo()
      + (p.map(cartaoCulto).join("") || '<div class="vazio"><i class="fas fa-calendar"></i><h2>Nenhum culto marcado</h2></div>') + (ant.length ? `<h2 class="sub">Já aconteceram</h2>${ant.map(cartaoCulto).join("")}` : "");
    return;
  }
  const l = hinosDo(c), ed = pode();
  v.innerHTML = `<header class="cab"><button class="ic" data-ac="lista-cultos" aria-label="Voltar para os cultos"><i class="fas fa-arrow-left"></i></button><div class="cresce"><h1>${esc(c.nome)}</h1><p>${esc(quando(c))} às ${esc(c.hora)}${c.grupo ? ", " + esc(nomeGrupo(c.grupo)) : ""}</p></div>${ed ? '<button class="ic" data-ac="menu-culto" aria-label="Mais opções do culto"><i class="fas fa-ellipsis-vertical"></i></button>' : ""}</header>
    <div class="acoes">${l.length ? `<button class="bt cheio" data-ac="letras-culto" data-culto="${esc(c.id)}"><i class="fas fa-align-left"></i> Abrir as letras</button><button class="bt" data-ac="ouvir-culto"><i class="fas fa-headphones"></i> Ouvir</button><button class="bt" data-ac="whatsapp"><i class="fab fa-whatsapp"></i> Enviar</button><button class="bt" data-ac="holyrics"><i class="fas fa-display"></i> Holyrics</button>` : ""}</div>
    <ul class="lista" id="lista-culto">${l.map((h, i) => linhaCulto(h, i, c, ed)).join("") || `<li class="vazio"><i class="fas fa-music"></i><h2>Nenhum hino ainda</h2>${ed ? "<p>Escolha os hinos e depois toque em Sem cantor para dizer quem canta.</p>" : ""}</li>`}</ul>
    ${ed ? '<button class="bt largo" data-ac="escolher-hinos"><i class="fas fa-plus"></i> Adicionar hinos</button>' : ""}`;
  if (ed && l.length) ordenavel = new Sortable($("#lista-culto"), { handle: ".pega", animation: 150, onEnd: () => { const o = $$("#lista-culto li[data-id]").map(x => x.dataset.id); Dados.mudarCulto(c.id, { itens: [...c.itens].sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)) }).catch(falhou); } });
}

function desenharEquipe() {
  const l = Object.entries(membros).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt")), linha = (ac, attr, t, s) => { const x = `<span class="txt"><b>${esc(t)}</b><small>${esc(s)}</small></span>`; return admin ? `<button class="membro" data-ac="${ac}" ${attr}>${x}<i class="fas fa-chevron-right"></i></button>` : `<div class="membro">${x}</div>`; };
  $("#grupos").innerHTML = Object.entries(grupos).map(([k, g]) => { const n = Object.keys(g.membros || {}).filter(m => membros[m]).length, r = membros[g.lider]?.nome; return linha("grupo", `data-grupo="${esc(k)}"`, g.nome, (n === 1 ? "1 pessoa" : n + " pessoas") + (r ? `, responsável: ${r}` : "")); }).join("") || '<p>Nenhum grupo criado.</p>';
  $("#equipe").innerHTML = l.map(([id, m]) => linha("membro", `data-membro="${esc(id)}"`, m.nome + (id === eu ? " (você)" : ""), [gruposDe(id).map(nomeGrupo).join(" e ") || "Sem grupo", m.canta ? "canta" : "", ...Object.values(m.toca || {}).map(x => x.toLowerCase())].filter(Boolean).join(", "))).join("");
  $("#acesso").textContent = admin ? "Você entrou como administrador. Quem entra com o login do grupo vê tudo, mas não muda nem apaga." : "Você entrou com o login do grupo. Para mudar ou apagar algo, fale com um administrador.";
  $("#sou").textContent = membros[eu] ? membros[eu].nome : "Escolher o meu nome";
}

function desenhar() {
  if (!carregou) return;
  const todas = comId(), conta = id => todas.filter(h => h.categoria === id).length, soltas = todas.filter(semPasta).length;
  const ver = pastasVisiveis(); if (!["todos", "sem"].includes(filtro) && !ver.includes(filtro)) filtro = "todos";
  const grupos = [["todos", "Todas", grupo ? todas.filter(h => pastas[h.categoria]?.grupo === grupo).length : todas.length], ...ver.map(k => [k, nomePasta(k), conta(k)]), ...(soltas && !grupo ? [["sem", "Sem pasta", soltas]] : [])];
  $("#chips").innerHTML = grupos.map(([k, n, q]) => `<button data-filtro="${esc(k)}" class="${k === filtro ? "on" : ""}">${esc(n)}<small>${q}</small></button>`).join("");
  $("#pastas-lado").innerHTML = grupos.map(([k, n, q]) => `<button class="p ${k === filtro && tela === "musicas" ? "on" : ""}" data-filtro="${esc(k)}"><span>${esc(n)}</span><small>${q}</small></button>`).join("");

  const q = $("#busca").value.trim(), l = visiveis();
  $("#lista-titulo").textContent = q ? "Resultado da busca" : filtro === "todos" ? (grupo ? nomeGrupo(grupo) : "Todas as músicas") : filtro === "sem" ? "Sem pasta" : nomePasta(filtro);
  $("#lista-n").textContent = l.length; $(".ordem").hidden = !!q;
  $("#lista").innerHTML = l.map(h => linha(h)).join("") || (q
    ? `<li class="vazio"><i class="fas fa-search"></i><h2>Nada encontrado</h2><p>Tente outra palavra do nome, do artista ou da letra.</p></li>`
    : `<li class="vazio"><i class="fas fa-music"></i><h2>Nenhuma música aqui</h2><p>${todas.length ? "Use os três pontos de uma música para trazê-la para esta pasta." : "Cadastre a primeira música do seu repertório."}</p></li>`);

  desenharInicio(); desenharCultos(); desenharEquipe(); desenharEnsaio(); desenharEscalas(); if ($("#d-escolher").open) desenharEscolha();
  $("#sel-musicas").innerHTML = seletorGrupo();

  $("#pastas-ajuste").innerHTML = Object.keys(pastas).map(k => `<div class="pasta-l" data-pasta="${esc(k)}"><span>${esc(nomePasta(k))}<small>${esc([nomeGrupo(pastas[k].grupo), plural(conta(k))].filter(Boolean).join(", "))}</small></span>${pode() ? `<button class="ic" data-ac="menu-pasta" aria-label="Opções da pasta"><i class="fas fa-ellipsis-vertical"></i></button>` : ""}</div>`).join("") || "<p>Nenhuma pasta criada.</p>";
  const falta = (t, f) => `<button data-falta="${f}"><b>${todas.filter(FALTAS[f]).length}</b>${t}</button>`;
  $("#resumo").innerHTML = `<button data-filtro="todos"><b>${todas.length}</b>músicas</button>` + falta("sem tom", "tom") + falta("sem letra", "letra") + falta("sem pasta", "pasta");
  $("#conta").textContent = Dados.conta();
  $$("[data-pode]").forEach(e => e.hidden = !pode(e.dataset.pode));
  mostrarTela();
}
const FALTAS = { tom: h => !lerTom(h.tom), letra: h => !(h.letra || "").trim() && !(h.letraLeitura || "").trim(), pasta: semPasta };

function mostrarTela() {
  pintarGravador();
  $$(".ver").forEach(v => v.hidden = v.id !== "v-" + tela);
  $$(".menu [data-ver],.baixo [data-ver]").forEach(b => { b.classList.toggle("on", b.dataset.ver === tela); b.toggleAttribute("aria-current", b.dataset.ver === tela); });
  $(".flutua").hidden = tela !== "musicas" || !pode();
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
  // Cada item é o id da música ou { id, cantor }; com cantor, a letra abre no tom dele
  const l = ids.map(x => { const id = x.id || x, h = { ...musicas[id], id }; const seu = x.cantor && lerTom(h.tons?.[x.cantor]); return { ...h, tom: lerTom(h.tom) ? h.tom : seu || h.tom, tomCantor: seu || "", cantor: membros[x.cantor]?.nome || "" }; }); if (!l.length) return;
  audio.pause(); yt?.pauseVideo?.(); pararMetronomo();
  filaPalco = { tipo: "fila", fila: l, indice: Math.max(0, i), cor: memoria.ler("tema_cor", "#00bcd4") };
  memoria.gravar("hino_atual", JSON.stringify(l[filaPalco.indice]));
  const p = $("#palco"); p.src = "hino.html?v=6"; p.hidden = false; document.body.style.overflow = "hidden";
  try { history.pushState({ palco: 1 }, ""); voltaPalco = true; } catch { voltaPalco = false; }
}
function fecharPalco() { const p = $("#palco"); if (p.hidden) return; p.hidden = true; p.src = "about:blank"; document.body.style.overflow = ""; }
addEventListener("popstate", fecharPalco);
addEventListener("message", e => {
  const p = $("#palco"); if (e.source !== p.contentWindow || !filaPalco) return;
  if (e.data === "palco-pronto") { p.contentWindow.postMessage(filaPalco, self.origin === "null" ? "*" : self.origin); p.focus(); }
  if (e.data === "palco-fechar") { if (voltaPalco) history.back(); fecharPalco(); }
});

/* ---------- Menus ---------- */
const op = (ac, ic, t, x = "", extra = "") => `<button class="op ${x}" data-ac="${ac}"><i class="fas ${ic}"></i>${esc(t)}${extra}</button>`;
let alvo = null;
function menu(html) { $("#menu-corpo").innerHTML = html; if (!$("#d-menu").open) $("#d-menu").showModal(); $("#d-menu").scrollTop = 0; }
function menuMusica(id, b) {
  const h = musicas[id], c = b?.closest("[data-culto]")?.dataset.culto; alvo = id; alvoCulto = c || null;
  menu(`<header>${capa(h)}<span class="txt"><b>${esc(titulo(h.nome))}</b><small>${esc(titulo(h.artista))}</small></span>${selo(h)}</header>`
    + op(c ? "letra-culto" : "palco-esta", "fa-align-left", "Abrir a letra") + op("tocar-esta", "fa-play", "Ouvir") + op("ensaiar", "fa-headphones", "Ensaiar este hino") + op("tons", "fa-microphone", "Tom de cada cantor")
    + (c ? op("tirar", "fa-circle-minus", "Tirar deste culto") : pode() ? op("em-culto", "fa-calendar-plus", "Colocar em um culto") : "")
    + (pode() ? op("mover", "fa-folder", "Mudar de pasta", "", `<small>${esc(nomePasta(h.categoria) || "Sem pasta")}</small>`) + op("editar", "fa-pen", "Editar") : "")
    + (pode() ? op("excluir", "fa-trash", "Excluir música", "apaga") : ""));
}
let alvoCulto = null;
const opcoesTom = v => `<option value="">Sem tom</option>` + ["", "m"].map(m => NOTAS.map(n => `<option ${n + m === v ? "selected" : ""}>${n + m}</option>`).join("")).join("");
function menuTons(id) {
  alvo = id; const h = musicas[id];
  menu(`<h2>${esc(titulo(h.nome))}</h2><p class="nota">Tom geral: ${esc(lerTom(h.tom) || "não informado")}. ${pode() ? "Coloque aqui o tom em que cada pessoa canta." : ""}</p>`
    + cantores().map(m => { const v = lerTom(h.tons?.[m.id]), livre = pode(); return `<label class="tom-l"><span>${esc(m.nome)}${m.id === eu ? " (você)" : ""}</span>${livre ? `<select data-tom-de="${esc(m.id)}">${opcoesTom(v)}</select>` : `<b class="tom">${esc(v || "Sem tom")}</b>`}</label>`; }).join("") + (cantores().length ? "" : '<p class="nota">Nenhum cantor cadastrado ainda.</p>') + (pode() ? op("nova-pessoa", "fa-user-plus", "Adicionar pessoa") : "") + `<button class="bt cheio largo" data-ac="pronto">Pronto</button>`);
}
$("#menu-corpo").addEventListener("change", async e => {
  const m = e.target.dataset.tomDe, o = e.target.dataset.poder;
  try {
    if (m) { await Dados.atualizar(alvo, { tons: { ...musicas[alvo].tons, [m]: e.target.value } }); aviso(e.target.value ? `${membros[m].nome} canta em ${e.target.value}.` : "Tom retirado."); }
    if (o === "canta") await Dados.mudarMembro(alvoMembro, { canta: e.target.checked });
    else if (o) { const m = { ...grupos[o].membros }; if (e.target.checked) m[alvoMembro] = true; else delete m[alvoMembro]; await Dados.mudarGrupo(o, { membros: m }); }
    if (e.target.id === "g-lider") await Dados.mudarGrupo(alvoGrupo, { lider: e.target.value });
  } catch (x) { falhou(x); }
});
function menuCantor(id, culto) {
  alvo = id; alvoCulto = culto; const h = musicas[id], a = cultos[culto].itens.find(x => x.id === id)?.cantor || "";
  const g = grupos[cultos[culto].grupo], do_ = cantores().filter(m => !g || g.membros?.[m.id] || m.id === a);
  menu(`<h2>Quem canta ${esc(titulo(h.nome))}?</h2>` + [...do_, { id: "", nome: "Sem cantor" }].map(m => { const t = lerTom(h.tons?.[m.id]); return op("por-cantor", m.id === a ? "fa-circle-check" : "fa-circle", m.nome, m.id === a ? "sel" : "", m.id ? `<small>${esc(t || "sem tom próprio")}</small>` : "").replace("<button", `<button data-membro="${esc(m.id)}"`); }).join("") + op("tons", "fa-microphone", "Mudar o tom de alguém") + op("nova-pessoa", "fa-user-plus", "Adicionar pessoa"));
}
const mandarZap = t => open("https://api.whatsapp.com/send?text=" + encodeURIComponent(t), "_blank", "noopener");
function textoCulto(id, tons = true) {
  const c = cultos[id];
  return `*${c.nome}*\n${quando(c)} às ${c.hora}\n\n` + hinosDo({ itens: c.itens }).map((h, i) => { const q = membros[h.cantor]?.nome, tom = tomDe(h, h.cantor); return `${i + 1}. *${titulo(h.nome)}*${q ? ` - ${q}` : ""}${tom && tons ? ` (${tom})` : ""}`; }).join("\n");
}
let arqHolyrics = null, alvoMembro = null, alvoGrupo = null;
function menuMembro(id) {
  alvoMembro = id; const m = membros[id], l = (k, t, s, v) => `<label class="poder"><span><b>${esc(t)}</b><small>${s}</small></span><input type="checkbox" role="switch" data-poder="${esc(k)}" ${v ? "checked" : ""}></label>`;
  menu(`<h2>${esc(m.nome)}</h2>` + l("canta", "Canta", "Aparece na lista de cantores.", m.canta) + `<h3>O que esta pessoa toca ou faz</h3><div class="toca">${Object.entries({ ...FUNCOES, ...m.toca }).map(([k, t]) => `<button data-ac="toca" data-k="${esc(k)}" class="${m.toca?.[k] ? "on" : ""}" aria-pressed="${!!m.toca?.[k]}">${esc(t)}</button>`).join("")}<button data-ac="toca-outro"><i class="fas fa-plus"></i> Outro</button></div>` + (Object.keys(grupos).length ? "<h3>Grupos desta pessoa</h3>" + Object.entries(grupos).map(([k, g]) => l(k, g.nome, "", g.membros?.[id])).join("") : "")
    + op("renomear-membro", "fa-pen", "Mudar nome") + op("tirar-membro", "fa-user-minus", "Tirar da equipe", "apaga"));
}
function menuGrupo(k) {
  alvoGrupo = k; const g = grupos[k], l = Object.keys(g.membros || {}).filter(m => membros[m]);
  menu(`<h2>${esc(g.nome)}</h2>` + op("renomear-grupo", "fa-pen", "Mudar nome do grupo") + `<label class="tom-l"><span>Responsável</span><select id="g-lider"><option value="">Ninguém</option>${l.map(m => `<option value="${esc(m)}" ${m === g.lider ? "selected" : ""}>${esc(membros[m].nome)}</option>`).join("")}</select></label><h3>Pessoas do grupo</h3>`
    + Object.entries(membros).map(([m, x]) => op("no-grupo", l.includes(m) ? "fa-circle-check" : "fa-circle", x.nome, l.includes(m) ? "sel" : "").replace("<button", `<button data-membro="${esc(m)}"`)).join("") + op("apagar-grupo", "fa-trash", "Excluir grupo", "apaga"));
}
function menuPasta(k) {
  alvoPasta = k; menu(`<h2>${esc(nomePasta(k))}</h2>` + (Object.keys(grupos).length ? "<h3>De qual grupo é?</h3>" + [["", { nome: "De todos" }], ...Object.entries(grupos)].map(([g, x]) => op("pasta-grupo", (pastas[k].grupo || "") === g ? "fa-circle-check" : "fa-circle", x.nome, (pastas[k].grupo || "") === g ? "sel" : "").replace("<button", `<button data-grupo="${esc(g)}"`)).join("") : "") + op("renomear-pasta", "fa-pen", "Mudar nome") + op("apagar-pasta", "fa-trash", "Excluir pasta", "apaga"));
}
let alvoPasta = null;
function menuOndeCulto(id) {
  alvo = id;
  menu("<h2>Em qual culto?</h2>" + proximos().map(c => op("por-em-culto", noCulto(c, id) ? "fa-circle-check" : "fa-calendar", c.nome, noCulto(c, id) ? "sel" : "", `<small>${esc(quando(c))}</small>`).replace("<button", `<button data-culto="${esc(c.id)}"`)).join("") + op("novo-culto", "fa-plus", "Novo culto"));
}

/* ---------- Escolher hinos e criar culto ---------- */
function desenharEscolha() {
  const q = busca($("#e-busca").value.trim()), c = ens.escolhendo ? { itens: hinosEnsaio(ens.p) } : cultos[cultoId]; if (!c) return $("#d-escolher").close();
  const l = comId().filter(h => !q || busca(h.nome + " " + (h.artista || "")).includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, "pt")), tem = new Set((c.itens || []).map(x => x.id));
  $("#e-lista").innerHTML = l.map(h => `<button type="button" class="esc-l ${tem.has(h.id) ? "on" : ""}" data-ac="marcar-hino" data-id="${esc(h.id)}" aria-pressed="${tem.has(h.id)}"><i class="fas ${tem.has(h.id) ? "fa-circle-check" : "fa-circle"}"></i><span class="txt"><b>${esc(titulo(h.nome))}</b><small>${esc(titulo(h.artista))}</small></span>${selo(h)}</button>`).join("") || '<p class="nota">Nada encontrado.</p>';
  $("#e-ok").textContent = tem.size ? `Pronto, ${plural(tem.size)}` : "Pronto";
}
$("#e-busca").oninput = desenharEscolha;
let cultoEditado = null, repetirDe = null;
function formCulto(id = null, copia = null) {
  cultoEditado = id; repetirDe = copia; const c = cultos[id || copia] || {};
  $("#c-titulo").textContent = id ? "Mudar culto" : copia ? "Repetir em outra data" : "Novo culto"; $("#c-nome").value = c.nome || ""; $("#c-data").value = id ? c.data : ""; $("#c-hora").value = c.hora || "19:30"; $("#c-grupo").innerHTML = `<option value="">Todos os grupos</option>` + Object.entries(grupos).map(([k, g]) => `<option value="${esc(k)}">${esc(g.nome)}</option>`).join(""); $("#c-grupo").value = (id || copia ? c.grupo : grupo) || ""; $("#c-grupo").closest("label").hidden = !Object.keys(grupos).length; $("#d-culto").showModal();
}
$("#form-culto").onsubmit = async e => {
  e.preventDefault(); const d = { nome: $("#c-nome").value.trim(), data: $("#c-data").value, hora: $("#c-hora").value, grupo: $("#c-grupo").value };
  if (!d.nome || !d.data || !d.hora) return aviso("Preencha o nome, a data e a hora.", { erro: true });
  try { if (cultoEditado) await Dados.mudarCulto(cultoEditado, d); else cultoId = await Dados.novoCulto({ ...d, itens: repetirDe ? cultos[repetirDe].itens : [] }); $("#d-culto").close(); irPara("cultos"); aviso(cultoEditado ? "Culto alterado." : "Culto criado."); } catch (x) { falhou(x); }
};
async function apagarMusica(id) { await Dados.apagar(id); if (id === atual) { audio.pause(); yt?.pauseVideo?.(); atual = null; mostrarAtual(); } }
async function apagarPasta(k) { const l = comId().filter(h => h.categoria === k); if (l.length) await Dados.varios(Object.fromEntries(l.map(h => [h.id + "/categoria", ""]))); await Dados.apagarPasta(k); }
const mudarItens = (c, f) => Dados.mudarCulto(c, { itens: f(cultos[c].itens || []) });
const cultoDe = b => b?.closest("[data-culto]")?.dataset.culto || alvoCulto || cultoId;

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
  $("#f-video").value = h.videoID || ""; $("#f-letra").value = h.letra || ""; $("#f-leitura").value = h.letraLeitura || ""; $("#f-setlist").checked = noCulto(proximo(), id); $("#f-setlist").closest("label").hidden = !proximo() || !pode();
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
    const h = { nome: nome.toUpperCase(), artista: $("#f-artista").value.trim(), tom: $("#f-tom").value, bpm: $("#f-bpm").value, categoria: $("#f-pasta").value, videoID: video, audioUrl: arq ? await Dados.enviarAudio(arq) : antes.audioUrl || "", letra: $("#f-letra").value, letraLeitura: $("#f-leitura").value };
    const id = editando || await Dados.nova(h); if (editando) await Dados.atualizar(id, h);
    const c = proximo(); if (c && pode() && noSet !== noCulto(c, id)) await mudarItens(c.id, l => noSet ? [...l, { id, cantor: "" }] : l.filter(x => x.id !== id));
    $("#d-form").close(); aviso(editando ? "Alterações salvas." : "Música salva.");
    if (editando === atual) mostrarAtual();
  } catch (x) { falhou(x); } finally { b.disabled = false; b.textContent = rotulo; }
};

/* ---------- Ações ---------- */
const ids = l => l.map(h => h.id);
const ACOES = {
  "nova": () => abrirForm(), "fechar-form": fecharForm,
  "tocar-esta": id => id === atual ? ACOES.tocar() : tocarMusica(id, cultos[alvoCulto] && tela === "cultos" ? ids(hinosDo({ itens: cultos[alvoCulto].itens })) : ids(visiveis())),
  "tocar": () => { if (!musicas[atual]) return; if (usandoYt) tocando() ? yt.pauseVideo() : yt.playVideo(); else tocando() ? audio.pause() : audio.play().catch(() => {}); },
  "avancar": () => passar(1), "voltar": () => passar(-1),
  "aleatorio": () => { aleatorio = !aleatorio; icones(); }, "repetir": () => { repetir = !repetir; icones(); },
  "menu": menuMusica, "editar": abrirForm,
  "palco-esta": id => { const l = ids(visiveis()); abrirPalco(l.includes(id) ? l : [id], l.indexOf(id)); },
  "palco-atual": () => { const l = fila.includes(atual) ? fila.filter(i => musicas[i]) : [atual]; abrirPalco(l, l.indexOf(atual)); },
  "letra-culto": (id, b) => { const l = hinosDo({ itens: cultos[cultoDe(b)].itens }); abrirPalco(l, l.findIndex(h => h.id === id)); },
  "letras-culto": (_, b) => abrirPalco(hinosDo({ itens: cultos[cultoDe(b)].itens })),
  "ouvir-culto": () => { const l = ids(hinosDo({ itens: cultos[cultoId].itens })); tocarMusica(l[0], l); },
  "abrir-culto": (_, b) => { cultoId = b.dataset.culto; alvoCulto = null; irPara("cultos"); }, "lista-cultos": () => { cultoId = null; irPara("cultos"); },
  "novo-culto": () => formCulto(), "fechar-culto": () => $("#d-culto").close(), "editar-culto": () => formCulto(cultoId), "repetir-culto": () => formCulto(null, cultoId),
  "menu-culto": () => menu(`<h2>${esc(cultos[cultoId].nome)}</h2>` + op("editar-culto", "fa-pen", "Mudar nome, data e hora") + op("repetir-culto", "fa-copy", "Repetir em outra data") + op("apagar-culto", "fa-trash", "Excluir culto", "apaga")),
  "apagar-culto": async () => {
    const id = cultoId, c = cultos[id];
    if (!await perguntar({ titulo: "Excluir este culto?", texto: `${c.nome}, ${quando(c)}. Os hinos continuam no repertório.`, sim: "Excluir", ruim: true })) return;
    await Dados.apagarCulto(id); aviso("Culto excluído.", { acao: "Desfazer", aoClicar: () => Dados.mudarCulto(id, c).catch(falhou) });
  },
  "escolher-hinos": () => { ens.escolhendo = false; $("#e-busca").value = ""; desenharEscolha(); $("#d-escolher").showModal(); $("#e-lista").scrollTop = 0; }, "fechar-escolha": () => $("#d-escolher").close(),
  "marcar-hino": id => ens.escolhendo ? escolherEnsaio(id) : mudarItens(cultoId, l => l.some(x => x.id === id) ? l.filter(x => x.id !== id) : [...l, { id, cantor: "" }]),
  "setlist": async id => {
    const c = proximo(); if (!c) return formCulto(); const sai = noCulto(c, id);
    await mudarItens(c.id, l => sai ? l.filter(x => x.id !== id) : [...l, { id, cantor: "" }]); aviso(`${sai ? "Saiu de" : "Entrou em"} ${c.nome}, ${quando(c).toLowerCase()}.`);
  },
  "em-culto": menuOndeCulto,
  "por-em-culto": async (_, b) => { const c = b.dataset.culto, id = alvo; if (noCulto(cultos[c], id)) return aviso("Este hino já está nesse culto."); await mudarItens(c, l => [...l, { id, cantor: "" }]); aviso(`Entrou em ${cultos[c].nome}.`); },
  "tirar": async (_, b) => { await mudarItens(cultoDe(b), l => l.filter(x => x.id !== alvo)); aviso("Saiu deste culto."); },
  "cantor": (id, b) => menuCantor(id, cultoDe(b)), "tons": menuTons, "pronto": () => {},
  "por-cantor": async (_, b) => { const m = b.dataset.membro, id = alvo, c = alvoCulto; await Dados.mudarCulto(c, { itens: cultos[c].itens.map(x => x.id === id ? { ...x, cantor: m } : x), ...(m && !equipeDe(cultos[c]).some(x => x.m === m && x.f === "canta") && { equipe: [...equipeDe(cultos[c]), { m, f: "canta" }] }) }); if (m && !lerTom(musicas[id].tons?.[m])) aviso(`${membros[m].nome} ainda não tem tom neste hino.`, { acao: "Colocar", aoClicar: () => menuTons(id) }); },
  "membro": (_, b) => menuMembro(b.dataset.membro),
  "tirar-membro": async () => { const m = alvoMembro; if (await perguntar({ titulo: `Tirar ${membros[m].nome} da equipe?`, texto: "Os tons dela ficam guardados nos hinos.", sim: "Tirar", ruim: true })) { await Dados.tirarMembro(m); aviso("Saiu da equipe."); } },
  "convidar": () => open("https://api.whatsapp.com/send?text=" + encodeURIComponent("Este é o Harmonia, o aplicativo do nosso grupo de louvor. Entre com o e-mail e a senha do grupo:\n" + Dados.convite()), "_blank", "noopener"),
  "ver-grupo": (_, b) => { grupo = b.dataset.grupo; memoria.gravar("grupo_harmonia", grupo); filtro = "todos"; desenhar(); },
  "quem-sou": () => menu("<h2>Quem é você?</h2>" + Object.entries(membros).map(([k, m]) => op("sou-eu", k === eu ? "fa-circle-check" : "fa-circle", m.nome, k === eu ? "sel" : "").replace("<button", `<button data-membro="${esc(k)}"`)).join("")),
  "sou-eu": (_, b) => { eu = b.dataset.membro; memoria.gravar("quem_sou", eu); desenhar(); },
  "nova-pessoa": async () => { const n = await perguntar({ titulo: "Nova pessoa", texto: "Coloque o nome. Ela não precisa criar login.", sim: "Adicionar", campo: "" }); if (n) menuMembro(await Dados.novoMembro({ nome: n, canta: true })); },
  "renomear-membro": async () => { const k = alvoMembro, n = await perguntar({ titulo: "Mudar nome", sim: "Salvar", campo: membros[k].nome }); if (n) await Dados.mudarMembro(k, { nome: n }); },
  "novo-grupo": async () => { const n = await perguntar({ titulo: "Novo grupo", texto: "Escolha o nome, por exemplo Grupo de Louvor 1.", sim: "Criar", campo: "" }); if (n) menuGrupo(await Dados.novoGrupo({ nome: n, membros: {}, lider: "" })); },
  "editar-grupos": () => menu("<h2>Grupos</h2><p class=\"nota\">Toque em um grupo para mudar o nome, as pessoas e o responsável.</p>" + Object.entries(grupos).map(([k, g]) => op("grupo", "fa-users", g.nome).replace("<button", `<button data-grupo="${esc(k)}"`)).join("") + op("novo-grupo", "fa-plus", "Novo grupo")),
  "grupo": (_, b) => menuGrupo(b.dataset.grupo),
  "no-grupo": async (_, b) => { const g = grupos[alvoGrupo], m = { ...g.membros }, k = b.dataset.membro, topo = $("#d-menu").scrollTop; if (m[k]) delete m[k]; else m[k] = true; await Dados.mudarGrupo(alvoGrupo, { membros: m, lider: m[g.lider] ? g.lider : "" }); menuGrupo(alvoGrupo); $("#d-menu").scrollTop = topo; },
  "renomear-grupo": async () => { const k = alvoGrupo, n = await perguntar({ titulo: "Mudar nome do grupo", sim: "Salvar", campo: grupos[k].nome }); if (n) { await Dados.mudarGrupo(k, { nome: n }); aviso("Nome do grupo mudado."); } },
  "apagar-grupo": async () => { const k = alvoGrupo; if (await perguntar({ titulo: `Excluir ${grupos[k].nome}?`, texto: "As pessoas, as pastas e os cultos dele continuam, sem grupo.", sim: "Excluir", ruim: true })) { for (const p in pastas) if (pastas[p].grupo === k) await Dados.mudarPasta(p, { grupo: "" }); for (const c in cultos) if (cultos[c].grupo === k) await Dados.mudarCulto(c, { grupo: "" }); if (grupo === k) grupo = ""; await Dados.apagarGrupo(k); aviso("Grupo excluído."); } },
  "menu-pasta": (_, b) => menuPasta(b.closest("[data-pasta]").dataset.pasta),
  "pasta-grupo": async (_, b) => { await Dados.mudarPasta(alvoPasta, { grupo: b.dataset.grupo }); aviso(b.dataset.grupo ? `Agora é uma pasta de ${nomeGrupo(b.dataset.grupo)}.` : "Agora é uma pasta de todos."); },
  "mover": id => { alvo = id; const c = musicas[id].categoria; menu("<h2>Escolha a pasta</h2>" + Object.keys(pastas).map(k => op("mover-para", k === c ? "fa-circle-check" : "fa-folder", nomePasta(k), k === c ? "sel" : "").replace("<button", `<button data-pasta="${esc(k)}"`)).join("") + op("mover-para", "fa-ban", "Sem pasta").replace("<button", '<button data-pasta=""')); },
  "mover-para": async (id, b) => { await Dados.atualizar(alvo, { categoria: b.dataset.pasta }); aviso(b.dataset.pasta ? "Foi para " + nomePasta(b.dataset.pasta) + "." : "Ficou sem pasta."); },
  "excluir": async id => {
    const h = musicas[id]; if (!await perguntar({ titulo: "Excluir esta música?", texto: `${titulo(h.nome)} sai do repertório, com letra e áudio.`, sim: "Excluir", ruim: true })) return;
    await apagarMusica(id);
    aviso("Música excluída.", { acao: "Desfazer", aoClicar: () => Dados.restaurar(id, h).catch(falhou) });
  },
  "nova-pasta": async () => { const n = await perguntar({ titulo: "Nova pasta", sim: "Criar", campo: "" }); if (n) { await Dados.criarPasta(n.toUpperCase(), grupo); aviso("Pasta criada."); } },
  "renomear-pasta": async (_, b) => { const k = alvoPasta, n = await perguntar({ titulo: "Mudar nome da pasta", sim: "Salvar", campo: nomePasta(k) }); if (n) await Dados.mudarPasta(k, { nome: n.toUpperCase(), fixada: true }); },
  "apagar-pasta": async (_, b) => {
    const k = alvoPasta, l = comId().filter(h => h.categoria === k);
    if (!await perguntar({ titulo: `Apagar a pasta ${nomePasta(k)}?`, texto: l.length ? `As ${plural(l.length)} continuam no repertório, sem pasta.`.replace("As 1 música continuam", "A música dela continua") : "Ela está vazia.", sim: "Apagar pasta", ruim: true })) return;
    await apagarPasta(k); aviso("Pasta apagada.");
  },
  "whatsapp": () => menu("<h2>Enviar no WhatsApp</h2>" + op("zap-grupo", "fa-users", "Para o grupo de louvor") + '<p class="nota">Lista dos hinos, com quem canta e o tom.</p>' + op("zap-projecao", "fa-display", "Para quem cuida do telão") + '<p class="nota">Lista dos hinos e um link para baixar o arquivo do Holyrics e copiar as letras. A pessoa entra com o login do grupo.</p>'),
  "zap-grupo": () => mandarZap(textoCulto(cultoId)),
  "zap-projecao": () => mandarZap(textoCulto(cultoId, false) + "\n\nBaixe as letras para o telão aqui:\n" + new URL("projecao.html?culto=" + encodeURIComponent(cultoId), location.href).href),
  "holyrics": () => {
    const c = cultos[cultoId], l = hinosDo({ itens: c.itens }), m = paraHolyrics(l.map(h => ({ ...h, tomCantor: h.tons?.[h.cantor] }))), falta = l.length - m.length;
    if (!m.length) return aviso("Os hinos deste culto ainda não têm letra.", { erro: true });
    arqHolyrics = arquivoHolyrics(m, c);
    menu(`<h2>Arquivo para o Holyrics</h2><p class="nota">${plural(m.length)} com a letra já dividida em slides.${falta ? ` ${plural(falta)} sem letra ${falta > 1 ? "ficaram" : "ficou"} de fora.` : ""}</p>`
      + `<button class="bt cheio largo" data-ac="holyrics-enviar"><i class="fas fa-file-arrow-down"></i> Gerar arquivo</button><h3>Quem recebe faz assim</h3><ol class="passos"><li>Salva o arquivo no computador da projeção.</li><li>No Holyrics, abre Músicas, Importar, Outros, Holyrics File JSON.</li><li>Escolhe o arquivo e confirma.</li></ol>`);
  },
  "holyrics-enviar": async () => {
    if (await entregarArquivo(arqHolyrics) === "baixou") aviso("Arquivo baixado. No WhatsApp, envie como documento.");
  },
  "loop-a": () => { loopA = pos(); loopB = null; pintarLoop(); },
  "loop-b": () => { if (loopA === null) return aviso("Marque o início primeiro."); const t = pos(); if (t <= loopA + .5) return aviso("O fim precisa vir depois do início."); loopB = t; pintarLoop(); irTempo(loopA); },
  "loop-x": limparLoop,
  "bpm-": () => mudarBpm(bpm - 1), "bpm+": () => mudarBpm(bpm + 1),
  "bpm-marcar": () => { const n = performance.now(); if (n - toques.at(-1) > 2200) toques = []; toques.push(n); toques = toques.slice(-8); if (toques.length > 2) mudarBpm(60000 * (toques.length - 1) / (n - toques[0])); },
  "bpm-salvar": async () => { await Dados.atualizar(atual, { bpm: String(bpm) }); aviso(`BPM ${bpm} guardado.`); },
  "metronomo": () => metro ? pararMetronomo() : ligarMetronomo(),
  "transpor-": () => transporForm(-1), "transpor+": () => transporForm(1),
  "copiar-letra": async () => { const de = $("#f-leitura").value.trim(); if (!de) return aviso("A aba Letra está vazia."); if ($("#f-letra").value.trim() && !await perguntar({ titulo: "Trocar o texto daqui?", texto: "O que está neste campo será substituído pela letra.", sim: "Trocar" })) return; $("#f-letra").value = de.replace(/\r/g, "").replace(/\n\s*\n/g, "\n---\n"); },
  ...ACOES_ENSAIO, ...ACOES_ESCALA,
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
  if (ver) { if (ver === "cultos") cultoId = null; if (ver === "ensaio") ens.p = ens.h = null, ens.tocar = false; alvoCulto = null; return irPara(ver); }
  if (f !== undefined) { filtro = f; memoria.gravar("filtro_harmonia", f); $("#busca").value = ""; return irPara("musicas"); }
  if (falta) return menu(`<h2>Sem ${falta}</h2>` + (comId().filter(FALTAS[falta]).map(h => op("editar", "fa-pen", titulo(h.nome)).replace("<button", `<button data-id="${esc(h.id)}"`)).join("") || "<p style='padding:10px'>Tudo certo por aqui.</p>"));
  if (!ACOES[ac]) return;
  const id = b.dataset.id || b.closest("li[data-id]")?.dataset.id || alvo;
  if ($("#d-menu").open && !/^(mover|tons|cantor|em-culto|membro|no-grupo|toca|toca-outro|esc-por|esc-outros|esc-copiar)$/.test(ac)) $("#d-menu").close();
  try { await ACOES[ac](id, b); } catch (x) { falhou(x); }
});
$("#busca").oninput = desenhar;
$("#ordem").value = ordem; $("#ordem").onchange = e => { ordem = e.target.value; memoria.gravar("ordem_harmonia", ordem); desenhar(); };
$("#volume").oninput = e => { audio.volume = e.target.value / 100; yt?.setVolume?.(+e.target.value); };
addEventListener("resize", () => mostrarAtual());

definirCor(memoria.ler("tema_cor", "#00bcd4")); definirVeloc(1);
$("#lista").innerHTML = '<li class="esq"></li>'.repeat(7); mostrarTela();
Dados.iniciar(d => { ({ musicas, pastas, cultos, membros, grupos, ensaios, fixos, admin } = d); if (!grupos[grupo]) grupo = ""; carregou = true; desenhar(); }, falhou);
