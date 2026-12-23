# Como contribuir

Obrigada pelo interesse! O Lumière é um projeto pessoal de portfólio, mas ideias e correções são bem-vindas.

## Rodando localmente

```bash
npm install
npm run dev   # http://localhost:3000, modo demonstração, senha: demo-1234
```

## Antes de abrir um PR

```bash
npm run typecheck
npm test
npm run eval -- --min 90
npm run demo
# teste com navegador (opcional no seu computador, roda no CI):
npm i --no-save playwright && npx playwright install chromium && npm run e2e
```

## Regras

- **Só dados fictícios.** Nada de extratos, chaves da Pluggy ou dados reais de banco em issues, testes ou capturas de tela.
- **Sem dependências em produção.** É uma decisão do projeto (veja [docs/DECISOES.md](docs/DECISOES.md)). Ferramentas de desenvolvimento são aceitas.
- Mudou uma regra de categorização? Rode `npm run eval` e conte no PR se a precisão subiu ou caiu.
- Mexeu em login, sessão ou Face ID? Atualize os testes e o [docs/SEGURANCA.md](docs/SEGURANCA.md).
- Texto da interface em português do Brasil, curto e direto.
- Commits pequenos, com mensagem dizendo o que muda.

Encontrou uma falha de segurança? Leia o [SECURITY.md](SECURITY.md) antes de abrir uma issue pública.
