// Funções usadas na tela principal e no palco
const NOTAS = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const BEMOIS = { DB:"C#", EB:"D#", GB:"F#", AB:"G#", BB:"A#", CB:"B", FB:"E", "E#":"F", "B#":"C" };
const LATINAS = { DO:"C", RE:"D", MI:"E", FA:"F", SOL:"G", LA:"A", SI:"B" };

const semAcento = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));

function notaPadrao(n) {
  const u = n.toUpperCase();
  return NOTAS.includes(u) ? u : BEMOIS[u] || null;
}
// Aceita "DO SUSTENIDO", "Ré menor", "Bb", "F#m"... e devolve "C#", "Dm", "A#", "F#m". Vazio quando não entende.
function lerTom(texto) {
  const t = semAcento(texto).toUpperCase().replace(/\s+/g, " ").trim();
  let m = t.match(/^(DO|RE|MI|FA|SOL|LA|SI) ?(SUSTENIDO|#|BEMOL|B)? ?(MENOR|M)?(?: ?MAIOR)?$/);
  let nota;
  if (m) nota = LATINAS[m[1]];
  else {
    m = t.match(/^([A-G])(#|B)? ?(MENOR|M)?(?: ?MAIOR)?$/);
    if (!m) return "";
    nota = m[1];
  }
  const alt = !m[2] ? "" : /^(SUSTENIDO|#)$/.test(m[2]) ? "#" : "B";
  const base = notaPadrao(nota + alt);
  return base ? base + (m[3] ? "m" : "") : "";
}
function transporNota(n, passos) {
  const i = NOTAS.indexOf(notaPadrao(n));
  return i < 0 ? n : NOTAS[(i + passos + 120) % 12];
}
const transporTom = (tom, p) => tom ? transporNota(tom.replace("m", ""), p) + (tom.endsWith("m") ? "m" : "") : "";
const transporAcorde = (ac, p) => ac.replace(/^[A-G][#b]?|\/[A-G][#b]?/g, x => x[0] === "/" ? "/" + transporNota(x.slice(1), p) : transporNota(x, p));
const RE_ACORDE = /\[([A-G][#b]?[^\]]*)\]/g;

// Os nomes foram cadastrados em MAIÚSCULAS; na lista ficam mais fáceis de ler assim: "Os Planos de Deus"
function titulo(s) {
  s = String(s ?? "").trim().replace(/\s+/g, " ");
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s(\[+|])(\p{L})(\p{L}*)/gu, (m, a, b, c, pos) =>
    pos > 0 && /^(de|da|do|das|dos|e|a|o|em|na|no|que|pra|por|se|ao|os|as|além)$/.test(b + c) && !/[(\[+|-]/.test(a) ? m : a + b.toUpperCase() + c);
}
const tempo = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const memoria = {
  ler(k, d = null) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  gravar(k, v) { try { localStorage.setItem(k, v); } catch {} }
};
// Data local em AAAA-MM-DD
const isoDia = (mais = 0) => { const d = new Date(); d.setDate(d.getDate() + mais); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"); };

/* ---------- Letra em slides, usada no palco e no arquivo do Holyrics ---------- */
const chave = s => semAcento(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const temTexto = s => (s || "").trim() !== "";
function semCabecalho(linhas, h) { // muitas letras começam repetindo nome e artista
  const l = [...linhas]; let n = 0;
  while (l.length && n < 4 && (l[0].trim() === "" || /^-{3,}$/.test(l[0].trim()) || [chave(h.nome), chave(h.artista)].includes(chave(l[0])))) { l.shift(); n++; }
  return l.length ? l : linhas;
}
// Três traços separam os slides; sem eles, cada slide leva duas linhas da mesma estrofe
function slidesDe(h) {
  const t = ((temTexto(h.letra) ? h.letra : h.letraLeitura) || "").replace(/\r/g, ""), b = [];
  if (/^\s*---+\s*$/m.test(t)) t.split(/^\s*---+\s*$/m).forEach(x => { const l = x.split("\n").filter(temTexto); if (l.length) b.push(l); });
  else { let g = []; const fecha = () => { if (g.length) b.push(g); g = []; }; semCabecalho(t.split("\n"), h).forEach(l => { if (!temTexto(l)) fecha(); else { g.push(l); if (g.length === 2) fecha(); } }); fecha(); }
  return b;
}
// Formato "Holyrics File JSON": uma lista de músicas, e cada parágrafo da letra é um slide
function paraHolyrics(lista) {
  return lista.map(h => {
    const m = { title: titulo(h.nome) }, tom = lerTom(h.tomCantor) || lerTom(h.tom);
    if (temTexto(h.artista)) m.artist = titulo(h.artista); if (tom) m.key = tom; if (+h.bpm) m.bpm = +h.bpm;
    m.lyrics = { paragraphs: slidesDe(h).map(l => ({ text: l.map(x => x.replace(RE_ACORDE, "").replace(/\s+/g, " ").trim()).filter(Boolean).join("\n") })).filter(p => p.text) };
    return m;
  }).filter(m => m.lyrics.paragraphs.length);
}
const arquivoHolyrics = (m, c) => new File([JSON.stringify(m, null, 2)], `Holyrics ${c.data.split("-").reverse().join("-")}.json`, { type: "application/json" });
// Onde o celular deixa, abre direto a tela de compartilhar; senão, baixa o arquivo
async function entregarArquivo(f, soBaixar) {
  if (!soBaixar && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name }); return "enviou"; } catch (e) { if (e.name === "AbortError") return "desistiu"; } }
  const u = URL.createObjectURL(f), k = document.createElement("a"); k.href = u; k.download = f.name; document.body.append(k); k.click(); k.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  return "baixou";
}
// Letra limpa para colar em outro programa: sem cifra e com uma linha em branco entre as partes
function letraLimpa(h) {
  const t = ((temTexto(h.letraLeitura) ? h.letraLeitura : h.letra) || "").replace(/\r/g, "").replace(RE_ACORDE, "").replace(/^\s*---+\s*$/gm, "");
  return semCabecalho(t.split("\n").map(l => l.replace(/\s+/g, " ").trim()), h).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* ---------- Datas ---------- */
const dataDe = c => new Date(c.data + "T12:00");
function quando(c) {
  const d = dataDe(c), dia = d.toLocaleDateString("pt-BR", { weekday: "long" }), dm = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return c.data === isoDia() ? "Hoje" : c.data === isoDia(1) ? "Amanhã" : dia[0].toUpperCase() + dia.slice(1) + ", " + dm;
}
