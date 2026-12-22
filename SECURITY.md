# Segurança

O Tsumi lida com dados financeiros pessoais. O modelo de ameaças é simples: **é um app de uma pessoa só**, então o foco é impedir que qualquer outra pessoa o acesse e limitar o estrago se algo vazar.

## O que o app faz

| Risco | Defesa |
|---|---|
| Alguém mexer no dinheiro | O acesso é **somente leitura**: a autorização do Open Finance não permite pagamentos ou transferências |
| Vazamento de chaves | Ficam só em variáveis de ambiente da Vercel; nunca no código nem no navegador |
| Roubo de sessão | Cookie `HttpOnly`, `Secure`, `SameSite`, assinado com HMAC-SHA256 e com validade de 30 dias |
| Adivinhar a senha | Comparação em tempo constante, atraso por tentativa errada e bloqueio de 15 min após 5 erros por IP |
| Requisições de outros sites (CSRF) | Verificação de `Origin` em toda rota que muda algo |
| Injeção de script (XSS) | CSP com `script-src 'self'` (sem scripts inline nem de terceiros) e escape de todo texto vindo do banco |
| Clickjacking e vazamento de referência | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` |
| Indexação por buscadores | `X-Robots-Tag: noindex, nofollow` |
| Face ID | WebAuthn implementado conforme a especificação, com verificação de origem, desafio de uso único e contador de assinatura |

## Limites conhecidos

- O bloqueio de tentativas fica na memória da função, então reinicia quando a Vercel troca de instância. É proteção de melhor esforço; a senha forte é a defesa principal.
- Não há autenticação em dois fatores além do Face ID opcional.
- Os dados sincronizados no Redis ficam em texto (sem criptografia própria), protegidos pela conta do Upstash.
- O repositório é público: nunca versione `.env`. O `.gitignore` já bloqueia esses arquivos, e `.env.example` mostra só os nomes das variáveis.

## Como reportar um problema

Abra uma *issue* sem detalhes sensíveis ou fale comigo pelo perfil do GitHub (anac-borba).
