# Arquitetura

O Cora é um site estático (PWA) mais algumas funções serverless. Não há servidor próprio nem framework: tudo roda na Vercel.

```mermaid
flowchart LR
  subgraph Aparelho["iPhone / Mac (PWA)"]
    UI["front/ + public/<br/>(TypeScript, HTML e CSS)"]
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
| `front/` | Interface em TypeScript estrito. `telas/` tem um arquivo por tela (a Penny se divide em `penny.ts`, a conversa; `comandos.ts`, o que ela muda; `somas.ts` e `analise.ts`, o que ela responde); `estado.ts` guarda os dados e as análises; `dados.ts` fala com a API e salva; `render.ts` desenha a aba atual; `acoes.ts` responde aos toques e formulários; `gestos.ts` cuida do arrastar; `janelas.ts` dos diálogos; `faceid.ts` e `entrar.ts` do acesso |
| `front/` (lógica pura, testada) | `calc.ts` as contas; `planos.ts` faturas, contas anuais e retrospectiva; `analises.ts` contas a vencer, salário e o que mudou no mês; `conversa.ts` o texto livre; `cupom.ts` a foto do cupom, que só baixa o leitor de `ocr/` no primeiro uso; `idioma.ts` o inglês, aplicado sobre a tela; `servicos.ts` as marcas e os ícones; `exportar.ts` o CSV e o backup; `relatorio.ts` e `pdf.ts` o relatório do mês; `instantaneo.ts` a última leitura, que abre o app na hora; `armazenamento.ts` a leitura e gravação |
| `public/` | HTML, `styles.css` (variáveis CSS para claro, escuro e cor de destaque), ícones e logos. O `app.js` é gerado pelo esbuild e fica fora do repositório |
| `api/` | Uma função por rota, em TypeScript. Cada uma valida método, origem e sessão antes de agir |
| `lib/` | Código compartilhado e testável: cliente da Pluggy, normalização, sessão, WebAuthn, dados de demonstração |
| `scripts/` | Servidor local que imita a Vercel e gerador da demonstração pública |
| `tests/` | Testes automatizados; `eval/` mede a taxa de acerto da categorização |
| `demo/` | Versão estática do app, com a API simulada, publicada no GitHub Pages |

## Regras de negócio que merecem atenção

- **Chave do estabelecimento** (`merchantKey`): ignora palavras genéricas ("Pix enviado", "Boleto") e números, para lembrar categorias e reconhecer a mesma cobrança todo mês.
- **Gastos fixos**: uma despesa é considerada fixa quando a mesma chave aparece em pelo menos 3 dos últimos 6 meses, até uma vez por mês, com o valor variando pouco (até 15%, ou 35% em assinaturas e contas), e continua ativa no mês atual. Também vale o que a usuária marca à mão. Parcelas entram sozinhas. Um gasto contado à Penny ("todo mês pago 90 de academia") entra na hora e passa a seguir a cobrança do banco quando ela aparece.
- **Desfazer**: cada mudança salva guarda como os dados estavam antes. Quando chega uma versão mais nova de outro aparelho, esse passado é descartado, para não apagar o que veio de lá.
- **Mais de um cartão**: cada compra leva o identificador do cartão. Compras antigas do histórico, sem ele, contam no primeiro.
- **Transferências internas** (pagamento de fatura, Cofrinho) não contam como gasto, para não duplicar.
- **Projeção do mês**: gasto acumulado dividido pelos dias passados, estendido até o fim do mês.
