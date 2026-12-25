# Como o código chega ao ar

Cada mudança passa pelo mesmo caminho: branch, pull request, verificações automáticas e só então a `main`.

```mermaid
flowchart LR
  A[Branch + commit] --> B[Pull request]
  B --> C[GitHub Actions]
  B --> P[Vercel: preview do PR]
  C --> C1[Typecheck e testes]
  C --> C2[Teste de ponta a ponta]
  C --> C3[CodeQL]
  C --> C4[Acessibilidade]
  C1 & C2 & C3 & C4 --> D{Tudo verde?}
  D -- não --> A
  D -- sim --> E[Merge na main]
  E --> F[Vercel: produção<br/>app com login e API]
  E --> G[GitHub Pages: demonstração<br/>sem login, dados fictícios]
```

## O que cada parte faz
- **Typecheck e testes:** `tsc --noEmit`, `npm test` e a medição da categorização (`npm run eval -- --min 90`), além da geração da demo.
- **Teste de ponta a ponta:** `npm run e2e` abre a demo num navegador de verdade e usa o app como a pessoa usaria.
- **CodeQL:** análise de segurança do código.
- **Preview da Vercel:** cada PR ganha um endereço próprio para ser conferido antes do merge.
- **Acessibilidade:** `npm run a11y` passa o axe em todas as telas, no claro e no escuro.
- **Produção (Vercel):** roda `npm run build`, serve `public/` e as funções `api/*.ts`. Os dados do banco vêm do Open Finance, nunca vão para o repositório.
- **Demonstração (GitHub Pages):** `scripts/build-demo.ts` junta os arquivos de `public/` com uma API simulada, e o workflow `demo.yml` publica o resultado.

## Segredos
Ficam só nas variáveis de ambiente da Vercel. O GitHub bloqueia pushes que contenham chaves (push protection).
