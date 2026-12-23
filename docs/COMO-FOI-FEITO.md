# Como o Lumière foi feito

Três problemas deram mais trabalho do que eu esperava. Conto aqui o que tentei, o que decidi e o que ainda não está resolvido.

## 1. Categorizar compras sem usar IA, e medir se funciona

**Problema.** O banco manda descrições como `PETZ GOIANIA 02/12` ou `Pix enviado Mercado Bairro`. Eu queria que cada compra caísse numa categoria sozinha, sem mandar meus gastos para nenhum serviço de fora.

**O que fiz.**
- Regras por palavras-chave, depois de tirar acentos, números e palavras genéricas ("Pix", "enviado", "boleto") (`lib/normalize.ts`).
- Uma "chave do estabelecimento" que ignora o que muda de uma compra para outra. Com ela, uma correção manual vale para todas as próximas compras do mesmo lugar.

**Como saber se está bom.** Rotulei 200 lançamentos à mão, separei 100 para ajustar as regras e deixei 100 escondidos para teste, para eu não "ajustar a regra olhando a prova". O script `npm run eval` mede isso, e o CI falha se a taxa de acerto cair abaixo de 90%.

| No grupo de teste (100 lançamentos) | Resultado |
|---|---|
| Acerto automático | 95,0% |
| Precisão quando o app decide categorizar | 97,7% |
| Segunda compra do mesmo lugar, sem correção | 94,0% |
| Segunda compra do mesmo lugar, depois das minhas correções | 96,0% |

**O que não está resolvido.** Estabelecimento que o app nunca viu precisa de correção manual, e as regras são para o português do Brasil e para os lugares que eu frequento.

## 2. Face ID sem biblioteca

**Problema.** Eu queria entrar no app com o Face ID, que é WebAuthn (passkeys), e queria entender como funciona por dentro, em vez de instalar uma biblioteca.

**O que fiz** (`lib/webauthn.ts`).
- Um leitor mínimo de CBOR, o formato em que o aparelho entrega a chave pública.
- Conferência do domínio, da origem e dos sinais de "usuário presente" e "verificado por biometria".
- Verificação da assinatura (ECDSA P-256) com o módulo `crypto` do Node.
- Um desafio aleatório de uso único e validade curta, para ninguém repetir uma resposta antiga.

**O que aprendi.** O contador de assinaturas, que serviria para detectar chave clonada, não ajuda com passkeys sincronizadas pelo iCloud: elas devolvem sempre zero. Deixei isso registrado em `docs/SEGURANCA.md`, em vez de fingir que o app está protegido contra isso.

## 3. Descobrir o que é gasto fixo

**Problema.** "Quanto já está comprometido este mês?" depende de saber quais gastos se repetem. O banco não diz isso.

**O que fiz** (`public/calc.js`, com testes em `tests/calc.test.ts`).
- Parcelas em andamento entram sozinhas, lendo o campo de parcelas ou o "03/12" no fim da descrição.
- Uma despesa vira fixa quando a mesma chave aparece em pelo menos 3 dos últimos 6 meses, até uma vez por mês, com o valor variando pouco (até 15%, ou 35% em assinaturas e contas).
- Eu posso marcar ou desmarcar à mão. A decisão manual sempre vence.
- Se uma assinatura que vinha com o mesmo valor muda, o app avisa do reajuste.

## Escolhas que valem registrar

- **Nenhuma dependência em produção.** Menos código de terceiros perto de dados bancários. Em desenvolvimento uso só TypeScript e `tsx`.
- **O app só lê.** A autorização do Open Finance não permite mexer no dinheiro.
- **A demonstração é um site estático**, em outro endereço, sem servidor nem chaves.
- Todas as decisões, com o custo de cada uma, estão em [DECISOES.md](DECISOES.md).
