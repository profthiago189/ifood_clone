import { Redirect } from 'expo-router';

/**
 * Esta rota existe apenas para manter o ícone do carrinho na barra de abas.
 * O toque na aba é interceptado em `_layout.tsx`; o carrinho de verdade fica em `app/carrinho.tsx`.
 */
export default function CartTab() {
  return <Redirect href="../carrinho" />;
}