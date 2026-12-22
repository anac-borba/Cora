# Roadmap

## Feito
- [x] Início denso com orçamento, fixos do mês, cartão e projeção
- [x] Marcar uma compra como gasto fixo
- [x] Exportar transações em CSV
- [x] Back-end em TypeScript, com checagem de tipos
- [x] Testes automatizados e medição da categorização, rodando no GitHub Actions
- [x] Contas do app separadas em `calc.js`
- [x] Demonstração pública, sem login, no GitHub Pages
- [x] Aviso de reajuste em assinaturas e contas fixas
- [x] Limite de tentativas de login guardado no Redis
- [x] Abrir o app sem internet (arquivos do app)

## Próximos passos
- [ ] Continuar separando o `app.js` em módulos (estado, telas, ações) e migrar o front para TypeScript
- [ ] Testes de ponta a ponta com navegador (login, marcar fixo, exportar)
- [ ] Guardar a lista de desafios usados do Face ID no Redis
- [ ] Mostrar a última leitura dos dados quando estiver sem internet (exige decidir o que guardar no aparelho)
- [ ] Refazer por dentro os cartões das abas Gastos, Fixos e Investimentos no estilo do Início
- [ ] Nota do Lighthouse no README
