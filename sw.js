// Service worker: offline básico (cache dos arquivos do app) +
// atualização de código com aviso: a versão nova fica "waiting"
// (NÃO entra sozinha) até o app mandar SKIP_WAITING pelo toque no
// aviso "Nova versão disponível · atualizar".
var CACHE = "motorista-eletrico-v29";
var ARQUIVOS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data.js",
  "./config.js",
  "./manifest.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", function (e) {
  // Sem skipWaiting aqui de propósito: se já existe uma versão
  // controlando o app, esta fica esperando e o app mostra o aviso
  // de nova versão. Na primeira instalação não há espera: ativa
  // direto. A troca só acontece no toque do usuário (mensagem
  // SKIP_WAITING abaixo) — nunca sozinha no meio de um fechamento.
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); })
  );
});

self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (chaves) {
      return Promise.all(chaves.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-store" }).then(function (resposta) {
      var copia = resposta.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      return resposta;
    }).catch(function () {
      return caches.match(e.request);
    })
  );
});
