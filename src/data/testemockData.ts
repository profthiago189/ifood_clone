// import type { Category, Product, ProductOptionGroup, Store } from '@/types/catalog';

// export const store: Store = {
//   id: 'store-1',
//   name: 'Casa do Sabor',
//   rating: 4.8,
//   deliveryTime: { minMinutes: 30, maxMinutes: 45 },
//   deliveryFee: 5.99,
//   minimumOrder: 20,
// };

// export const categories: Category[] = [
//   { id: 'lanches', name: 'Lanches', emoji: '🍔' },
//   { id: 'pizzas', name: 'Pizzas', emoji: '🍕' },
//   { id: 'japonesa', name: 'Japonesa', emoji: '🍣' },
//   { id: 'porcoes', name: 'Porções', emoji: '🍟' },
//   { id: 'saudavel', name: 'Saudável', emoji: '🥗' },
//   { id: 'sobremesas', name: 'Sobremesas', emoji: '🍰' },
//   { id: 'bebidas', name: 'Bebidas', emoji: '🥤' },
// ];

// /* ------------------------------ Grupos de opções reutilizáveis ----------------------------- */

// const pontoDaCarne: ProductOptionGroup = {
//   id: 'ponto-carne',
//   title: 'Ponto da carne',
//   description: 'Escolha 1 opção',
//   required: true,
//   minSelect: 1,
//   maxSelect: 1,
//   options: [
//     { id: 'mal', name: 'Mal passada', price: 0 },
//     { id: 'ponto', name: 'Ao ponto', price: 0 },
//     { id: 'bem', name: 'Bem passada', price: 0 },
//   ],
// };

// const adicionaisLanche: ProductOptionGroup = {
//   id: 'adicionais-lanche',
//   title: 'Adicionais',
//   description: 'Escolha até 4 opções',
//   required: false,
//   minSelect: 0,
//   maxSelect: 4,
//   options: [
//     { id: 'bacon', name: 'Bacon crocante', price: 4.5 },
//     { id: 'cheddar', name: 'Cheddar cremoso', price: 3.5 },
//     { id: 'ovo', name: 'Ovo', price: 2.5 },
//     { id: 'burger-extra', name: 'Hambúrguer extra (160 g)', price: 9 },
//   ],
// };

// const bordaPizza: ProductOptionGroup = {
//   id: 'borda',
//   title: 'Borda recheada',
//   description: 'Escolha 1 opção',
//   required: false,
//   minSelect: 0,
//   maxSelect: 1,
//   options: [
//     { id: 'catupiry', name: 'Catupiry', price: 8 },
//     { id: 'cheddar', name: 'Cheddar', price: 8 },
//     { id: 'chocolate', name: 'Chocolate', price: 10 },
//   ],
// };

// const tamanhoPizza: ProductOptionGroup = {
//   id: 'tamanho-pizza',
//   title: 'Tamanho',
//   description: 'Escolha 1 opção',
//   required: true,
//   minSelect: 1,
//   maxSelect: 1,
//   options: [
//     { id: 'media', name: 'Média (6 fatias)', price: 0 },
//     { id: 'grande', name: 'Grande (8 fatias)', price: 12 },
//   ],
// };

// const molhos: ProductOptionGroup = {
//   id: 'molhos',
//   title: 'Molhos',
//   description: 'Escolha até 2 opções',
//   required: false,
//   minSelect: 0,
//   maxSelect: 2,
//   options: [
//     { id: 'barbecue', name: 'Barbecue', price: 2 },
//     { id: 'maionese-verde', name: 'Maionese da casa', price: 2 },
//     { id: 'picante', name: 'Molho picante', price: 2 },
//   ],
// };

// /* ------------------------------------------- Produtos ------------------------------------------ */

// export const products: Product[] = [
//   {
//     id: 'p-1',
//     categoryId: 'lanches',
//     name: 'Smash Burger Clássico',
//     description:
//       'Pão brioche tostado, dois smashes de 80 g, queijo prato, picles, cebola caramelizada e molho especial da casa.',
//     price: 32.9,
//     imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80',
//     prepTime: { minMinutes: 20, maxMinutes: 30 },
//     badge: { type: 'popular', label: 'Mais pedido' },
//     optionGroups: [pontoDaCarne, adicionaisLanche],
//   },
//   {
//     id: 'p-2',
//     categoryId: 'lanches',
//     name: 'Bacon Cheddar Duplo',
//     description:
//       'Dois hambúrgueres de 120 g, muito cheddar cremoso, fatias de bacon crocante e maionese defumada no pão australiano.',
//     price: 42.9,
//     promotionalPrice: 36.9,
//     imageUrl: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=400&q=80',
//     prepTime: { minMinutes: 25, maxMinutes: 35 },
//     badge: { type: 'promo', label: 'Oferta do dia' },
//     optionGroups: [pontoDaCarne, adicionaisLanche],
//   },
//   {
//     id: 'p-3',
//     categoryId: 'lanches',
//     name: 'Burger Veggie de Grão-de-bico',
//     description:
//       'Hambúrguer artesanal de grão-de-bico e beterraba, queijo coalho grelhado, rúcula, tomate e molho de ervas.',
//     price: 29.9,
//     imageUrl: 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=400&q=80',
//     prepTime: { minMinutes: 20, maxMinutes: 30 },
//     badge: { type: 'vegetarian', label: 'Vegetariano' },
//     optionGroups: [adicionaisLanche],
//   },
//   {
//     id: 'p-4',
//     categoryId: 'pizzas',
//     name: 'Pizza Margherita',
//     description:
//       'Molho de tomate italiano, mozzarella de búfala, manjericão fresco e fio de azeite extravirgem. Massa de fermentação lenta.',
//     price: 54.9,
//     imageUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80',
//     prepTime: { minMinutes: 35, maxMinutes: 50 },
//     badge: { type: 'chef', label: 'Escolha do chef' },
//     optionGroups: [tamanhoPizza, bordaPizza],
//   },
//   {
//     id: 'p-5',
//     categoryId: 'pizzas',
//     name: 'Pizza Calabresa Acebolada',
//     description:
//       'Calabresa artesanal fatiada, cebola roxa, azeitonas pretas, mozzarella e orégano sobre molho de tomate caseiro.',
//     price: 49.9,
//     promotionalPrice: 44.9,
//     imageUrl: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=400&q=80',
//     prepTime: { minMinutes: 35, maxMinutes: 50 },
//     badge: { type: 'promo', label: 'Em promoção' },
//     optionGroups: [tamanhoPizza, bordaPizza],
//   },
//   {
//     id: 'p-6',
//     categoryId: 'japonesa',
//     name: 'Combo Sushi 20 peças',
//     description:
//       'Seleção do sushiman com 8 uramakis de salmão, 6 niguiris variados e 6 hossomakis de pepino. Acompanha shoyu e gengibre.',
//     price: 69.9,
//     imageUrl: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=400&q=80',
//     prepTime: { minMinutes: 30, maxMinutes: 40 },
//     badge: { type: 'new', label: 'Novidade' },
//     optionGroups: [
//       {
//         id: 'extras-japonesa',
//         title: 'Complementos',
//         description: 'Escolha até 2 opções',
//         required: false,
//         minSelect: 0,
//         maxSelect: 2,
//         options: [
//           { id: 'wasabi', name: 'Wasabi extra', price: 1.5 },
//           { id: 'shoyu', name: 'Shoyu extra', price: 1.5 },
//           { id: 'hashi', name: 'Par de hashis', price: 0 },
//         ],
//       },
//     ],
//   },
//   {
//     id: 'p-7',
//     categoryId: 'japonesa',
//     name: 'Temaki de Salmão Grelhado',
//     description:
//       'Cone de alga nori crocante com arroz temperado, salmão selado no maçarico, cream cheese e cebolinha.',
//     price: 28.9,
//     imageUrl: 'https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56?w=400&q=80',
//     prepTime: { minMinutes: 20, maxMinutes: 30 },
//     optionGroups: [],
//   },
//   {
//     id: 'p-8',
//     categoryId: 'porcoes',
//     name: 'Batata Rústica com Cheddar e Bacon',
//     description:
//       'Porção generosa de batatas rústicas com casca, cobertas de cheddar cremoso e farofinha de bacon. Serve 2 pessoas.',
//     price: 34.9,
//     imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=80',
//     prepTime: { minMinutes: 15, maxMinutes: 25 },
//     badge: { type: 'popular', label: 'Mais pedido' },
//     optionGroups: [molhos],
//   },
//   {
//     id: 'p-9',
//     categoryId: 'porcoes',
//     name: 'Onion Rings Crocantes',
//     description:
//       'Anéis de cebola empanados na farinha panko, fritos na hora e servidos com molho barbecue defumado.',
//     price: 24.9,
//     imageUrl: 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=400&q=80',
//     prepTime: { minMinutes: 15, maxMinutes: 20 },
//     optionGroups: [molhos],
//   },
//   {
//     id: 'p-10',
//     categoryId: 'saudavel',
//     name: 'Salada Caesar com Frango Grelhado',
//     description:
//       'Alface americana e romana, tiras de frango grelhado, parmesão em lascas, croutons caseiros e molho caesar.',
//     price: 31.9,
//     imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&q=80',
//     prepTime: { minMinutes: 15, maxMinutes: 25 },
//     badge: { type: 'chef', label: 'Leve e saboroso' },
//     optionGroups: [
//       {
//         id: 'extras-salada',
//         title: 'Turbine sua salada',
//         required: false,
//         minSelect: 0,
//         maxSelect: 2,
//         options: [
//           { id: 'frango-extra', name: 'Porção extra de frango', price: 7 },
//           { id: 'abacate', name: 'Abacate', price: 5 },
//         ],
//       },
//     ],
//   },
//   {
//     id: 'p-11',
//     categoryId: 'sobremesas',
//     name: 'Brownie com Sorvete de Creme',
//     description:
//       'Brownie de chocolate meio amargo ainda quente, uma bola de sorvete de creme e calda de chocolate belga.',
//     price: 21.9,
//     promotionalPrice: 18.9,
//     imageUrl: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80',
//     prepTime: { minMinutes: 10, maxMinutes: 15 },
//     badge: { type: 'promo', label: 'Em promoção' },
//     optionGroups: [
//       {
//         id: 'cobertura',
//         title: 'Cobertura extra',
//         required: false,
//         minSelect: 0,
//         maxSelect: 1,
//         options: [
//           { id: 'doce-leite', name: 'Doce de leite', price: 3 },
//           { id: 'frutas-vermelhas', name: 'Calda de frutas vermelhas', price: 3 },
//         ],
//       },
//     ],
//   },
//   {
//     id: 'p-12',
//     categoryId: 'sobremesas',
//     name: 'Pudim de Leite Condensado',
//     description: 'Pudim cremoso, sem furinhos, com calda de caramelo no ponto. Fatia individual de 150 g.',
//     price: 14.9,
//     imageUrl: 'https://images.unsplash.com/photo-1528975604071-b4dc52a2d18c?w=400&q=80',
//     prepTime: { minMinutes: 5, maxMinutes: 10 },
//     optionGroups: [],
//   },
//   {
//     id: 'p-13',
//     categoryId: 'bebidas',
//     name: 'Suco Natural de Laranja 500 ml',
//     description: 'Laranja-pera espremida na hora, sem açúcar e sem conservantes. Peça com ou sem gelo.',
//     price: 11.9,
//     imageUrl: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400&q=80',
//     prepTime: { minMinutes: 5, maxMinutes: 10 },
//     badge: { type: 'vegetarian', label: '100% natural' },
//     optionGroups: [
//       {
//         id: 'gelo',
//         title: 'Gelo',
//         required: true,
//         minSelect: 1,
//         maxSelect: 1,
//         options: [
//           { id: 'com-gelo', name: 'Com gelo', price: 0 },
//           { id: 'sem-gelo', name: 'Sem gelo', price: 0 },
//         ],
//       },
//     ],
//   },
//   {
//     id: 'p-14',
//     categoryId: 'bebidas',
//     name: 'Refrigerante Lata 350 ml',
//     description: 'Coca-Cola, Guaraná Antarctica ou Sprite bem geladinhos. Informe o sabor nas observações.',
//     price: 6.5,
//     imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400&q=80',
//     prepTime: { minMinutes: 5, maxMinutes: 10 },
//     optionGroups: [],
//   },
// ];
