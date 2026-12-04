/* ------------------------------------------------------------------
   app.js — ligação entre o modelo (sim.js) e o ecrã
   Três responsabilidades: pintar valores, avaliar alarmes,
   desenhar a tendência.
   ------------------------------------------------------------------ */

const $ = (sel) => document.querySelector(sel);

const el = {
  clock: $("#clock"),
  modeChip: $("#modeChip"),
  connChip: $("#connChip"),
  lastUpdate: $("#lastUpdate"),

  valve: $("#valve"),
  valveState: $("#valveState"),
  tankFill: $("#tankFill"),
  levelLine: $("#levelLine"),
  tankLevelText: $("#tankLevelText"),
  pump: $("#pump"),
  pumpState: $("#pumpState"),
  ttValue: $("#ttValue"),
  ftValue: $("#ftValue"),
  ptValue: $("#ptValue"),

  trendLine: $("#trendLine"),
  trendArea: $("#trendArea"),
  trendDot: $("#trendDot"),

  alarmBanner: $("#alarmBanner"),
  bannerTitle: $("#bannerTitle"),
  bannerDetail: $("#bannerDetail"),
  bannerAck: $("#bannerAck"),
  alarmList: $("#alarmList"),
  alarmEmpty: $("#alarmEmpty"),
  alarmCount: $("#alarmCount"),
  panelHint: $(".panel-hint"),
};

/* ---------------- tendência ---------------- */
const HISTORY = 60;
const temps = Array.from({ length: HISTORY }, () => HMISim.state.temp);

const CHART = { x0: 48, x1: 500, yTop: 30, yBottom: 195, tMin: 55, tMax: 100 };

const tempToY = (t) => {
  const clamped = Math.min(CHART.tMax, Math.max(CHART.tMin, t));
  const ratio = (clamped - CHART.tMin) / (CHART.tMax - CHART.tMin); // 0 = 55 °C
  return CHART.yBottom - ratio * (CHART.yBottom - CHART.yTop);
};

function drawTrend() {
  const step = (CHART.x1 - CHART.x0) / (HISTORY - 1);
  const points = temps.map((t, i) => [CHART.x0 + i * step, tempToY(t)]);

  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  el.trendLine.setAttribute("d", line);

  const area = `${line} L ${CHART.x1} ${CHART.yBottom} L ${CHART.x0} ${CHART.yBottom} Z`;
  el.trendArea.setAttribute("d", area);

  const [lx, ly] = points[points.length - 1];
  el.trendDot.setAttribute("cx", lx.toFixed(1));
  el.trendDot.setAttribute("cy", ly.toFixed(1));
}

/* ---------------- alarmes ----------------
   Limites com histerese: o alarme entra num valor e só sai
   depois de a grandeza recuperar, para não oscilar no limite.
   ------------------------------------------ */
const RULES = [
  {
    id: "TT-101-HH",
    tag: "TT-101",
    prio: "critico",
    label: "Temperatura muito alta",
    detail: () => `T-101 a ${HMISim.state.temp.toFixed(1)} °C (limite 88 °C)`,
    enter: () => HMISim.state.temp >= 88,
    clear: () => HMISim.state.temp <= 86,
  },
  {
    id: "TT-101-H",
    tag: "TT-101",
    prio: "alto",
    label: "Temperatura acima do limite",
    detail: () => `T-101 a ${HMISim.state.temp.toFixed(1)} °C (limite 82 °C)`,
    enter: () => HMISim.state.temp >= 82,
    clear: () => HMISim.state.temp <= 80,
  },
  {
    id: "LT-101-L",
    tag: "LT-101",
    prio: "alto",
    label: "Nível baixo no tanque",
    detail: () => `T-101 a ${HMISim.state.level.toFixed(0)} % (limite 15 %)`,
    enter: () => HMISim.state.level <= 15,
    clear: () => HMISim.state.level >= 18,
  },
  {
    id: "PT-101-L",
    tag: "PT-101",
    prio: "baixo",
    label: "Pressão abaixo do esperado",
    detail: () => `${HMISim.state.pressure.toFixed(2)} bar (mínimo 1.5 bar)`,
    enter: () => HMISim.state.pressure <= 1.5,
    clear: () => HMISim.state.pressure >= 1.8,
  },
  {
    id: "P-201-OFF",
    tag: "P-201",
    prio: "critico",
    label: "Bomba parada com linha em carga",
    detail: () => "P-201 sem sinal de marcha; caudal a 0 L/h",
    enter: () => !HMISim.state.pumpOn && HMISim.state.level > 20,
    clear: () => HMISim.state.pumpOn,
  },
];

const PRIO_ORDER = { critico: 0, alto: 1, baixo: 2 };
const active = new Map(); // id -> { rule, since, acked }

function nowTime() {
  return new Date().toLocaleTimeString("pt-PT", { hour12: false });
}

function evaluate() {
  RULES.forEach((rule) => {
    const entry = active.get(rule.id);
    if (!entry && rule.enter()) {
      active.set(rule.id, { rule, since: nowTime(), acked: false });
    } else if (entry && rule.clear()) {
      active.delete(rule.id);
    }
  });
}

function renderAlarms() {
  const list = [...active.values()].sort(
    (a, b) => PRIO_ORDER[a.rule.prio] - PRIO_ORDER[b.rule.prio]
  );

  el.alarmList.querySelectorAll(".alarm-item").forEach((n) => n.remove());
  el.alarmEmpty.hidden = list.length > 0;

  el.alarmCount.textContent = `${list.length} ${list.length === 1 ? "ativo" : "ativos"}`;
  el.alarmCount.classList.toggle("has-alarms", list.length > 0);

  list.forEach(({ rule, since, acked }) => {
    const li = document.createElement("li");
    li.className = "alarm-item" + (acked ? " is-acked" : "");
    li.dataset.prio = rule.prio;

    const prio = document.createElement("span");
    prio.className = "prio";

    const time = document.createElement("span");
    time.className = "alarm-time";
    time.textContent = since;

    const text = document.createElement("span");
    text.className = "alarm-text";
    const strong = document.createElement("strong");
    strong.textContent = rule.label;
    const sub = document.createElement("span");
    sub.textContent = `${rule.tag} · ${rule.detail()}`;
    text.append(strong, sub);

    const ack = document.createElement("button");
    ack.type = "button";
    ack.className = "btn btn-ack";
    ack.textContent = "Reconhecer";
    ack.disabled = acked;
    ack.addEventListener("click", () => {
      const entry = active.get(rule.id);
      if (entry) entry.acked = true;
      renderAlarms();
      renderBanner();
    });

    li.append(prio, time, text, ack);
    el.alarmList.append(li);
  });

  renderBanner(list);
}

function renderBanner(list = [...active.values()]) {
  const pending = list
    .filter((e) => !e.acked)
    .sort((a, b) => PRIO_ORDER[a.rule.prio] - PRIO_ORDER[b.rule.prio])[0];

  if (!pending) {
    el.alarmBanner.hidden = true;
    return;
  }

  el.alarmBanner.hidden = false;
  el.bannerTitle.textContent = pending.rule.label;
  el.bannerDetail.textContent = `${pending.rule.tag} · ${pending.rule.detail()} · ${pending.since}`;
  el.bannerAck.onclick = () => {
    const entry = active.get(pending.rule.id);
    if (entry) entry.acked = true;
    renderAlarms();
    renderBanner();
  };
}

/* ---------------- pintura principal ---------------- */
function renderProcess() {
  const s = HMISim.state;

  // tanque: 100 % corresponde à altura interior do vaso (140 px)
  const fillHeight = (s.level / 100) * 140;
  el.tankFill.setAttribute("y", (246 - fillHeight).toFixed(1));
  el.tankFill.setAttribute("height", fillHeight.toFixed(1));
  el.levelLine.setAttribute("y1", (246 - fillHeight).toFixed(1));
  el.levelLine.setAttribute("y2", (246 - fillHeight).toFixed(1));
  el.tankLevelText.textContent = `${s.level.toFixed(0)} %`;

  el.ttValue.textContent = `${s.temp.toFixed(1)} °C`;
  el.ftValue.textContent = `${Math.round(s.flow).toLocaleString("pt-PT")} L/h`;
  el.ptValue.textContent = `${s.pressure.toFixed(2)} bar`;

  // válvula
  el.valve.classList.toggle("valve-open", s.valveOpen);
  el.valveState.textContent = s.valveOpen ? "ABERTA" : "FECHADA";
  el.valveState.classList.toggle("is-idle", !s.valveOpen);

  // bomba
  const running = s.pumpOn && s.flow > 20;
  document.body.classList.toggle("running", running);
  el.pumpState.textContent = s.pumpOn ? "EM CURSO" : "PARADA";
  el.pumpState.classList.toggle("is-idle", !s.pumpOn);
  el.pumpState.classList.toggle("is-alarm", !s.pumpOn);

  // temperatura acima do limite pinta o valor a vermelho
  const high = s.temp >= 82;
  el.ttValue.style.fill = high ? "var(--alarm)" : "";
  el.tankLevelText.style.fill = s.level <= 15 ? "var(--alarm)" : "";
}

/* ---------------- ciclo ---------------- */
function tick() {
  HMISim.tick();
  temps.push(HMISim.state.temp);
  if (temps.length > HISTORY) temps.shift();

  renderProcess();
  drawTrend();
  evaluate();
  renderAlarms();

  const t = nowTime();
  el.clock.textContent = t;
  el.lastUpdate.textContent = `Atualizado ${t}`;
}

/* ---------------- interação ---------------- */
const DEVICE_INFO = {
  valve: () => `V-101 · válvula de entrada · ${HMISim.state.valveOpen ? "aberta" : "fechada"}`,
  tank: () => `T-101 · tanque de processo · nível ${HMISim.state.level.toFixed(0)} % · ${HMISim.state.temp.toFixed(1)} °C`,
  pump: () => `P-201 · bomba centrífuga · ${HMISim.state.pumpOn ? "em curso" : "parada"} · ${Math.round(HMISim.state.flow)} L/h`,
  heater: () => `E-101 · permutador de calor · saída a ${HMISim.state.temp.toFixed(1)} °C`,
};

Object.entries(DEVICE_INFO).forEach(([id, describe]) => {
  const node = document.getElementById(id);
  if (!node) return;
  const show = () => {
    el.panelHint.textContent = describe();
  };
  node.addEventListener("click", show);
  node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      show();
    }
  });
});

document.querySelectorAll("[data-scenario]").forEach((btn) => {
  btn.addEventListener("click", () => {
    HMISim.setScenario(btn.dataset.scenario);
    el.panelHint.textContent = `Cenário: ${btn.textContent.toLowerCase()}`;
  });
});

/* arranque */
drawTrend();
tick();
setInterval(tick, 1000);
