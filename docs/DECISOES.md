# Decisões de projeto

Registro curto do que foi decidido e por quê.

## 1. Sem framework nem bibliotecas em produção
**Decisão:** HTML, CSS e TypeScript sem framework no front, juntados pelo esbuild; funções Node só com a biblioteca padrão. TypeScript e testes ficam só como ferramentas de desenvolvimento.
**Por quê:** o app é pequeno, roda em um celular e lida com dados sensíveis. Zero dependências significa nenhuma cadeia de suprimentos para vigiar, carregamento rápido e uma política CSP bem restrita. **Custo:** as telas montam HTML em texto, então todo dado de fora precisa passar por `esc()`. Até a versão 1.6 o front era um `app.js` de 1.942 linhas; na 1.7 ele virou módulos com tipos.

## 2. Open Finance pela Pluggy (Meu Pluggy), somente leitura
**Decisão:** ler a conta do Itaú pela API da Pluggy com o plano pessoal gratuito.
**Por quê:** é a forma legal e segura de acessar os dados, sem guardar senha do banco. A autorização não permite movimentar dinheiro.

## 3. Cálculos no navegador
**Decisão:** o servidor só normaliza e entrega os dados; orçamento, fixos e projeções são calculados no front.
**Por quê:** a lógica muda com frequência e depende das correções do usuário. Fica fácil testar no modo demonstração e não exige banco de dados no servidor.

## 4. Armazenamento opcional no Upstash Redis
**Decisão:** preferências no `localStorage`, com sincronização opcional via Redis.
**Por quê:** funciona sem configurar nada e, quando quiser usar em dois aparelhos, basta ligar o Redis gratuito.

## 5. Face ID com WebAuthn próprio
**Decisão:** implementar o fluxo (incluindo um leitor mínimo de CBOR) em vez de usar uma biblioteca.
**Por quê:** manter zero dependências e entender o protocolo. **Custo:** mais código crítico para manter, coberto por testes de ponta a ponta no login.

## 6. Aparência em variáveis CSS
**Decisão:** tema claro/escuro e cor de destaque por `data-theme` e `data-accent`.
**Por quê:** troca instantânea, sem recarregar nem duplicar estilos.
