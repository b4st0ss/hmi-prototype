/* ------------------------------------------------------------------
   sim.js — simulação do processo
   Não há PLC aqui: os valores aproximam-se de um alvo com ruído,
   para que a interface tenha comportamento realista (subida lenta,
   oscilação, resposta a falhas) sem depender de hardware.
   ------------------------------------------------------------------ */

const HMISim = (() => {
  const baseline = { level: 58, temp: 74, flow: 1240, pressure: 2.4 };

  const state = {
    level: baseline.level,
    temp: baseline.temp,
    flow: baseline.flow,
    pressure: baseline.pressure,
    pumpOn: true,
    valveOpen: true,
    scenario: "normal",
  };

  let target = { ...baseline };

  function noise(scale) {
    return (Math.random() - 0.5) * scale;
  }

  function approach(current, goal, rate) {
    return current + (goal - current) * rate;
  }

  const scenarios = {
    normal() {
      state.pumpOn = true;
      state.valveOpen = true;
      target = { ...baseline };
    },

    /* temperatura sobe acima do limite alto e estabiliza perto do muito alto */
    overheat() {
      state.pumpOn = true;
      state.valveOpen = true;
      target = { level: 52, temp: 88.5, flow: 1180, pressure: 2.6 };
    },

    /* nível cai para a zona baixa; a bomba continua a puxar */
    lowlevel() {
      state.pumpOn = true;
      state.valveOpen = true;
      target = { level: 9, temp: 76, flow: 1120, pressure: 2.1 };
    },

    /* bomba para: caudal a zero, pressão cai, nível sobe (sem descarga) */
    pumpfail() {
      state.pumpOn = false;
      state.valveOpen = true;
      target = { level: 84, temp: 68, flow: 0, pressure: 0.8 };
    },
  };

  function tick() {
    const rate = state.scenario === "pumpfail" ? 0.07 : 0.12;

    state.level = approach(state.level, target.level, rate) + noise(0.25);
    state.temp = approach(state.temp, target.temp, rate) + noise(0.22);
    state.flow = approach(state.flow, target.flow, rate) + noise(6);
    state.pressure = approach(state.pressure, target.pressure, rate) + noise(0.02);

    state.level = Math.min(100, Math.max(0, state.level));
    state.temp = Math.min(140, Math.max(0, state.temp));
    state.flow = Math.max(0, state.flow);
    state.pressure = Math.max(0, state.pressure);

    return state;
  }

  function setScenario(name) {
    if (!scenarios[name]) return;
    state.scenario = name;
    scenarios[name]();
  }

  return {
    state,
    tick,
    setScenario,
    scenarios: Object.keys(scenarios),
  };
})();
