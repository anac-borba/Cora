# Cora

[![Testes](https://github.com/anac-borba/Cora/actions/workflows/ci.yml/badge.svg)](https://github.com/anac-borba/Cora/actions/workflows/ci.yml)
![Cobertura 87%](https://img.shields.io/badge/cobertura-87%25-2ea44f)
[![CodeQL](https://github.com/anac-borba/Cora/actions/workflows/codeql.yml/badge.svg)](https://github.com/anac-borba/Cora/actions/workflows/codeql.yml)
![Node 22](https://img.shields.io/badge/node-22-339933)
![TypeScript](https://img.shields.io/badge/TypeScript-estrito-3178C6)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-555)
[![Release](https://img.shields.io/github/v/release/anac-borba/Cora)](https://github.com/anac-borba/Cora/releases)

*Read in English: [README.en.md](README.en.md)*

Painel pessoal de finanças que lê minha conta do Itaú pelo **Open Finance** e mostra para onde o dinheiro está indo, sem planilha manual. Funciona como app instalável (PWA) no iPhone e no Mac, e é **somente leitura**: não consegue mexer no dinheiro.

**[Abrir a demonstração](https://anac-borba.github.io/Cora/)** · dados fictícios, sem login

![A demonstração: tela inicial, calendário de gastos e conversa com a Penny](https://anac-borba.github.io/Cora/imagens/pt/demo.gif)

<p align="center">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/inicio-claro.png" width="100%" alt="Tela inicial no computador, tema claro: quanto ainda dá para gastar no mês">
</p>
<p align="center">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/inicio-escuro.png" width="49%" alt="Tela inicial no tema escuro">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/gastos.png" width="49%" alt="Calendário de gastos com as compras de cada dia">
</p>

<p align="center">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/celular-inicio.png" width="32%" alt="Início no celular">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/celular-gastos.png" width="32%" alt="Gastos no celular">
  <img src="https://anac-borba.github.io/Cora/imagens/pt/celular-penny.png" width="32%" alt="Conversa com a Penny no celular">
</p>

<sub>Modo demonstração, com valores fictícios. Estas imagens são refeitas sozinhas a cada versão publicada.</sub>

## O problema

Eu controlava meus gastos numa planilha do Excel, mas era tudo manual e eu esquecia de lançar as compras. O controle do app do banco não é personalizável e não mostra as compras do cartão. Então construí o meu.

## O que ele faz

- Mostra **quanto ainda posso gastar no mês**, por categoria
- Puxa as **transações** da conta e do cartão, com busca e filtros
- **Categoriza sozinho** e aprende com as minhas correções
- Detecta **gastos fixos** e **parcelas** em andamento, e mostra a **fatura de cada cartão**
- **Simula uma compra** nos próximos 13 meses (Pix, à vista ou parcelado)
- Acompanha **investimentos** e **metas**
- Manda **notificação** quando uma conta vence amanhã, uma assinatura sobe ou o orçamento está acabando
- Entra com **Face ID / Touch ID** ou senha
- Lê a **foto do cupom** no próprio aparelho, sem enviar a imagem
- Conversa em **texto livre** com a Penny: "gastei 89 na shein", "cabe um tênis de 200?", "compara dezembro com novembro", "quero juntar 5000 até junho", "desfaz"
- Funciona em **português e inglês**
- **Calendário** com todas as compras do mês e o que ainda vence
- **Relatório do mês em PDF**, com o resumo, as categorias comparadas à média e todas as transações
- **Exporta** todas as transações em CSV, que abre direto no Excel, e faz **backup** dos seus dados em JSON, com senha se você quiser
- Avisa quando uma categoria passa da **sua média** e calcula **quanto guardar por mês** para cada meta com prazo

## Arquitetura

```mermaid
flowchart LR
  app["App (PWA)<br/>HTML, CSS e JS"] -->|cookie assinado| api["Funções na Vercel<br/>TypeScript"]
  api -->|só leitura| pluggy["Pluggy<br/>Open Finance"]
  pluggy --> banco["Itaú"]
  api -->|opcional| redis["Upstash Redis<br/>metas e categorias"]
  demo["Demo no GitHub Pages"] -.->|mesmo app| mock["API simulada<br/>no navegador"]
```

As chaves do banco ficam só no servidor. A demo é um site estático, sem servidor nem chave por trás: ela usa as mesmas telas, e uma API simulada responde com dados fictícios.

## Resultado da categorização

Medido em 300 lançamentos fictícios, escritos no estilo de uma fatura e rotulados à mão ([`eval/transacoes.csv`](eval/transacoes.csv)). As regras foram ajustadas olhando 200 deles; os outros 100, de estabelecimentos diferentes, ficaram separados para o teste.

| Grupo de teste | Antes | Depois |
|---|---|---|
| Acerto automático (100 lançamentos) | 92% | **95%** |
| Segunda compra no mesmo lugar, após corrigir a primeira (50) | 94% | **96%** |

A avaliação revelou erros que passavam despercebidos: "im**posto**" virava Transporte, "**mercado** livre" virava Alimentação e "p**raia**" virava Saúde.

**Limites:** os dados são fictícios e a amostra é pequena, então o número serve para comparar versões, não para prever o acerto numa fatura real. No grupo de ajuste o acerto é de 100%, justamente porque as regras foram escritas olhando para ele. Para repetir: `npm run eval`.

## Decisões

| Decisão | Motivo | Custo |
|---|---|---|
| Sem dependências em produção, fora o leitor de cupom | Menos código de terceiros perto de dados bancários | Mais código para manter e testar |
| Front-end sem framework | Um app de uma pessoa, com poucas telas, abre rápido e leva pouco código ao celular | As telas montam HTML em texto, então todo dado de fora passa por uma função que escapa os caracteres |
| Regras em vez de IA para categorizar | Grátis, instantâneo e nenhuma compra sai para outro serviço | Estabelecimento desconhecido precisa de correção manual |
| Sessão em cookie assinado, com a lista de aparelhos no Redis | Dá para encerrar um aparelho só, e o Face ID dele, em Aparelhos conectados | Se o Redis cair, um aparelho encerrado volta a valer até ele responder |
| WebAuthn feito do zero | Eu queria entender como a passkey funciona por dentro | Em um produto com usuários, eu usaria uma biblioteca auditada |

Ameaças consideradas, proteções e limites conhecidos: **[docs/SEGURANCA.md](docs/SEGURANCA.md)**. Mais detalhes em [como foi feito](docs/COMO-FOI-FEITO.md), [arquitetura](docs/ARQUITETURA.md), [decisões de projeto](docs/DECISOES.md) e [roadmap](ROADMAP.md). Quer contribuir? Veja o [CONTRIBUTING.md](CONTRIBUTING.md). Caminho do código até a produção: [docs/DEPLOY.md](docs/DEPLOY.md).

## Testes

```bash
npm test            # login, Face ID, sessão, dados do banco, orçamento e parcelas
npm run typecheck   # TypeScript em modo estrito
npm run eval        # qualidade da categorização
npm run e2e         # navegador de verdade: login, marcar fixo, exportar CSV
npm run a11y        # acessibilidade (axe, WCAG 2.1 AA) em 176 telas
```

Rodam a cada push na `main` e em todo pull request. O Face ID é testado com um autenticador simulado, que gera chaves e assinaturas de verdade, incluindo tentativas de phishing, repetição e falsificação.

## Acessibilidade e desempenho

`npm run a11y` abre cada tela, janela e resposta da Penny no celular e no computador, nos temas claro e escuro, e passa o [axe](https://github.com/dequelabs/axe-core) em todas. São 176 verificações, e qualquer problema derruba o CI. Na primeira vez que rodou, ele achou 166: o mais sério era a lista de compras, que o leitor de tela anunciava sem o valor.

| Lighthouse 13 | Desempenho | Acessibilidade | Boas práticas | SEO |
|---|---|---|---|---|
| Celular | 94 | 100 | 100 | 100 |
| Computador | 100 | 100 | 100 | 100 |

Medido em 25/12/2026 na demo, servida no próprio computador. O Lighthouse só olha a tela que abre primeiro; por isso o teste com o axe percorre o app.

## Rodar no computador

Precisa do Node.js 22.

```bash
npm install
npm run dev
```

Abre em http://localhost:3000 no modo demonstração. A senha é `demo-1234`.

## Estrutura

```
front/     app em TypeScript: uma tela por arquivo em telas/, estado, ações, gestos e a lógica pura (contas, texto livre, cupom, inglês)
public/    HTML, CSS, ícones e o app.js gerado por npm run build
api/       funções serverless: login, logout, dados, Face ID, armazenamento
lib/       cliente Pluggy, normalização, sessão, WebAuthn, dados fictícios
demo/      API simulada da demonstração pública
tests/     testes automáticos
eval/      lançamentos rotulados e medição da categorização
scripts/   build, servidor local, geração da demo e testes no navegador
```

## Análise dos dados

Os dados fictícios da demonstração entram no meu [armazém de dados](https://github.com/anac-borba/armazem-de-dados), que guarda o histórico das categorias e prevê como o mês deve fechar. Dado bancário real não sai do Cora.

## Publicar na Vercel

Configure em **Settings → Environment Variables**:

| Nome | O que é |
|---|---|
| `APP_PASSWORD` | Senha de acesso (mínimo 8 caracteres) |
| `SESSION_SECRET` | Texto aleatório (mínimo 32 caracteres) que assina o login. Para gerar: `openssl rand -hex 32` |
| `PLUGGY_CLIENT_ID` | Client ID da aplicação no dashboard da Pluggy |
| `PLUGGY_CLIENT_SECRET` | Client Secret da aplicação |
| `PLUGGY_ITEM_IDS` | itemId do banco no Meu Pluggy (se for mais de um, separe por vírgula) |
| `SESSION_SECRET_ANTERIOR` | Opcional. O segredo antigo, enquanto você troca o `SESSION_SECRET` |
| `CODIGO_DESLIGADO` | Opcional. `1` dispensa o código de 6 dígitos, para emergência |
| `DEMO` | Opcional. `1` mostra dados fictícios em vez de ler o banco |

**Sincronizar entre aparelhos (opcional):** em **Storage**, adicione o **Upstash Redis** no plano gratuito. Ele cria sozinho `KV_REST_API_URL` e `KV_REST_API_TOKEN`. Depois, faça um novo deploy.

**Renovar a autorização:** o consentimento do Open Finance expira em 12 meses, e o app avisa 30 dias antes. Para renovar, entre no [Meu Pluggy](https://meu.pluggy.ai) e autorize o banco de novo.

Leitura de cupom com [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). Logos do [Simple Icons](https://simpleicons.org) (CC0) e desenhos do [Lucide](https://lucide.dev) (ISC). As marcas pertencem aos seus donos.

Foto da tela de entrar: [elementary/wallpapers](https://github.com/elementary/wallpapers), de Ryan Gorley com trabalho de [Brendon Porter](https://brendonporter.com), recortada e comprimida, sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Fontes [Gabarito](https://github.com/naipefoundry/gabarito) e [Familjen Grotesk](https://github.com/Familjen/Familjen-Grotesk) (OFL 1.1).
