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

## Como instalar no Windows

1. Baixe o projeto (botão verde **Code → Download ZIP**) e extraia a pasta onde quiser.
2. Dê dois cliques em **`instalar.bat`**.
3. Pronto: o ícone **Bolso** aparece na Área de Trabalho e no menu Iniciar. É só clicar para abrir.

O Bolso abre em janela própria (modo aplicativo do Edge ou do Chrome) e funciona sem internet.
Os dados ficam salvos no seu computador. Se mudar a pasta de lugar, rode o `instalar.bat` de novo.
Para tirar os atalhos, use o `desinstalar.bat`.

## Estrutura

```
bolso/
├── instalar.bat      (cria o ícone na Área de Trabalho e no menu Iniciar)
├── desinstalar.bat
├── index.html
├── manifest.json     (dados do app instalável)
├── sw.js             (funciona offline)
├── icons/
├── css/style.css
└── js/app.js
```

---

Desenvolvido por **Victor Salvalagio**.
