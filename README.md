# Bolso — Finanças pessoais

App web para controlar o dinheiro do mês: gastos do dia a dia, contas fixas e compras parceladas, com aviso quando uma conta vence.

## Funcionalidades

- **Painel do mês:** sobra prevista, entradas, saídas e contas a pagar.
- **Gráfico de gastos por categoria.**
- **Lançamentos:** adicionar, editar, apagar e buscar gastos e receitas.
- **Vencimentos:** contas que repetem todo mês e compras parceladas (ex.: parcela 4 de 10). Ao marcar como paga, o valor vira um gasto do mês.
- **Avisos no canto da tela** quando uma conta vence hoje, está atrasada ou vai vencer (antecedência configurável).
- **Calendário** do mês com os vencimentos e gastos de cada dia.
- **Google Agenda:** botão que cria o lembrete mensal da conta na sua agenda.
- **Relatórios** dos últimos 6 meses.
- **Backup** dos dados (copiar e restaurar).

## Tecnologias

HTML, CSS e JavaScript puro, sem frameworks. PWA (app instalável com service worker). Os dados ficam salvos no navegador (localStorage).

## Como usar

Acesse o site publicado no GitHub Pages e clique em **Instalar aplicativo** no Chrome ou no Edge.
Ele aparece no menu Iniciar (ou na tela do celular) e abre em janela própria, mesmo sem internet.

Também dá para abrir o `index.html` direto no navegador.

## Estrutura

```
bolso/
├── index.html
├── manifest.json     (dados do app instalável)
├── sw.js             (funciona offline)
├── icons/
├── css/style.css
└── js/app.js
```

---

Desenvolvido por **Victor Salvalagio**.
