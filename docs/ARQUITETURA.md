# Arquitetura

O Cora é um site estático (PWA) mais algumas funções serverless. Não há servidor próprio nem framework: tudo roda na Vercel.

```mermaid
flowchart LR
  subgraph Aparelho["iPhone / Mac (PWA)"]
    UI["public/ (HTML + CSS + JS)"]
    LS[("localStorage<br/>cópia local")]
  end
  subgraph Vercel["Vercel (funções Node 22)"]
    L["/api/login · /api/logout"]
    W["/api/webauthn (Face ID)"]
    D["/api/data"]
    S["/api/store"]
  end
  P[("API da Pluggy<br/>Open Finance")]
  K[("Upstash Redis<br/>(opcional)")]
  UI --> L & W & D & S
  UI <--> LS
  D --> P
  S <--> K
  P --- B[("Itaú")]
```

## Fluxo de dados

1. O usuário entra com a senha ou com Face ID. O servidor responde com um cookie de sessão assinado.
2. `GET /api/data` busca contas, transações e investimentos na Pluggy, normaliza (`lib/normalize.ts`) e devolve um formato único. Em modo demonstração (`DEMO=1`), devolve dados fictícios de `lib/demo.ts`.
3. O front calcula tudo o que aparece na tela (orçamento, fixos, projeção do mês, faturas futuras). O servidor só entrega dados.
4. As preferências e correções do usuário (categorias, orçamento, metas, gastos marcados como fixos) ficam em um objeto `STORE`, salvo no `localStorage` e, se houver Redis configurado, também em `/api/store`, para sincronizar entre aparelhos.

## Pastas

| Pasta | Responsabilidade |
|---|---|
| `public/` | Interface. `app.js` guarda o estado e as telas; `calc.js` as contas puras (testadas); `conversa.js` a leitura de texto livre (testada); `cupom.js` a leitura da foto do cupom (testada), que só baixa o leitor de `ocr/` no primeiro uso; `idioma.js` a tradução para inglês, aplicada sobre a tela (testada); `servicos.js` as marcas e os ícones, com os logos em `marcas/`; `exportar.js` o CSV e a cópia offline e `armazenamento.js` a leitura e gravação dos dados (testados); `ilustracoes.js` os ícones; `styles.css` o tema (variáveis CSS para claro/escuro e cor de destaque) |
| `api/` | Uma função por rota, em TypeScript. Cada uma valida método, origem e sessão antes de agir |
| `lib/` | Código compartilhado e testável: cliente da Pluggy, normalização, sessão, WebAuthn, dados de demonstração |
| `scripts/` | Servidor local que imita a Vercel e gerador da demonstração pública |
| `tests/` | Testes automatizados; `eval/` mede a taxa de acerto da categorização |
| `demo/` | Versão estática do app, com a API simulada, publicada no GitHub Pages |

## Regras de negócio que merecem atenção

- **Chave do estabelecimento** (`merchantKey`): ignora palavras genéricas ("Pix enviado", "Boleto") e números, para lembrar categorias e reconhecer a mesma cobrança todo mês.
- **Gastos fixos**: uma despesa é considerada fixa quando a mesma chave aparece em pelo menos 3 dos últimos 6 meses, até uma vez por mês, com o valor variando pouco (até 15%, ou 35% em assinaturas e contas), e continua ativa no mês atual. Também vale o que a usuária marca à mão. Parcelas entram sozinhas.
- **Transferências internas** (pagamento de fatura, Cofrinho) não contam como gasto, para não duplicar.
- **Projeção do mês**: gasto acumulado dividido pelos dias passados, estendido até o fim do mês.
