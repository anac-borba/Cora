# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), com versões no padrão [SemVer](https://semver.org/lang/pt-BR/).

## [1.23.0] - 2027-01-02
### Corrigido
- O dia do último pagamento aparecia como vencimento. Agora vale o do boleto, quando o banco manda, e o resto aparece como previsão, pelo dia em que você costuma pagar
### Adicionado
- Dá para informar o vencimento de cada conta fixa, na tela ou dizendo "a Linq vence dia 15"

## [1.22.1] - 2027-01-02
### Corrigido
- Nos Avisos, o que já aconteceu aparece do mais recente para o mais antigo
- O nome do mês começa com maiúscula quando aparece sozinho e, em inglês, sempre

## [1.22.0] - 2027-01-02
### Corrigido
- "Desfaz" apagava o último lançamento. Agora volta a última mudança, seja ela qual for
- "Gastei 50 no mercado 30 na farmácia" anotava um gasto só, "no débito" não era salvo e "cancela a Netflix" tentava apagar compras
- Quem tem mais de um cartão via só a fatura do primeiro
- Com o celular deitado, a barra cobria o valor do Início
### Adicionado
- A Penny responde o limite de uma categoria, compara dois meses, filtra por valor e por dias, diz quando uma parcela acaba e quando o salário costuma cair
- A Penny cria metas e anota gastos de todo mês
- Aviso antes de as anotações lotarem o espaço, que passou de 200 KB para 500 KB
- Testes de ponta a ponta também no motor do Safari
### Alterado
- Início no tablet com as próximas contas e as últimas compras
- Código da Penny dividido em três arquivos, e TypeScript 7

## [1.21.0] - 2027-01-02
### Corrigido
- O app aberto de um dia para o outro continuava no dia anterior e lançava gastos com a data errada. Agora ele se atualiza sozinho
- "Gastei 30 ontem e 20 hoje" perdia um dos gastos, e dividir com duas pessoas contava só uma
- "A Bia me pagou 45" quitava tudo; agora abate só esse valor
- Uma conta que venceu e ainda não foi cobrada sumia do desconto. Ela continua por 5 dias
- Mês futuro no Início aparecia como encerrado
- "Quanto gastei no cartão?", "no total esse ano" e "gastei quanto em dezembro?" respondiam outra coisa
### Adicionado
- A Penny responde quanto entrou, quanto sobrou e a média por mês, soma dois assuntos de uma vez, corrige um valor e anota o que você deve
### Alterado
- Janelas de categorias, filtros, lançamento, meta, valores e backup redesenhadas, sem botões quadrados e com menos texto
- Cada resposta da Penny só é refeita quando algo muda
- Um aviso por vez no topo da tela

## [1.20.0] - 2027-01-02
### Adicionado
- A Penny responde por que você gastou mais, onde dá para economizar, em que dia da semana você gasta mais e como foi a semana. No começo do mês, ela olha o mês que fechou e diz isso
- A Penny entende a continuação: "quanto gastei com uber?", "e em novembro?", "e em 3x?". Também entende o assunto solto ("uber mês passado"), cumprimentos e "ano passado"
- Quem me deve: "dividi o jantar de 90 com a Bia" ou "o Leo me deve 30". Quando o Pix chega com o nome e o valor, a dívida sai sozinha
- Resumo da semana no domingo, na notificação e nos Avisos
- Desfazer o que a Penny mudou, a troca de categoria e qualquer edição salva
- Início no computador com as próximas contas e as últimas compras
### Alterado
- O "ainda pode gastar" desconta as contas que ainda vencem no mês, e o anel mostra essa parte mais clara
- A Penny sugere três perguntas por vez, de acordo com a conversa, e o resto fica em um menu por assunto
- Assinaturas mostra todas, cobradas ou não, com o custo por ano e as que subiram
- Fixos, Guardado, Simular e a busca de Gastos redesenhados
- Detalhe da compra mostra o essencial, e os campos abrem em Editar
- De 54 para 11 tamanhos de letra e de 46 tipos de canto para seis medidas no app inteiro. Os números dos dias no calendário ficaram neutros
### Corrigido
- "Dia da semana" e "economizar" recebiam respostas de outro assunto
- A conversa inteira se animava de novo a cada mensagem
- Logos piscavam em branco ao carregar
- "É o pagamento da fatura" aparecia em vermelho, como se apagasse algo
- Nomes de categoria em português nos avisos em inglês
### Removido
- 118 estilos e uma fonte sem uso

## [1.19.1] - 2027-01-02
### Corrigido
- A faixa do topo, que evita o desfoque do iOS 26, agora existe desde a tela de entrada.

## [1.19.0] - 2027-01-02
### Alterado
- Avisos em linha do tempo: o que pede atenção aparece grande no topo, depois as contas dos próximos dias com logo e, por último, o que já aconteceu

## [1.18.1] - 2027-01-02
### Corrigido
- O pagamento da fatura contava como gasto, somado às compras do próprio cartão. Agora o app o reconhece pela entrada no cartão, pelo nome do banco ou pelo vencimento, também nos meses passados. Se algum escapar, o detalhe da compra tem "É o pagamento da fatura"
- Compra com data futura aparece em "A vencer", e não no histórico
- Virar o mês no calendário travava. A folha agora gira presa nas argolas e acompanha o dedo
- Cantos de baixo do calendário mostravam a folha de trás por cima
- O iOS borrava o topo do app instalado
- Bom dia depois da meia-noite, "R$ 0 por dia" e 100% antes da hora
- Logos de baixa resolução dão lugar ao ícone do app
### Alterado
- Barra de baixo compacta, com ícones da mesma família e a Penny com olhos no tema escuro
- Início sem as linhas "Hoje" e "Vence": a próxima conta aparece no balão da Penny

## [1.18.0] - 2027-01-01
### Adicionado
- Penny responde quanto dos próximos meses já está comprometido, a fatura do cartão, quando as parcelas acabam, as contas anuais, como foi o mês e a retrospectiva do ano
- Avisos novos no celular: mês fechado, cobrança repetida ou fora do normal, conta que pode ficar negativa, fatura perto de vencer, limite de categoria, meta atingida ou com prazo vencido, conta anual chegando e banco sem atualizar
- Tocar na notificação abre o assunto dela, e o sino mostra os mesmos avisos e as contas da semana
- Limite por categoria, na edição da categoria ou pela Penny ("limite de 600 para alimentação")
- Siri e Apple Pay, pelo app Atalhos: uma chave que só lança gastos e não lê nada. Passo a passo em [docs/ATALHO-IPHONE.md](docs/ATALHO-IPHONE.md)
- Esconder os valores com um toque no número do Início
- Uma cópia por dia das anotações, guardada por 30 dias, em Restaurar backup
- Simulador com qualquer número de parcelas
### Alterado
- O rendimento usa o CDI do dia, do Banco Central, até você digitar a sua taxa

## [1.17.0] - 2027-01-01
### Adicionado
- A Penny diz, no Início, quanto a conta deve ter no fim do mês: ela soma ao que há na conta o que costuma entrar e sair até lá. O quanto pode variar vem de refazer a mesma conta nos três últimos meses
- Histórico guardado, criptografado: o app só lia 7 meses do banco, e agora os meses fechados ficam. Na primeira leitura, ele pede ao banco até 13 meses
- A Penny faz mais pela conversa: anota entrada ("recebi 500 do meu pai"), vários gastos na mesma frase, compra parcelada e compra dividida, soma na meta ("guardei 200 para o videogame"), apaga o que você lançou, troca a categoria e ajuda a arrumar as compras sem categoria
- A Penny entende "ontem", "esta semana", "semana passada", "na sexta" e "dia 15"
- No detalhe da compra: mudar o nome da loja, pôr só a sua parte, trocar a categoria só daquela compra e, no que você lançou, corrigir valor, data e pagamento
- A conversa com a Penny continua quando o app abre de novo
### Alterado
- A busca procura em todos os meses
- Detalhe da compra mais curto: as categorias só abrem ao tocar
- "Voltar" leva para a tela de onde você veio
- Logos nas listas da Penny
### Corrigido
- "Quanto tenho na conta?" mostrava as contas a vencer, e não o saldo
- "Este ano" somava tudo desde a primeira compra
- "Gastei 50 no mercado dia 15" ia para hoje, com a data no nome
- Entrada lançada à mão contava duas vezes quando chegava do banco
- Estorno no cartão entrava como dinheiro recebido. Agora desconta da compra
- No fim do mês, as contas do começo do mês seguinte não apareciam em "O que vence esta semana?"
- "E se eu guardar?" usava 4% ao ano, e o simulador, R$ 300 por mês, em vez dos seus números
- Com internet fraca, o app esperava a rede para abrir
- Mês encerrado dizia "ainda pode gastar"
- Em Transações, a seta do mês sumia atrás do sino, e um mês sem gastos mostrava barras em 0%
- No começo do mês, o calendário mostrava primeiro a conta mais distante
- Textos do simulador encostavam na borda, e sobrava bege no tema claro

## [1.16.0] - 2026-12-30
### Adicionado
- Relatório do mês em PDF, em Configurações: o resumo com as categorias comparadas à média e todas as transações. O arquivo é montado no aparelho

## [1.15.0] - 2026-12-27
### Adicionado
- "Registrar um gasto" na Penny: ela pergunta, você escreve "30 na padaria, no Pix" e ela anota
### Removido
- Botões Registrar, Fixos e Guardado do Início, que repetiam a Penny

## [1.14.0] - 2026-12-27
### Adicionado
- A Penny mostra seus fixos, o que está guardado e as categorias do mês, e simula uma compra na conversa ("simular 2000")
### Removido
- Menu: o botão do canto abre direto as Configurações

## [1.13.1] - 2026-12-27
### Alterado
- Menu no mesmo visual das configurações: foto, ícones de linha e sem os quadrados coloridos
- O Face ID mostra o nome Cora no lugar de "meus-gastos"
### Removido
- Opção "Ver sem internet": o app já abre sem internet, na última leitura

## [1.13.0] - 2026-12-27
### Alterado
- Tela de entrar com foto: de dia no tema claro, com aurora no escuro. A senha só aparece ao tocar em "Usar senha"
- Configurações em uma página só, em três grupos: Geral, Segurança e Seus dados

## [1.12.1] - 2026-12-27
### Corrigido
- O app piscava ao abrir (preto, cinza, Penny e só então a tela). Agora abre direto na última leitura e só redesenha se houver novidade

## [1.12.0] - 2026-12-27
### Adicionado
- Notificações (Configurações → Notificações): conta que vence amanhã, assinatura que subiu e orçamento em 80% e 100%. Chegam entre 9h e 10h, só quando há algo
- Animação ao entrar com Face ID
- A Penny entende o período: "no mês passado", "em novembro", "nos últimos 3 meses", "no total"
### Alterado
- Sem período na pergunta, a Penny responde só sobre este mês
- O app não pede mais Face ID ou senha a cada abertura: a sessão dura 30 dias
- Os blocos cinzas da abertura saíram
### Removido
- Tela de boas-vindas antes do login

## [1.11.0] - 2026-12-27
### Adicionado
- A Penny responde "quanto gastei com os gatos?" com uma tabela das compras dos últimos 3 meses, o total de cada mês e a soma
### Alterado
- Ao descer o histórico do calendário, a barra de baixo some; volta ao subir um pouco a lista
- Tema escuro em cinza neutro em todas as telas
- Botões de foto e de enviar da Penny redesenhados
- Configurações com só o essencial: tema em duas miniaturas, idioma, Segurança e Dados
- O orçamento agora se altera no Início, tocando em "% do combinado", e as categorias, dentro de uma compra
- Nenhum botão encolhe nem muda de lugar ao toque
### Corrigido
- A Penny só reconhecia a categoria escrita exatamente igual e só olhava o mês atual. Agora entende singular, plural e apelidos ("comida", "pet"), e conta compras sem categoria que citam o assunto no nome ou no descritivo
- O calendário piscava ao trocar a ordem ou o mês
- Dois toques rápidos davam zoom na página
- Mancha quadrada no brilho da Penny
### Removido
- Saldo dos bancos no Início
- Escolha da cor de destaque e o botão que escondia os logos

## [1.10.0] - 2026-12-27
### Adicionado
- Código de 6 dígitos junto com a senha (opcional, Configurações → Código ao entrar). Cada código vale uma vez; o Face ID continua igual
- O app trava depois de 5 minutos parado e pede Face ID ou senha. No servidor, uma sessão sem uso deixa de valer em 15 minutos
- Limite de 30 senhas erradas por hora somando todos os endereços, além do bloqueio por IP
### Alterado
- Metas, categorias e lançamentos ficam criptografados no Upstash
- Os logos que vinham do Google agora passam pelo servidor do app, e o Google não vê mais o aparelho
### Corrigido
- Uma linha repetida pela Pluggy, ou a mesma conta vinda de duas conexões, contava o gasto duas vezes. Compras iguais com ids diferentes continuam separadas
- Uma linha nula na resposta da Pluggy impedia o app de abrir
- Um backup com dois lançamentos ou metas de mesmo id perdia um deles ao sincronizar

## [1.9.0] - 2026-12-25
### Adicionado
- Aparelhos conectados: veja onde a Cora está aberta e encerre um aparelho, ou todos os outros, com o Face ID junto
- Aviso no Discord a cada login e a cada bloqueio por senha errada, sem dados financeiros (opcional)
- Backup com senha
### Alterado
- A cópia do "Ver sem internet" agora é criptografada e pede uma senha própria. A antiga, sem criptografia, é apagada na primeira abertura
- Sair encerra a sessão no servidor, e não só no navegador

## [1.8.1] - 2026-12-25
### Corrigido
- No iPhone, o campo de data passava da borda da janela de lançamento e ela rolava para o lado

## [1.8.0] - 2026-12-25
### Corrigido
- **Dois aparelhos não apagam mais o que o outro salvou.** O app gravava o pacote inteiro, então uma aba antiga no Mac podia apagar um lançamento feito no iPhone. Agora cada gravação confere a versão e junta as mudanças dos dois lados.
- O que não conseguiu subir fica guardado no aparelho e sobe depois. Antes, sumia ao fechar a página.
- Se a leitura da nuvem falhasse na abertura, o que fosse lançado ficava só naquele navegador e se perdia. Agora se junta ao resto.
- Compras feitas depois das 21h podiam aparecer no dia seguinte, porque a data da Pluggy vem em UTC. No fim do mês, caíam no mês errado.
- Um campo com formato errado num backup podia impedir o app de abrir.
### Adicionado
- Consultas à Pluggy têm prazo de 15 segundos e uma segunda tentativa. Antes, uma falha passageira virava erro na tela.
- Descrições que começam com `=`, `+`, `-` ou `@` saem como texto no CSV, e não como fórmula do Excel.
- Testes de sincronização contra um Redis de verdade.

## [1.7.0] - 2026-12-25
### Adicionado
- Teste de acessibilidade no CI (axe, WCAG 2.1 AA) em 88 combinações de tela, tamanho e tema
- Notas do Lighthouse no README
### Alterado
- O front saiu de um `app.js` de 1.942 linhas para módulos em TypeScript estrito, em `front/`, juntados pelo esbuild. O código do app baixado no primeiro acesso caiu de 243 KB para 177 KB, antes da compressão
### Corrigido
- Leitores de tela agora anunciam o valor de cada compra; antes diziam só "Abrir" e o nome
- Contraste de textos secundários, dos cartões de banco, da Penny e do botão Sair
- Página com título e regiões principais, e a tela de senha fora do alcance do teclado enquanto as boas-vindas estão abertas
### Removido
- Rostos antigos do mascote e ações que nenhuma tela usava

## [1.6.0] - 2026-12-24
### Adicionado
- A Penny entende texto livre: "gastei 89 na shein" registra, "cabe um tênis de 200?" calcula e "quanto gastei com ifood?" soma. Tudo por regras, no aparelho, em português e em inglês
- App em inglês (Configurações → Idioma)
- O calendário mostra todas as compras do mês, inclusive dos meses anteriores, e o que ainda vence. Tocar em um dia abre um balão com os gastos dele
- Logos de mais de 150 marcas e desenhos por tipo de gasto (padaria, farmácia, mercado) quando não há marca
- Foto do cupom ou do comprovante de Pix na Penny: o texto é lido no aparelho e nada é registrado sem confirmar
- A Penny entende valores por extenso ("deu dezoito no Uber")
- Saldo de cada banco conectado no Início, com o total
- Categoria sugerida ao lançar um gasto, pelo histórico e pelo nome
- Um lançamento feito à mão (fora dinheiro) é substituído pela transação do banco quando ela chega, sem contar duas vezes
### Alterado
- As abas Gastos e Calendário viraram uma só. A busca, os filtros e as entradas ficam em "Todas as transações"
- No calendário, a página fica parada e só a lista de compras rola. No computador, o calendário fica à esquerda e a lista à direita, e a página enrola ao virar o mês
- Logos ocupam o quadrado inteiro, sem borda branca. Parte deles agora vem do próprio app, sem consulta externa
- Configurações refeitas: uma lista só, em quatro grupos, sem textos explicativos
### Removido
- Código sem uso da antiga tela de resumo

## [1.5.0] - 2026-12-23
### Alterado
- O app passa a se chamar Cora (antes Lumière, e antes disso Tsumi). Backups feitos com os nomes antigos continuam sendo aceitos
- Páginas mais compactas no celular: menos espaço vazio em todas as abas, e o Início cabe inteiro na tela, sem a barra de navegação cobrir os botões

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
