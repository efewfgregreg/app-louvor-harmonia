const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Aba Ensaio: uma pasta por pessoa e uma por grupo, com letra marcada, gravações e situação de cada hino.
const ens = { p: null, h: null, tocar: false, marcando: "", editar: false, escolhendo: false };
const MARCAS = { eu: ["Eu canto", "fa-microphone"], entro: ["Entro aqui", "fa-arrow-right-to-bracket"], voz: ["Segunda voz", "fa-people-arrows"], todos: ["Todos juntos", "fa-users"] };
const STATUS = { falta: "Falta ensaiar", indo: "Ensaiando", pronto: "Pronto" };

const doEnsaio = (p, h) => ensaios[p]?.[h] || {};
const ehGrupo = p => p === "todos" || p.startsWith("grupo-");
const nomeEnsaio = p => p === "todos" ? "Grupo todo" : ehGrupo(p) ? nomeGrupo(p.slice(6)) : membros[p]?.nome || "";
// Cada um grava e marca na própria pasta; a do grupo é de todos e o administrador mexe em qualquer uma
const podeEnsaio = p => admin || p === eu || ehGrupo(p);
const statusDe = (p, h) => STATUS[doEnsaio(p, h).status] ? doEnsaio(p, h).status : "falta";
const audiosDe = (p, h) => Object.entries(doEnsaio(p, h).audios || {}).map(([id, a]) => ({ ...a, id })).sort((a, b) => b.data - a.data);

// Entram sozinhos os hinos dos próximos cultos em que a pessoa canta ou está na escala; os outros são escolhidos à mão
function hinosEnsaio(p) {
  const l = new Map(), hoje = isoDia();
  for (const c of listaCultos().filter(c => c.data >= hoje)) for (const x of c.itens)
    if (musicas[x.id] && !l.has(x.id) && (ehGrupo(p) ? p === "todos" || c.grupo === p.slice(6) : x.cantor === p || equipeDe(c).some(e => e.m === p))) l.set(x.id, { id: x.id, culto: c });
  for (const id in ensaios[p] || {}) if (musicas[id] && !l.has(id)) l.set(id, { id });
  return [...l.values()];
}
function pastasEnsaio() {
  const gs = Object.keys(grupos).filter(g => !grupo || g === grupo).map(g => "grupo-" + g);
  const ps = Object.keys(membros).filter(m => !grupo || grupos[grupo]?.membros?.[m]).sort((a, b) => (b === eu) - (a === eu) || membros[a].nome.localeCompare(membros[b].nome, "pt"));
  return { gs: gs.length ? gs : ["todos"], ps };
}

/* ---------- Telas ---------- */
// Redesenhar com o dedo na tela apagaria o botão antes do toque terminar; então espera soltar
let apertando = false, desenhoPendente = false;
addEventListener("pointerdown", () => apertando = true, true);
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => setTimeout(() => { apertando = false; if (desenhoPendente) desenharEnsaio(); }), true);
function desenharEnsaio() {
  desenhoPendente = apertando; if (apertando) return;
  const v = $("#ens"); if (v.contains(document.activeElement) && document.activeElement.matches("textarea")) return;
  if (ens.p && !nomeEnsaio(ens.p)) ens.p = ens.h = null;
  if (ens.h && !musicas[ens.h]) ens.h = null;
  $("#ens-tocar").hidden = !ens.tocar; v.hidden = ens.tocar;
  v.innerHTML = ens.h ? telaHino() : ens.p ? telaPasta() : telaPastas();
  pintarGravador(); pintarOuvindo();
}
function telaPastas() {
  const { gs, ps } = pastasEnsaio();
  const cartao = p => {
    const l = hinosEnsaio(p), ok = l.filter(x => statusDe(p, x.id) === "pronto").length, n = nomeEnsaio(p); let cor = 0; for (const c of p) cor = (cor * 31 + c.charCodeAt(0)) % 360;
    return `<button class="pessoa" data-ac="ens-pasta" data-pessoa="${esc(p)}"><span class="capa" style="--h:${cor}">${ehGrupo(p) ? '<i class="fas fa-users"></i>' : esc(n[0].toUpperCase())}</span><span class="txt"><b>${esc(n)}${p === eu ? " (você)" : ""}</b><small>${l.length ? `${l.length === 1 ? "1 hino" : l.length + " hinos"}, ${ok === 1 ? "1 pronto" : ok + " prontos"}` : "Nenhum hino em ensaio"}</small></span><i class="fas fa-chevron-right"></i></button>`;
  };
  return `<header class="cab"><h1>Ensaio</h1>${atual && musicas[atual] ? '<button class="bt" data-ac="ouvir-tela"><i class="fas fa-sliders"></i> Ouvir e repetir</button>' : ""}</header>` + seletorGrupo()
    + (membros[eu] || !ps.length ? "" : `<button class="quem-sou" data-ac="quem-sou"><i class="fas fa-user"></i><span><b>Quem é você?</b>Escolha o seu nome para gravar e marcar a letra na sua pasta.</span><i class="fas fa-chevron-right"></i></button>`)
    + `<div class="pessoas">${gs.map(cartao).join("")}</div><h2 class="sub">Integrantes</h2><div class="pessoas">${ps.map(cartao).join("")}</div>`
    + (ps.length ? "" : `<p class="nota">Nenhuma pessoa cadastrada ainda.</p>`) + (pode() ? '<button class="bt largo" data-ac="nova-pessoa"><i class="fas fa-user-plus"></i> Adicionar pessoa</button>' : "");
}
const cabEnsaio = (t, s, menu) => `<header class="cab volta"><button class="ic" data-ac="ens-voltar" aria-label="Voltar"><i class="fas fa-arrow-left"></i></button><div class="cresce"><h1>${esc(t)}</h1><p>${esc(s)}</p></div>${menu || ""}</header>`;
function telaPasta() {
  const p = ens.p, l = hinosEnsaio(p), ed = podeEnsaio(p), tomLista = id => esc(lerTom(doEnsaio(p, id).tom) || tomDe(musicas[id], p));
  const linha = ({ id, culto }) => { const h = musicas[id], n = audiosDe(p, id).length, s = statusDe(p, id);
    return `<li data-id="${esc(id)}"><button class="m" data-ac="ens-hino"><span class="txt"><b>${esc(titulo(h.nome))}</b><small><span class="st ${s}">${STATUS[s]}</span>${esc([n && (n === 1 ? "1 gravação" : n + " gravações"), culto && "culto: " + quando(culto).split(",").pop().trim().toLowerCase()].filter(Boolean).map(x => ", " + x).join(""))}</small></span><span class="tom">${tomLista(id)}</span></button></li>`; };
  const grupos = ["falta", "indo", "pronto"].map(s => [s, l.filter(x => statusDe(p, x.id) === s)]).filter(x => x[1].length);
  return cabEnsaio(nomeEnsaio(p), l.length ? `${l.filter(x => statusDe(p, x.id) === "pronto").length} de ${l.length} prontos` : "Pasta de ensaio")
    + grupos.map(([s, x]) => `<h2 class="sub">${STATUS[s]}</h2><ul class="lista">${x.map(linha).join("")}</ul>`).join("")
    + (l.length ? "" : `<div class="vazio"><i class="fas fa-headphones"></i><h2>Nenhum hino em ensaio</h2><p>${ehGrupo(p) ? "Os hinos dos próximos cultos entram aqui sozinhos." : "Quando esta pessoa entrar na escala de um culto, os hinos dele entram aqui sozinhos."}</p></div>`)
    + (ed ? '<button class="bt largo" data-ac="ens-escolher"><i class="fas fa-plus"></i> Adicionar hino para ensaiar</button>' : "");
}

// Cada linha tem uma chave feita do próprio texto: a marca acompanha a linha mesmo se a letra ganhar versos antes dela
function linhasDe(h) {
  const vistas = {};
  return letraLimpa(h).split("\n").map(t => { const c = chave(t).slice(0, 48); if (!c) return { t }; vistas[c] = (vistas[c] || 0) + 1; return { t, k: c + "_" + vistas[c] }; });
}
function telaHino() {
  const p = ens.p, id = ens.h, h = musicas[id], e = doEnsaio(p, id), m = e.marcas || {}, ed = podeEnsaio(p), tom = lerTom(e.tom) || tomDe(h, p), s = statusDe(p, id), l = linhasDe(h), tem = Object.keys(m).length;
  // Na pasta do grupo, a letra mostra também quem marcou cada linha na própria pasta
  const quem = k => ehGrupo(p) && k ? Object.keys(membros).filter(x => ["eu", "entro"].includes(ensaios[x]?.[id]?.marcas?.[k])).map(x => membros[x].nome.split(" ")[0]) : [];
  const verso = x => { if (!x.k) return x.t ? `<p>${esc(x.t)}</p>` : '<p class="pula"></p>'; const c = MARCAS[m[x.k]] ? m[x.k] : "", q = quem(x.k), sub = [c && MARCAS[c][0], q.join(" e ")].filter(Boolean).join(", ");
    const dentro = `<span>${esc(x.t)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}`; return ens.editar && ed ? `<button data-ac="ens-linha" data-k="${esc(x.k)}" class="v ${c}" aria-pressed="${!!c}">${dentro}</button>` : `<p class="v ${c}">${dentro}</p>`; };
  const audios = audiosDe(p, id);
  return cabEnsaio(titulo(h.nome), [nomeEnsaio(p), titulo(h.artista)].filter(Boolean).join(", "), ed && ensaios[p]?.[id] ? '<button class="ic" data-ac="ens-menu" aria-label="Mais opções"><i class="fas fa-ellipsis-vertical"></i></button>' : "")
    + `<div class="trio" role="group" aria-label="Situação">${Object.entries(STATUS).map(([k, t]) => `<button data-ac="ens-status" data-s="${k}" class="${k} ${k === s ? "on" : ""}" ${ed ? "" : "disabled"} aria-pressed="${k === s}">${t}</button>`).join("")}</div>
    <div class="acoes ens-ac">${h.audioUrl || idVideo(h.videoID) ? '<button class="bt" data-ac="ens-ouvir"><i class="fas fa-play"></i> Ouvir o hino</button>' : ""}${lerTom(tom) ? `<button class="bt" data-ac="ens-tom"><i class="fas fa-music"></i> Som do tom ${esc(tom)}</button>` : ""}</div>
    <div class="colunas"><section>${blocoCifra(p, id, e, ed)}<div class="tit"><h2>Letra</h2>${ed && l.some(x => x.k) ? `<button class="bt ${ens.editar ? "on" : ""}" data-ac="ens-marcar"><i class="fas ${ens.editar ? "fa-check" : "fa-highlighter"}"></i> ${ens.editar ? "Pronto" : "Marcar partes"}</button>` : ""}</div>
      ${ens.editar && ed ? `<div class="pinceis"><p>Escolha uma marca e toque nas linhas.</p><div>${Object.entries(MARCAS).map(([k, [t, i]]) => `<button data-ac="ens-pincel" data-k="${k}" class="${k} ${ens.marcando === k ? "on" : ""}" aria-pressed="${ens.marcando === k}"><i class="fas ${i}"></i>${t}</button>`).join("")}</div></div>` : ""}
      <div class="letra ${tem && !ens.editar ? "foco" : ""}">${l.some(x => x.k) ? l.map(verso).join("") : '<p class="nota">Este hino ainda não tem letra.</p>'}</div></section>
    <section><div class="tit"><h2>Gravações</h2></div>
      ${audios.map(a => `<div class="grav" data-audio="${esc(a.id)}"><button class="tocar" data-ac="ens-play" aria-label="Ouvir ${esc(a.nome)}"><i class="fas fa-play"></i></button><div class="cresce"><b>${esc(a.nome)}</b><small>${esc(new Date(a.data).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }))}${a.dur ? ", " + tempo(a.dur) : ""}</small><input type="range" min="0" max="1000" value="0" aria-label="Posição da gravação" hidden></div>${ed ? '<button class="ic" data-ac="ens-audio" aria-label="Opções da gravação"><i class="fas fa-ellipsis-vertical"></i></button>' : ""}</div>`).join("") || '<p class="nota">Nenhuma gravação ainda.</p>'}
      ${ed ? '<label class="arquivo"><i class="fas fa-paperclip"></i><span>Anexar um áudio do celular</span><input id="ens-arq" type="file" accept="audio/*"></label>' : `<p class="nota">Só ${esc(nomeEnsaio(p))} e o administrador gravam e marcam aqui. ${membros[eu] ? "" : "Se esta pasta é sua, escolha o seu nome em Ajustes."}</p>`}
      <div class="tit"><h2>Anotações</h2></div>${ed ? `<textarea id="ens-notas" maxlength="2000" placeholder="Por exemplo: respirar antes do refrão, esperar a bateria.">${esc(e.notas || "")}</textarea>` : `<p class="nota notas">${esc(e.notas || "Nenhuma anotação.")}</p>`}</section></div>`;
}
$("#ens").addEventListener("change", e => {
  if (e.target.id === "ens-notas") Dados.mudarEnsaio(ens.p, ens.h, { notas: e.target.value.trim() }).then(() => aviso("Anotação guardada."), falhou);
  if (e.target.id === "ens-arq" && e.target.files[0]) { const f = e.target.files[0]; e.target.value = "";
    if (!f.type.startsWith("audio/") || f.size > 30e6) return aviso("Escolha um arquivo de áudio de até 30 MB.", { erro: true });
    if (grav.estado) return aviso("Salve ou descarte a gravação aberta primeiro."); prepararRevisao(f, 0, f.name.replace(/\.\w+$/, "").slice(0, 60)); }
});

/* ---------- Tom e cifra de quem toca ---------- */
const ACORDE = /^\(?[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|°|º|\+|-)*[0-9]*(?:[(\/]?[#b+-]?(?:add|sus|maj|M)?[0-9]+[+-]?[M]?\)?)*(?:\/[A-G][#b]?)?\)?$/;
// Uma linha é de acordes quando tudo nela é acorde, fora barras, repetições e nomes de parte como [Intro]
function linhaDeAcordes(l) {
  const t = l.trim().replace(/^\[?[\p{L}\s0-9]+(?:\]|:)/u, "").split(/\s+/).filter(x => x && !/^(\||-|\d+x|x\d+|\(|\)|%)+$/i.test(x)); return t.length > 0 && t.every(x => ACORDE.test(x));
}
// Muda o tom sem desalinhar: o que o acorde cresce sai dos espaços seguintes
const mudarCifra = (texto, n) => texto.split("\n").map(l => linhaDeAcordes(l)
  ? l.replace(/(\S+)(\s*)/g, (tudo, a, e) => { if (!ACORDE.test(a)) return tudo; const [, x, b] = a.match(/^(\(?)(.*)$/), y = x + transporAcorde(b, n), d = y.length - a.length; return y + (d > 0 ? e.slice(Math.min(d, Math.max(0, e.length - 1))) : e + " ".repeat(e ? -d : 0)); })
  : l.replace(RE_ACORDE, (_, a) => ACORDE.test(a) ? `[${transporAcorde(a, n)}]` : `[${a}]`)).join("\n");
const pintarCifra = t => t.split("\n").map(l => linhaDeAcordes(l) ? `<b>${esc(l)}</b>` : l.split(RE_ACORDE).map((x, i) => i % 2 ? (ACORDE.test(x) ? `<b>${esc(x)}</b>` : esc(`[${x}]`)) : esc(x)).join("")).join("\n");
const toca = p => ehGrupo(p) || Object.keys(membros[p]?.toca || {}).some(k => !["telao", "som"].includes(k));
function blocoCifra(p, id, e, ed) {
  if (!e.cifra && !e.tom && !(ed && toca(p))) return "";
  const t = lerTom(e.tom);
  return `<div class="tit"><h2>Tom e cifra</h2>${ed ? `<button class="bt" data-ac="ens-cifra"><i class="fas fa-pen"></i> ${e.cifra ? "Mudar" : "Colocar"}</button>` : ""}</div><p class="nota">${t ? `Tocando em <b class="tom">${esc(t)}</b>` : "Guarde aqui o tom em que você toca e a cifra deste hino."}</p>${e.cifra ? `<pre class="cifra" tabindex="0">${pintarCifra(e.cifra)}</pre>` : ""}`;
}
$("#form-cifra").onsubmit = async ev => {
  ev.preventDefault(); const c = $("#ci-texto").value.replace(/\r/g, "").replace(/\s+$/, "");
  try { await Dados.mudarEnsaio(ens.p, ens.h, { tom: $("#ci-tom").value, cifra: c }); $("#d-cifra").close(); aviso("Tom e cifra guardados."); } catch (x) { falhou(x); }
};
async function fecharCifra() {
  const e = doEnsaio(ens.p, ens.h); if ($("#ci-texto").value !== (e.cifra || "") && !await perguntar({ titulo: "Sair sem salvar?", texto: "O que você mudou na cifra será perdido.", sim: "Sair sem salvar", ruim: true })) return;
  $("#d-cifra").close();
}
$("#d-cifra").addEventListener("cancel", e => { e.preventDefault(); fecharCifra(); });
function moverCifra(n) {
  const c = $("#ci-texto"), t = $("#ci-tom"), novo = mudarCifra(c.value, n); if (novo === c.value) return aviso("Ainda não há acordes neste texto."); c.value = novo; if (lerTom(t.value)) t.value = transporTom(lerTom(t.value), n);
}

/* ---------- Gravador ---------- */
// estado: "" parado, "pedindo", "gravando", "revisar", "enviando"
const grav = { estado: "", p: null, h: null, rec: null, blob: null, url: "", dur: 0, inicio: 0, nome: "", trava: null };
const LIMITE = 600; // segundos
function pintarGravador() {
  const g = $("#gravador"), aqui = tela === "ensaio" && ens.h && !ens.tocar && podeEnsaio(ens.p); g.hidden = !grav.estado && !aqui; if (g.hidden) return;
  const chaveTela = grav.estado; if (g.dataset.e === chaveTela && g.innerHTML) return; g.dataset.e = chaveTela; g.className = grav.estado;
  g.innerHTML = grav.estado === "gravando" ? `<i class="pisca"></i><b id="g-tempo">0:00</b><span class="cresce">Gravando</span><button class="bt ruim" data-ac="g-parar"><i class="fas fa-stop"></i> Parar</button>`
    : grav.estado === "revisar" ? `<button class="tocar" data-ac="g-ouvir" aria-label="Ouvir antes de salvar"><i class="fas fa-play"></i></button><b class="cresce">${grav.dur ? tempo(grav.dur) : "Áudio"}</b><button class="bt" data-ac="g-descartar">Descartar</button><button class="bt cheio" data-ac="g-salvar">Salvar</button>`
    : grav.estado === "enviando" || grav.estado === "pedindo" ? `<span class="cresce">${grav.estado === "enviando" ? "Salvando a gravação..." : "Permita o uso do microfone..."}</span>`
    : `<button class="bt ruim largo" data-ac="g-gravar"><i class="fas fa-microphone"></i> Gravar</button>`;
}
const estadoGrav = e => { grav.estado = e; pintarGravador(); };
function prepararRevisao(blob, dur, nome = "") { pararOuvindo(); Object.assign(grav, { p: ens.p, h: ens.h, blob, dur, nome, url: URL.createObjectURL(blob) }); estadoGrav("revisar"); }
function limparGravacao() { pararOuvindo(); if (grav.url) URL.revokeObjectURL(grav.url); Object.assign(grav, { blob: null, url: "", rec: null, nome: "" }); estadoGrav(""); }
async function gravar() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return aviso("Este navegador não grava. Use Anexar um áudio.", { erro: true });
  pararOuvindo(); Object.assign(grav, { p: ens.p, h: ens.h }); estadoGrav("pedindo");
  let s; // sem os filtros de ligação, que cortam a voz cantada
  try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch (e) { estadoGrav(""); return aviso(e.name === "NotAllowedError" ? "O microfone não foi permitido. Libere nas configurações do navegador ou use Anexar um áudio." : "Não consegui usar o microfone. Use Anexar um áudio.", { erro: true }); }
  const soltar = () => { s.getTracks().forEach(t => t.stop()); clearInterval(grav.relogio); grav.trava?.release?.().catch(() => {}); grav.trava = null; };
  try {
    const tipo = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t));
    const r = grav.rec = new MediaRecorder(s, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: 96000 }), partes = [];
    r.ondataavailable = e => e.data.size && partes.push(e.data);
    r.onstop = () => { soltar(); const b = new Blob(partes, { type: (r.mimeType || tipo || "audio/mp4").split(";")[0] }), d = (performance.now() - grav.inicio) / 1000; if (!b.size) { limparGravacao(); return aviso("A gravação saiu vazia. Tente de novo ou anexe um áudio.", { erro: true }); } const { p, h } = grav; prepararRevisao(b, d); Object.assign(grav, { p, h }); };
    r.onerror = () => { soltar(); limparGravacao(); aviso("A gravação parou. Tente de novo.", { erro: true }); };
    r.start(1000); grav.inicio = performance.now(); estadoGrav("gravando");
    grav.relogio = setInterval(() => { const t = (performance.now() - grav.inicio) / 1000; const c = $("#g-tempo"); if (c) c.textContent = tempo(t); if (t >= LIMITE) { pararGravacao(); aviso("A gravação chegou ao limite de 10 minutos."); } }, 250);
    navigator.wakeLock?.request("screen").then(t => { if (grav.estado === "gravando") grav.trava = t; else t.release(); }, () => {});
  } catch (e) { console.error(e); soltar(); estadoGrav(""); aviso("Não consegui gravar neste aparelho. Use Anexar um áudio.", { erro: true }); }
}
const pararGravacao = () => { if (grav.rec?.state === "recording") grav.rec.stop(); };
async function salvarGravacao() {
  const { p, h, blob } = grav, n = await perguntar({ titulo: "Nome da gravação", sim: "Salvar", campo: grav.nome || "Ensaio " + (audiosDe(p, h).length + 1) }); if (!n) return;
  pararOuvindo(); estadoGrav("enviando");
  try {
    const url = await Dados.enviarAudio(blob), id = "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await Dados.mudarEnsaio(p, h, { ["audios/" + id]: { url, nome: n.slice(0, 80), dur: Math.round(grav.dur), data: Date.now() }, ...(statusDe(p, h) === "falta" && { status: "indo" }) });
    limparGravacao(); aviso("Gravação salva em " + nomeEnsaio(p) + ".");
  } catch (e) { estadoGrav("revisar"); falhou(e); } // a gravação continua aqui para tentar de novo
}
addEventListener("beforeunload", e => { if (grav.estado) e.preventDefault(); });

/* ---------- Ouvir as gravações ---------- */
const som = new Audio(); let ouvindo = null;
// Gravação em webm não abre em alguns iPhones; o Cloudinary entrega a mesma em mp3
const enderecoSom = u => /res\.cloudinary\.com\/.*\.(webm|ogg)$/.test(u) && !som.canPlayType("audio/webm;codecs=opus") ? u.replace(/\.\w+$/, ".mp3") : u;
function ouvirSom(id, url) {
  if (ouvindo === id) return som.paused ? som.play().catch(() => {}) : som.pause();
  audio.pause(); yt?.pauseVideo?.(); ouvindo = id; som.src = enderecoSom(url);
  som.play().catch(e => { if (e.name !== "AbortError") aviso("Não consegui abrir esta gravação.", { erro: true }); }); pintarOuvindo();
}
function pararOuvindo() { som.pause(); ouvindo = null; pintarOuvindo(); }
const duracaoSom = () => isFinite(som.duration) && som.duration || +(audiosDe(ens.p, ens.h).find(a => a.id === ouvindo)?.dur) || 0;
function pintarOuvindo() {
  $$(".grav").forEach(g => { const eh = g.dataset.audio === ouvindo, r = g.querySelector("input"); g.querySelector(".tocar i").className = "fas " + (eh && !som.paused ? "fa-pause" : "fa-play"); r.hidden = !eh; if (eh && duracaoSom() && !r.matches(":active")) r.value = som.currentTime / duracaoSom() * 1000; });
  const b = $("#gravador [data-ac=g-ouvir] i"); if (b) b.className = "fas " + (ouvindo === "revisao" && !som.paused ? "fa-pause" : "fa-play");
}
som.onplay = som.onpause = som.ontimeupdate = pintarOuvindo; som.onended = () => { ouvindo = null; pintarOuvindo(); };
$("#ens").addEventListener("input", e => { if (e.target.type === "range" && duracaoSom()) som.currentTime = e.target.value / 1000 * duracaoSom(); });

// Toca o acorde do tom, para a pessoa pegar a nota antes de entrar
let ctxTom = null;
function somDoTom(tom) {
  ctxTom ??= new (window.AudioContext || window.webkitAudioContext)(); ctxTom.resume();
  const base = 220 * 2 ** (((NOTAS.indexOf(tom.replace("m", "")) + 3) % 12) / 12), t = ctxTom.currentTime + .05;
  [[0, 0], [tom.endsWith("m") ? 3 : 4, .45], [7, .9], [0, 1.5], [tom.endsWith("m") ? 3 : 4, 1.5], [7, 1.5]].forEach(([n, d], i) => {
    const o = ctxTom.createOscillator(), g = ctxTom.createGain(), fim = i < 3 ? .5 : 2; o.type = "triangle"; o.frequency.value = base * 2 ** (n / 12); o.connect(g).connect(ctxTom.destination);
    g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.22, t + d + .03); g.gain.exponentialRampToValueAtTime(.0001, t + d + fim); o.start(t + d); o.stop(t + d + fim + .05);
  });
}

/* ---------- Ações ---------- */
let alvoAudio = null;
async function escolherEnsaio(id) {
  if (hinosEnsaio(ens.p).some(x => x.id === id)) return aviso("Este hino já está na pasta. Para tirar, abra o hino e use os três pontos.");
  await Dados.mudarEnsaio(ens.p, id, { status: "falta" });
}
const abrirEnsaio = (p, h) => { pararOuvindo(); Object.assign(ens, { p, h, tocar: false, editar: false, marcando: "eu" }); irPara("ensaio"); };
const ACOES_ENSAIO = {
  "ouvir-tela": () => { ens.tocar = true; irPara("ensaio"); },
  "ens-voltar": () => { if (ens.tocar) { ens.tocar = false; return irPara("ensaio"); } abrirEnsaio(ens.h ? ens.p : null, null); },
  "ens-pasta": (_, b) => abrirEnsaio(b.dataset.pessoa, null), "ens-hino": id => abrirEnsaio(ens.p, id),
  "ensaiar": id => { if (membros[eu]) return abrirEnsaio(eu, id); aviso("Escolha primeiro quem é você."); ACOES["quem-sou"](); },
  "ens-escolher": () => { ens.escolhendo = true; $("#e-busca").value = ""; desenharEscolha(); $("#d-escolher").showModal(); $("#e-lista").scrollTop = 0; },
  "ens-status": (_, b) => Dados.mudarEnsaio(ens.p, ens.h, { status: b.dataset.s }),
  "ens-ouvir": () => { pararOuvindo(); return atual === ens.h ? ACOES.tocar() : tocarMusica(ens.h, [ens.h]); },
  "ens-tom": () => somDoTom(lerTom(doEnsaio(ens.p, ens.h).tom) || lerTom(tomDe(musicas[ens.h], ens.p))),
  "ens-cifra": () => { const e = doEnsaio(ens.p, ens.h), h = musicas[ens.h]; $("#ci-nome").textContent = titulo(h.nome); $("#ci-tom").innerHTML = opcoesTom(lerTom(e.tom) || lerTom(tomDe(h, ens.p))); $("#ci-texto").value = e.cifra || ""; $("#ci-usar").hidden = !!e.cifra || !(h.letra || "").match(RE_ACORDE); $("#d-cifra").showModal(); },
  "ci-fechar": fecharCifra, "ci-": () => moverCifra(-1), "ci+": () => moverCifra(1), "ci-usar": () => { $("#ci-texto").value = musicas[ens.h].letra.replace(/^\s*---+\s*$/gm, ""); $("#ci-usar").hidden = true; },
  "ens-marcar": () => { ens.editar = !ens.editar; ens.marcando ||= "eu"; desenharEnsaio(); },
  "ens-pincel": (_, b) => { ens.marcando = b.dataset.k; desenharEnsaio(); },
  "ens-linha": (_, b) => { const k = b.dataset.k; return Dados.mudarEnsaio(ens.p, ens.h, { ["marcas/" + k]: doEnsaio(ens.p, ens.h).marcas?.[k] === ens.marcando ? null : ens.marcando }); },
  "ens-play": (_, b) => { const a = audiosDe(ens.p, ens.h).find(x => x.id === b.closest(".grav").dataset.audio); ouvirSom(a.id, a.url); },
  "ens-audio": (_, b) => { alvoAudio = b.closest(".grav").dataset.audio; const a = audiosDe(ens.p, ens.h).find(x => x.id === alvoAudio); menu(`<h2>${esc(a.nome)}</h2>` + op("ens-audio-nome", "fa-pen", "Mudar nome") + op("ens-audio-apagar", "fa-trash", "Excluir gravação", "apaga")); },
  "ens-audio-nome": async () => { const { p, h } = ens, id = alvoAudio, n = await perguntar({ titulo: "Mudar nome", sim: "Salvar", campo: doEnsaio(p, h).audios[id].nome }); if (n) await Dados.mudarEnsaio(p, h, { ["audios/" + id + "/nome"]: n.slice(0, 80) }); },
  "ens-audio-apagar": async () => { const { p, h } = ens, id = alvoAudio, a = doEnsaio(p, h).audios[id]; if (!await perguntar({ titulo: "Excluir esta gravação?", texto: a.nome, sim: "Excluir", ruim: true })) return; if (ouvindo === id) pararOuvindo(); await Dados.mudarEnsaio(p, h, { ["audios/" + id]: null }); aviso("Gravação excluída.", { acao: "Desfazer", aoClicar: () => Dados.mudarEnsaio(p, h, { ["audios/" + id]: a }).catch(falhou) }); },
  "ens-menu": () => menu(`<h2>${esc(titulo(musicas[ens.h].nome))}</h2>` + op("ens-limpar", "fa-eraser", "Apagar as marcas da letra") + op("ens-tirar", "fa-trash", "Tirar da pasta", "apaga")),
  "ens-limpar": async () => { if (await perguntar({ titulo: "Apagar todas as marcas?", texto: "As gravações e anotações continuam.", sim: "Apagar", ruim: true })) await Dados.mudarEnsaio(ens.p, ens.h, { marcas: null }); },
  "ens-tirar": async () => { const { p, h } = ens, e = doEnsaio(p, h); if (!await perguntar({ titulo: "Tirar da pasta?", texto: "Saem as gravações, as marcas e as anotações deste hino nesta pasta. O hino continua no repertório.", sim: "Tirar", ruim: true })) return; await Dados.tirarEnsaio(p, h); abrirEnsaio(p, null); aviso("Saiu da pasta.", { acao: "Desfazer", aoClicar: () => Dados.mudarEnsaio(p, h, e).catch(falhou) }); },
  "g-gravar": gravar, "g-parar": pararGravacao, "g-ouvir": () => ouvirSom("revisao", grav.url), "g-salvar": salvarGravacao,
  "g-descartar": async () => { if (await perguntar({ titulo: "Descartar a gravação?", sim: "Descartar", ruim: true })) limparGravacao(); }
};
