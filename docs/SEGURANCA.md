# Segurança do Cora

O Cora é usado por uma pessoa só, mas lê dados bancários reais. Este documento registra o que precisa ser protegido, contra o quê, e o que ainda não está coberto.

## O que está em jogo

| O quê | Onde fica | Se vazar |
|---|---|---|
| Chaves da Pluggy | Variáveis de ambiente na Vercel | Leitura dos dados bancários por outra pessoa |
| Transações e saldos | Memória do servidor, por até 5 minutos, e tela do app | Exposição da vida financeira |
| Metas, categorias e lançamentos manuais | Upstash Redis ou navegador | Exposição parcial |
| Senha e segredo da sessão | Variáveis de ambiente na Vercel | Acesso completo ao app |

O app não tem nenhum caminho de código que movimente dinheiro: ele só faz consultas.

## Ameaças e proteções

| Ameaça | Proteção | Teste |
|---|---|---|
| Adivinhar a senha | Bloqueio de 15 minutos por IP após 5 erros, atraso a cada erro e comparação em tempo constante | `api.test.ts` |
| Forjar ou alterar a sessão | Cookie assinado com HMAC-SHA256, com validade de 30 dias | `api.test.ts` |
| Roubar a sessão por script (XSS) | Cookie `HttpOnly`, CSP sem scripts de fora nem embutidos e textos do banco escapados antes de ir para a tela | `api.test.ts` (cookie) |
| Outro site agir em nome da pessoa (CSRF) | `SameSite=Strict` e verificação de origem nas ações | `api.test.ts` |
| Aparelho perdido ou sessão roubada | Lista de aparelhos em Configurações; encerrar vale no servidor na hora e desliga o Face ID daquele aparelho. Sair também encerra a sessão no servidor | `aparelhos.test.ts` |
| Acesso sem a pessoa saber | Aviso no Discord a cada login e a cada bloqueio, sem dados financeiros nem IP (opcional, `AVISO_WEBHOOK`) | `aparelhos.test.ts` |
| Ler a cópia offline num aparelho desbloqueado | Cópia trancada com AES-256-GCM; a chave que abre fica trancada com uma senha própria (PBKDF2, 600 mil rodadas) | `exportar.test.ts` |
| Backup cair em mãos erradas | Backup com senha, com a mesma criptografia | `exportar.test.ts` |
| Phishing da passkey | Origem e domínio conferidos no que o aparelho assina | `webauthn.test.ts` |
| Repetir uma resposta antiga do Face ID | Desafio aleatório, com validade de 5 minutos e uso único | `api.test.ts` |
| Entrar sem biometria, só com o aparelho desbloqueado | Verificação do usuário obrigatória e conferida no servidor | `webauthn.test.ts` |
| App dentro de uma página falsa (clickjacking) | `X-Frame-Options: DENY` e `frame-ancestors 'none'` | — |
| Vazar detalhes em mensagens de erro | A API devolve só o código HTTP e a etapa, nunca a resposta da Pluggy | — |
| Expor dados reais na demonstração | A demo é um site estático, em outro endereço, sem servidor nem chaves. Ela avisa o meu monitor de erros quando quebra; o app de verdade, não | — |

## Falha encontrada e corrigida

Na revisão de dezembro de 2026, apareceu uma falha no login com Face ID.

- **O que era:** o servidor entrega um token com o desafio *antes* da biometria. Esse token era assinado com o mesmo segredo e tinha o mesmo formato do cookie de sessão. Quem tivesse o cookie do aparelho cadastrado podia usá-lo como sessão por até 5 minutos, sem passar pelo Face ID.
- **Alcance:** exigia acesso a um aparelho já cadastrado. Não dava para explorar só pela internet.
- **Correção:** o desafio agora é assinado com um prefixo próprio (separação de domínio), então um token não vale no lugar do outro.
- **Para não voltar:** o teste "o token do desafio não serve como sessão" falha no código antigo e passa no novo.

A mesma revisão limitou a leitura de CBOR truncado, que podia prender o servidor em um laço muito longo.

## Limites conhecidos

- **Cópia offline depende da senha escolhida.** A opção "Ver sem internet" fica desligada por padrão. Uma senha fraca pode ser adivinhada por quem copiar o armazenamento do navegador, e não há como recuperar uma senha esquecida: é só desligar e ligar de novo.
- **Mudanças que ainda não subiram.** Metas, categorias e lançamentos feitos sem conexão ficam no `localStorage` até chegarem à nuvem e então são apagados de lá, inclusive ao sair da conta. Se a conexão não voltar, continuam no aparelho para não se perderem.
- **Desafios do Face ID.** Com Redis, cada desafio é marcado como usado com `SET NX` (`api/webauthn.ts`), então vale uma vez só mesmo entre instâncias. Sem Redis, ou se ele cair, a lista volta para a memória da função, que reinicia e não é compartilhada.
- **Redis fora do ar.** A lista de aparelhos encerrados fica no Redis. Se ele cair, a sessão volta a valer só pela assinatura até ele responder, para o app não parar. Sem Redis, para derrubar todas as sessões e passkeys, troque `SESSION_SECRET`.
- **Nome do aparelho.** Vem do navegador e serve só para reconhecer na lista. Quem tem a sessão pode mudar esse texto.
- **Contador de assinaturas da passkey não conferido.** Ele ajudaria a detectar uma chave clonada, mas as passkeys sincronizadas pelo iCloud costumam devolver sempre zero, então a checagem quase não acrescentaria proteção neste caso. A chave pública também fica em cookie do aparelho, sem lugar no servidor para guardar o contador.
- **WebAuthn próprio.** Foi escrito para aprender e cobre só o necessário (ES256, sem atestado). Em um produto com usuários, o certo é usar uma biblioteca auditada.
- **`style-src 'unsafe-inline'`.** As telas usam estilos embutidos. Scripts embutidos continuam bloqueados.
- **Confiança em terceiros.** Vercel, Pluggy e Upstash processam os dados.
- **Foto do cupom.** A imagem é lida no navegador pelo Tesseract, servido pelo próprio app, e não sai do aparelho nem fica guardada. Para isso, a política de conteúdo libera WebAssembly (`wasm-unsafe-eval`), mas não `eval`.

## Se perder um aparelho

Em Configurações → Aparelhos conectados, toque em **Encerrar** ao lado dele. Na dúvida, use **Encerrar os outros**.

## Se uma chave vazar

1. Gerar um novo Client Secret no dashboard da Pluggy.
2. Trocar `APP_PASSWORD` e `SESSION_SECRET` na Vercel e publicar de novo.
3. No Meu Pluggy, revogar o acesso e autorizar o banco outra vez.
