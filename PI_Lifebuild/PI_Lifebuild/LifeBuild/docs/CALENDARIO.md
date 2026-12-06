# Como fazer um calendário igual ao da imagem

Referência: card "Trip Dates" — cabeçalho com selo, campos De/Até, mês + ano, iniciais `M T W T F S S`,
faixa de seleção, atalhos (chips) e "Clear". No LifeBuild ele está em `templates/app.html` (`#viewCalendario`),
`static/app/app.js` (módulo "CALENDÁRIO") e `static/app/app.css` (bloco V3).

## 1. Estrutura (HTML)
Três camadas, de fora para dentro:
1. **Card cinza** (`.cal-card`, raio 28px) — título + selo (`.cal-badge`) no topo e os chips na base.
2. **Superfície branca** (`.cal-surface`, raio 22px) — campos De/Até, linha do mês e a grade.
3. **Grade** (`.calendar-grid`): `display:grid; grid-template-columns:repeat(7,1fr)`. Os 7 primeiros filhos são as iniciais
   dos dias; depois vêm células vazias (dias antes do dia 1) e um `<button class="cal-day">` por dia.

## 2. Montar a grade (JS)
- Semana começando na **segunda**: `lead = (new Date(ano, mes, 1).getDay() + 6) % 7` células vazias.
- Iniciais: `new Date(2024,0,1+i).toLocaleDateString(idioma,{weekday:'narrow'})` (1/1/2024 foi segunda) → `M T W T F S S`.
- Mês forte + ano suave: `<span>September</span><span class="cal-year"> 2026</span>` (o ano com cor secundária).
- Cada dia é um **botão** (acessível por teclado) com `data-date="YYYY-MM-DD"` e `aria-label` completo ("sexta, 4 de setembro: 2 rotinas").
- Só um botão fica no Tab (*roving tabindex*); as setas ←→↑↓ movem o foco (±1 e ±7 dias).

## 3. Estados de seleção (classes)
| Classe | Visual |
|---|---|
| `.is-today` | anel laranja fino no número |
| `.is-selected` (início e fim) | círculo laranja cheio + sombra + borda branca |
| `.in-range` | faixa suave (`::before`) atrás dos números |
| `.range-start` / `.range-end` | a faixa começa/termina no meio da célula (`left:50%` / `right:50%`) |
| `.range-single` | um dia só: sem faixa |

Truque da faixa: o número fica em `z-index:1` e a faixa é um `::before` de altura = diâmetro do círculo, ocupando a largura
da célula. Assim os círculos das pontas "saem" da faixa, como na imagem.

## 4. Seleção = `{ start, end }`
- **Clique**: `{ start: dia, end: dia }` (um dia).
- **Shift+clique**: mantém o início e muda o fim (intervalo). `selRange()` normaliza se o fim for anterior ao início.
- **Atalhos (chips)**: calculam o intervalo (`chipRange`): Hoje, Fim de semana (próx. sáb–dom), 3 dias, 1 semana, 2 semanas
  (a partir do início da seleção). O chip cujo intervalo é igual à seleção recebe `.is-active` (o "Weekend" amarelo da imagem).
- **Limpar**: `calSel = null` → cabeçalho volta a "—", painel mostra a dica e o botão fica desabilitado.
- Cabeçalho: `DE` = início, `ATÉ` = fim; o selo mostra quantas rotinas há na seleção (ou no mês, sem seleção).

## 5. Indicadores sutis
Antes de desenhar, indexe as tarefas por data: `byDate[iso] = [tarefas]` (já filtradas por `getFilteredTasks()`).
Se o dia tem tarefas, acrescente `<span class="cal-dots">` com até 3 `<i>` de 4px abaixo do número. Todas concluídas →
`.is-done` (cinza esmaecido). Como usa o mesmo filtro das outras abas, os pontos acompanham filtros e etiquetas.

## 6. O que fazer ao clicar no dia (painel)
`renderDayPanel()` lê `selRange()`, percorre os dias do intervalo e monta: título (data longa ou "início – fim"), resumo
("2 rotinas · 1 concluída"), e uma lista com **marcador de concluído**, título (abre os detalhes), **horário** (ou "Dia todo"),
**etiqueta** e **prioridade**. Em intervalo, as rotinas vêm agrupadas por dia. Botão "+ Adicionar rotina" abre o modal já
com as datas selecionadas.
- **Notebook (≥ 900px)**: painel ao lado do calendário (`grid 2 colunas`, `position:sticky`).
- **Tablet (700–899px)**: painel logo abaixo do calendário.
- **Telefone (< 700px)**: o mesmo elemento vira *bottom sheet* (`position:fixed; transform:translateY(106%)` → `.is-open`
  desliza para cima), com fundo escurecido, `Esc`/toque fora/✕ para fechar, e rolagem da página travada (`body.sheet-open`).

## 7. Estilo (tokens)
```css
--cal-accent:#ff9500;  --cal-accent-soft:#fff0c9;  --cal-accent-ink:#8a3b00;  --cal-badge-bg:#ffefb8;
.cal-card   { background:var(--color-soft); border-radius:28px; padding:14px }
.cal-surface{ background:var(--color-bg-alt); border-radius:22px; padding:20px }
.cal-num    { width:40px; height:40px; border-radius:50% }          /* alvo de toque confortável */
.cal-field.is-active::after{ width:72px; height:3px; background:var(--cal-accent) } /* sublinhado do campo ativo */
```
No tema escuro as variáveis `--cal-*` ganham versões translúcidas (`rgba(255,149,0,.2)`), mantendo contraste.

## 8. Checklist para reproduzir em outro projeto
1. Grade 7 colunas + botões por dia · 2. Segunda-feira primeiro · 3. Estado `{start,end}` · 4. Classes de faixa ·
5. Chips que só calculam intervalos · 6. Índice por data → pontinhos · 7. Painel que lê o mesmo estado ·
8. Bottom sheet no mobile · 9. `aria-label`/`aria-pressed`/teclado.
