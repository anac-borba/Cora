# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), com versões no padrão [SemVer](https://semver.org/lang/pt-BR/).


## 1.5.0 — 23/12/2026

- O app passa a se chamar Cora (antes Lumière, e antes disso Tsumi). Backups feitos com os nomes antigos continuam sendo aceitos.
## [Não lançado]
### Alterado
- Páginas mais compactas no celular: menos espaço vazio em todas as abas, e o Início cabe inteiro na tela, sem a barra de navegação cobrir os botões
- Projeto renomeado de Tsumi para **Lumière**. Backups feitos com o nome antigo continuam sendo aceitos

## [1.4.0] - 2026-12-22
### Adicionado
- Aviso no Início quando uma categoria passa da sua média (mais de 10% e R$ 30 a mais)
- Meta com prazo: o app diz quanto guardar por mês e se o seu ritmo atual dá conta
- Backup e restauração dos seus dados em JSON (Configurações → Conta e dados), com validação do arquivo e opção de desfazer
- `docs/DEPLOY.md`: diagrama do caminho do código até a produção
### Alterado
- Exportação em CSV e cópia offline saíram do `app.js` para `public/exportar.js`, com testes (primeira etapa da divisão em módulos)
- Leitura e gravação dos dados do usuário (valores padrão, nuvem, aparelho, migração) saíram do `app.js` para `public/armazenamento.js`, com 10 testes (segunda etapa)
- Tela de entrada refeita: painel grafite chapado (sem degradê) com o Bit grande, Face ID como botão principal e, no celular, o botão do Face ID na altura do polegar

## [1.3.0] - 2026-12-22
### Adicionado
- Teste ponta a ponta com navegador (`npm run e2e`), rodando no CI
- Opção "Ver sem internet" nas Configurações: guarda a última leitura no aparelho (desligada por padrão; apagada ao sair)
- `README.en.md`

### Alterado
- Desafios do Face ID passam a ser marcados como usados no Redis (`SET NX`), valendo entre instâncias
- Cartões das abas Gastos, Fixos e Investimentos com o mesmo estilo do Início

## [1.2.0] - 2026-12-22

### Adicionado
- Aviso de reajuste quando uma assinatura ou conta fixa muda de valor
- Limite de tentativas de login guardado no Redis (com plano B em memória)
- O app abre mesmo sem internet (só os arquivos do app; dados financeiros nunca ficam guardados)
- Título de página e ícones nas abas Gastos, Fixos e Investimentos; etiqueta "marcado por você" nos fixos
- `docs/COMO-FOI-FEITO.md`

## [1.1.0] - 2026-12-22

### Adicionado
- Início redesenhado: orçamento do mês com projeção, fixos do mês com datas, cartão com limite e faturas futuras, "onde mais gastei"
- Marcar uma compra como **gasto fixo** (e desmarcar os que o app detecta sozinho)
- **Exportar** todas as transações em CSV
- Demonstração pública sem login, publicada no GitHub Pages
- Testes automatizados e medição da taxa de acerto da categorização
- Documentação de arquitetura, decisões de projeto, segurança e roadmap
- Dependabot e análise de segurança com CodeQL

### Alterado
- Projeto renomeado de Opus para **Tsumi**, com novo ícone e visual
- Back-end migrado para TypeScript
- Contas do app separadas em `calc.js` e ícones em `ilustracoes.js`
- Fonte do app trocada para a do sistema, em tamanho menor

## [1.0.0] - 2026-11

### Adicionado
- Painel de gastos com dados do Itaú via Open Finance (Meu Pluggy), somente leitura
- Categorização automática com correções manuais, parcelas e gastos fixos
- Investimentos, metas e simulador de compras
- Login com senha ou Face ID (WebAuthn), tema claro e escuro, PWA
