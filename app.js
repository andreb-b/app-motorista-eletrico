// Telas do app. Dados da planilha via DataLayer; o registro do dia fica
// no aparelho (localStorage) durante o turno e, ao confirmar o
// fechamento, é gravado no Respostas_App da planilha 2027. Se a
// gravação falhar, o registro continua aqui pra tentar de novo.
// Tela Hoje espelha o AppSheet: "Iniciar trabalho" abre o registro do dia;
// odômetro inicial NÃO é digitado (vem do último fechamento), só o final.
(function () {
  "use strict";

  // Arredonda meio pra cima como a planilha: 38.955 (float
  // 38.954999...) tem que virar R$ 38,96, não 38,95 do toFixed.
  function arredonda(v, casas) {
    var f = Math.pow(10, casas);
    return Math.round((Math.abs(v) + 1e-9) * f) / f * (v < 0 ? -1 : 1);
  }
  function reais(v) {
    var n = arredonda(v, 2);
    return (n < 0 ? "-R$ " : "R$ ") +
      Math.abs(n).toFixed(2).replace(".", ",")
        .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function num(v, casas) {
    return arredonda(v, casas).toFixed(casas).replace(".", ",");
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function hojeISO() { return new Date().toLocaleDateString("en-CA"); }
  // Data do registro: padrão hoje, aceita dia passado, nunca futuro.
  function dataRegistroValida(v) {
    return /^\d{4}-\d{2}-\d{2}$/.test(v || "") && v <= hojeISO() &&
      !isNaN(new Date(v + "T12:00:00").getTime());
  }
  function dataEscolhida() {
    var v = $("dia-data-registro").value;
    return dataRegistroValida(v) ? v : hojeISO();
  }
  function horaAgora() {
    var d = new Date();
    return String(d.getHours()).padStart(2, "0") + ":" +
      String(d.getMinutes()).padStart(2, "0") + ":" +
      String(d.getSeconds()).padStart(2, "0");
  }
  // Aceita HH:MM:SS (novo, com segundos) e HH:MM (registro antigo salvo).
  function isoDeHora(hora, dataISO) {
    if (!hora) return null;
    var partes = hora.split(":");
    if (partes.length === 2) hora = hora + ":00";
    return new Date(dataISO + "T" + hora).toISOString();
  }
  function horaDeISO(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return String(d.getHours()).padStart(2, "0") + ":" +
      String(d.getMinutes()).padStart(2, "0") + ":" +
      String(d.getSeconds()).padStart(2, "0");
  }
  function duracaoTexto(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(seg).padStart(2, "0");
  }
  function campoNumero(id) {
    var t = String($(id).value).trim();
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
    var v = parseFloat(t);
    return isFinite(v) ? v : null;
  }
  // Clima da tarde/noite: botões Sol/Nublado/Chuva/Temporal, um por
  // período (clicar de novo no mesmo desmarca). Sem escolha = null.
  function climaSelecionado(idGrupo) {
    var botao = document.querySelector("#" + idGrupo + " button.selecionado");
    return botao ? botao.dataset.clima : null;
  }
  function marcarClima(idGrupo, clima) {
    document.querySelectorAll("#" + idGrupo + " button").forEach(function (botao) {
      var selecionado = botao.dataset.clima === clima;
      botao.classList.toggle("selecionado", selecionado);
      botao.setAttribute("aria-pressed", selecionado ? "true" : "false");
    });
  }
  function travarClima(travado) {
    document.querySelectorAll(".botoes-clima button").forEach(function (botao) {
      botao.disabled = travado;
    });
  }

  var menuMais = $("menu-mais");
  var botaoMais = $("botao-mais");
  function fecharMenuMais() {
    if (menuMais) { menuMais.hidden = true; menuMais.classList.remove("aberto"); }
    if (botaoMais) botaoMais.setAttribute("aria-expanded", "false");
  }
  function alternarMenuMais() {
    if (!menuMais || !botaoMais) return;
    var abrir = !menuMais.classList.contains("aberto");
    menuMais.hidden = !abrir;
    menuMais.classList.toggle("aberto", abrir);
    botaoMais.setAttribute("aria-expanded", abrir ? "true" : "false");
  }
  function abrirTela(nome, botaoAtivo) {
    document.querySelectorAll(".abas button").forEach(function (b) { b.classList.remove("ativa"); });
    document.querySelectorAll(".tela").forEach(function (t) { t.classList.remove("ativa"); });
    if (botaoAtivo) botaoAtivo.classList.add("ativa");
    $("tela-" + nome).classList.add("ativa");
    fecharMenuMais();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll(".abas button[data-tela]").forEach(function (botao) {
    botao.addEventListener("click", function () { abrirTela(botao.dataset.tela, botao); });
  });
  if (botaoMais && menuMais) {
    botaoMais.addEventListener("click", function (e) {
      e.stopPropagation();
      alternarMenuMais();
    });
    menuMais.querySelectorAll("button[data-tela]").forEach(function (botao) {
      botao.addEventListener("click", function () { abrirTela(botao.dataset.tela, botaoMais); });
    });
    document.addEventListener("click", function (e) {
      if (menuMais.classList.contains("aberto") && !menuMais.contains(e.target)) fecharMenuMais();
    });
  }

  var botaoSairSenha = $("botao-sair-senha");
  if (botaoSairSenha) botaoSairSenha.addEventListener("click", function () {
    fecharMenuMais();
    window.DataLayer.sair().then(function () { location.reload(); });
  });

  // ---------- Estado local do registro do dia ----------
  var CHAVE_DIA = "registroDiaAtual";
  var CHAVE_HISTORICO = "diasFechados";
  var CHAVE_BASE = "ultimoFechamentoLocal";
  var timer = null;
  var dadosPlanilha = null; // metas, eventos, último fechamento da planilha

  function lerJSON(chave, padrao) {
    try {
      var v = JSON.parse(localStorage.getItem(chave));
      return v == null ? padrao : v;
    } catch (e) { return padrao; }
  }
  function lerDia() { return lerJSON(CHAVE_DIA, null); }
  function salvarDia(reg) {
    if (reg) localStorage.setItem(CHAVE_DIA, JSON.stringify(reg));
    else localStorage.removeItem(CHAVE_DIA);
  }
  function lerHistorico() { return lerJSON(CHAVE_HISTORICO, []); }
  function lerBaseLocal() { return lerJSON(CHAVE_BASE, null); }

  // Migração da versão anterior (turno aberto com odômetro inicial digitado):
  // vira registro do dia com Turno 1 aberto; o odômetro/bateria iniciais
  // daquele turno viram a base, para o cálculo do dia não se perder.
  (function migrarVersaoAntiga() {
    var antigo = lerJSON("turnoAberto", null);
    if (antigo && !lerDia()) {
      salvarDia({
        data: hojeISO(),
        turno1Inicio: antigo.inicio, turno1Fim: null,
        turno2Inicio: null, turno2Fim: null,
        fechamentoAberto: false,
        odoFinal: null, bateriaFinal: null,
        ganhosUber: null, ganhos99: null, bonusMissao: 0,
        climaTarde: null, climaNoite: null,
        corridas: null, precoEnergia: null,
        tempoOnlineTexto: null, tempoOnlineHoras: null, tempoOnlineManual: false,
        carregouHoje: false, qtdRecargas: 1,
        precoKwh1: null, qtdKwh1: null, precoKwh2: null, qtdKwh2: null
      });
      if (!lerBaseLocal() && antigo.odoInicial) {
        localStorage.setItem(CHAVE_BASE, JSON.stringify({
          data: null, odoFinal: antigo.odoInicial,
          bateriaFinal: typeof antigo.bateriaInicial === "number" ? antigo.bateriaInicial : null,
          precoEnergia: null
        }));
      }
    }
    localStorage.removeItem("turnoAberto");
    var histAntigo = lerJSON("turnosFechados", null);
    if (histAntigo && histAntigo.length && !lerBaseLocal()) {
      var ultimo = histAntigo[histAntigo.length - 1];
      if (ultimo && ultimo.odoFinal) {
        localStorage.setItem(CHAVE_BASE, JSON.stringify({
          data: (ultimo.fim || "").slice(0, 10) || null,
          odoFinal: ultimo.odoFinal,
          bateriaFinal: typeof ultimo.bateriaFinal === "number" ? ultimo.bateriaFinal : null,
          precoEnergia: null
        }));
      }
    }
  })();

  // Base do dia = último fechamento. Vale o mais recente entre o
  // aparelho e a planilha (ultimoFechamento/abertura do doGet); o outro
  // completa campo que faltar (odômetro, bateria, preço replicado).
  // Fechamento local antigo (teste de dezembro) não vence a abertura
  // de 2027 nem um fechamento já gravado na planilha.
  function baseDoDia() {
    var local = lerBaseLocal() || {};
    var planilha = (dadosPlanilha && dadosPlanilha.ultimoFechamentoPlanilha) || {};
    var planilhaMaisRecente = !!planilha.odoFinal &&
      (!local.odoFinal || !local.data ||
        (planilha.data && planilha.data >= local.data));
    var principal = planilhaMaisRecente ? planilha : local;
    var reserva = planilhaMaisRecente ? local : planilha;
    return {
      data: principal.data || reserva.data || null,
      fonte: principal.fonte || null,
      odoFinal: principal.odoFinal || reserva.odoFinal || null,
      bateriaFinal: typeof principal.bateriaFinal === "number"
        ? principal.bateriaFinal
        : (typeof reserva.bateriaFinal === "number" ? reserva.bateriaFinal : null),
      precoEnergia: principal.precoEnergia || reserva.precoEnergia || null
    };
  }

  function registroDaTela() {
    var reg = lerDia();
    if (!reg) return null;
    // Data editável: vale a do campo (hoje ou passado); os horários
    // dos turnos são remontados nessa data logo abaixo.
    var dataCampo = $("dia-data-registro").value;
    if (dataRegistroValida(dataCampo)) reg.data = dataCampo;
    reg.turno1Inicio = isoDeHora($("t1-inicio").value, reg.data);
    reg.turno1Fim = isoDeHora($("t1-fim").value, reg.data);
    reg.turno2Inicio = isoDeHora($("t2-inicio").value, reg.data);
    reg.turno2Fim = isoDeHora($("t2-fim").value, reg.data);
    reg.odoFinal = campoNumero("dia-odo-final");
    reg.bateriaFinal = campoNumero("dia-bateria-final");
    reg.ganhosUber = campoNumero("dia-ganhos-uber");
    reg.ganhos99 = campoNumero("dia-ganhos-99");
    var bonusMissao = campoNumero("dia-bonus-missao");
    reg.bonusMissao = bonusMissao === null ? 0 : bonusMissao;
    reg.climaTarde = climaSelecionado("clima-tarde");
    reg.climaNoite = climaSelecionado("clima-noite");
    reg.corridas = campoNumero("dia-corridas");
    var precoEnergiaAnterior = reg.precoEnergia;
    reg.tempoOnlineTexto = $("dia-tempo-online").value.trim();
    reg.tempoOnlineHoras = window.TempoOnline.parse(reg.tempoOnlineTexto);
    reg.carregouHoje = $("dia-carregou-hoje").value === "sim";
    reg.qtdRecargas = $("dia-qtd-recargas").value === "2" ? 2 : 1;
    reg.precoKwh1 = campoNumero("dia-preco-kwh-1");
    reg.qtdKwh1 = campoNumero("dia-qtd-kwh-1");
    reg.precoKwh2 = campoNumero("dia-preco-kwh-2");
    reg.qtdKwh2 = campoNumero("dia-qtd-kwh-2");
    delete reg.qtdKwh; // campo antigo de recarga única
    if (reg.naoTrabalhou) {
      // Fechamento simplificado: só odômetro/bateria finais; ganhos,
      // corridas, tempo e turnos zerados, sem inventar despesa.
      reg.turno1Inicio = reg.turno1Fim = null;
      reg.turno2Inicio = reg.turno2Fim = null;
      reg.ganhosUber = 0; reg.ganhos99 = 0; reg.bonusMissao = 0;
      reg.corridas = 0; reg.climaTarde = null; reg.climaNoite = null;
      reg.tempoOnlineTexto = null; reg.tempoOnlineHoras = null;
      reg.carregouHoje = false; reg.qtdRecargas = 0;
      reg.precoKwh1 = reg.qtdKwh1 = reg.precoKwh2 = reg.qtdKwh2 = null;
    }
    // Sem campo geral de preço (igual ao AppSheet): carregou hoje =
    // preço da 1ª recarga; não carregou = nenhum campo de preço na
    // tela e o cálculo/POST usam escondido o último preço
    // registrado (base da planilha/abertura), replicado no diário.
    if (reg.carregouHoje && reg.precoKwh1) {
      reg.precoEnergia = reg.precoKwh1;
    } else if (!reg.carregouHoje) {
      reg.precoEnergia = baseDoDia().precoEnergia ||
        precoEnergiaAnterior || null;
    } else {
      reg.precoEnergia = precoEnergiaAnterior ||
        baseDoDia().precoEnergia || null;
    }
    return reg;
  }

  // Tempo online vem pré-preenchido com a duração dos turnos. Se ele
  // corrigir na mão (tempoOnlineManual), o valor dele fica e não é
  // sobrescrito quando os horários dos turnos mudam.
  function sincronizarTempoOnline(reg) {
    if (!reg || reg.naoTrabalhou || reg.tempoOnlineManual) return;
    if (document.activeElement === $("dia-tempo-online")) return;
    var texto = window.TempoOnline.formatar(
      window.CalculoDia.duracaoTurnosMs(reg));
    $("dia-tempo-online").value = texto;
    reg.tempoOnlineTexto = texto;
    reg.tempoOnlineHoras = window.TempoOnline.parse(texto);
  }

  // Igual ao AppSheet: "Carregou hoje? Sim" abre quantas recargas
  // (1 ou 2); cada recarga tem preço do kWh e quantidade de kWh.
  // A 2ª só aparece com 2 recargas. Não há campo geral de preço:
  // preço só nos campos de cada recarga; com "Não" nenhum campo de
  // preço fica visível.
  function atualizarCamposRecargas(fechamentoAberto) {
    var sim = $("dia-carregou-hoje").value === "sim";
    var duas = $("dia-qtd-recargas").value === "2";
    var aberto = typeof fechamentoAberto === "boolean"
      ? fechamentoAberto : !$("bloco-fechamento").hidden;
    $("bloco-recargas").hidden = !sim;
    $("bloco-recargas").style.display = sim ? "" : "none";
    $("bloco-recarga-2").hidden = !(sim && duas);
    $("bloco-recarga-2").style.display = sim && duas ? "" : "none";
    $("dia-qtd-recargas").disabled = !sim || !aberto;
    $("dia-preco-kwh-1").disabled = !sim || !aberto;
    $("dia-qtd-kwh-1").disabled = !sim || !aberto;
    $("dia-preco-kwh-2").disabled = !sim || !duas || !aberto;
    $("dia-qtd-kwh-2").disabled = !sim || !duas || !aberto;
  }

  function preencherTela(reg) {
    $("dia-data-registro").max = hojeISO();
    $("dia-data-registro").value = reg.data || hojeISO();
    $("t1-inicio").value = horaDeISO(reg.turno1Inicio);
    $("t1-fim").value = horaDeISO(reg.turno1Fim);
    $("t2-inicio").value = horaDeISO(reg.turno2Inicio);
    $("t2-fim").value = horaDeISO(reg.turno2Fim);
    $("dia-odo-final").value = reg.odoFinal == null ? "" : reg.odoFinal;
    $("dia-bateria-final").value = reg.bateriaFinal == null ? "" : reg.bateriaFinal;
    $("dia-ganhos-uber").value = reg.ganhosUber == null ? "" : reg.ganhosUber;
    $("dia-ganhos-99").value = reg.ganhos99 == null ? "" : reg.ganhos99;
    $("dia-bonus-missao").value = reg.bonusMissao == null ? 0 : reg.bonusMissao;
    marcarClima("clima-tarde", reg.climaTarde || null);
    marcarClima("clima-noite", reg.climaNoite || null);
    $("dia-corridas").value = reg.corridas == null ? "" : reg.corridas;
    $("dia-tempo-online").value = reg.tempoOnlineTexto || "";
    sincronizarTempoOnline(reg);
    $("dia-carregou-hoje").value = reg.carregouHoje ? "sim" : "nao";
    $("dia-qtd-recargas").value = reg.qtdRecargas === 2 ? "2" : "1";
    $("dia-preco-kwh-1").value = reg.precoKwh1 == null ? "" : reg.precoKwh1;
    // Registro salvo na versão de recarga única: qtdKwh vira a 1ª.
    var qtd1 = reg.qtdKwh1 == null ? reg.qtdKwh : reg.qtdKwh1;
    $("dia-qtd-kwh-1").value = qtd1 == null ? "" : qtd1;
    $("dia-preco-kwh-2").value = reg.precoKwh2 == null ? "" : reg.precoKwh2;
    $("dia-qtd-kwh-2").value = reg.qtdKwh2 == null ? "" : reg.qtdKwh2;
    atualizarCamposRecargas();
  }

  function textoCalculado(c) {
    var linhas = [];
    if (c.naoTrabalhou) {
      linhas.push("<p><strong>Não trabalhou neste dia</strong> — registro " +
        "só de odômetro e bateria finais, pra manter a continuidade " +
        "na planilha. Ganhos, corridas e tempo zerados.</p>");
      if (c.km !== null) {
        linhas.push("<p>Km rodados no dia: " + num(c.km, 0) + " km (odômetro " +
          inteiroFmt(c.odoInicial) + " → " + inteiroFmt(c.odoFinal) + ")</p>");
      }
      if (c.custoTotalEnergia !== null) {
        linhas.push("<p class=\"despesa\">Custo total de energia: " +
          reais(c.custoTotalEnergia) +
          (c.custoPorKm !== null ? " · Custo por km: " + reais(c.custoPorKm) + "/km" : "") + "</p>");
      }
      if (c.precoEnergia) {
        linhas.push("<p class=\"detalhe\">Preço usado no cálculo: " +
          reais(c.precoEnergia) + "/kWh (último registrado)</p>");
      }
      return linhas.join("");
    }
    linhas.push("<p><strong>Bruto total: " + reais(c.brutoTotal) + "</strong> (Uber " +
      reais(c.brutoUber) + " + 99 " + reais(c.bruto99) +
      (c.bonusMissao > 0 ? " + bônus de missão " + reais(c.bonusMissao) : "") +
      ") · " + inteiroFmt(c.corridas) + " corridas</p>");
    if (c.climaTarde || c.climaNoite) {
      linhas.push("<p>Clima: tarde " + esc(c.climaTarde || "—") +
        " · noite " + esc(c.climaNoite || "—") + "</p>");
    }
    // Tempo online (base do R$/hora) e duração dos turnos são números
    // diferentes e aparecem separados. Resumo antigo, sem tempo
    // online gravado, cai na duração dos turnos.
    var msOnline = typeof c.msOnline === "number" ? c.msOnline : c.msTrabalhado;
    linhas.push("<p>Tempo online (app da Uber): " + duracaoTexto(msOnline) +
      (c.rHora !== null ? " · " + reais(c.rHora) + "/hora" : "") + "</p>");
    linhas.push("<p class=\"detalhe\">Duração dos turnos: " +
      duracaoTexto(c.msTrabalhado) + "</p>");
    if (c.carregouHoje) {
      var detalheRecargas = (c.recargas || []).map(function (r, i) {
        return (i + 1) + "ª: " + (r.qtdKwh ? num(r.qtdKwh, 2) + " kWh" : "? kWh") +
          (r.precoKwh ? " a " + reais(r.precoKwh) + "/kWh" : "");
      }).join(" · ");
      linhas.push("<p>Carregou hoje: Sim · " +
        (c.qtdRecargas === 2 ? "2 recargas" : "1 recarga") +
        (c.qtdKwh ? " · " + num(c.qtdKwh, 2) + " kWh no total" : "") +
        (detalheRecargas ? "<br><span class=\"detalhe\">" +
          detalheRecargas + "</span>" : "") + "</p>");
    }
    if (c.km !== null) {
      linhas.push("<p>Km do dia: " + num(c.km, 0) + " km (odômetro " + c.odoInicial +
        " → " + c.odoFinal + ")" + (c.rKm !== null ? " · " + reais(c.rKm) + "/km bruto" : "") + "</p>");
    } else if (c.odoInicial === null) {
      linhas.push("<p class=\"detalhe\">Km do dia aparece depois do estado de abertura " +
        "(odômetro do último fechamento). Sem ele não invento número.</p>");
    } else {
      linhas.push("<p class=\"detalhe\">Km do dia: informe o odômetro final " +
        "(último fechamento: " + inteiroFmt(c.odoInicial) + " km).</p>");
    }
    if (c.desempenhoKmKwh !== null) {
      linhas.push("<p>Desempenho do carro: <strong>" + num(c.desempenhoKmKwh, 2) +
        " km/kWh</strong> (" + num(c.kwh, 2) + " kWh consumidos, bateria " +
        num(c.batInicial, 1) + "% → " + num(c.batFinal, 1) + "%)</p>");
    } else if (c.carregouNoDia) {
      linhas.push("<p class=\"detalhe\">Desempenho: carregou no meio do dia, então a " +
        "variação da bateria não mede o consumo — não invento esse número.</p>");
    } else if (c.batInicial === null) {
      linhas.push("<p class=\"detalhe\">Desempenho do carro aparece a partir do próximo " +
        "fechamento, quando houver bateria do fechamento anterior.</p>");
    }
    if (c.custoTotalEnergia !== null) {
      linhas.push("<p class=\"despesa\">Custo total de energia: " + reais(c.custoTotalEnergia) +
        (c.custoPorKm !== null ? " · Custo por km: " + reais(c.custoPorKm) + "/km" : "") + "</p>");
    }
    // Sem recarga não há campo de preço na tela; a nota discreta diz
    // qual preço escondido (último registrado) entrou no cálculo.
    if (!c.carregouHoje && c.precoEnergia) {
      linhas.push("<p class=\"detalhe\">Preço usado no cálculo: " +
        reais(c.precoEnergia) + "/kWh (último registrado)</p>");
    }
    return linhas.join("");
  }

  function atualizarCalculado() {
    var reg = registroDaTela();
    if (!reg) return;
    sincronizarTempoOnline(reg);
    salvarDia(reg);
    atualizarEtapas(reg);
    var cap = dadosPlanilha ? dadosPlanilha.metas.capacidadeBateria : 44.9;
    var c = window.CalculoDia.calcular(reg, baseDoDia(), cap);
    $("dia-calculado").innerHTML = textoCalculado(c);
    atualizarProgressoMeta(c.brutoTotal);
    atualizarTempoMeta(c);
  }

  function atualizarProgressoMeta(brutoLocal) {
    if (!dadosPlanilha) return;
    var meta = dadosPlanilha.metas.metaDiaria;
    var brutoPlanilha = dadosPlanilha.hoje ? dadosPlanilha.hoje.bruto : 0;
    var bruto = Math.max(brutoLocal || 0, brutoPlanilha);
    var pct = meta > 0 ? (bruto / meta) * 100 : 0;
    $("hoje-meta").textContent = reais(meta);
     $("hoje-barra").style.width = Math.min(100, pct) + "%";
    $("hoje-pct").textContent = num(pct, 1) + "% da meta";
    if (bruto > 0) {
      $("hoje-progresso").textContent = reais(bruto) + " de " + reais(meta) +
        " (" + num(pct, 1) + "%)" +
        (bruto < meta ? " · faltam " + reais(meta - bruto) : " · meta batida 🎉");
    } else {
      $("hoje-progresso").textContent = "Nada registrado ainda hoje. Meta diária de janeiro: " +
        reais(meta) + ".";
    }
  }

  // Cartão "Tempo da meta": horas trabalhadas hoje (cronômetro dos
  // turnos; tempo online corrigido à mão no fechamento manda) rumo à
  // meta de horas/dia da planilha (Meta_horas_diarias, senão 10h).
  // Bateria/odômetro do último fechamento seguem só internos, como
  // base de cálculo — Andrébp não quer vê-los na tela.
  function formatarHorasMeta(ms) {
    var minutos = Math.max(0, Math.floor(ms / 60000));
    return Math.floor(minutos / 60) + "h" +
      String(minutos % 60).padStart(2, "0");
  }
  function atualizarTempoMeta(c) {
    var metaHoras = dadosPlanilha && dadosPlanilha.metas.metaHorasDia > 0
      ? dadosPlanilha.metas.metaHorasDia : 10;
    var ms = 0;
    var regPrevisao = null;
    if (c) {
      var reg = lerDia();
      regPrevisao = reg;
      ms = reg && reg.tempoOnlineManual && c.msOnline !== null
        ? c.msOnline : c.msTrabalhado;
    } else {
      var regAtual = lerDia();
      if (regAtual) {
        var cap = dadosPlanilha ? dadosPlanilha.metas.capacidadeBateria : 44.9;
        return atualizarTempoMeta(
          window.CalculoDia.calcular(regAtual, baseDoDia(), cap));
      }
      var hist = lerHistorico();
      var ultimo = hist.length ? hist[hist.length - 1] : null;
      if (ultimo && ultimo.data === hojeISO() && ultimo.calculado) {
        ms = ultimo.calculado.msOnline !== null &&
          ultimo.registro && ultimo.registro.tempoOnlineManual
          ? ultimo.calculado.msOnline : ultimo.calculado.msTrabalhado;
      }
    }
    var metaMs = metaHoras * 3600000;
    var pct = metaMs > 0 ? Math.min(100, (ms / metaMs) * 100) : 0;
    var metaTexto = formatarHorasMeta(metaMs);
    $("hoje-tempo").textContent = formatarHorasMeta(ms);
    $("hoje-tempo-pct").textContent = num(pct, 1) + "% da meta";
    $("hoje-tempo-barra").style.width = pct + "%";
    $("hoje-tempo-detalhe").textContent = ms >= metaMs
      ? "Meta de " + metaTexto + " batida 🎉 · " +
        formatarHorasMeta(ms) + " trabalhadas hoje"
      : formatarHorasMeta(ms) + " de " + metaTexto +
        " · faltam " + formatarHorasMeta(metaMs - ms);
    // Previsão de término = agora + tempo que falta pra meta. Com o
    // turno aberto ela fica fixa (o que falta diminui junto com o
    // relógio); entre turnos, a pausa empurra o término minuto a
    // minuto — por isso "se voltar agora". O tick de 1s recalcula.
    var previsao = $("hoje-tempo-previsao");
    var etapaPrevisao = regPrevisao && window.EtapasDia
      ? window.EtapasDia.etapa(regPrevisao) : null;
    var turnoAberto = etapaPrevisao === "turno1-aberto" ||
      etapaPrevisao === "turno2-aberto";
    var entreTurnos = etapaPrevisao === "opcoes" &&
      !regPrevisao.turno2Inicio;
    if (ms < metaMs && (turnoAberto || entreTurnos)) {
      var agora = new Date();
      var termina = new Date(agora.getTime() + (metaMs - ms));
      var horaTermino = String(termina.getHours()).padStart(2, "0") +
        ":" + String(termina.getMinutes()).padStart(2, "0");
      if (termina.getDate() !== agora.getDate() ||
          termina.getMonth() !== agora.getMonth()) {
        horaTermino += " (amanhã)";
      }
      previsao.textContent = "🏁 " + (turnoAberto
        ? "Termina às " : "Se voltar agora, termina às ") + horaTermino;
      previsao.hidden = false;
    } else {
      previsao.textContent = "";
      previsao.hidden = true;
    }
  }

  function mostrarResumoDia(dia) {
    if (!dia) { $("resumo-ultimo-dia").hidden = true; return; }
    $("resumo-ultimo-dia").hidden = false;
    $("resumo-ultimo-texto").innerHTML =
      "<p class=\"detalhe\">" + esc(dia.data.split("-").reverse().join("/")) + "</p>" +
      (dia.linhaGravada
        ? "<p>✅ Gravado na planilha 2027 (Respostas_App, linha " +
          esc(dia.linhaGravada) + ").</p>"
        : "") +
      textoCalculado(dia.calculado);
  }


  // Performance lê da PLANILHA (DIÁRIO via API), mesma fonte no
  // celular e no PC — antes era só o histórico local do aparelho que
  // fechou, e no PC vinha zerada. O histórico local entra por cima
  // no mesmo dia (tem clima, horários dos turnos e detalhe das
  // recargas, que o diário não tem) e cobre dia que a API ainda não
  // entregou. Navegação ◀ ▶ + deslize, padrão dia mais recente.
  var performanceDataSelecionada = null;
  function diaPlanilhaPerformance(d) {
    return {
      data: d.data, fonte: "planilha",
      registro: {
        turno1Inicio: d.turno1Inicio || null,
        turno1Fim: d.turno1Fim || null,
        turno2Inicio: d.turno2Inicio || null,
        turno2Fim: d.turno2Fim || null
      },
      calculado: {
        brutoTotal: d.bruto, brutoUber: d.brutoUber, bruto99: d.bruto99,
        bonusMissao: d.bonusMissao || 0,
        rHora: d.rHora, msOnline: d.msTrabalhado,
        msTrabalhado: d.msTrabalhado,
        km: d.km, odoInicial: d.odoFinal !== null && d.km !== null
          ? d.odoFinal - d.km : null, odoFinal: d.odoFinal,
        rKm: d.rKm, corridas: d.corridas, rCorrida: d.ticketMedio,
        custoRodado: d.custoEnergia, custoPorKm: d.custoPorKm,
        custoAbastecido: d.valorAbastecido,
        carregouHoje: d.abasteceu === true ||
          (d.kwhAbastecido || 0) > 0,
        qtdKwh: d.kwhAbastecido, qtdRecargas: d.qtdRecargas || null,
        recargas: Array.isArray(d.recargas) ? d.recargas : [],
        lucroLimpoPlanilha: d.lucroLimpo,
        custoFixoDiaPlanilha: d.custoFixoDia,
        metaDiariaDia: d.metaDiariaDia,
        avaliacao: d.avaliacao,
        batInicial: d.bateriaInicial != null ? d.bateriaInicial : null,
        batFinal: d.bateriaFinal,
        batGastaPct: d.bateriaGastaPct,
        kwhGastos: d.kwhRodados, desempenhoKmKwh: d.mediaKmKwh,
        climaTarde: d.climaTarde || null, climaNoite: d.climaNoite || null,
        lucroParcial: null
      }
    };
  }
  // Merge do fechamento do Respostas_App (API `fechamentos`, já
  // normalizado em data.js) por data: clima, horários dos turnos e
  // recargas entram onde faltam — nunca sobrescrevem o registro
  // deste aparelho. Sem o campo na API, não faz nada.
  function aplicarFechamentoPerformance(dia, fechamento) {
    if (!dia || !fechamento) return;
    dia.registro = dia.registro || {};
    dia.calculado = dia.calculado || {};
    var reg = dia.registro, c = dia.calculado;
    if (!reg.turno1Inicio) reg.turno1Inicio = fechamento.turno1Inicio || null;
    if (!reg.turno1Fim) reg.turno1Fim = fechamento.turno1Fim || null;
    if (!reg.turno2Inicio) reg.turno2Inicio = fechamento.turno2Inicio || null;
    if (!reg.turno2Fim) reg.turno2Fim = fechamento.turno2Fim || null;
    if (!c.climaTarde) c.climaTarde = fechamento.climaTarde || null;
    if (!c.climaNoite) c.climaNoite = fechamento.climaNoite || null;
    if (c.qtdRecargas == null && fechamento.qtdRecargas != null) {
      c.qtdRecargas = fechamento.qtdRecargas;
    }
    if ((!Array.isArray(c.recargas) || !c.recargas.length) &&
        Array.isArray(fechamento.recargas) && fechamento.recargas.length) {
      c.recargas = fechamento.recargas;
    }
    if (Array.isArray(c.recargas) && c.recargas.length) {
      var qtdKwh = c.recargas.reduce(function (soma, recarga) {
        return soma + (recarga.qtdKwh || 0);
      }, 0);
      var valor = c.recargas.reduce(function (soma, recarga) {
        return soma + (recarga.precoKwh && recarga.qtdKwh
          ? recarga.precoKwh * recarga.qtdKwh : 0);
      }, 0);
      if (c.qtdKwh == null && qtdKwh > 0) c.qtdKwh = qtdKwh;
      if (c.custoAbastecido == null && valor > 0) c.custoAbastecido = valor;
      if (qtdKwh > 0) c.carregouHoje = true;
    }
    dia.temFechamentoPlanilha = true;
    if (dia.fonte === "aparelho") dia.fonte = "planilha+aparelho";
  }
  function diasPerformance() {
    var porData = {};
    var daPlanilha = dadosPlanilha && dadosPlanilha.janeiro
      ? dadosPlanilha.janeiro.performanceDias : null;
    (daPlanilha || []).forEach(function (d) {
      porData[d.data] = diaPlanilhaPerformance(d);
    });
    lerHistorico().forEach(function (dia) {
      if (!dia || !dia.data || !dia.calculado) return;
      var daPlanilhaDia = porData[dia.data];
      if (daPlanilhaDia) {
        ["lucroLimpoPlanilha", "metaDiariaDia", "avaliacao",
         "custoFixoDiaPlanilha"].forEach(function (campo) {
          if (dia.calculado[campo] == null) {
            dia.calculado[campo] = daPlanilhaDia.calculado[campo];
          }
        });
      }
      dia.fonte = daPlanilhaDia ? "planilha+aparelho" : "aparelho";
      porData[dia.data] = dia;
    });
    var fechamentos = dadosPlanilha && Array.isArray(dadosPlanilha.fechamentos)
      ? dadosPlanilha.fechamentos : [];
    fechamentos.forEach(function (fechamento) {
      if (fechamento && porData[fechamento.data]) {
        aplicarFechamentoPerformance(porData[fechamento.data], fechamento);
      }
    });
    var dias = Object.keys(porData).sort().map(function (k) {
      return porData[k];
    });
    // Bateria inicial que faltar: final do dia fechado anterior; no
    // primeiro dia, a abertura da planilha (ex.: 37% em 01/01).
    dias.forEach(function (dia, indice) {
      var c = dia.calculado || {};
      if (c.batInicial != null) return;
      if (indice > 0 && dias[indice - 1].calculado &&
          dias[indice - 1].calculado.batFinal != null) {
        c.batInicial = dias[indice - 1].calculado.batFinal;
      } else if (indice === 0 && dadosPlanilha && dadosPlanilha.abertura &&
          dadosPlanilha.abertura.bateriaFinal != null &&
          dadosPlanilha.abertura.data) {
        var diaSeguinteAbertura = new Date(
          dadosPlanilha.abertura.data + "T12:00:00Z");
        diaSeguinteAbertura.setUTCDate(diaSeguinteAbertura.getUTCDate() + 1);
        if (dia.data === diaSeguinteAbertura.toISOString().slice(0, 10)) {
          c.batInicial = dadosPlanilha.abertura.bateriaFinal;
        }
      }
    });
    return dias;
  }
  function renderPerformanceNavegacao() {
    var dias = diasPerformance();
    var nav = $("performance-nav");
    if (!dias.length) {
      if (nav) nav.hidden = true;
      $("performance-conteudo").innerHTML =
        '<p class="detalhe">Nenhum dia fechado ainda na planilha 2027. ' +
        "Ao confirmar o fechamento, a performance do dia aparece aqui — " +
        "no celular e no computador, da mesma fonte.</p>";
      return;
    }
    var indice = dias.length - 1;
    for (var i = 0; i < dias.length; i++) {
      if (dias[i].data === performanceDataSelecionada) indice = i;
    }
    performanceDataSelecionada = dias[indice].data;
    if (nav) {
      nav.hidden = false;
      var dataFmt = dias[indice].data.split("-").reverse().join("/");
      var semana = new Date(dias[indice].data + "T12:00:00")
        .toLocaleDateString("pt-BR", { weekday: "long" });
      $("performance-nav-data").textContent =
        dataFmt + " · " + semana;
      $("performance-nav-posicao").textContent =
        "dia " + (indice + 1) + " de " + dias.length +
        (indice === dias.length - 1 ? " · mais recente" : "");
      $("performance-anterior").disabled = indice === 0;
      $("performance-proximo").disabled = indice === dias.length - 1;
    }
    renderPerformance(dias[indice]);
  }
  function navegarPerformance(delta) {
    var dias = diasPerformance();
    if (!dias.length) return;
    var indice = dias.length - 1;
    for (var i = 0; i < dias.length; i++) {
      if (dias[i].data === performanceDataSelecionada) indice = i;
    }
    indice = Math.max(0, Math.min(dias.length - 1, indice + delta));
    performanceDataSelecionada = dias[indice].data;
    renderPerformanceNavegacao();
  }
  (function ligarNavegacaoPerformance() {
    var anterior = $("performance-anterior");
    var proximo = $("performance-proximo");
    var tela = $("tela-performance");
    if (anterior) anterior.addEventListener("click", function () {
      navegarPerformance(-1);
    });
    if (proximo) proximo.addEventListener("click", function () {
      navegarPerformance(1);
    });
    if (!tela) return;
    var toqueX = null, toqueY = null;
    tela.addEventListener("touchstart", function (e) {
      var t = e.changedTouches[0];
      toqueX = t.clientX; toqueY = t.clientY;
    }, { passive: true });
    tela.addEventListener("touchend", function (e) {
      if (toqueX === null) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - toqueX, dy = t.clientY - toqueY;
      toqueX = toqueY = null;
      // Deslize horizontal claro (não briga com a rolagem vertical):
      // pra esquerda = dia seguinte, pra direita = dia anterior.
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        navegarPerformance(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  })();

  // Performance do Dia (igual AppSheet): dia da planilha e/ou do
  // fechamento neste aparelho; campo que a fonte não tem = "—".
  function renderPerformance(dia) {
    var el = $("performance-conteudo");
    if (!dia || !dia.calculado) return;
    var c = dia.calculado, reg = dia.registro || {};
    var metas = dadosPlanilha ? dadosPlanilha.metas : {};
    var jan = dadosPlanilha ? dadosPlanilha.janeiro : null;
    var L = [];
    function cartao(rotulo, valor, detalhe, classe) {
      L.push('<div class="cartao"><span class="rotulo">' + rotulo +
        '</span><strong' + (classe ? ' class="' + classe + '"' : "") + ">" +
        valor + "</strong>" + (detalhe ? '<span class="detalhe">' + detalhe +
        "</span>" : "") + "</div>");
    }
    var aguardando = "—";
    L.push('<p class="detalhe">' + esc(dia.data.split("-").reverse().join("/")) +
      (dia.fonte === "planilha"
        ? " · da planilha 2027 (DIÁRIO" +
          (dia.temFechamentoPlanilha ? " + Respostas_App" : "") + ")" :
        dia.fonte === "planilha+aparelho" ? " · planilha 2027 + fechamento neste aparelho" : "") +
      (dia.linhaGravada ? " · ✅ gravado na planilha 2027 (Respostas_App, linha " +
        esc(dia.linhaGravada) + ")" : "") +
      (c.avaliacao ? " · " + esc(c.avaliacao) : "") + "</p>");
    var metaDoDia = c.metaDiariaDia > 0 ? c.metaDiariaDia : metas.metaDiaria;
    if (metaDoDia > 0 && c.brutoTotal !== null && c.brutoTotal !== undefined) {
      var pctMeta = (c.brutoTotal / metaDoDia) * 100;
      L.push('<div class="cartao destaque"><span class="rotulo">Status da meta do dia</span>' +
        '<strong class="numero-grande">' + (c.brutoTotal >= metaDoDia
          ? "Meta batida 🎉" : "Faltaram " + reais(metaDoDia - c.brutoTotal)) +
        '</strong><div class="barra-meta"><div style="width:' +
        Math.min(100, pctMeta) + '%"></div></div><span class="detalhe">' +
        reais(c.brutoTotal) + " de " + reais(metaDoDia) + " (" +
        num(pctMeta, 1) + "%)</span></div>");
    }
    L.push('<div class="grade">');
    cartao("Bruto total",
      c.brutoTotal !== null && c.brutoTotal !== undefined
        ? reais(c.brutoTotal) : "—",
      c.brutoUber !== null && c.brutoUber !== undefined &&
        c.bruto99 !== null && c.bruto99 !== undefined
        ? "Uber " + reais(c.brutoUber) + " + 99 " + reais(c.bruto99) +
          (c.bonusMissao > 0 ? " + bônus " + reais(c.bonusMissao) : "")
        : "detalhe Uber/99 não veio da planilha");
    cartao("R$ por hora (tempo online)",
      c.rHora !== null ? reais(c.rHora) + "/h" : "—",
      (c.msOnline || c.msTrabalhado
        ? "tempo online " + duracaoTexto(c.msOnline || c.msTrabalhado)
        : "tempo online não veio da planilha") +
      (metas.metaHora ? " · meta " + reais(metas.metaHora) + "/h" : ""));
    cartao("Km do dia", c.km !== null ? num(c.km, 0) + " km" : aguardando,
      c.odoInicial !== null && c.odoInicial !== undefined &&
        c.odoFinal !== null && c.odoFinal !== undefined
        ? "odômetro " + inteiroFmt(c.odoInicial) + " → " + inteiroFmt(c.odoFinal) : "");
    cartao("R$ por km bruto", c.rKm !== null ? reais(c.rKm) + "/km" : aguardando,
      metas.metaKm ? "meta média " + reais(metas.metaKm) + "/km" : "");
    cartao("Corridas",
      c.corridas !== null && c.corridas !== undefined ? num(c.corridas, 0) : "—",
      c.rCorrida !== null ? reais(c.rCorrida) + " por corrida" : "");
    cartao("Custo energia rodado",
      c.custoRodado != null ? reais(c.custoRodado) : aguardando,
      c.custoPorKm !== null ? reais(c.custoPorKm) + "/km" : "", "despesa");
    var detalheRecargas = (Array.isArray(c.recargas) ? c.recargas : [])
      .filter(function (recarga) {
        return recarga && (recarga.qtdKwh || recarga.precoKwh);
      }).map(function (recarga) {
        return (recarga.qtdKwh ? num(recarga.qtdKwh, 2) + " kWh" : "kWh —") +
          (recarga.precoKwh ? " × " + reais(recarga.precoKwh) + "/kWh" : "");
      }).join(" · ");
    cartao("Custo abastecido (recargas)",
      c.custoAbastecido != null ? reais(c.custoAbastecido)
        : (c.carregouHoje ? "—" : "não carregou hoje"),
      detalheRecargas
        ? detalheRecargas +
          (c.qtdRecargas ? " · " + c.qtdRecargas + " recarga(s)" : "")
        : c.qtdKwh ? num(c.qtdKwh, 2) + " kWh" +
          (c.qtdRecargas ? " em " + c.qtdRecargas + " recarga(s)" : "") : "",
      "despesa");
    if (c.lucroLimpoPlanilha !== null && c.lucroLimpoPlanilha !== undefined) {
      cartao("Lucro limpo do dia", reais(c.lucroLimpoPlanilha),
        "da planilha 2027 (DIÁRIO)" +
        (c.custoFixoDiaPlanilha > 0
          ? " · custo fixo do dia " + reais(c.custoFixoDiaPlanilha) : ""));
    } else if (metas.custoFixoDia > 0 && c.custoRodado != null) {
      cartao("Lucro limpo do dia",
        reais(c.brutoTotal - c.custoRodado - metas.custoFixoDia),
        "bruto − energia − custo fixo do dia " + reais(metas.custoFixoDia));
    } else {
      cartao("Lucro parcial (bruto − energia)",
        c.lucroParcial != null ? reais(c.lucroParcial) : aguardando,
        "parcial: custo fixo do dia ainda não vem da planilha");
    }
    // Destaque é o gasto do dia (ex.: gastou 55%); inicial → final
    // (37% → 67%) vira só o detalhe menor do cartão.
    var bateriaInicialFinal =
      (c.batInicial != null ? "inicial " + num(c.batInicial, 1) + "%" : "") +
      (c.batInicial != null && c.batFinal != null ? " → " : "") +
      (c.batFinal != null ? "final " + num(c.batFinal, 1) + "%" : "");
    cartao("Bateria gasta no dia",
      c.batGastaPct != null
        ? (c.batGastaPct >= 0
          ? "gastou " + num(c.batGastaPct, 1) + "%"
          : "saldo de +" + num(Math.abs(c.batGastaPct), 1) + "%")
        : bateriaInicialFinal || aguardando,
      c.batGastaPct != null ? bateriaInicialFinal : "");
    cartao("kWh gastos rodando",
      c.kwhGastos != null ? num(c.kwhGastos, 2) + " kWh" : aguardando,
      c.desempenhoKmKwh !== null
        ? "desempenho " + num(c.desempenhoKmKwh, 2) + " km/kWh" : "");
    if (c.climaTarde || c.climaNoite) {
      cartao("Clima", "tarde " + esc(c.climaTarde || "—") +
        " · noite " + esc(c.climaNoite || "—"), "");
    }
    if (reg.turno1Inicio) {
      function faixaTurno(inicio, fim) {
        return horaDeISO(inicio) + "–" + (fim ? horaDeISO(fim) : "—");
      }
      var turnosCompletos = reg.turno1Inicio && reg.turno1Fim &&
        (!reg.turno2Inicio || reg.turno2Fim);
      var detalheHorarios = [];
      if (turnosCompletos && window.CalculoDia) {
        detalheHorarios.push("turnos " + duracaoTexto(
          window.CalculoDia.duracaoTurnosMs(reg)));
      }
      var msOnlineHorarios = c.msOnline != null ? c.msOnline
        : (dia.fonte !== "aparelho" ? c.msTrabalhado : null);
      if (msOnlineHorarios != null) {
        detalheHorarios.push("online " + duracaoTexto(msOnlineHorarios));
      }
      cartao("Resumo de horários",
        faixaTurno(reg.turno1Inicio, reg.turno1Fim) +
        (reg.turno2Inicio
          ? " · " + faixaTurno(reg.turno2Inicio, reg.turno2Fim) : ""),
        detalheHorarios.join(" · "));
    }
    L.push("</div>");
    // Progresso semana (dias fechados até o dia exibido, planilha +
    // aparelho) e mês (planilha).
    var diasAteAqui = diasPerformance().filter(function (d) {
      return d.data <= dia.data;
    });
    var semana = diasAteAqui.slice(-7).reduce(function (s, d) {
      return s + (d.calculado && d.calculado.brutoTotal
        ? d.calculado.brutoTotal : 0); }, 0);
    L.push('<div class="grade">');
    cartao("Progresso da semana", reais(semana),
      "últimos " + Math.min(7, diasAteAqui.length) +
      " dia(s) fechado(s) até este dia" +
      (metas.metaDiaria ? " · meta 7 dias " + reais(metas.metaDiaria * 7) : ""));
    if (jan && metas.metaMensal > 0) {
      var brutoMes = diasAteAqui.reduce(function (s, d) {
        return s + (d.calculado && d.calculado.brutoTotal
          ? d.calculado.brutoTotal : 0); }, 0);
      var pctMes = (brutoMes / metas.metaMensal) * 100;
      cartao("Progresso do mês", reais(brutoMes),
        num(pctMes, 1) + "% da meta mensal " + reais(metas.metaMensal) +
        " · " + diasAteAqui.length + " dia(s) trabalhado(s) até este dia");
      var hoje = new Date(dia.data + "T12:00:00");
      var ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
      var diasRestantes = ultimoDia - hoje.getDate();
      var faltaMes = metas.metaMensal - brutoMes;
      cartao("Planejamento de amanhã",
        diasRestantes > 0 && faltaMes > 0
          ? reais(Math.max(metas.metaDiaria, faltaMes / diasRestantes))
          : reais(metas.metaDiaria),
        diasRestantes > 0 && faltaMes > 0
          ? "maior entre meta diária " + reais(metas.metaDiaria) + " e falta do mês " +
            reais(faltaMes) + " ÷ " + diasRestantes + " dia(s) restantes"
          : "meta diária (mês já coberto ou sem dias restantes)");
    } else {
      cartao("Progresso do mês", aguardando, "sem dados do mês da planilha");
      cartao("Planejamento de amanhã",
        metas.metaDiaria ? reais(metas.metaDiaria) : aguardando,
        "meta diária; falta acumulada entra quando o mês tiver dados");
    }
    L.push("</div>");
    el.innerHTML = L.join("");
  }

  // Etapas do registro, igual ao AppSheet (lógica em EtapasDia, data.js):
  // - Turno 1 aberto: sem fechamento visível; Turno 2 só como opção
  //   desabilitada. Nenhum campo do fechamento aparece nem por scroll.
  // - Encerrou o Turno 1: opções Iniciar turno 2 OU Fechar o dia
  //   (botão); os campos do fechamento só aparecem ao clicar nele.
  // - Iniciou o Turno 2: o fechamento some de novo até encerrar o
  //   Turno 2 e clicar "Fechar o dia".
  // - Fechamento aberto: campos + calculado + confirmar + voltar.
  //   Voltar retorna às opções sem apagar o que foi digitado.
  // O cronômetro soma Turno 1 + Turno 2 (CalculoDia).
  var CAMPOS_FECHAMENTO = ["dia-odo-final", "dia-bateria-final",
    "dia-ganhos-uber", "dia-ganhos-99", "dia-bonus-missao",
    "dia-corridas", "dia-tempo-online",
    "dia-carregou-hoje", "dia-qtd-recargas",
    "dia-preco-kwh-1", "dia-qtd-kwh-1", "dia-preco-kwh-2", "dia-qtd-kwh-2"];

  function mostrar(id, visivel) {
    $(id).hidden = !visivel;
    $(id).style.display = visivel ? "" : "none";
  }

  function atualizarEtapas(reg) {
    if (!reg) return;
    var v = window.EtapasDia.visibilidade(reg);
    mostrar("botao-t1-fim", v.botaoT1Fim);
    // Turno 2: opção x campos, nunca os dois.
    mostrar("turno2-opcao", v.turno2Opcao);
    mostrar("turno2-campos", v.turno2Campos);
    $("botao-t2-inicio").disabled = !v.turno2InicioHabilitado;
    $("t2-inicio").disabled = !v.turno2Campos;
    $("t2-fim").disabled = !v.turno2Campos;
    $("turno2-detalhe").textContent = v.turno2InicioHabilitado
      ? "Turno 1 encerrado. Se voltar a trabalhar, inicie o Turno 2; se terminou por hoje, toque em Fechar o dia abaixo."
      : "Encerre o Turno 1 para poder iniciar o Turno 2.";
    mostrar("botao-t2-fim", v.botaoT2Fim);
    // Fechamento: opção (botão) x campos, nunca os dois, e nenhum dos
    // dois durante o turno. Campos desabilitados fora da etapa, pra
    // não dar pra digitar nem por foco/teclado.
    mostrar("bloco-turno1", !v.naoTrabalhou);
    mostrar("bloco-turno2", !v.naoTrabalhou);
    mostrar("dia-cronometro", !v.naoTrabalhou);
    document.querySelectorAll(".campo-so-trabalho").forEach(function (el) {
      el.style.display = v.naoTrabalhou ? "none" : "";
    });
    $("registro-titulo").textContent = v.naoTrabalhou
      ? "Dia sem trabalho · fechamento simplificado" : "Registro do dia";
    mostrar("fechamento-opcao", v.fechamentoOpcao);
    mostrar("bloco-fechamento", v.fechamentoCampos);
    mostrar("bloco-calculado", v.calculado);
    mostrar("botao-fechar-dia", v.confirmarFechamento);
    mostrar("botao-voltar-fechamento", v.voltarDoFechamento);
    CAMPOS_FECHAMENTO.forEach(function (id) { $(id).disabled = !v.fechamentoCampos; });
    travarClima(!v.fechamentoCampos);
    atualizarCamposRecargas(v.fechamentoCampos);
    $("fechamento-detalhe").textContent = reg.turno2Inicio
      ? "Turnos encerrados. Toque em Fechar o dia para informar odômetro final, bateria, ganhos e corridas."
      : "Toque em Fechar o dia para informar odômetro final, bateria, ganhos e corridas.";
  }

  function atualizarTelaHoje() {
    var reg = lerDia();
    // Etapa 1 (sem registro): só meta/tempo da meta/eventos/botão.
    // Etapa 2 (registro aberto): campos aparecem. display explícito +
    // hidden, pra nenhum campo vazar por scroll antes de iniciar.
    $("botao-iniciar").hidden = !!reg;
    $("botao-iniciar").style.display = reg ? "none" : "";
    $("iniciar-detalhe").hidden = !!reg;
    $("iniciar-detalhe").style.display = reg ? "none" : "";
    $("botao-nao-trabalhei").hidden = !!reg;
    $("botao-nao-trabalhei").style.display = reg ? "none" : "";
    $("nao-trabalhei-detalhe").hidden = !!reg;
    $("nao-trabalhei-detalhe").style.display = reg ? "none" : "";
    $("dia-data-registro").max = hojeISO();
    if (!reg && !$("dia-data-registro").value) {
      $("dia-data-registro").value = hojeISO();
    }
    $("registro-dia").hidden = !reg;
    $("registro-dia").style.display = reg ? "" : "none";
    if (timer) { clearInterval(timer); timer = null; }
    if (reg) {
      preencherTela(reg);
      atualizarEtapas(reg);
      var tick = function () {
        var atual = lerDia();
        if (!atual) return;
        var cap = dadosPlanilha ? dadosPlanilha.metas.capacidadeBateria : 44.9;
        var c = window.CalculoDia.calcular(atual, baseDoDia(), cap);
        $("dia-cronometro").textContent = duracaoTexto(c.msTrabalhado);
        atualizarTempoMeta(c);
        var etapa = window.EtapasDia.etapa(atual);
        $("dia-cronometro-detalhe").textContent =
          atual.naoTrabalhou
            ? "Informe odômetro e bateria finais e confirme — ganhos, corridas e tempo vão zerados."
            : etapa === "turno1-aberto"
            ? "Turno 1 aberto — cronômetro rodando. Encerre o Turno 1 quando parar."
            : etapa === "turno2-aberto"
              ? "Turno 2 aberto — cronômetro somando Turno 1 + Turno 2. Encerre o Turno 2 quando parar."
              : etapa === "fechamento"
                ? "Confira o fechamento e toque em Confirmar fechamento do dia."
                : atual.turno2Inicio
                  ? "Turnos encerrados — toque em Fechar o dia para informar o fechamento."
                  : "Turno 1 encerrado — inicie o Turno 2 se voltar a trabalhar, ou toque em Fechar o dia.";
      };
      tick();
      timer = setInterval(tick, 1000);
      atualizarCalculado();
    }
    atualizarTempoMeta();
    var hist = lerHistorico();
    mostrarResumoDia(hist.length ? hist[hist.length - 1] : null);
    renderPerformanceNavegacao();
  }

  $("botao-iniciar").addEventListener("click", function () {
    var base = baseDoDia();
    var dataInicio = dataEscolhida();
    salvarDia({
      data: dataInicio,
      turno1Inicio: dataInicio === hojeISO()
        ? new Date().toISOString() : isoDeHora(horaAgora(), dataInicio),
      turno1Fim: null,
      turno2Inicio: null, turno2Fim: null,
      fechamentoAberto: false,
      odoFinal: null, bateriaFinal: null,
      ganhosUber: null, ganhos99: null, bonusMissao: 0,
      climaTarde: null, climaNoite: null, corridas: null,
      // Preço de energia replicado do último fechamento, como no AppSheet.
      precoEnergia: base.precoEnergia,
      tempoOnlineTexto: null, tempoOnlineHoras: null, tempoOnlineManual: false,
      carregouHoje: false, qtdRecargas: 1,
        precoKwh1: null, qtdKwh1: null, precoKwh2: null, qtdKwh2: null
    });
    $("dia-erro").textContent = "";
    atualizarTelaHoje();
  });

  $("botao-nao-trabalhei").addEventListener("click", function () {
    var base = baseDoDia();
    salvarDia({
      data: dataEscolhida(),
      naoTrabalhou: true,
      turno1Inicio: null, turno1Fim: null,
      turno2Inicio: null, turno2Fim: null,
      fechamentoAberto: true,
      odoFinal: null, bateriaFinal: null,
      ganhosUber: 0, ganhos99: 0, bonusMissao: 0,
      climaTarde: null, climaNoite: null, corridas: 0,
      precoEnergia: base.precoEnergia,
      tempoOnlineTexto: null, tempoOnlineHoras: null, tempoOnlineManual: false,
      carregouHoje: false, qtdRecargas: 0,
      precoKwh1: null, qtdKwh1: null, precoKwh2: null, qtdKwh2: null
    });
    $("dia-erro").textContent = "";
    $("botao-fechar-dia").textContent = "Confirmar fechamento do dia";
    atualizarTelaHoje();
  });

  function marcarHora(id) {
    $(id).value = horaAgora();
    atualizarCalculado();
    atualizarTelaHoje();
  }
  $("botao-t1-fim").addEventListener("click", function () { marcarHora("t1-fim"); });
  $("botao-t2-inicio").addEventListener("click", function () {
    // Só inicia depois de encerrar o Turno 1: marca a hora, os campos
    // do Turno 2 aparecem, o fechamento some e o cronômetro volta a
    // rodar somando.
    var reg = lerDia();
    if (!reg || !reg.turno1Fim || reg.turno2Inicio) return;
    reg.fechamentoAberto = false;
    salvarDia(reg);
    marcarHora("t2-inicio");
  });
  $("botao-t2-fim").addEventListener("click", function () { marcarHora("t2-fim"); });

  // Fechamento só abre clicando "Fechar o dia" com o turno vigente
  // encerrado. Voltar retorna às opções (iniciar Turno 2 ou fechar)
  // sem apagar o que já foi digitado no fechamento.
  $("botao-abrir-fechamento").addEventListener("click", function () {
    var reg = registroDaTela();
    if (!reg || window.EtapasDia.etapa(reg) !== "opcoes") return;
    reg.fechamentoAberto = true;
    salvarDia(reg);
    $("dia-erro").textContent = "";
    $("dia-status").textContent = "";
    $("botao-fechar-dia").textContent = "Confirmar fechamento do dia";
    atualizarTelaHoje();
  });
  $("botao-voltar-fechamento").addEventListener("click", function () {
    var reg = registroDaTela();
    if (!reg) return;
    reg.fechamentoAberto = false;
    salvarDia(reg);
    $("dia-erro").textContent = "";
    atualizarTelaHoje();
  });

  ["dia-data-registro",
   "t1-inicio", "t1-fim", "t2-inicio", "t2-fim", "dia-odo-final", "dia-bateria-final",
   "dia-ganhos-uber", "dia-ganhos-99", "dia-bonus-missao",
   "dia-corridas", "dia-tempo-online",
   "dia-carregou-hoje", "dia-qtd-recargas",
   "dia-preco-kwh-1", "dia-qtd-kwh-1", "dia-preco-kwh-2", "dia-qtd-kwh-2"]
    .forEach(function (id) {
      $(id).addEventListener("input", function () {
        // Corrigiu o tempo online na mão: o valor dele fica, sem o
        // pré-preenchimento sobrescrever depois.
        if (id === "dia-tempo-online") {
          var regOnline = lerDia();
          if (regOnline) {
            regOnline.tempoOnlineManual = true;
            salvarDia(regOnline);
          }
        }
        // Apagou o fim do turno vigente = turno reaberto: o fechamento
        // fecha junto e só reabre clicando "Fechar o dia" de novo.
        if ((id === "t1-fim" || id === "t2-fim") && !$(id).value) {
          var reg = lerDia();
          if (reg && reg.fechamentoAberto) {
            reg.fechamentoAberto = false;
            salvarDia(reg);
          }
        }
        atualizarCalculado();
      });
    });

  ["clima-tarde", "clima-noite"].forEach(function (idGrupo) {
    document.querySelectorAll("#" + idGrupo + " button").forEach(function (botao) {
      botao.addEventListener("click", function () {
        var jaSelecionado = botao.classList.contains("selecionado");
        marcarClima(idGrupo, jaSelecionado ? null : botao.dataset.clima);
        atualizarCalculado();
      });
    });
  });

  // Confirmar fechamento = gravar na planilha. Enquanto grava, botão
  // desabilitado com "Gravando…". Sucesso: mostra a linha gravada no
  // resumo e volta pra etapa inicial. Falha: o registro NÃO é apagado,
  // o erro aparece e o botão vira "Tentar gravar de novo" (o mesmo
  // idTurno é reaproveitado, pra não duplicar linha em nova tentativa).
  var gravandoDia = false;

  function novoIdTurno() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "turno-" + Date.now() + "-" + Math.floor(Math.random() * 1e9);
  }

  function travarFechamento(travado) {
    $("botao-fechar-dia").disabled = travado;
    $("botao-voltar-fechamento").disabled = travado;
    $("botao-cancelar-dia").disabled = travado;
    $("dia-data-registro").disabled = travado;
    CAMPOS_FECHAMENTO.forEach(function (id) { $(id).disabled = travado; });
    travarClima(travado);
    if (travado) atualizarCamposRecargas(false);
  }

  $("botao-fechar-dia").addEventListener("click", function () {
    if (gravandoDia) return;
    var reg = registroDaTela();
    // Confirmar só existe na etapa de fechamento (turno encerrado e
    // "Fechar o dia" clicado); fora dela não fecha nada.
    if (!reg || window.EtapasDia.etapa(reg) !== "fechamento") return;
    var base = baseDoDia();
    if (!dataRegistroValida(reg.data)) {
      $("dia-erro").textContent = "Data do registro inválida — escolha hoje ou um dia passado.";
      return;
    }
    if (!reg.naoTrabalhou && !reg.turno1Inicio) { $("dia-erro").textContent = "Informe o início do Turno 1."; return; }
    if (reg.odoFinal === null || !(reg.odoFinal > 0)) {
      $("dia-erro").textContent = "Informe o odômetro final (km do painel)."; return;
    }
    if (base.odoFinal && reg.odoFinal < base.odoFinal) {
      $("dia-erro").textContent = "Odômetro final menor que o do último fechamento (" +
        base.odoFinal + " km). Confira o painel."; return;
    }
    if (reg.bateriaFinal === null || reg.bateriaFinal < 0 || reg.bateriaFinal > 100) {
      $("dia-erro").textContent = "Informe a bateria final entre 0 e 100%."; return;
    }
    if (reg.bonusMissao < 0) {
      $("dia-erro").textContent = "O bônus de missão não pode ser negativo."; return;
    }
    if (!reg.naoTrabalhou && window.TempoOnline.parse(reg.tempoOnlineTexto) === null) {
      $("dia-erro").textContent =
        "Informe o tempo online maior que zero (ex.: 10, 10:30 ou 10,5), como no app da Uber.";
      return;
    }
    if (reg.carregouHoje) {
      if (!(reg.precoKwh1 > 0) || !(reg.qtdKwh1 > 0)) {
        $("dia-erro").textContent =
          "Informe o preço do kWh e a quantidade de kWh da primeira recarga.";
        return;
      }
      if (reg.qtdRecargas === 2 && (!(reg.precoKwh2 > 0) || !(reg.qtdKwh2 > 0))) {
        $("dia-erro").textContent =
          "Informe o preço do kWh e a quantidade de kWh da segunda recarga.";
        return;
      }
    }
    $("dia-erro").textContent = "";
    if (!reg.naoTrabalhou && !reg.turno1Fim && !reg.turno2Inicio) {
      reg.turno1Fim = reg.data === hojeISO()
        ? new Date().toISOString() : isoDeHora(horaAgora(), reg.data);
    }
    if (reg.turno2Inicio && !reg.turno2Fim) {
      reg.turno2Fim = reg.data === hojeISO()
        ? new Date().toISOString() : isoDeHora(horaAgora(), reg.data);
    }
    if (!reg.idTurno) reg.idTurno = novoIdTurno();
    salvarDia(reg);

    var cap = dadosPlanilha ? dadosPlanilha.metas.capacidadeBateria : 44.9;
    var calculado = window.CalculoDia.calcular(reg, base, cap);
    if (!reg.naoTrabalhou && !(calculado.horas > 0)) {
      $("dia-erro").textContent =
        "Tempo online zerado não grava. Informe o tempo online (ex.: 10 ou 10:30).";
      return;
    }
    if (typeof reg.bateriaFinal !== "number" || !isFinite(reg.bateriaFinal)) {
      $("dia-erro").textContent = "Bateria final inválida — informe só o número, entre 0 e 100.";
      return;
    }

    gravandoDia = true;
    travarFechamento(true);
    $("botao-fechar-dia").textContent = "Gravando na planilha…";
    $("dia-status").textContent = "Gravando o fechamento na planilha 2027…";

    window.DataLayer.fecharDia({
      data: reg.data,
      ganhosUber: reg.ganhosUber || 0,
      odometroFinal: reg.odoFinal,
      precoEnergia: reg.precoEnergia,
      ganhos99: reg.ganhos99 || 0,
      horasTrabalhada: reg.naoTrabalhou ? 0 : calculado.horas,
      naoTrabalhou: reg.naoTrabalhou === true,
      idTurno: reg.idTurno,
      horaInicioT1: reg.turno1Inicio ? horaDeISO(reg.turno1Inicio) : "",
      horaFimT1: reg.turno1Fim ? horaDeISO(reg.turno1Fim) : "",
      horaInicioT2: reg.turno2Inicio ? horaDeISO(reg.turno2Inicio) : "",
      horaFimT2: reg.turno2Fim ? horaDeISO(reg.turno2Fim) : "",
      qtdCorridas: reg.corridas || 0,
      bateriaFinalPct: reg.bateriaFinal,
      abasteceuHoje: reg.carregouHoje ? "Sim" : "Não",
      qtdRecargas: reg.carregouHoje ? reg.qtdRecargas : 0,
      precoKwh1: reg.carregouHoje ? reg.precoKwh1 : null,
      qtdKwh1: reg.carregouHoje ? reg.qtdKwh1 : null,
      precoKwh2: reg.carregouHoje && reg.qtdRecargas === 2 ? reg.precoKwh2 : null,
      qtdKwh2: reg.carregouHoje && reg.qtdRecargas === 2 ? reg.qtdKwh2 : null,
      bonusMissao: reg.bonusMissao || 0,
      climaTarde: reg.climaTarde || null,
      climaNoite: reg.climaNoite || null
    }).then(function (resposta) {
      gravandoDia = false;
      var hist = lerHistorico();
      hist.push({
        data: reg.data, registro: reg, base: base, calculado: calculado,
        linhaGravada: resposta.linha
      });
      localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(hist));
      // Este fechamento vira a base de amanhã: odômetro, bateria e preço.
      localStorage.setItem(CHAVE_BASE, JSON.stringify({
        data: reg.data, odoFinal: reg.odoFinal,
        bateriaFinal: reg.bateriaFinal, precoEnergia: reg.precoEnergia
      }));
      salvarDia(null);
      $("dia-data-registro").value = hojeISO();
      $("botao-fechar-dia").textContent = "Confirmar fechamento do dia";
      $("dia-status").textContent = "";
      atualizarTelaHoje();
      atualizarProgressoMeta(0);
      // Busca o fresco: Performance/Mês já enxergam o dia gravado.
      if (typeof atualizarDadosPlanilha === "function") {
        atualizarDadosPlanilha(true);
      }
      // Pós-fechamento igual AppSheet: abre a Performance do Dia.
      // Dia sem trabalho fica na Hoje, com o resumo do registro.
      if (!reg.naoTrabalhou) {
        performanceDataSelecionada = reg.data;
        renderPerformanceNavegacao();
        document.querySelector('.abas button[data-tela="performance"]').click();
      }
    }).catch(function (e) {
      // Falhou: mantém o registro exatamente como estava, mostra o
      // erro e deixa tentar de novo. Nada é apagado.
      gravandoDia = false;
      salvarDia(reg);
      travarFechamento(false);
      atualizarEtapas(reg);
      $("botao-fechar-dia").textContent = "Tentar gravar de novo";
      $("dia-status").textContent = "";
      $("dia-erro").textContent = "Não gravou na planilha (" + e.message +
        "). O registro continua aqui, sem apagar nada — confira a " +
        "internet e toque em Tentar gravar de novo.";
    });
  });

  $("botao-cancelar-dia").addEventListener("click", function () {
    if (window.confirm("Cancelar o registro de hoje? Os dados digitados serão apagados.")) {
      salvarDia(null);
      $("dia-data-registro").value = hojeISO();
      atualizarTelaHoje();
    }
  });

  // ---------- Dados ao vivo ----------
  function horaEvento(v) {
    if (typeof v === "number" && isFinite(v) && v > 0) {
      var f = v > 24 ? v - Math.floor(v) : (v <= 1 ? v : v / 24);
      var min = Math.round(f * 1440) % 1440;
      return String(Math.floor(min / 60)).padStart(2, "0") + ":" +
        String(min % 60).padStart(2, "0");
    }
    var t = String(v == null ? "" : v).trim();
    var iso = t.match(/T(\d{2}):(\d{2})/);
    return iso ? iso[1] + ":" + iso[2] : t;
  }
  function htmlEvento(e, comData) {
    var data = e.Data.split("-").reverse().join("/");
    var top = e.Pico && /top/i.test(e.Pico)
      ? ' <span class="badge-top">TOP</span>' : "";
    var ponto = [e.Local, e.Endereco, e.Bairro].filter(Boolean).join(" · ");
    return '<p class="evento">' +
      (comData ? "<strong>" + esc(data) +
        (e.Dia ? " (" + esc(e.Dia) + ")" : "") + "</strong> · " : "") +
      esc(e.Evento) + top +
      (ponto ? '<br><span class="detalhe">📍 ' + esc(ponto) + "</span>" : "") +
      ((e.Inicio || e.Saida_estimada)
        ? '<br><span class="detalhe">' +
          (e.Inicio ? "início " + esc(horaEvento(e.Inicio)) : "") +
          (e.Inicio && e.Saida_estimada ? " · " : "") +
          (e.Saida_estimada ? esc(horaEvento(e.Saida_estimada)) : "") +
          (e.Pico && !/top/i.test(e.Pico) ? " · pico " + esc(e.Pico) : "") +
          "</span>" : "") +
      "</p>";
  }

  // Hoje mostra SÓ os eventos da data atual; os seguintes vão pra
  // seção pequena "Próximos", separados — nunca misturados no dia.
  function renderEventos(eventos) {
    var hoje = hojeISO();
    var doDia = eventos.filter(function (e) { return e.Data === hoje; });
    var proximos = eventos.filter(function (e) { return e.Data > hoje; }).slice(0, 3);
    $("eventos-titulo").textContent = "Eventos do dia";
    $("lista-eventos").innerHTML = doDia.length
      ? doDia.map(function (e) { return htmlEvento(e, false); }).join("")
      : '<p class="detalhe">Sem evento hoje.</p>';
    $("proximos-eventos").hidden = !proximos.length;
    $("lista-proximos-eventos").innerHTML =
      proximos.map(function (e) { return htmlEvento(e, true); }).join("");
  }

  // Tela Eventos (menu Mais): TODOS os próximos eventos que a API
  // entrega (já filtrados de hoje em diante na camada de dados),
  // agrupados por data. Só campos reais da planilha — campo ausente
  // simplesmente não aparece, nada é inventado.
  function htmlCartaoEvento(e) {
    var top = e.Pico && /top/i.test(e.Pico)
      ? ' <span class="badge-top">TOP</span>' : "";
    var ponto = [e.Local, e.Endereco].filter(Boolean).join(" · ");
    var horarios = [];
    if (e.Inicio) horarios.push("▶ início " + esc(horaEvento(e.Inicio)));
    if (e.Saida_estimada) horarios.push("🏁 " + esc(horaEvento(e.Saida_estimada)));
    if (e.Pico && !/top/i.test(e.Pico)) horarios.push("pico " + esc(e.Pico));
    return '<div class="evento-cartao' + (top ? " evento-top" : "") + '">' +
      '<p class="evento-nome">' + esc(e.Evento || "Evento") + top + "</p>" +
      (ponto ? '<p class="detalhe">📍 ' + esc(ponto) + "</p>" : "") +
      (e.Bairro ? '<p class="detalhe">🏘️ Bairro: ' + esc(e.Bairro) + "</p>" : "") +
      (horarios.length
        ? '<p class="evento-horarios">' + horarios.join(" · ") + "</p>" : "") +
      "</div>";
  }

  function renderEventosTela(eventos) {
    var el = $("eventos-conteudo");
    if (!el) return;
    var hoje = hojeISO();
    var lista = (eventos || []).filter(function (e) {
      return e && e.Data >= hoje;
    }).slice().sort(function (a, b) {
      return a.Data < b.Data ? -1 : a.Data > b.Data ? 1 : 0;
    });
    if (!lista.length) {
      el.innerHTML = '<div class="cartao eventos-vazio">' +
        '<span class="rotulo">Nenhum evento próximo</span>' +
        '<p class="detalhe">A planilha 2027 não tem evento cadastrado ' +
        'de hoje em diante. Quando a agenda da semana entrar, os ' +
        'eventos aparecem aqui com local, bairro e saída estimada.</p></div>';
      return;
    }
    var html = "", dataAtual = null;
    lista.forEach(function (e) {
      if (e.Data !== dataAtual) {
        if (dataAtual !== null) html += "</div>";
        dataAtual = e.Data;
        var rotulo = e.Data === hoje ? "Hoje" :
          e.Data.split("-").reverse().join("/");
        html += '<div class="eventos-dia">' +
          '<p class="eventos-dia-titulo' +
          (e.Data === hoje ? " eventos-hoje" : "") + '">' +
          esc(rotulo) + (e.Dia ? " · " + esc(e.Dia) : "") + "</p>";
      }
      html += htmlCartaoEvento(e);
    });
    html += "</div>";
    el.innerHTML = html;
  }

  // Diário: dias de janeiro/2027 que a planilha já entregou
  // (DIÁRIO UBER JAN via API), em tabela simples. Só dia com bruto ou
  // km registrado entra (filtro na camada de dados); lucro limpo só
  // aparece quando a planilha entrega o número — senão "—".
  function renderDiario(d) {
    var el = $("diario-conteudo");
    if (!el || !d) return;
    var dias = (d.janeiro && d.janeiro.dias) || [];
    if (!dias.length) {
      el.innerHTML = '<div class="cartao">' +
        '<span class="rotulo">Nenhum dia ainda</span>' +
        '<p class="detalhe">Janeiro/2027 ainda não tem dia trabalhado ' +
        'no DIÁRIO UBER JAN da planilha — o diário começa a encher no ' +
        'primeiro fechamento de 2027. Nenhum número é mostrado aqui ' +
        'antes disso.</p></div>';
      return;
    }
    var linhas = dias.map(function (dia) {
      var dataFmt = dia.data.split("-").reverse().join("/");
      var semana = new Date(dia.data + "T12:00:00")
        .toLocaleDateString("pt-BR", { weekday: "short" });
      var lucro = dia.lucroLimpo === null || dia.lucroLimpo === undefined
        ? "—"
        : '<span class="' + (dia.lucroLimpo >= 0 ? "lucro" : "despesa") +
          '">' + reais(dia.lucroLimpo) + "</span>";
      return "<tr><td>" + esc(dataFmt) +
        ' <span class="detalhe">(' + esc(semana) + ")</span></td>" +
        '<td class="numero">' +
        (dia.bruto === null || dia.bruto === undefined
          ? "—" : reais(dia.bruto)) + "</td>" +
        '<td class="numero">' + lucro + "</td></tr>";
    }).join("");
    el.innerHTML = '<div class="cartao">' +
      '<span class="rotulo">Dias trabalhados · ' + dias.length + "</span>" +
      '<table class="tabela-diario"><thead><tr>' +
      "<th>Data</th><th class=\"numero\">Bruto</th>" +
      "<th class=\"numero\">Lucro limpo</th>" +
      "</tr></thead><tbody>" + linhas + "</tbody></table>" +
      '<p class="detalhe">Do DIÁRIO UBER JAN da planilha 2027: bruto ' +
      "Uber+99 do dia e lucro limpo da planilha, quando ela entrega. " +
      "Só entram dias com bruto ou km registrados.</p></div>";
  }

  // ---- Telas do menu Mais ligadas nas abas da planilha via API ----
  // imposto (Imposto de Renda), multas (Multas), desempenho
  // (Desempenho e Autonomia do Carro): linhas por cabeçalho.
  // Cabeçalho varia (emoji, "(R$)", acento): casa por trecho normalizado.
  function chaveNorm(k) {
    return String(k).toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%]+/g, " ").trim();
  }
  function campoLinha(linha, trechos) {
    if (!linha || typeof linha !== "object") return null;
    var chaves = Object.keys(linha);
    for (var t = 0; t < trechos.length; t++) {
      for (var i = 0; i < chaves.length; i++) {
        if (chaveNorm(chaves[i]).indexOf(trechos[t]) >= 0) {
          var v = linha[chaves[i]];
          if (v !== null && v !== undefined && String(v).trim() !== "") return v;
        }
      }
    }
    return null;
  }
  function textoFlex(v) {
    return v === null || v === undefined ? "" : String(v).trim();
  }
  function numeroFlexGeral(v) {
    if (typeof v === "number" && isFinite(v)) return v;
    var t = textoFlex(v).replace(/[^0-9,.-]/g, "");
    if (!t || t === "-" || t === ".") return null;
    // String = texto formatado pt-BR ("1.234,56", "40.000" milhar);
    // número cru da API chega como number e retorna direto acima —
    // 38.955 number é 38,955 e nunca vira texto aqui (Ranking e
    // Jornada preservam o valor cru; foi o bug da despesa 38.955).
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    var n = parseFloat(t);
    return isFinite(n) ? n : null;
  }
  function dataFlex(v) {
    // Serial da planilha (46031,79 = 08/02/2026 19:07) vira data+hora.
    if (typeof v === "number" && isFinite(v) && v > 30000) {
      var dt = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      var p2 = function (n) { return String(n).padStart(2, "0"); };
      var base = p2(dt.getUTCDate()) + "/" + p2(dt.getUTCMonth() + 1) +
        "/" + dt.getUTCFullYear();
      return (v % 1) > 0.0001
        ? base + " " + p2(dt.getUTCHours()) + ":" + p2(dt.getUTCMinutes())
        : base;
    }
    var t = textoFlex(v);
    var iso = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    return iso ? iso[3] + "/" + iso[2] + "/" + iso[1] +
      (iso[4] && iso[4] !== "00" || iso[5] && iso[5] !== "00"
        ? " " + iso[4] + ":" + iso[5] : "") : t;
  }
  // Número da planilha nunca vai cru pra tela: R$ sempre 2 casas,
  // inteiro sem decimal, demais no máximo 2 casas (pt-BR).
  function inteiroFmt(v) {
    return Math.round(v).toLocaleString("pt-BR");
  }
  function decimalFmt(v, casas) {
    return arredonda(v, casas).toLocaleString("pt-BR", {
      minimumFractionDigits: casas, maximumFractionDigits: casas
    });
  }
  // Tempo: "8:47:00"/"8:47" fica como está; fração de dia (0,365…)
  // ou horas decimais viram h:mm.
  function tempoFlex(v, fracaoDia) {
    var t = textoFlex(v);
    var m = t.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
    if (m) return m[1] + ":" + m[2];
    var iso = t.match(/T(\d{2}):(\d{2})/);
    if (iso && !fracaoDia) return iso[1] + ":" + iso[2];
    var n = numeroFlexGeral(v);
    if (n === null) return t;
    var horas = fracaoDia ? (n > 30000 ? (n % 1) * 24 : n * 24)
      : (n > 30000 ? (n % 1) * 24 : (n > 0 && n < 2 ? n * 24 : n));
    var h = Math.floor(horas);
    var min = Math.round((horas - h) * 60);
    if (min === 60) { h += 1; min = 0; }
    return h + ":" + String(min).padStart(2, "0");
  }
  function mesFlex(v) {
    var meses = ["janeiro","fevereiro","março","abril","maio","junho",
      "julho","agosto","setembro","outubro","novembro","dezembro"];
    if (typeof v === "number" && isFinite(v) && v > 30000) {
      var dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
      return meses[dt.getUTCMonth()] + "/" + dt.getUTCFullYear();
    }
    var t = textoFlex(v);
    var iso = t.match(/^(\d{4})-(\d{2})/);
    if (iso) return meses[+iso[2] - 1] + "/" + iso[1];
    return t;
  }
  // Recorde do Ranking formatado pela categoria: dinheiro em R$
  // (2 casas), km/corridas inteiros, consumo 2 casas, tempo h:mm.
  function recordeFmt(categoria, valor) {
    var cat = chaveNorm(categoria);
    var n = numeroFlexGeral(valor);
    // cat já normalizada (sem acento, "/" e "$" viram espaço):
    // "maior valor km", "maior valor hora", "pior consumo km kwh".
    if (/tempo|hora online|duracao/.test(cat) &&
        !/valor|faturamento|lucro/.test(cat)) {
      return tempoFlex(valor);
    }
    if (n === null) return textoFlex(valor);
    if (/km kwh|km l|consumo/.test(cat)) {
      return decimalFmt(n, 2) + (/\bkm l\b/.test(cat) ? " km/L" : " km/kWh");
    }
    if (/\bvalor km\b|\br km\b|\bpor km\b/.test(cat)) return reais(n) + "/km";
    if (/\bvalor hora\b|\bvalor h\b|\br hora\b|\bpor hora\b/.test(cat)) {
      return reais(n) + "/h";
    }
    if (/corrida/.test(cat)) return inteiroFmt(n) + " corridas";
    if (/\bkm\b|quilometr/.test(cat)) return inteiroFmt(n) + " km";
    if (/%|porcent/.test(cat)) {
      return decimalFmt(Math.abs(n) <= 1 ? n * 100 : n, 1) + "%";
    }
    if (/lucro|bruto|despesa|ticket|valor|faturamento|ganho|bonus|custo|reais/.test(cat)) {
      return reais(n);
    }
    return Math.abs(n - Math.round(n)) < 0.005
      ? inteiroFmt(n) : decimalFmt(n, 2);
  }
  function cartaoVazio(rotulo, texto) {
    return '<div class="cartao eventos-vazio"><span class="rotulo">' +
      rotulo + '</span><p class="detalhe">' + texto + "</p></div>";
  }
  function itemLista(titulo, selo, partes) {
    return '<div class="lista-item"><div class="lista-item-topo"><strong>' +
      esc(titulo) + "</strong>" +
      (selo ? '<span class="lista-selo">' + esc(selo) + "</span>" : "") +
      "</div>" + (partes.length
        ? '<span class="detalhe">' + partes.join(" · ") + "</span>" : "") +
      "</div>";
  }

  // Imposto: carnê-leão mês a mês (bruto Uber+99, 60% a lançar,
  // imposto pago, multa/juros, situação, recebido Uber).
  function renderImposto(d) {
    var el = $("imposto-conteudo");
    if (!el || !d) return;
    var linhas = (Array.isArray(d.imposto) ? d.imposto : [])
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) {
        return {
          mes: mesFlex(campoLinha(r, ["mes"])),
          brutoUber: numeroFlexGeral(campoLinha(r, ["bruto uber"])),
          bruto99: numeroFlexGeral(campoLinha(r, ["bruto 99"])),
          brutoTotal: numeroFlexGeral(campoLinha(r, ["bruto total"])),
          desconto: numeroFlexGeral(campoLinha(r, ["desconto presumido", "desconto"])),
          carneLeao: numeroFlexGeral(campoLinha(r, ["carne leao", "60%"])),
          pago: numeroFlexGeral(campoLinha(r, ["imposto pago"])),
          multaJuros: numeroFlexGeral(campoLinha(r, ["multa e juros", "multa"])),
          totalPago: numeroFlexGeral(campoLinha(r, ["total pago"])),
          situacao: textoFlex(campoLinha(r, ["situacao", "status"])),
          recebido: numeroFlexGeral(campoLinha(r, ["recebido por voce", "recebido"]))
        };
      })
      .filter(function (r) { return r.mes; });
    if (!linhas.length) {
      el.innerHTML = cartaoVazio("Em construção",
        "O carnê-leão mês a mês: bruto Uber+99, os 60% a lançar, " +
        "imposto pago e situação. A planilha ainda não entrega a aba " +
        "Imposto de Renda pra esta tela — nenhum número é mostrado " +
        "aqui até a ligação ficar pronta.");
      return;
    }
    var total = null;
    var meses = linhas.filter(function (r) {
      if (/^total/i.test(r.mes)) { total = r; return false; }
      return true;
    });
    function soma(campo) {
      var s = 0, tem = false;
      meses.forEach(function (r) {
        if (r[campo] !== null) { s += r[campo]; tem = true; }
      });
      return tem ? s : null;
    }
    var brutoAno = total && total.brutoTotal !== null
      ? total.brutoTotal : soma("brutoTotal");
    var carneAno = total && total.carneLeao !== null
      ? total.carneLeao : soma("carneLeao");
    var pagoAno = total && total.totalPago !== null
      ? total.totalPago : soma("totalPago");
    var multaAno = soma("multaJuros");
    var L = [];
    L.push('<div class="cartao destaque revisao-proxima">' +
      '<span class="rotulo">Carnê-leão 2027 · 60% do bruto a lançar</span>' +
      '<strong class="numero-grande">' +
      (carneAno !== null && carneAno > 0 ? reais(carneAno) : "—") +
      "</strong>" +
      '<span class="detalhe">' +
      (brutoAno !== null && brutoAno > 0
        ? "bruto total Uber+99 no ano " + reais(brutoAno) +
          " (desconto presumido de 40%)"
        : "bruto do mês ainda não preenchido na planilha — " +
          "os meses aparecem conforme você lança") +
      "</span></div>");
    L.push('<div class="grade">');
    L.push('<div class="cartao"><span class="rotulo">Total pago no ano</span>' +
      "<strong" + (pagoAno > 0 ? ' class="despesa"' : "") + ">" +
      (pagoAno !== null ? reais(pagoAno) : "—") + "</strong>" +
      '<span class="detalhe">imposto + multa/juros dos DARFs</span></div>');
    if (multaAno !== null && multaAno > 0) {
      L.push('<div class="cartao"><span class="rotulo">Multa e juros</span>' +
        '<strong class="despesa">' + reais(multaAno) + "</strong>" +
        '<span class="detalhe">custo de atraso, não é imposto recorrente</span></div>');
    }
    L.push("</div>");
    var comValor = meses.filter(function (r) {
      return [r.brutoTotal, r.carneLeao, r.pago, r.totalPago, r.recebido]
        .some(function (v) { return v !== null && v !== 0; }) || r.situacao;
    });
    if (comValor.length) {
      L.push('<div class="cartao"><span class="rotulo">Mês a mês</span>');
      comValor.forEach(function (r) {
        var partes = [];
        if (r.brutoTotal !== null) partes.push("bruto " + reais(r.brutoTotal));
        if (r.carneLeao !== null) partes.push("60% a lançar " + reais(r.carneLeao));
        if (r.pago !== null) partes.push("imposto pago " + reais(r.pago));
        if (r.multaJuros) partes.push("multa/juros " + reais(r.multaJuros));
        if (r.recebido !== null) {
          partes.push("recebido Uber " + reais(r.recebido));
        }
        L.push(itemLista(r.mes, r.situacao, partes));
      });
      L.push('<p class="detalhe">Da aba Imposto de Renda da planilha ' +
        "2027. O DARF você gera e paga no Carnê-Leão Web — o app só " +
        "mostra.</p></div>");
    }
    el.innerHTML = L.join("");
  }

  // Multas: lista com status, data, descrição, gravidade/pontos,
  // valor, expiração dos pontos. Total e pontos somados das linhas.
  function renderMultas(d) {
    var el = $("multas-conteudo");
    if (!el || !d) return;
    var linhas = (Array.isArray(d.multas) ? d.multas : [])
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) {
        var gravidade = textoFlex(campoLinha(r, ["gravidade"]));
        var pontos = numeroFlexGeral(campoLinha(r, ["pontos"]));
        if (pontos === null) {
          var m = gravidade.match(/^(\d+)/);
          pontos = m ? parseInt(m[1], 10) : null;
        }
        return {
          status: textoFlex(campoLinha(r, ["status"])),
          data: campoLinha(r, ["data e hora"]),
          codigo: textoFlex(campoLinha(r, ["codigo ctb", "codigo"])),
          descricao: textoFlex(campoLinha(r, ["descricao", "infracao"])),
          gravidade: gravidade,
          pontos: pontos,
          valor: numeroFlexGeral(campoLinha(r, ["valor estimado", "valor"])),
          restantes: textoFlex(campoLinha(r, ["dias restantes", "restantes"])),
          expiracao: campoLinha(r, ["expiracao", "vencimento"])
        };
      })
      .filter(function (r) { return r.descricao || r.valor !== null; });
    if (!linhas.length) {
      el.innerHTML = cartaoVazio("Em construção",
        "As multas em aberto: pontos na CNH, valores e expiração de " +
        "cada uma. A planilha ainda não entrega a aba Multas pra esta " +
        "tela — nenhum número é mostrado aqui até a ligação ficar pronta.");
      return;
    }
    var totalValor = 0, totalPontos = 0, temValor = false, temPontos = false;
    linhas.forEach(function (r) {
      if (r.valor !== null) { totalValor += r.valor; temValor = true; }
      if (r.pontos !== null) { totalPontos += r.pontos; temPontos = true; }
    });
    var L = [];
    L.push('<div class="cartao destaque multas-destaque">' +
      '<span class="rotulo">Multas em aberto · ' + linhas.length + "</span>" +
      '<strong class="numero-grande">' +
      (temValor ? reais(totalValor) : "—") + "</strong>" +
      '<span class="detalhe">' +
      (temPontos ? totalPontos + " pontos somados se todas virarem " +
        "definitivas · " : "") +
      "valores estimados da aba Multas</span></div>");
    L.push('<div class="cartao"><span class="rotulo">Cada multa</span>');
    linhas.forEach(function (r) {
      var partes = [];
      if (r.data) partes.push(esc(dataFlex(r.data)));
      if (r.gravidade) partes.push("gravidade " + esc(r.gravidade));
      else if (r.pontos !== null) partes.push(r.pontos + " pontos");
      if (r.valor !== null) partes.push(reais(r.valor));
      if (r.expiracao) {
        partes.push("pontos expiram " + esc(dataFlex(r.expiracao)) +
          (r.restantes ? " (" + esc(r.restantes) + ")" : ""));
      }
      if (r.codigo) partes.push("CTB " + esc(r.codigo));
      L.push(itemLista(r.descricao || "Multa", r.status, partes));
    });
    L.push('<p class="detalhe">Da aba Multas da planilha 2027. ' +
      "Status e expiração são os da planilha — a situação oficial " +
      "continua no SNE/CNH.</p></div>");
    el.innerHTML = L.join("");
  }

  // Desempenho: autonomia/consumo do Dolphin GS mês a mês.
  function renderDesempenho(d) {
    var el = $("desempenho-conteudo");
    if (!el || !d) return;
    var linhas = (Array.isArray(d.desempenho) ? d.desempenho : [])
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) {
        return {
          mes: mesFlex(campoLinha(r, ["mes"])),
          carro: textoFlex(campoLinha(r, ["carro"])),
          km: numeroFlexGeral(campoLinha(r, ["km rodado no mes", "km rodado"])),
          energia: numeroFlexGeral(campoLinha(r,
            ["combustivel energia gasto", "energia gasto", "gasto no mes"])),
          unidade: textoFlex(campoLinha(r, ["unidade"])),
          custo: numeroFlexGeral(campoLinha(r, ["custo do combustivel"])),
          precoMedio: numeroFlexGeral(campoLinha(r, ["preco medio"])),
          consumo: numeroFlexGeral(campoLinha(r, ["consumo"])),
          custoKm: numeroFlexGeral(campoLinha(r, ["custo por km"])),
          autonomia: numeroFlexGeral(campoLinha(r, ["autonomia"])),
          kmPorPct: (function () {
            var v = numeroFlexGeral(campoLinha(r, ["km por %"]));
            var aut = numeroFlexGeral(campoLinha(r, ["autonomia"]));
            return v !== null ? v : (aut !== null ? aut / 100 : null);
          })()
        };
      })
      .filter(function (r) {
        return r.mes && !/^total/i.test(r.mes) &&
          ((r.km !== null && r.km > 0) || r.consumo !== null);
      });
    if (!linhas.length) {
      el.innerHTML = cartaoVazio("Em construção",
        "Desempenho e autonomia do Dolphin GS: km/kWh por mês, " +
        "autonomia com bateria cheia e custo de energia por km. " +
        "A planilha ainda não entrega essa aba pra esta tela — " +
        "nenhum número é mostrado aqui até a ligação ficar pronta.");
      return;
    }
    var ultimo = linhas[linhas.length - 1];
    var L = [];
    L.push('<div class="cartao destaque revisao-proxima">' +
      '<span class="rotulo">Autonomia com bateria cheia · ' +
      esc(ultimo.mes) + "</span>" +
      '<strong class="numero-grande">' +
      (ultimo.autonomia !== null
        ? Math.round(ultimo.autonomia).toLocaleString("pt-BR") + " km" : "—") +
      "</strong>" +
      '<span class="detalhe">' +
      [ultimo.consumo !== null
          ? "consumo " + num(ultimo.consumo, 2) + " km/kWh" : null,
       ultimo.custoKm !== null
          ? "energia " + reais(ultimo.custoKm) + "/km" : null,
       ultimo.kmPorPct !== null
          ? num(ultimo.kmPorPct, 2) + " km por % de bateria" : null]
        .filter(Boolean).join(" · ") +
      "</span></div>");
    L.push('<div class="cartao"><span class="rotulo">Mês a mês</span>');
    linhas.slice().reverse().forEach(function (r) {
      var partes = [];
      if (r.km !== null) {
        partes.push(Math.round(r.km).toLocaleString("pt-BR") + " km");
      }
      if (r.consumo !== null) partes.push(num(r.consumo, 2) + " km/kWh");
      if (r.autonomia !== null) {
        partes.push("autonomia " +
          Math.round(r.autonomia).toLocaleString("pt-BR") + " km");
      }
      if (r.custoKm !== null) partes.push(reais(r.custoKm) + "/km");
      if (r.energia !== null) {
        partes.push(num(r.energia, 2) + " " + esc(r.unidade || "kWh"));
      }
      if (r.custo !== null) partes.push("energia " + reais(r.custo));
      if (r.precoMedio !== null) {
        partes.push("preço médio " + reais(r.precoMedio) + "/kWh");
      }
      L.push(itemLista(r.mes, r.carro, partes));
    });
    L.push('<p class="detalhe">Da aba Desempenho e Autonomia do ' +
      "Carro da planilha 2027, calculada dos diários.</p></div>");
    el.innerHTML = L.join("");
  }

  // Ranking: só recordes do ano + piores do ano (inverso), 10 cada.
  // API: ranking={ano:[cab. linha 5], piores:[cab. linha 145]}.
  // ATENÇÃO: apiLinhas_ lê TODAS as linhas abaixo do cabeçalho, então
  // ranking.ano traz também o bloco mês a mês (cab. linha 18) e as
  // notas da aba, remapeados nas colunas do ano (categoria vira o mês,
  // recorde vira o texto da categoria...) — e também o bloco piores
  // (linha 144+). Por isso o filtro é por lista branca sobre a
  // categoria LIMPA: na planilha ela vem com emoji e numeração
  // ("🥇 1. Maior Lucro Líquido", "📉 2. Menor Valor por KM") e duas
  // sem maior/menor ("💳 Ticket Médio (R$)", "🏁 Corridas
  // Concluídas"). Ano aceita maior/melhor/mais + ticket/corridas;
  // piores aceita menor/pior/menos — assim o bloco piores vazado no
  // fluxo do ano também fica fora. Valor tem que ser número ou tempo:
  // linha de mês/nota/cabeçalho não passa. Corta em 10 (tamanho do
  // bloco).
  function renderRanking(d) {
    var el = $("ranking-conteudo");
    if (!el || !d) return;
    var bruto = d.ranking;
    var ano = Array.isArray(bruto) ? bruto
      : (bruto && Array.isArray(bruto.ano) ? bruto.ano : []);
    var pioresBruto = (bruto && !Array.isArray(bruto) &&
      Array.isArray(bruto.piores)) ? bruto.piores : [];
    function categoriaLimpa(c) {
      // Tira emoji/símbolos do início e a numeração "1. " — o cartão
      // já tem ícone e posição próprios.
      return textoFlex(c).replace(/^[^A-Za-zÀ-ÿ]+/, "")
        .replace(/^\d+\.\s*/, "").trim();
    }
    function mapLinha(r) {
      return {
        categoria: categoriaLimpa(campoLinha(r, ["categoria"])),
        // Cru, sem textoFlex: número 38.955 virando texto "38.955"
        // era relido como milhar (38.955) — o bug da despesa.
        recorde: campoLinha(r,
          ["recorde do ano", "pior do ano", "recorde", "pior", "valor"]),
        data: campoLinha(r, ["data do recorde", "data"]),
        mes: textoFlex(campoLinha(r, ["mes do recorde", "mes"])),
        fonte: textoFlex(campoLinha(r, ["fonte"]))
      };
    }
    function filtrar(linhas, piores) {
      var vistas = {};
      var padrao = piores
        ? /^(menor|pior|menos)\b/
        : /^(maior|melhor|mais|ticket medio|corridas concluidas)\b/;
      return linhas.filter(function (r) {
        return r && typeof r === "object";
      }).map(mapLinha).filter(function (r) {
        var chave = chaveNorm(r.categoria).replace(/^\d+ /, "");
        if (!padrao.test(chave)) return false;
        var ehTempo = typeof r.recorde === "string" &&
          /^\d{1,3}:\d{2}(:\d{2})?$/.test(r.recorde.trim());
        if (!ehTempo && numeroFlexGeral(r.recorde) === null) return false;
        if (vistas[chave]) return false;
        vistas[chave] = true;
        return true;
      }).slice(0, 10);
    }
    var linhasAno = filtrar(ano, false);
    var linhasPiores = filtrar(pioresBruto, true);
    if (!linhasAno.length && !linhasPiores.length) {
      el.innerHTML = cartaoVazio("Em construção",
        "Os recordes do ano: maior lucro do dia, maior " +
        "R$/km, maior R$/hora, mais corridas e maior ticket, " +
        "com as datas. A planilha ainda não entrega a aba " +
        "Ranking da Jornada pra esta tela — nenhum número é " +
        "mostrado aqui até a ligação ficar pronta.");
      return;
    }
    function iconeRanking(categoria) {
      var cat = chaveNorm(categoria);
      if (/lucro/.test(cat)) return "🏆";
      if (/valor km|por km/.test(cat)) return "🛣️";
      if (/bruto|faturamento/.test(cat)) return "💰";
      if (/valor hora|por hora/.test(cat)) return "⏱️";
      if (/consumo|km kwh/.test(cat)) return "🔋";
      if (/tempo|online/.test(cat)) return "🕐";
      if (/ticket/.test(cat)) return "🎟️";
      if (/corrida/.test(cat)) return "🚗";
      if (/despesa|custo/.test(cat)) return "⚡";
      if (/\bkm\b/.test(cat)) return "📍";
      return "⭐";
    }
    function cartaoRanking(r, posicao, classe) {
      var meta = [];
      if (r.data) meta.push(esc(dataFlex(r.data)));
      if (r.mes) meta.push(esc(r.mes));
      return '<article class="ranking-card ' + classe +
        (posicao === 1 ? " ranking-card-topo" : "") + '">' +
        '<div class="ranking-card-cab">' +
        '<span class="ranking-posicao">' + posicao + "º</span>" +
        '<span class="ranking-icone" aria-hidden="true">' +
        iconeRanking(r.categoria) + "</span></div>" +
        '<span class="ranking-categoria">' + esc(r.categoria) +
        "</span>" +
        '<strong class="ranking-valor">' +
        esc(recordeFmt(r.categoria, r.recorde)) + "</strong>" +
        (meta.length
          ? '<span class="ranking-meta">' + meta.join(" · ") + "</span>"
          : "") +
        "</article>";
    }
    function secaoRanking(titulo, subtitulo, linhas, classe) {
      var html = '<section class="ranking-secao ' + classe + '">' +
        '<div class="ranking-secao-cab">' +
        '<h2 class="ranking-secao-titulo">' + titulo + "</h2>" +
        '<p class="ranking-secao-sub">' + subtitulo + "</p></div>" +
        '<div class="ranking-grade">';
      linhas.forEach(function (r, i) {
        html += cartaoRanking(r, i + 1, classe);
      });
      return html + "</div></section>";
    }
    var L = [];
    if (linhasAno.length) {
      L.push(secaoRanking("🥇 Recordes do ano",
        "Os melhores dias de 2027, categoria por categoria.",
        linhasAno, "ranking-ano"));
    }
    if (linhasPiores.length) {
      L.push(secaoRanking("📉 Piores do ano",
        "O inverso: os dias mais fracos de 2027.",
        linhasPiores, "ranking-piores"));
    } else if (linhasAno.length) {
      L.push('<section class="ranking-secao ranking-piores">' +
        '<div class="ranking-secao-cab">' +
        '<h2 class="ranking-secao-titulo">📉 Piores do ano</h2>' +
        '<p class="ranking-secao-sub">O inverso dos recordes — ' +
        "menor lucro, menor R$/km, menor bruto — entra aqui " +
        "assim que a planilha entregar esse bloco.</p></div>" +
        "</section>");
    }
    L.push('<p class="detalhe ranking-fonte">Da aba Ranking da ' +
      "Jornada da planilha 2027, calculada dos diários — só dias " +
      "trabalhados entram.</p>");
    el.innerHTML = L.join("");
  }

  // Jornada: Painel da Jornada mês a mês (cab. linha 4).
  function renderJornada(d) {
    var el = $("jornada-conteudo");
    if (!el || !d) return;
    var linhas = (Array.isArray(d.jornada) ? d.jornada : [])
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) {
        return {
          mes: mesFlex(campoLinha(r, ["mes"])),
          diasAtivos: numeroFlexGeral(campoLinha(r, ["dias ativos"])),
          diasParados: numeroFlexGeral(campoLinha(r,
            ["dias nao trabalhados"])),
          lucroDia: numeroFlexGeral(campoLinha(r,
            ["media de lucro diaria", "lucro diaria"])),
          faturamentoDia: numeroFlexGeral(campoLinha(r,
            ["faturamento diario"])),
          kmDia: numeroFlexGeral(campoLinha(r, ["km rodado dia", "km"])),
          corridasDia: numeroFlexGeral(campoLinha(r, ["corridas dia"])),
          valorCorrida: numeroFlexGeral(campoLinha(r,
            ["valor medio da corrida"])),
          horasDia: campoLinha(r, ["horas diaria"]),
          horasMes: campoLinha(r, ["horas trabalhadas"]),
          faturamentoHora: numeroFlexGeral(campoLinha(r,
            ["faturamento por hora"])),
          despesaDia: numeroFlexGeral(campoLinha(r,
            ["despesa com combustivel dia", "despesa"])),
          bonus: numeroFlexGeral(campoLinha(r, ["bonus"])),
          ticket: numeroFlexGeral(campoLinha(r, ["ticket medio"]))
        };
      })
      .filter(function (r) {
        return r.mes && !/^total/i.test(r.mes) &&
          ((r.diasAtivos !== null && r.diasAtivos > 0) ||
           (r.faturamentoDia !== null && r.faturamentoDia > 0));
      });
    if (!linhas.length) {
      el.innerHTML = cartaoVazio("Em construção",
        "O painel da jornada mês a mês: faturamento por hora, " +
        "lucro e km de cada mês, pra comparar os meses entre si. " +
        "A planilha ainda não entrega a aba Painel da Jornada pra " +
        "esta tela — nenhum número é mostrado aqui até a ligação " +
        "ficar pronta.");
      return;
    }
    var ultimo = linhas[linhas.length - 1];
    var L = [];
    L.push('<div class="cartao destaque revisao-proxima">' +
      '<span class="rotulo">Faturamento por hora · ' +
      esc(ultimo.mes) + "</span>" +
      '<strong class="numero-grande">' +
      (ultimo.faturamentoHora !== null
        ? reais(ultimo.faturamentoHora) + "/h" : "—") + "</strong>" +
      '<span class="detalhe">' +
      [ultimo.diasAtivos !== null
          ? inteiroFmt(ultimo.diasAtivos) + " dias ativos" : null,
       ultimo.faturamentoDia !== null
          ? "faturamento " + reais(ultimo.faturamentoDia) + "/dia" : null,
       ultimo.kmDia !== null
          ? inteiroFmt(ultimo.kmDia) + " km/dia" : null]
        .filter(Boolean).join(" · ") +
      "</span></div>");
    L.push('<div class="cartao"><span class="rotulo">Mês a mês</span>');
    linhas.slice().reverse().forEach(function (r) {
      var partes = [];
      if (r.diasAtivos !== null) partes.push(inteiroFmt(r.diasAtivos) + " dias ativos");
      if (r.lucroDia !== null) {
        partes.push("lucro médio " + reais(r.lucroDia) + "/dia");
      }
      if (r.faturamentoDia !== null) {
        partes.push("faturamento " + reais(r.faturamentoDia) + "/dia");
      }
      if (r.faturamentoHora !== null) {
        partes.push(reais(r.faturamentoHora) + "/h");
      }
      if (r.kmDia !== null) partes.push(inteiroFmt(r.kmDia) + " km/dia");
      if (r.corridasDia !== null) {
        partes.push(num(r.corridasDia, 1) + " corridas/dia");
      }
      if (r.ticket !== null) partes.push("ticket " + reais(r.ticket));
      if (r.horasMes !== null && r.horasMes !== "") partes.push("horas no mês " + esc(tempoFlex(r.horasMes, true)));
      if (r.despesaDia !== null) {
        partes.push("energia " + reais(r.despesaDia) + "/dia");
      }
      if (r.bonus) partes.push("bônus " + reais(r.bonus));
      L.push(itemLista(r.mes, "", partes));
    });
    L.push('<p class="detalhe">Da aba Painel da Jornada da ' +
      "planilha 2027, calculada dos diários. Médias diárias " +
      "dividem pelos dias ativos.</p></div>");
    el.innerHTML = L.join("");
  }

  // Revisão: aba Revisões da planilha (campo revisoes, linhas por
  // cabeçalho: "Revisão (km)", "Data agendada", "Data realizada",
  // "KM na revisão", Local, Consultor, Protocolo, "O que foi feito",
  // "Custo (R$)", Observações, Hora). Sem o campo = em construção,
  // nenhum número inventado. Odômetro atual: campo da API ou último
  // fechamento já conhecido.
  function renderRevisao(d) {
    var el = $("revisao-conteudo");
    if (!el || !d) return;
    function texto(v) {
      return v === null || v === undefined ? "" : String(v).trim();
    }
    function numeroFlex(v) {
      if (typeof v === "number" && isFinite(v)) return v;
      var t = texto(v).replace(/[^0-9,.-]/g, "");
      if (!t) return null;
      if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
      else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
      var n = parseFloat(t);
      return isFinite(n) ? n : null;
    }
    function kmFmt(v) {
      return v === null ? "—" : Math.round(v).toLocaleString("pt-BR") + " km";
    }
    function dataFmt(v) { return dataFlex(v); }
    function dataISO(v) {
      if (typeof v === "number" && isFinite(v) && v > 30000) {
        return new Date(Date.UTC(1899, 11, 30) +
          Math.floor(v) * 86400000).toISOString().slice(0, 10);
      }
      var t = texto(v);
      var iso = t.match(/^(\d{4}-\d{2}-\d{2})/);
      if (iso) return iso[1];
      var br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      return br ? br[3] + "-" + br[2] + "-" + br[1] : null;
    }
    var linhas = (Array.isArray(d.revisoes) ? d.revisoes : [])
      .filter(function (r) { return r && typeof r === "object"; })
      .map(function (r) {
        return {
          limite: numeroFlex(r["Revisão (km)"] != null ? r["Revisão (km)"]
            : (r.limiteKm != null ? r.limiteKm : r.kmLimite)),
          agendada: r["Data agendada"] != null ? r["Data agendada"] : r.dataAgendada,
          realizada: r["Data realizada"] != null ? r["Data realizada"] : r.dataRealizada,
          kmNaRevisao: numeroFlex(r["KM na revisão"] != null
            ? r["KM na revisão"] : r.kmNaRevisao),
          local: texto(r.Local || r.local),
          consultor: texto(r.Consultor || r.consultor),
          protocolo: texto(r.Protocolo || r.protocolo),
          feito: texto(r["O que foi feito"] || r.oQueFoiFeito),
          custo: numeroFlex(r["Custo (R$)"] != null ? r["Custo (R$)"] : r.custo),
          obs: texto(r["Observações"] || r.observacoes),
          hora: r.Hora != null ? r.Hora : r.hora
        };
      })
      .filter(function (r) { return r.limite > 0 || r.realizada; })
      .sort(function (a, b) { return (a.limite || 0) - (b.limite || 0); });
    if (!linhas.length) {
      el.innerHTML = '<div class="cartao">' +
        '<span class="rotulo">Em construção</span>' +
        '<p class="detalhe">A próxima revisão: km limite, quantos km ' +
        'faltam, ritmo e o histórico das revisões feitas.</p>' +
        '<p class="detalhe">A planilha ainda não entrega a aba Revisões ' +
        'pra esta tela — por enquanto, esses dados continuam na ' +
        'planilha 2027. Nenhum número é mostrado aqui até a ligação ' +
        'ficar pronta.</p></div>';
      return;
    }
    var odometro = (typeof d.odometroAtual === "number" && d.odometroAtual > 0)
      ? d.odometroAtual
      : (d.ultimoFechamentoPlanilha && d.ultimoFechamentoPlanilha.odoFinal) || null;
    var feitas = linhas.filter(function (r) { return r.realizada; });
    var abertas = linhas.filter(function (r) { return !r.realizada && r.limite > 0; });
    var proxima = null;
    for (var i = 0; i < abertas.length; i++) {
      if (!odometro || abertas[i].limite > odometro) { proxima = abertas[i]; break; }
    }
    if (!proxima && abertas.length) proxima = abertas[abertas.length - 1];
    var L = [];
    if (proxima) {
      var faltam = odometro !== null ? proxima.limite - odometro : null;
      var pct = odometro !== null && proxima.limite > 0
        ? Math.min(100, Math.max(0, (odometro / proxima.limite) * 100)) : null;
      var detalhe = [];
      if (odometro !== null) detalhe.push("odômetro atual " + kmFmt(odometro));
      if (proxima.agendada) {
        detalhe.push("agendada " + esc(dataFmt(proxima.agendada)) +
          (proxima.hora ? " às " + esc(horaEvento(proxima.hora)) : ""));
      }
      if (proxima.local) detalhe.push(esc(proxima.local));
      L.push('<div class="cartao destaque revisao-proxima">' +
        '<span class="rotulo">Próxima revisão · limite ' +
        kmFmt(proxima.limite) + '</span>' +
        '<strong class="numero-grande">' +
        (faltam === null ? kmFmt(proxima.limite)
          : faltam > 0 ? "faltam " + kmFmt(faltam) : "limite atingido") +
        '</strong>' +
        (pct !== null ? '<div class="barra-meta"><div style="width:' +
          pct + '%"></div></div>' : "") +
        (detalhe.length ? '<span class="detalhe">' +
          detalhe.join(" · ") + '</span>' : "") + '</div>');
      // Ritmo: com data agendada, km/dia até lá; sem data, estimativa
      // pela premissa de km/dia da meta (rotulada como premissa).
      var ritmo = null;
      var isoAgendada = dataISO(proxima.agendada);
      if (faltam > 0 && isoAgendada) {
        var dias = Math.round((new Date(isoAgendada + "T12:00:00") -
          new Date(hojeISO() + "T12:00:00")) / 86400000);
        if (dias > 0) {
          ritmo = { valor: kmFmt(faltam / dias) + "/dia",
            detalhe: "pra chegar no limite até " +
              esc(dataFmt(proxima.agendada)) + " (" + dias + " dia(s))" };
        }
      }
      if (!ritmo && faltam > 0 && d.metas && d.metas.kmDia > 0) {
        ritmo = { valor: "≈ " + Math.ceil(faltam / d.metas.kmDia) + " dias",
          detalhe: "no ritmo da premissa da meta (" +
            Math.round(d.metas.kmDia) + " km/dia) — estimativa, " +
            "não é data marcada" };
      }
      L.push('<div class="grade">');
      L.push('<div class="cartao"><span class="rotulo">Janela ideal</span>' +
        '<strong>' + kmFmt(proxima.limite - 900) + " a " +
        kmFmt(proxima.limite - 400) + '</strong>' +
        '<span class="detalhe">entre 900 e 400 km antes do limite</span></div>');
      if (ritmo) {
        L.push('<div class="cartao"><span class="rotulo">Ritmo</span>' +
          '<strong>' + ritmo.valor + '</strong>' +
          '<span class="detalhe">' + ritmo.detalhe + '</span></div>');
      }
      L.push('</div>');
      var seguintes = abertas.filter(function (r) {
        return r.limite > proxima.limite;
      });
      if (seguintes.length) {
        L.push('<div class="cartao"><span class="rotulo">Depois dela</span>' +
          '<p class="detalhe">' + seguintes.map(function (r) {
            return kmFmt(r.limite);
          }).join(" · ") + '</p></div>');
      }
    }
    if (feitas.length) {
      L.push('<div class="cartao"><span class="rotulo">Histórico · ' +
        feitas.length + ' feita(s)</span>');
      feitas.slice().reverse().forEach(function (r) {
        var titulo = [r.limite ? "Revisão " + kmFmt(r.limite) : "Revisão",
          dataFmt(r.realizada)].filter(Boolean).join(" · ");
        var partes = [];
        if (r.kmNaRevisao !== null) partes.push("feita com " + kmFmt(r.kmNaRevisao));
        if (r.custo !== null) partes.push(reais(r.custo));
        if (r.local) partes.push(esc(r.local));
        if (r.consultor) partes.push("consultor " + esc(r.consultor));
        if (r.protocolo) partes.push("protocolo " + esc(r.protocolo));
        L.push('<div class="revisao-historico-item"><strong>' +
          esc(titulo) + '</strong>' +
          (partes.length ? '<span class="detalhe">' +
            partes.join(" · ") + '</span>' : "") +
          (r.feito ? '<span class="detalhe">' + esc(r.feito) + '</span>' : "") +
          (r.obs ? '<span class="detalhe">' + esc(r.obs) + '</span>' : "") +
          '</div>');
      });
      L.push('<p class="detalhe">Da aba Revisões da planilha 2027.</p></div>');
    }
    el.innerHTML = L.join("");
  }

  // Inteligência: resumo estratégico só com o que a API já entrega
  // (metas, janeiro, custo fixo, revisão se vier). Sem dado = diz que
  // não tem, nunca inventa número.
  function renderInteligencia(d) {
    var el = $("inteligencia-conteudo");
    if (!el || !d) return;
    var metas = d.metas, jan = d.janeiro;
    var L = [];
    function cartao(rotulo, valor, detalhe, classe) {
      L.push('<div class="cartao"><span class="rotulo">' + rotulo +
        '</span><strong' + (classe ? ' class="' + classe + '"' : "") + ">" +
        valor + "</strong>" + (detalhe ? '<span class="detalhe">' + detalhe +
        "</span>" : "") + "</div>");
    }
    var hoje = new Date();
    var ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
    // Em dezembro/2026 o mês da planilha é janeiro/2027 (ainda não
    // começou): dias restantes contam o mês inteiro, sem fingir ritmo.
    var mesComecou = jan.comecou;
    var diasRestantes = mesComecou
      ? Math.max(0, ultimoDiaMes - hoje.getDate()) : ultimoDiaMes;
    var pctMes = metas.metaMensal > 0 ? (jan.bruto / metas.metaMensal) * 100 : 0;
    var falta = Math.max(0, metas.metaMensal - jan.bruto);
    L.push('<div class="cartao destaque"><span class="rotulo">Meta do mês · progresso</span>' +
      '<strong class="numero-grande">' + reais(jan.bruto) + "</strong>" +
      '<div class="barra-meta"><div style="width:' + Math.min(100, pctMes) +
      '%"></div></div><span class="detalhe">' + num(pctMes, 1) +
      "% da meta mensal de " + reais(metas.metaMensal) + " · " +
      jan.diasTrabalhados + " dia(s) trabalhado(s) · " +
      inteiroFmt(jan.km) + " km no mês</span></div>");
    L.push('<div class="grade">');
    cartao("Falta pra meta do mês", falta > 0 ? reais(falta) : "Meta batida 🎉",
      diasRestantes > 0 && falta > 0
        ? reais(falta / diasRestantes) + "/dia nos " + diasRestantes +
          " dia(s) restantes (meta diária " + reais(metas.metaDiaria) + ")"
        : "");
    if (mesComecou && jan.diasTrabalhados > 0) {
      var mediaDia = jan.bruto / jan.diasTrabalhados;
      cartao("Projeção no ritmo atual",
        reais(jan.bruto + mediaDia * diasRestantes),
        "média de " + reais(mediaDia) + "/dia trabalhado × " +
        diasRestantes + " dia(s) restantes + o já feito");
      cartao("Média por dia trabalhado", reais(mediaDia),
        "meta diária " + reais(metas.metaDiaria));
    } else {
      cartao("Projeção no ritmo atual", "—",
        "sem dias trabalhados no mês ainda — projeção entra com o primeiro fechamento");
    }
    if (jan.lucroLimpo) {
      cartao("Lucro limpo do mês", reais(jan.lucroLimpo),
        "do DIÁRIO UBER JAN da planilha", jan.lucroLimpo >= 0 ? "lucro" : "despesa");
    }
    var fixoDiario = jan.performanceDias && jan.performanceDias.length
      ? jan.performanceDias[jan.performanceDias.length - 1].custoFixoDia
      : null;
    var custoFixoExibir = fixoDiario > 0 ? fixoDiario : metas.custoFixoDia;
    cartao("Custo fixo do dia",
      custoFixoExibir > 0 ? reais(custoFixoExibir) : "—",
      custoFixoExibir > 0
        ? "do DIÁRIO, por dia — é o que entra no lucro limpo"
        : "a planilha ainda não entrega esse valor", "despesa");
    cartao("Meta diária · bruto", reais(metas.metaDiaria),
      reais(metas.metaHora) + "/h · " + reais(metas.metaKm) + "/km média · " +
      Math.round(metas.kmDia) + " km/dia de premissa");
    var rev = d.revisao;
    if (!rev && Array.isArray(d.revisoes)) {
      var odoRev = d.odometroAtual > 0 ? d.odometroAtual
        : (d.ultimoFechamentoPlanilha &&
           d.ultimoFechamentoPlanilha.odoFinal) || null;
      var abertasRev = d.revisoes.map(function (r) {
        return { limite: numeroFlexGeral(campoLinha(r, ["revisao km", "revisao"])),
                 realizada: textoFlex(campoLinha(r, ["data realizada"])) };
      }).filter(function (r) {
        return r.limite > 0 && !r.realizada &&
          (!odoRev || r.limite > odoRev);
      }).sort(function (x, y) { return x.limite - y.limite; });
      if (abertasRev.length) {
        rev = { kmLimite: inteiroFmt(abertasRev[0].limite),
          faltamKm: odoRev ? inteiroFmt(abertasRev[0].limite - odoRev) : null };
      }
    }
    if (rev) {
      var revTexto = typeof rev === "string" ? rev
        : [rev.data || rev.Data ? dataFlex(rev.data || rev.Data) : null,
           rev.local || rev.Local,
           rev.kmLimite ? "limite " + inteiroFmt(numeroFlexGeral(rev.kmLimite)) + " km" : null,
           rev.faltamKm != null ? "faltam " + inteiroFmt(numeroFlexGeral(rev.faltamKm)) + " km" : null]
          .filter(Boolean).join(" · ");
      cartao("Próxima revisão", esc(revTexto || "—"), "da planilha 2027");
    } else {
      cartao("Próxima revisão", "—",
        "a planilha ainda não entrega a revisão pra esta tela");
    }
    L.push("</div>");
    el.innerHTML = L.join("");
  }

  function seloFonte(texto, classe) {
    var selo = $("selo-fonte");
    if (!selo) return;
    selo.textContent = texto;
    selo.className = "selo " + classe;
  }

  // Pinta todas as telas com um conjunto de dados (do cache local ou
  // fresco da planilha — o caminho é o mesmo).
  function renderDados(d) {
    dadosPlanilha = d;
    var metas = d.metas;
    $("meta-diaria").textContent = reais(metas.metaDiaria);
    $("meta-mensal").textContent = reais(metas.metaMensal);
    $("meta-km").textContent = reais(metas.metaKm) + "/km";
    $("meta-hora").textContent = reais(metas.metaHora) + "/h";
    $("meta-km-dia").textContent = Math.round(metas.kmDia) + " km";
    $("meta-energia").textContent = reais(metas.custoEnergiaKm) + "/km";

    var hojeFmt = new Date().toLocaleDateString("pt-BR",
      { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
    $("hoje-data").textContent = "Hoje · " + hojeFmt;

    $("mes-bruto").textContent = reais(d.janeiro.bruto);
    $("mes-km").textContent = inteiroFmt(d.janeiro.km) + " km";
    $("mes-dias").textContent = d.janeiro.diasTrabalhados;
    var pct = metas.metaMensal > 0 ? (d.janeiro.bruto / metas.metaMensal) * 100 : 0;
     $("mes-barra").style.width = Math.min(100, pct) + "%";
    $("mes-meta-texto").textContent =
      num(pct, 1) + "% da meta mensal de " + reais(metas.metaMensal);
    $("mes-explicacao").textContent = d.janeiro.comecou
      ? "Números do DIÁRIO UBER JAN da planilha 2027."
      : "Janeiro/2027 está zerado na planilha — o mês começa no primeiro turno de 2027. Dezembro/2026 continua no app e na planilha 2026.";

    renderEventos(d.eventos);
    renderEventosTela(d.eventos);
    renderDiario(d);
    renderRevisao(d);
    renderImposto(d);
    renderMultas(d);
    renderDesempenho(d);
    renderRanking(d);
    renderJornada(d);
    renderInteligencia(d);
    // Preço de energia replicado da base (abertura/último fechamento)
    // se o registro já estava aberto antes dos dados chegarem.
    var regAberto = lerDia();
    if (regAberto && regAberto.precoEnergia == null && baseDoDia().precoEnergia) {
      regAberto.precoEnergia = baseDoDia().precoEnergia;
      salvarDia(regAberto);
    }
    atualizarTelaHoje();
    var reg = lerDia();
    atualizarProgressoMeta(reg ? (reg.ganhosUber || 0) + (reg.ganhos99 || 0) +
      (reg.bonusMissao || 0) : 0);
  }

  // ---------- Atualização automática com a planilha ----------
  // Abertura: cache local pinta NA HORA (selo "atualizando…") e a
  // busca fresca substitui quando chegar. Depois, com o app aberto
  // e visível, busca de novo a cada 30 segundos, ao voltar o foco/
  // visibilidade e ao tocar no selo — sem fechar e abrir o app.
  // Nunca interrompe digitação nem a gravação do fechamento: os
  // valores digitados e o foco são preservados no merge (só os
  // dados de leitura são repintados) e, gravando, adia pra depois.
  var INTERVALO_ATUALIZACAO_MS = 30 * 1000;
  var atualizandoDados = false;
  var atualizacaoPendente = false;
  var ultimaAtualizacaoOk = null; // Date da última busca que deu certo
  var jaCarregouUmaVez = false;
  var cacheLocal = window.DataLayer.cacheLocal();
  if (cacheLocal) {
    renderDados(cacheLocal.dados);
    jaCarregouUmaVez = true;
    if (cacheLocal.salvoEm) ultimaAtualizacaoOk = new Date(cacheLocal.salvoEm);
    seloFonte("atualizando…", "selo-atualizando");
  } else {
    document.body.classList.add("carregando");
    seloFonte("carregando…", "selo-atualizando");
  }

  // Hora da última atualização, sempre rotulada no selo pra não
  // parecer tempo corrido nem hora solta sem significado.
  function horaUltimaAtualizacao() {
    if (!ultimaAtualizacaoOk) return "";
    return " · atualizado às " + ultimaAtualizacaoOk.toLocaleTimeString("pt-BR",
      { hour: "2-digit", minute: "2-digit" });
  }

  // Fotografa o que está digitado (fechamento, calculadora, data)
  // pra repintura dos dados de leitura não apagar nem reformatar
  // campo no meio da digitação; devolve foco e cursor no fim.
  function fotografarDigitacao() {
    var foto = { valores: {}, focoId: null, inicio: null, fim: null };
    var regFoto = lerDia();
    document.querySelectorAll("main input, main select, main textarea")
      .forEach(function (el) {
        if (!el.id) return;
        // Sem registro aberto, a data volta a ser hoje sozinha.
        if (el.id === "dia-data-registro" && !regFoto) return;
        // Tempo online não manual acompanha a duração dos turnos:
        // só preserva se ele estiver digitando nele agora.
        if (el.id === "dia-tempo-online" && regFoto &&
            !regFoto.tempoOnlineManual &&
            document.activeElement !== el) return;
        foto.valores[el.id] = el.value;
      });
    var ativo = document.activeElement;
    if (ativo && ativo.id && foto.valores.hasOwnProperty(ativo.id)) {
      foto.focoId = ativo.id;
      try {
        foto.inicio = ativo.selectionStart;
        foto.fim = ativo.selectionEnd;
      } catch (e) { /* campo sem seleção (date/time/select) */ }
    }
    return foto;
  }
  function restaurarDigitacao(foto) {
    Object.keys(foto.valores).forEach(function (id) {
      var el = $(id);
      // Só restaura onde a repintura mudou o valor digitado; campo
      // que a planilha legitimamente atualiza não é input editável.
      if (el && el.value !== foto.valores[id]) el.value = foto.valores[id];
    });
    if (foto.focoId) {
      var elFoco = $(foto.focoId);
      if (elFoco && document.activeElement !== elFoco) {
        elFoco.focus();
        try {
          if (foto.inicio !== null) elFoco.setSelectionRange(foto.inicio, foto.fim);
        } catch (e) { /* idem */ }
      }
    }
  }

  function atualizarDadosPlanilha(forcar) {
    // Tela de senha aberta ou gravação do fechamento em andamento:
    // não busca agora (não empilha prompt nem compete com o POST);
    // fica pendente e roda assim que der.
    var telaSenha = $("tela-senha");
    if ((telaSenha && !telaSenha.hidden) ||
        (typeof gravandoDia !== "undefined" && gravandoDia)) {
      atualizacaoPendente = true;
      return;
    }
    if (atualizandoDados) { atualizacaoPendente = true; return; }
    // Foco/visibilidade logo depois de uma busca não rebate na
    // planilha; o toque no selo (forcar) sempre busca.
    if (!forcar && ultimaAtualizacaoOk &&
        Date.now() - ultimaAtualizacaoOk.getTime() < 15000) return;
    atualizandoDados = true;
    atualizacaoPendente = false;
    seloFonte("atualizando…", "selo-atualizando");
    window.DataLayer.carregar(true).then(function (d) {
      atualizandoDados = false;
      document.body.classList.remove("carregando");
      var foto = fotografarDigitacao();
      renderDados(d);
      restaurarDigitacao(foto);
      jaCarregouUmaVez = true;
      ultimaAtualizacaoOk = new Date();
      seloFonte("online" + horaUltimaAtualizacao(), "selo-vivo");
      var aviso = $("aviso-erro");
      if (aviso) aviso.hidden = true;
      if (atualizacaoPendente) {
        atualizacaoPendente = false;
        atualizarDadosPlanilha(true);
      }
    }).catch(function (e) {
      atualizandoDados = false;
      document.body.classList.remove("carregando");
      var aviso = $("aviso-erro");
      if (jaCarregouUmaVez) {
        // Falha numa atualização: mantém os dados que já estão na
        // tela, aviso discreto, próxima tentativa no ciclo normal.
        seloFonte("sem conexão" +
          (ultimaAtualizacaoOk ? horaUltimaAtualizacao() : " · dados salvos"),
          "selo-offline");
        aviso.hidden = false;
        aviso.className = "aviso-erro aviso-discreto";
        aviso.textContent = "Sem conexão com a planilha agora — mostrando " +
          "os últimos dados deste aparelho. A atualização tenta de novo " +
          "sozinha, ou toque no selo no topo.";
        return;
      }
      seloFonte("sem conexão", "selo-offline");
      aviso.hidden = false;
      aviso.className = "aviso-erro";
      aviso.textContent = "Não consegui ler a planilha 2027 agora (" + e.message +
        "). Confira a internet e toque no selo no topo pra tentar de novo. " +
        "Nenhum número de exemplo é mostrado no lugar. " +
        "O registro do dia continua neste aparelho; a gravação do " +
        "fechamento pede internet e pode ser tentada de novo.";
      $("hoje-data").textContent = "Sem conexão com a planilha 2027";
      $("hoje-progresso").textContent = "Meta indisponível sem conexão.";
      $("lista-eventos").innerHTML = '<p class="detalhe">Eventos indisponíveis sem conexão.</p>';
      $("proximos-eventos").hidden = true;
      $("eventos-conteudo").innerHTML =
        '<div class="cartao"><p class="detalhe">Eventos indisponíveis sem conexão com a planilha 2027.</p></div>';
      $("diario-conteudo").innerHTML =
        '<div class="cartao"><p class="detalhe">Diário indisponível sem conexão com a planilha 2027.</p></div>';
      $("ranking-conteudo").innerHTML =
        '<div class="cartao"><p class="detalhe">Ranking indisponível sem conexão com a planilha 2027.</p></div>';
      $("jornada-conteudo").innerHTML =
        '<div class="cartao"><p class="detalhe">Jornada indisponível sem conexão com a planilha 2027.</p></div>';
      $("inteligencia-conteudo").innerHTML =
        '<p class="detalhe">Inteligência indisponível sem conexão com a planilha 2027.</p>';
      atualizarTelaHoje();
    });
  }

  // Toque no selo força atualizar agora.
  var seloEl = $("selo-fonte");
  if (seloEl) seloEl.addEventListener("click", function () {
    atualizarDadosPlanilha(true);
  });
  // A cada 30 segundos com o app aberto e visível.
  setInterval(function () {
    if (document.visibilityState === "visible") atualizarDadosPlanilha(false);
  }, INTERVALO_ATUALIZACAO_MS);
  // Voltou pra frente (troca de app/aba, desbloqueio): atualiza já.
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") atualizarDadosPlanilha(false);
  });
  window.addEventListener("focus", function () {
    atualizarDadosPlanilha(false);
  });

  atualizarDadosPlanilha(true);

  atualizarTelaHoje();

  // ---------- Calculadora de carga ----------
  var CAPACIDADE = 44.9;
  var CURVA = [
    { ate: 66, kw: 66 },
    { ate: 85, kw: 44 },
    { ate: 95, kw: 27 },
    { ate: 100, kw: 13 }
  ];

  // Réplica da calculadora AppSheet calibrada (ver
  // ~/memory/topics/appsheet-charging-calculator.md): energia com
  // calibração 1,15, tempo com multiplicador 1,30 (1,04 e teto
  // totem×0,86 só para totem ≤30 kW sozinho), dividida = totem×0,47
  // na sessão inteira, sozinho ciclo 1 = MIN(66, totem×1,10) e
  // ciclos 2–4 = MIN(ciclo, totem nominal).
  function potenciaCiclo(indice, trechoKw, totem, dividida) {
    if (dividida) return Math.min(trechoKw, totem * 0.47);
    if (totem <= 30) return Math.min(trechoKw, totem * 0.86);
    if (indice === 0) return Math.min(trechoKw, totem * 1.10);
    return Math.min(trechoKw, totem);
  }

  function minutosTrecho(de, ate, totem, dividida) {
    var horas = 0, anterior = de;
    CURVA.forEach(function (trecho, i) {
      var fim = Math.min(ate, trecho.ate);
      if (fim > anterior) {
        horas += (((fim - anterior) / 100) * CAPACIDADE) /
          potenciaCiclo(i, trecho.kw, totem, dividida);
        anterior = fim;
      }
    });
    var fator = (!dividida && totem <= 30) ? 1.04 : 1.30;
    return horas * 60 * fator;
  }

  function calcularCarga() {
    // Campos abrem vazios (pedido dele 30/12): só calcula com
    // inicial, alvo e totem preenchidos; preço é opcional e sem
    // ele os custos ficam "—". Nada da carga é persistido.
    var brutoInicial = $("carga-inicial").value.trim().replace(",", ".");
    var brutoAlvo = $("carga-alvo").value.trim().replace(",", ".");
    var brutoTotem = $("carga-totem").value.trim().replace(",", ".");
    var brutoPreco = $("carga-preco").value.trim().replace(",", ".");
    var dividida = $("carga-dividida").checked;

    if (!brutoInicial || !brutoAlvo || !brutoTotem ||
        isNaN(parseFloat(brutoInicial)) || isNaN(parseFloat(brutoAlvo)) ||
        isNaN(parseFloat(brutoTotem)) || parseFloat(brutoTotem) <= 0) {
      $("carga-vazio").hidden = false;
      $("carga-vazio").textContent =
        "Informe bateria inicial, alvo e totem para calcular.";
      $("carga-tempo").textContent = "—";
      $("carga-termina").textContent = "Termina às —";
      $("carga-potencia").textContent = "— kW";
      $("carga-kwh").textContent = "—";
      $("carga-custo").textContent = "—";
      $("carga-custo-km").textContent = "—";
      $("carga-rende").textContent = "≈ — km";
      $("carga-sombra-inicio").style.width = "100%";
      $("carga-sombra-fim").style.width = "0%";
      $("carga-pino-inicial-txt").textContent = "—";
      $("carga-pino-alvo-txt").textContent = "—";
      $("carga-aviso-lento").hidden = true;
      return;
    }
    $("carga-vazio").hidden = true;

    var inicial = Math.max(0, Math.min(100, parseFloat(brutoInicial)));
    var alvo = Math.max(0, Math.min(100, parseFloat(brutoAlvo)));
    var totem = Math.max(1, parseFloat(brutoTotem));
    var preco = brutoPreco && !isNaN(parseFloat(brutoPreco))
      ? Math.max(0, parseFloat(brutoPreco)) : null;

    if (alvo <= inicial) {
      $("carga-vazio").hidden = false;
      $("carga-vazio").textContent =
        "O alvo precisa ser maior que a bateria inicial.";
      $("carga-tempo").textContent = "—";
      $("carga-termina").textContent = "Termina às —";
      $("carga-aviso-lento").hidden = true;
      return;
    }
    var minutos = Math.round(minutosTrecho(inicial, alvo, totem, dividida));
    var energiaBateria = Math.max(0, ((alvo - inicial) / 100) * CAPACIDADE);
    var energia = energiaBateria * 1.15; // kWh que o totem entrega
    var custo = preco === null ? null : energia * preco;
    var km = energiaBateria * 7.5; // rende: energia na bateria, sem 1,15

    // Linha de potência estimada: entrega efetiva limitada pela
    // curva do carro na % inicial.
    var efetiva = dividida ? totem * 0.47
      : totem <= 30 ? totem * 0.86
      : (totem >= 40 && totem <= 60) ? totem * 0.95
      : totem;
    var cicloInicial = CURVA[CURVA.length - 1].kw;
    for (var i = 0; i < CURVA.length; i++) {
      if (inicial < CURVA[i].ate) { cicloInicial = CURVA[i].kw; break; }
    }
    var potenciaEstimada = Math.round(Math.min(efetiva, cicloInicial));

    var termina = new Date(Date.now() + minutos * 60000);
    var horaTermina = String(termina.getHours()).padStart(2, "0") + ":" +
      String(termina.getMinutes()).padStart(2, "0");

    $("carga-tempo").textContent = minutos >= 60
      ? Math.floor(minutos / 60) + "h" + String(minutos % 60).padStart(2, "0")
      : minutos + " min";
    $("carga-kwh").textContent = num(energia, 2) + " kWh";
    $("carga-custo").textContent = custo === null ? "—" : reais(custo);
    $("carga-custo-km").textContent =
      custo !== null && km > 0 ? reais(custo / km) + "/km" : "—";
    $("carga-potencia").textContent = potenciaEstimada + " kW";
    $("carga-termina").textContent = "Termina às " + horaTermina +
      (termina.getDate() !== new Date().getDate() ? " (amanhã)" : "");
    $("carga-rende").textContent = "≈ " + Math.round(km) + " km";

    // Barra visual inicial→alvo sobre os trechos da curva:
    // sombra fora do intervalo e pinos nas duas pontas.
    $("carga-sombra-inicio").style.width = inicial + "%";
    $("carga-sombra-fim").style.width = (100 - alvo) + "%";
    $("carga-pino-inicial").style.left = inicial + "%";
    $("carga-pino-alvo").style.left = alvo + "%";
    $("carga-pino-inicial-txt").textContent = Math.round(inicial) + "%";
    $("carga-pino-alvo-txt").textContent = Math.round(alvo) + "%";

    var aviso = $("carga-aviso-lento");
    if (alvo > 85) {
      var minutosLento = Math.round(
        minutosTrecho(Math.max(85, inicial), alvo, totem, dividida));
      aviso.hidden = false;
      aviso.textContent = "⚠️ Trecho lento " + num(Math.max(85, inicial), 1) +
        "%→" + num(alvo, 1) + "%: ≈ " + minutosLento + " min desse tempo.";
    } else {
      aviso.hidden = true;
      aviso.textContent = "";
    }
  }

  ["carga-inicial", "carga-alvo", "carga-totem", "carga-preco", "carga-dividida"]
    .forEach(function (id) { $(id).addEventListener("input", calcularCarga); });
  calcularCarga();

  // ---------- Atualização de código do app ----------
  // Separada da atualização de DADOS da planilha (30s, selo no
  // topo): aqui é versão nova do próprio app publicada. O service
  // worker novo baixa e fica "waiting" sem entrar sozinho; o app
  // mostra o aviso "Nova versão disponível · atualizar" e só
  // recarrega no toque — nunca sozinho, e nem no toque se estiver
  // no meio do fechamento/gravação do dia.
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    var registroSW = null;
    var recarregandoPorVersaoNova = false;

    function mostrarAvisoNovaVersao() {
      // Sem controlador = primeira instalação, não é atualização.
      if (!navigator.serviceWorker.controller) return;
      var aviso = $("aviso-nova-versao");
      if (aviso) aviso.hidden = false;
    }

    function vigiarInstalando(worker) {
      if (!worker) return;
      worker.addEventListener("statechange", function () {
        if (worker.state === "installed") mostrarAvisoNovaVersao();
      });
    }

    function verificarNovaVersao() {
      if (!registroSW) return;
      registroSW.update().then(function () {
        if (registroSW.waiting) mostrarAvisoNovaVersao();
      }).catch(function () { /* sem rede: tenta no próximo ciclo */ });
    }

    navigator.serviceWorker.addEventListener("controllerchange", function () {
      // Só recarrega quando a troca foi pedida pelo toque no aviso.
      if (!recarregandoPorVersaoNova) return;
      recarregandoPorVersaoNova = false;
      location.reload();
    });

    var avisoVersaoEl = $("aviso-nova-versao");
    if (avisoVersaoEl) avisoVersaoEl.addEventListener("click", function () {
      var blocoFechamento = $("bloco-fechamento");
      var noFechamento = (typeof gravandoDia !== "undefined" && gravandoDia) ||
        (blocoFechamento && !blocoFechamento.hidden);
      if (noFechamento) {
        // Não recarrega no meio do fechamento: o aviso fica e o
        // detalhe explica; depois de confirmar, o toque funciona.
        var detalhe = $("aviso-nova-versao-detalhe");
        if (detalhe) detalhe.textContent =
          "Termine o fechamento do dia primeiro — depois toque aqui de novo pra atualizar.";
        return;
      }
      recarregandoPorVersaoNova = true;
      var esperando = registroSW && registroSW.waiting;
      if (esperando) {
        // Ativa a versão nova; o controllerchange recarrega a página.
        esperando.postMessage({ type: "SKIP_WAITING" });
        // Rede de segurança: se o evento não vier, recarrega direto.
        setTimeout(function () {
          if (recarregandoPorVersaoNova) location.reload();
        }, 3000);
      } else {
        location.reload();
      }
    });

    navigator.serviceWorker.register("sw.js").then(function (reg) {
      registroSW = reg;
      // Versão nova já baixada de uma abertura anterior.
      if (reg.waiting) mostrarAvisoNovaVersao();
      reg.addEventListener("updatefound", function () {
        vigiarInstalando(reg.installing);
      });
      // Verificar ao abrir e a cada 5 minutos com o app visível.
      verificarNovaVersao();
      setInterval(function () {
        if (document.visibilityState === "visible") verificarNovaVersao();
      }, 5 * 60 * 1000);
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") verificarNovaVersao();
      });
    }).catch(function () { /* segue sem offline */ });
  }
})();
