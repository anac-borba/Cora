# Lançar pela Siri e pelo Apple Pay

O app Atalhos, que já vem no iPhone, manda o gasto para o Cora. A chave só acrescenta lançamentos: com ela, ninguém lê saldo, compras nem metas.

Antes de tudo, no Cora: **Configurações → Siri e Apple Pay → Criar chave**. Copie o endereço e a chave.

## Siri
1. Em Atalhos, toque em **+** e dê o nome **Anotar no Cora**.
2. Adicione **Ditar Texto**.
3. Adicione **Obter Conteúdo do URL** e cole o endereço. Em **Método**, escolha **POST**. Em **Corpo do Pedido**, escolha **JSON** e crie dois campos de texto:
   - `chave`: a chave copiada
   - `texto`: a variável **Texto Ditado**
4. Adicione **Obter Valor do Dicionário**, com a chave `resposta`, e depois **Falar Texto**.

Diga "E aí Siri, Anotar no Cora" e, em seguida, "trinta na padaria, no Pix".

## Apple Pay
1. Em Atalhos, abra **Automação**, toque em **+** e escolha **Transação**.
2. Escolha o cartão e marque **Executar Imediatamente**.
3. Adicione **Obter Conteúdo do URL** como acima, com três campos:
   - `chave`: a chave copiada
   - `valor`: **Entrada do Atalho → Valor**
   - `loja`: **Entrada do Atalho → Comerciante**

Quando a compra chegar do banco, o Cora reconhece que é a mesma e fica só com uma. Só funciona ao pagar com o iPhone ou o Apple Watch, não com o cartão físico.

## Se perder o iPhone
Em **Configurações → Siri e Apple Pay**, toque em **Trocar a chave** ou **Desligar**. A chave antiga deixa de valer na hora.
