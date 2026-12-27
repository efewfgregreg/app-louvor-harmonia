// Aba Escalas: quem canta e quem toca em cada culto, por semana e por mês. A escala fica guardada no próprio culto: equipe = [{ m: pessoa, f: função }]
const FUNCOES = { teclado: "Teclado", violao: "Violão", guitarra: "Guitarra", baixo: "Baixo", bateria: "Bateria", percussao: "Percussão", saxofone: "Saxofone", telao: "Telão", som: "Som" };
const ICONES = { canta: "fa-microphone", teclado: "fa-keyboard", bateria: "fa-drum", percussao: "fa-drum", violao: "fa-guitar", guitarra: "fa-guitar", baixo: "fa-guitar", telao: "fa-display", som: "fa-sliders" };
const DIAS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
let mesEscala = isoDia().slice(0, 7), cultoEscala = null, deOutros = false;

const equipeDe = c => (c?.equipe || []).filter(x => membros[x.m]);
const nomeFuncao = (f, m) => f === "canta" ? "Canta" : membros[m]?.toca?.[f] || FUNCOES[f] || f;
const juntar = l => l.length > 1 ? l.slice(0, -1).join(", ") + " e " + l.at(-1) : l[0] || "";
// [["canta", ["ana", "joao"]], ["teclado", ["bia"]]], sempre com quem canta primeiro
function porFuncao(c) {
  const g = new Map(), ordem = ["canta", ...Object.keys(FUNCOES)]; for (const { m, f } of equipeDe(c)) g.set(f, [...(g.get(f) || []), m]);
  return [...g].sort((a, b) => (ordem.indexOf(a[0]) + 99) % 99 - (ordem.indexOf(b[0]) + 99) % 99);
}
const rotuloFuncao = (f, l) => f === "canta" ? (l.length > 1 ? "Cantam" : "Canta") : nomeFuncao(f, l[0]);
const linhasEscala = c => porFuncao(c).map(([f, l]) => `<p><i class="fas ${ICONES[f] || "fa-music"}"></i><span>${esc(rotuloFuncao(f, l))}</span><b>${l.map(m => m === eu ? '<em class="voce">Você</em>' : esc(membros[m].nome)).join(", ")}</b></p>`).join("");

const somarMes = (m, n) => { const d = new Date(m + "-01T12:00"); d.setMonth(d.getMonth() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
const nomeMes = m => { const s = new Date(m + "-01T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).replace(" de ", " "); return s[0].toUpperCase() + s.slice(1); };
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
// Semana de domingo a sábado
function semanaDe(data) { const a = new Date(data + "T12:00"); a.setDate(a.getDate() - a.getDay()); const b = new Date(a); b.setDate(a.getDate() + 6); return [iso(a), iso(b)]; }
const curta = d => d.slice(8) + "/" + d.slice(5, 7);
const daSemana = () => { const [a, b] = semanaDe(isoDia()); return listaCultos().filter(c => doGrupo(c) && c.data >= a && c.data <= b); };

function cartaoEscala(c) {
  const d = dataDe(c), e = porFuncao(c), n = hinosDo(c).length;
  return `<article class="esc-c ${c.data < isoDia() ? "foi" : ""}"><button class="esc-topo" data-ac="abrir-culto" data-culto="${esc(c.id)}"><span class="dia ${c.data === isoDia() ? "hoje" : ""}"><b>${d.getDate()}</b>${d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span><span class="txt"><b>${esc(c.nome)}</b><small>${esc([c.hora, nomeGrupo(c.grupo), n ? (n === 1 ? "1 hino" : n + " hinos") : "sem hinos"].filter(Boolean).join(", "))}</small></span><i class="fas fa-chevron-right"></i></button>
    <div class="esc-l2">${e.length ? linhasEscala(c) : '<p class="nota">Ninguém escalado ainda.</p>'}</div>${pode() ? `<button class="bt ${e.length ? "" : "cheio"}" data-ac="escalar" data-culto="${esc(c.id)}"><i class="fas ${e.length ? "fa-pen" : "fa-user-plus"}"></i> ${e.length ? "Mudar escala" : "Escalar pessoas"}</button>` : ""}</article>`;
}
function desenharEscalas() {
  const atualMes = mesEscala === isoDia().slice(0, 7), sem = atualMes ? daSemana() : [], ja = new Set(sem.map(c => c.id));
  const resto = listaCultos().filter(c => c.data.startsWith(mesEscala) && doGrupo(c) && !ja.has(c.id)), hoje = isoDia(), semanas = new Map();
  for (const c of resto.filter(c => c.data >= hoje || !atualMes)) { const k = semanaDe(c.data).join(); semanas.set(k, [...(semanas.get(k) || []), c]); }
  const antes = atualMes ? resto.filter(c => c.data < hoje).reverse() : [], bloco = l => `<div class="escalas">${l.map(cartaoEscala).join("")}</div>`;
  $("#v-escalas").innerHTML = `<header class="cab"><h1>Escalas</h1>${pode() ? '<button class="bt cheio" data-ac="novo-culto"><i class="fas fa-plus"></i> Novo culto</button>' : ""}</header>
    <div class="mes"><button class="ic" data-ac="mes-" aria-label="Mês anterior"><i class="fas fa-chevron-left"></i></button><h2>${esc(nomeMes(mesEscala))}</h2><button class="ic" data-ac="mes+" aria-label="Próximo mês"><i class="fas fa-chevron-right"></i></button></div>` + seletorGrupo()
    + `<div class="acoes">${sem.length + resto.length ? '<button class="bt" data-ac="zap-escala"><i class="fab fa-whatsapp"></i> Enviar escala</button>' : ""}${pode() ? '<button class="bt" data-ac="montar-mes"><i class="fas fa-calendar-plus"></i> Montar o mês</button>' : ""}</div>`
    + (atualMes ? `<h2 class="sub">Esta semana</h2>${sem.length ? bloco(sem) : '<p class="nota">Nenhum culto marcado para esta semana.</p>'}` : "")
    + [...semanas].map(([k, l]) => `<h2 class="sub">Semana de ${k.split(",").map(curta).join(" a ")}</h2>${bloco(l)}`).join("")
    + (antes.length ? `<h2 class="sub">Já aconteceram</h2>${bloco(antes)}` : "")
    + (!atualMes && !resto.length ? `<div class="vazio"><i class="fas fa-calendar"></i><h2>Nenhum culto neste mês</h2>${pode() ? "<p>Toque em Montar o mês para criar todos de uma vez.</p>" : ""}</div>` : "");
}

/* ---------- Escalar pessoas em um culto ---------- */
function menuEscala(id) {
  cultoEscala = id; const c = cultos[id], eq = equipeDe(c), g = grupos[c.grupo], mes = c.data.slice(0, 7), dentro = m => !g || deOutros || g.membros?.[m] || eq.some(x => x.m === m);
  const vezes = m => listaCultos().filter(x => x.data.startsWith(mes) && equipeDe(x).some(e => e.m === m)).length;
  const outro = m => listaCultos().find(x => x.id !== id && x.data === c.data && equipeDe(x).some(e => e.m === m));
  const pessoas = Object.entries(membros).filter(([m]) => dentro(m)).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt"));
  const fs = ["canta", ...new Set([...Object.keys(FUNCOES), ...pessoas.flatMap(([, m]) => Object.keys(m.toca || {})), ...eq.map(x => x.f)].filter(f => f !== "canta"))];
  const secao = f => { const l = pessoas.filter(([m, x]) => (f === "canta" ? x.canta : x.toca?.[f]) || eq.some(e => e.m === m && e.f === f)); if (!l.length) return "";
    return `<h3>${esc(f === "canta" ? "Quem canta" : nomeFuncao(f, l[0][0]))}</h3>` + l.map(([m, x]) => { const on = eq.some(e => e.m === m && e.f === f), o = outro(m), v = vezes(m); return op("esc-por", on ? "fa-circle-check" : "fa-circle", x.nome, on ? "sel" : "", `<small>${esc(o ? "já está em " + o.nome : v === 1 ? "1 vez no mês" : v ? v + " vezes no mês" : "")}</small>`).replace("<button", `<button data-membro="${esc(m)}" data-f="${esc(f)}" aria-pressed="${on}"`); }).join(""); };
  const ant = anterior(id), corpo = fs.map(secao).join("");
  menu(`<h2>${esc(c.nome)}</h2><p class="nota">${esc(quando(c))} às ${esc(c.hora)}${g ? ", " + esc(g.nome) : ""}. Toque nos nomes para escalar.</p>` + (ant && !eq.length ? op("esc-copiar", "fa-copy", "Copiar a escala de " + curta(ant.data)) : "")
    + (corpo || '<p class="nota">Nenhuma pessoa disponível. Adicione as pessoas e diga o que cada uma toca.</p>') + (g && !deOutros ? op("esc-outros", "fa-users", "Mostrar pessoas de outros grupos") : "") + op("nova-pessoa", "fa-user-plus", "Adicionar pessoa") + '<button class="bt cheio largo" data-ac="pronto">Pronto</button>');
}
const anterior = id => listaCultos().filter(x => x.id !== id && x.nome === cultos[id].nome && x.data < cultos[id].data && equipeDe(x).length).at(-1);
const mesmoLugar = f => { const t = $("#d-menu").scrollTop; f(); $("#d-menu").scrollTop = t; };

/* ---------- Criar os cultos do mês de uma vez ---------- */
const FIXOS_PADRAO = [{ dia: 0, nome: "Culto de Louvor e Adoração", hora: "19:30" }, { dia: 3, nome: "Culto da Família", hora: "19:30" }, { dia: 6, nome: "Culto de Jovens", hora: "19:30" }];
const linhaFixo = x => `<div class="fixo"><select class="fx-dia" aria-label="Dia da semana">${DIAS.map((d, i) => `<option value="${i}" ${i === +x.dia ? "selected" : ""}>${d}</option>`).join("")}</select><input class="fx-hora" type="time" value="${esc(x.hora)}" aria-label="Hora"><input class="fx-nome" value="${esc(x.nome)}" placeholder="Nome do culto" aria-label="Nome do culto" maxlength="80">${Object.keys(grupos).length ? `<select class="fx-grupo" aria-label="Grupo"><option value="">Sem grupo definido</option>${Object.entries(grupos).map(([k, g]) => `<option value="${esc(k)}" ${k === x.grupo ? "selected" : ""}>${esc(g.nome)}</option>`).join("")}</select>` : ""}<button type="button" class="ic" data-ac="fx-tirar" aria-label="Tirar este dia"><i class="fas fa-trash"></i></button></div>`;
const lerFixos = () => $$("#mes-linhas .fixo").map(l => ({ dia: +l.querySelector(".fx-dia").value, hora: l.querySelector(".fx-hora").value, nome: l.querySelector(".fx-nome").value.trim(), grupo: l.querySelector(".fx-grupo")?.value || "" }));
// Só cria de hoje em diante e pula o dia e a hora que já têm culto
function cultosDoMes(fx) {
  const l = [], d = new Date(mesEscala + "-01T12:00"), tem = new Set(listaCultos().map(c => c.data + c.hora));
  for (; iso(d).startsWith(mesEscala); d.setDate(d.getDate() + 1)) for (const f of fx) { const data = iso(d); if (f.dia === d.getDay() && data >= isoDia() && f.nome && f.hora && !tem.has(data + f.hora)) { tem.add(data + f.hora); l.push({ nome: f.nome, data, hora: f.hora, grupo: f.grupo, itens: [] }); } }
  return l;
}
const contarMes = () => { const n = cultosDoMes(lerFixos()).length; $("#mes-ok").disabled = !n; $("#mes-ok").textContent = n ? `Criar ${n === 1 ? "1 culto" : n + " cultos"}` : "Nenhum culto novo"; };
$("#mes-linhas").addEventListener("input", contarMes);
$("#form-mes").onsubmit = async e => {
  e.preventDefault(); const fx = lerFixos(), l = cultosDoMes(fx), b = $("#mes-ok"); if (!l.length) return;
  b.disabled = true;
  try { await Dados.guardarFixos(fx.filter(f => f.nome && f.hora)); for (const c of l) await Dados.novoCulto(c); $("#d-mes").close(); aviso(`${l.length === 1 ? "1 culto criado" : l.length + " cultos criados"} em ${nomeMes(mesEscala).toLowerCase()}.`); } catch (x) { b.disabled = false; falhou(x); }
};

const textoEscala = (t, l) => `*${t}*\n\n` + l.map(c => `*${c.nome}*\n${DIAS[dataDe(c).getDay()]}, ${curta(c.data)} às ${c.hora}\n` + (porFuncao(c).map(([f, p]) => `${rotuloFuncao(f, p)}: ${juntar(p.map(m => membros[m].nome))}`).join("\n") || "Escala a definir")).join("\n\n");
const ACOES_ESCALA = {
  "mes-": () => { mesEscala = somarMes(mesEscala, -1); desenharEscalas(); }, "mes+": () => { mesEscala = somarMes(mesEscala, 1); desenharEscalas(); },
  "escalar": (_, b) => { deOutros = false; menuEscala(b.dataset.culto); },
  "esc-por": async (_, b) => { const { membro: m, f } = b.dataset, id = cultoEscala, eq = equipeDe(cultos[id]), tem = eq.some(x => x.m === m && x.f === f); await Dados.mudarCulto(id, { equipe: tem ? eq.filter(x => x.m !== m || x.f !== f) : [...eq, { m, f }] }); mesmoLugar(() => menuEscala(id)); },
  "esc-outros": () => { deOutros = true; mesmoLugar(() => menuEscala(cultoEscala)); },
  "esc-copiar": async () => { const id = cultoEscala; await Dados.mudarCulto(id, { equipe: equipeDe(anterior(id)) }); menuEscala(id); },
  "zap-escala": () => menu("<h2>Enviar escala no WhatsApp</h2>" + (daSemana().length ? op("zap-semana", "fa-calendar-week", "Escala desta semana") : "") + op("zap-mes", "fa-calendar-days", "Escala de " + nomeMes(mesEscala).toLowerCase())),
  "zap-semana": () => mandarZap(textoEscala("Escala da semana", daSemana())),
  "zap-mes": () => mandarZap(textoEscala("Escala de " + nomeMes(mesEscala).toLowerCase(), listaCultos().filter(c => c.data.startsWith(mesEscala) && doGrupo(c)))),
  "montar-mes": () => {
    if (mesEscala < isoDia().slice(0, 7)) return aviso("Este mês já passou. Escolha o mês atual ou um próximo.");
    const l = Object.values(fixos); $("#mes-titulo").textContent = "Montar " + nomeMes(mesEscala).toLowerCase();
    $("#mes-linhas").innerHTML = '<p class="nota">Confira os dias da semana em que tem culto. Os que já existem não são repetidos.</p>' + (l.length ? l : FIXOS_PADRAO).map(linhaFixo).join("") + '<button type="button" class="bt" data-ac="fx-mais"><i class="fas fa-plus"></i> Outro dia</button>'; contarMes(); $("#d-mes").showModal();
  },
  "mes-fechar": () => $("#d-mes").close(), "fx-tirar": (_, b) => { b.closest(".fixo").remove(); contarMes(); },
  "fx-mais": (_, b) => { b.insertAdjacentHTML("beforebegin", linhaFixo({ dia: 5, nome: "", hora: "19:30" })); b.previousElementSibling.querySelector(".fx-nome").focus(); },
  "toca": async (_, b) => { const id = alvoMembro, k = b.dataset.k, t = { ...membros[id].toca }; if (t[k]) delete t[k]; else t[k] = b.textContent; await Dados.mudarMembro(id, { toca: t }); mesmoLugar(() => menuMembro(id)); },
  "toca-outro": async () => { const id = alvoMembro, n = await perguntar({ titulo: "Qual instrumento ou função?", sim: "Adicionar", campo: "" }), k = chave(n || ""); if (k && k !== "canta") await Dados.mudarMembro(id, { toca: { ...membros[id].toca, [k]: n.slice(0, 30) } }); menuMembro(id); }
};
