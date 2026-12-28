// Configuração do app. Para conectar na planilha 2027 depois,
// publique um Apps Script Web App na planilha e cole a URL aqui.
window.APP_CONFIG = {
  // Endpoint da camada intermediária (Apps Script Web App).
  // Nenhum segredo aqui: a senha do app é pedida na primeira abertura
  // e, se ele quiser, fica salva só neste aparelho (localStorage).
  ENDPOINT: "https://script.google.com/macros/s/AKfycbw9JFlPS0ba6Lr6b0Dlf7EEuGfONOS4GuGnZkHYduVa7xRqGm5D8CmGGE_6NGLdZb-r/exec",
  // Planilha 2027 (referência; o app não acessa direto, só via ENDPOINT)
  SHEET_ID: "1YJVw79EmsVwxMd7qC7HMM1mBjuze3zYOhbRtLas0DgM",
  SHEET_NAME: "Gestão de lucro e custo UBER 2027"
};
