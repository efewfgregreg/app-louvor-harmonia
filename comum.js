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
