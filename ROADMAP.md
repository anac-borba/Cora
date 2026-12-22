# Roadmap

## Feito
- [x] Início denso com orçamento, fixos do mês, cartão e projeção
- [x] Marcar uma compra como gasto fixo
- [x] Exportar transações em CSV
- [x] Back-end em TypeScript, com checagem de tipos
- [x] Testes automatizados e medição da categorização, rodando no GitHub Actions
- [x] Contas do app separadas em `calc.js`
- [x] Demonstração pública, sem login, no GitHub Pages

## Próximos passos
- [ ] Continuar separando o `app.js` em módulos (estado, telas, ações) e migrar o front para TypeScript
- [ ] Testes de ponta a ponta com navegador (login, marcar fixo, exportar)
- [ ] Comparar o contador de assinatura do WebAuthn entre logins
- [ ] Guardar o limite de tentativas de login no Redis, em vez da memória da função
- [ ] Avisar quando uma assinatura ou conta fixa mudar de valor
- [ ] Funcionamento offline completo (service worker)
- [ ] Aplicar o novo visual às abas Gastos, Fixos, Investimentos e Configurações
- [ ] Nota do Lighthouse no README
