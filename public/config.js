/* ============================================================
   CONFIGURAÇÃO PÚBLICA (nada secreto aqui, vai para o navegador)
   Os segredos da Cakto ficam nas variáveis de ambiente da Vercel.
   ============================================================ */
window.CFG = {
  /* ID do Pixel da Meta (Gerenciador de Eventos > Fontes de dados). Vazio = pixel desligado. */
  META_PIXEL_ID: "379183981584871",

  /* ID do Pixel do Utmify (Utmify > Pixels). Vazio = desligado. */
  UTMIFY_PIXEL_ID: "6b2fdea3c2ed9b574feb9291",

  /* client_id da chave de API da Cakto usada SÓ para cartão no navegador.
     Crie uma chave com os escopos: leitura, escrita e tokenização de cartão.
     Este ID é público (não é o secret). Vazio = só Pix. */
  CAKTO_SDK_CLIENT_ID: "",

  /* Preço exibido e enviado ao pixel (precisa bater com a oferta da Cakto) */
PRICE: 5.00,
  CURRENCY: "BRL",
  PRODUCT_NAME: "Pack Tesouro do Serralheiro",

  /* Planos da página. Cada link é uma oferta da Cakto. */
  PLANS: {
    premium: { price: 12.90, name: "Plano Premium - Pack do Serralheiro", url: "https://pay.cakto.com.br/swyymsc", button: "QUERO O PLANO PREMIUM" },
    profissional: { price: 5.00, name: "Pack Tesouro do Serralheiro", url: "https://pay.cakto.com.br/8ye7r7u_1553708", button: "QUERO O KIT PROFISSIONAL" }
  },

  /* Imagens. O script scripts/baixar-imagens.mjs baixa tudo para public/assets
     e troca estes dois valores sozinho. */
  IMG_BASE: "https://tesourodoserralheirocheck.paginatto.com/api/public/sites/tesourodoserralheiro/images",
  IMG_EXT: ""
};
