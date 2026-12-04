# HMI — Estação de Pasteurização (protótipo)

Ecrã de operação para uma estação de pasteurização de uma linha de processamento alimentar, construído em HTML, CSS, JavaScript e SVG. Sem frameworks, sem dependências, sem build: abre e funciona.

![Vista de processo e tendência](docs/preview.png)

![Alarme de sobretemperatura ativo](docs/alarme.png)

O objetivo não é imitar um software de supervisão, é mostrar o raciocínio de desenho que está por trás de um HMI: hierarquia de alarmes, cor reservada para estado, leitura à distância, valores com tendência e não só instantâneos.

## O que está implementado

- **Vista de processo** com tanque, válvula, bomba e permutador; nível com superfície animada, rotor da bomba a girar quando há caudal, caudal animado na tubagem.
- **Tendência** de temperatura dos últimos 60 s, com linha de limite alto (82 °C).
- **Alarmes** com prioridade (crítico, alto, baixo), hora de entrada, reconhecimento individual e histerese — o alarme não oscila quando o valor anda em cima do limite.
- **Faixa de alarme** no topo, primeiro nível da hierarquia, com reconhecimento direto.
- **Cenários de simulação**: sobretemperatura, nível baixo, falha de bomba e regresso ao normal.
- Navegação por teclado nos equipamentos, `aria-live` na faixa de alarme, respeito por `prefers-reduced-motion`.

## Como correr

```bash
# na pasta do projeto
python3 -m http.server 8000
# abrir http://localhost:8000
```

Ou com a extensão Live Server do VS Code: botão direito em `index.html` → *Open with Live Server*.

Abrir `index.html` diretamente com duplo clique também funciona, porque todos os caminhos são relativos.

## Estrutura

```
index.html        estrutura do ecrã (SVG do processo, tendência, lista de alarmes)
css/styles.css    paleta, grelha, estados, responsivo
js/sim.js         modelo do processo (valores, ruído, cenários)
js/app.js         pintura, motor de alarmes, desenho da tendência
```

## Decisões de desenho

| Decisão | Porquê |
|---|---|
| Fundo escuro `#10151a` | Sala de controlo com iluminação baixa; reduz fadiga em turnos longos. |
| Cor só para estado | Cinza = parado/normal, verde = em curso, âmbar = atenção, vermelho = alarme. Nada de cor decorativa. |
| Números tabulares | Valores alinhados e estáveis, sem o texto a “dançar” a cada atualização. |
| Alarme com prioridade e reconhecimento | Segue a lógica da ISA-18.2: o operador vê primeiro o que é crítico, e o alarme só desaparece quando a condição desaparece. |
| Histerese nos limites | Evita alarmes repetidos quando o valor oscila em torno do limite — o problema mais comum num HMI mal configurado. |
| Sem animação gratuita | Só o que representa movimento real (caudal, rotor). O resto é estático. |

## Limites, ditos de forma clara

- Não é um HMI real: não fala com PLC, não usa WinCC nem TIA Portal. Os valores vêm de `js/sim.js`.
- Não substitui um SCADA: não há histórico persistente, gestão de utilizadores nem auditoria.
- O objetivo é demonstrar desenho de interface e modelo de alarmes, não integração industrial.

## Próximos passos possíveis

- Faceplates reutilizáveis (um componente por tipo de equipamento).
- Modo manual/auto com confirmação de comandos.
- Histórico de alarmes com filtro por período e por tag.
- Tema claro para salas com luz natural.
- Versão em inglês (i18n simples por dicionário).
