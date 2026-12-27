// Tudo que lê ou grava no Firebase e no Cloudinary fica aqui.
// As músicas e as pastas têm a mesma estrutura de sempre; cultos, membros e grupos são novos.
const Dados = (() => {
  const CLOUD_NAME = "duezqryny", UPLOAD_PRESET = "ml_default";
  firebase.initializeApp({
    apiKey: "AIzaSyDCgOKQuVYJrWkZpWcFi-aGnLMW1XkI3Nw",
    authDomain: "harmonia-louvor.firebaseapp.com",
    databaseURL: "https://harmonia-louvor-default-rtdb.firebaseio.com",
    projectId: "harmonia-louvor",
    storageBucket: "harmonia-louvor.firebasestorage.app",
    messagingSenderId: "779206372812",
    appId: "1:779206372812:web:006ee8e474bf2d8cf0c169"
  });
  // "acessos/<conta>" = { dono, admin } diz qual repertório a conta abre e se ela pode mudar. Sem isso, a conta é dona do próprio repertório.
  let dono = "", admin = false;
  const raiz = () => firebase.database().ref("usuarios/" + dono);
  const em = (pasta, id) => id ? raiz().child(pasta).child(id) : raiz().child(pasta);
  const criar = async (pasta, v) => { const r = em(pasta).push(); await r.set(v); return r.key; };
  const REP = "repertorio", CAT = "configuracoes/categorias", CUL = "cultos", MEM = "membros", GRU = "grupos", ENS = "ensaios", FIX = "configuracoes/fixos";
  return {
    iniciar(aoMudar, aoErro) {
      firebase.auth().onAuthStateChanged(async u => {
        if (!u) { const p = location.pathname.split("/").pop(); location.href = "login.html" + (p === "projecao.html" ? "?volta=" + encodeURIComponent(p + location.search) : ""); return; }
        let de = null; try { de = (await firebase.database().ref("acessos/" + u.uid).once("value")).val(); } catch {}
        dono = de?.dono || u.uid; admin = !de || de.admin === true;
        const d = { admin }, chegou = new Set();
        const ouvir = (nome, pasta, acerta = v => v) => em(pasta).on("value", s => { d[nome] = acerta(s.val() || {}); chegou.add(nome); if (chegou.size === 7) aoMudar({ ...d }); }, aoErro);
        ouvir("musicas", REP);
        ouvir("pastas", CAT, v => Object.keys(v).length || !admin ? v : { adoracao: { nome: "ADORAÇÃO", fixada: true }, celebracao: { nome: "CELEBRAÇÃO", fixada: true } });
        ouvir("cultos", CUL, v => { for (const k in v) { v[k].itens = Object.values(v[k].itens || []); v[k].equipe = Object.values(v[k].equipe || []); } return v; });
        ouvir("membros", MEM); ouvir("grupos", GRU); ouvir("ensaios", ENS); ouvir("fixos", FIX);
      });
    },
    conta: () => firebase.auth().currentUser?.email || "", convite: () => new URL("login.html", location.href).href,
    nova: h => criar(REP, h),
    atualizar: (id, h) => em(REP, id).update(h),
    varios: mapa => em(REP).update(mapa),               // { "id/campo": valor }
    apagar: id => em(REP, id).remove(),
    restaurar: (id, h) => em(REP, id).set(h),
    criarPasta: (nome, grupo) => em(CAT, "cat_" + Date.now()).set({ nome, grupo: grupo || "", fixada: true }),
    mudarPasta: (id, d) => em(CAT, id).update(d),
    apagarPasta: id => em(CAT, id).remove(),
    novoCulto: c => criar(CUL, c), mudarCulto: (id, d) => em(CUL, id).update(d), apagarCulto: id => em(CUL, id).remove(),
    novoMembro: m => criar(MEM, m), mudarMembro: (id, d) => em(MEM, id).update(d), tirarMembro: id => em(MEM, id).remove(),
    novoGrupo: g => criar(GRU, g), mudarGrupo: (id, d) => em(GRU, id).update(d), apagarGrupo: id => em(GRU, id).remove(),
    // ensaios/<pessoa ou grupo>/<hino> = { status, notas, marcas: { linha: tipo }, audios: { id: { url, nome, dur, data } } }
    mudarEnsaio: (p, h, d) => em(ENS, p).child(h).update(d), tirarEnsaio: (p, h) => em(ENS, p).child(h).remove(),
    guardarFixos: l => em(FIX).set(l),
    aoVivo: h => admin && raiz().child("aoVivo").set({ hino: h, timestamp: Date.now() }),
    async enviarAudio(arquivo) {
      const f = new FormData(); f.append("file", arquivo); f.append("upload_preset", UPLOAD_PRESET);
      const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`, { method: "POST", body: f });
      const d = await r.json();
      if (!r.ok || !d.secure_url) throw new Error("O áudio não foi enviado. " + (d.error?.message || ""));
      return d.secure_url;
    },
    sair: () => firebase.auth().signOut().then(() => { location.href = "login.html"; })
  };
})();
