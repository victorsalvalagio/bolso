// =========================================================
// SERVICE WORKER DO BOLSO
// Guarda os arquivos do app para ele abrir mesmo sem internet.
// Busca primeiro na rede (para pegar atualizações) e usa a cópia
// guardada quando estiver offline.
// =========================================================

const CACHE = "bolso-v2";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./css/style.css",
    "./js/app.js",
    "./manifest.json",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/favicon.png"
];

self.addEventListener("install", (evento) => {
    evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)));
    self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
    evento.waitUntil(
        caches.keys().then((nomes) =>
            Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (evento) => {
    const pedido = evento.request;

    if (pedido.method !== "GET" || new URL(pedido.url).origin !== self.location.origin) return;

    evento.respondWith(
        fetch(pedido)
            .then((resposta) => {
                const copia = resposta.clone();
                caches.open(CACHE).then((cache) => cache.put(pedido, copia));
                return resposta;
            })
            .catch(() => caches.match(pedido).then((r) => r || caches.match("./index.html")))
    );
});
