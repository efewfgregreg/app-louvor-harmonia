// Tudo que lê ou grava no Firebase e no Cloudinary fica aqui.
// A estrutura dos dados é a mesma da versão anterior.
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
  const raiz = () => firebase.database().ref("usuarios/" + firebase.auth().currentUser.uid);
  const rep = () => raiz().child("repertorio"), cat = () => raiz().child("configuracoes/categorias"), esc_ = () => raiz().child("escalas");
  return {
    iniciar(aoMusicas, aoPastas, aoErro) {
      firebase.auth().onAuthStateChanged(u => {
        if (!u) { location.href = "login.html"; return; }
        rep().on("value", s => aoMusicas(s.val() || {}), aoErro);
        cat().on("value", s => aoPastas(s.val() || { adoracao: { nome: "ADORAÇÃO", fixada: true }, celebracao: { nome: "CELEBRAÇÃO", fixada: true } }), aoErro);
      });
    },
    conta: () => firebase.auth().currentUser?.email || "",
    nova: h => rep().push(h),
    atualizar: (id, h) => rep().child(id).update(h),
    varios: mapa => rep().update(mapa),               // { "id/campo": valor }
    apagar: id => rep().child(id).remove(),
    restaurar: (id, h) => rep().child(id).set(h),
    criarPasta: nome => cat().child("cat_" + Date.now()).set({ nome, fixada: true }),
    mudarPasta: (id, d) => cat().child(id).update(d),
    apagarPasta: id => cat().child(id).remove(),
    cultos: async () => (await esc_().once("value")).val() || {},
    salvarCulto: c => esc_().push(c),
    apagarCulto: id => esc_().child(id).remove(),
    aoVivo: h => raiz().child("aoVivo").set({ hino: h, timestamp: Date.now() }),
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
