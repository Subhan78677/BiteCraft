/*
 * Single source of truth for the menu.
 * Loaded by the browser (global MENU) AND by the Node backend (require),
 * so the server can re-price every order and never trusts the client's total.
 */
(function (root) {
  const CATEGORIES = [
    { id: 'burger', label: 'Burgers', sound: 'sizzle' },
    { id: 'pizza',  label: 'Pizzas',  sound: 'oven' },
    { id: 'fries',  label: 'Fries',   sound: 'fry' },
    { id: 'drink',  label: 'Drinks',  sound: 'fizz' }
  ];

  // addons: key = flag read by the SVG artwork, so the picture changes live.
  const ITEMS = [
    // ---------- Burgers ----------
    { id: 'b-classic', cat: 'burger', name: 'Classic Smash', price: 8.99, kcal: 540, protein: 28, tag: 'Bestseller',
      desc: 'Smashed beef patty, melted cheddar, crisp lettuce and tomato on a toasted sesame bun.',
      art: { patties: 1, cheese: true, lettuce: true, tomato: true },
      addons: [
        { id: 'cheese', name: 'Extra cheddar', price: 1.25, kcal: 110, protein: 6, flag: 'cheese2' },
        { id: 'patty',  name: 'Extra beef patty', price: 3.5, kcal: 250, protein: 20, flag: 'patty2' },
        { id: 'bacon',  name: 'Smoked bacon', price: 1.75, kcal: 120, protein: 8, flag: 'bacon' },
        { id: 'pickle', name: 'Dill pickles', price: 0.5, kcal: 15, protein: 0, flag: 'pickle' }
      ] },
    { id: 'b-double', cat: 'burger', name: 'Double Stack', price: 11.49, kcal: 890, protein: 52, tag: 'Hungry?',
      desc: 'Two flame-grilled patties, double cheese, pickles and our house smash sauce.',
      art: { patties: 2, cheese: true, pickle: true, lettuce: true, tomato: true },
      addons: [
        { id: 'bacon',  name: 'Smoked bacon', price: 1.75, kcal: 120, protein: 8, flag: 'bacon' },
        { id: 'onion',  name: 'Crispy onions', price: 0.75, kcal: 60, protein: 1, flag: 'onion' },
        { id: 'tomato', name: 'Extra tomato', price: 0.5, kcal: 10, protein: 0, flag: 'tomato2' }
      ] },
    { id: 'b-bbq', cat: 'burger', name: 'Smokehouse BBQ', price: 12.99, kcal: 780, protein: 41, tag: 'New',
      desc: 'Beef patty, thick-cut smoked bacon, cheddar and sticky hickory BBQ glaze.',
      art: { patties: 1, cheese: true, bacon: true, bbq: true, onion: true },
      addons: [
        { id: 'patty',  name: 'Extra beef patty', price: 3.5, kcal: 250, protein: 20, flag: 'patty2' },
        { id: 'pickle', name: 'Dill pickles', price: 0.5, kcal: 15, protein: 0, flag: 'pickle' },
        { id: 'lettuce', name: 'Crispy lettuce', price: 0.5, kcal: 10, protein: 1, flag: 'lettuce' }
      ] },
    { id: 'b-chicken', cat: 'burger', name: 'Crispy Chicken', price: 9.99, kcal: 610, protein: 34,
      desc: 'Buttermilk-fried chicken fillet, lettuce and mayo, golden and loud.',
      art: { chicken: true, lettuce: true, mayo: true },
      addons: [
        { id: 'cheese', name: 'Cheddar slice', price: 1.0, kcal: 90, protein: 5, flag: 'cheese' },
        { id: 'tomato', name: 'Fresh tomato', price: 0.5, kcal: 10, protein: 0, flag: 'tomato' },
        { id: 'pickle', name: 'Dill pickles', price: 0.5, kcal: 15, protein: 0, flag: 'pickle' }
      ] },

    // ---------- Pizzas ----------
    { id: 'p-pepperoni', cat: 'pizza', name: 'Pepperoni Fire', price: 12.99, kcal: 880, protein: 38, tag: 'Bestseller',
      desc: 'Wood-fired crust, San Marzano sauce, mozzarella and cupped pepperoni.',
      art: { pepperoni: true, basil: false },
      addons: [
        { id: 'mush',  name: 'Mushrooms', price: 1.5, kcal: 25, protein: 2, flag: 'mushroom' },
        { id: 'olive', name: 'Black olives', price: 1.0, kcal: 40, protein: 0, flag: 'olives' },
        { id: 'pep',   name: 'Extra pepperoni', price: 2.0, kcal: 140, protein: 7, flag: 'pepperoni2' }
      ] },
    { id: 'p-margherita', cat: 'pizza', name: 'Margherita', price: 10.99, kcal: 760, protein: 30,
      desc: 'Fresh mozzarella, basil and a drizzle of olive oil on a blistered crust.',
      art: { basil: true, mozz: true },
      addons: [
        { id: 'olive', name: 'Black olives', price: 1.0, kcal: 40, protein: 0, flag: 'olives' },
        { id: 'pep',   name: 'Pepperoni', price: 2.0, kcal: 140, protein: 7, flag: 'pepperoni' },
        { id: 'mush',  name: 'Mushrooms', price: 1.5, kcal: 25, protein: 2, flag: 'mushroom' }
      ] },
    { id: 'p-garden', cat: 'pizza', name: 'Garden Veggie', price: 11.99, kcal: 720, protein: 28,
      desc: 'Roasted peppers, mushrooms, olives and red onion under bubbling cheese.',
      art: { mushroom: true, olives: true, peppers: true, basil: false },
      addons: [
        { id: 'basil', name: 'Fresh basil', price: 0.5, kcal: 2, protein: 0, flag: 'basil' },
        { id: 'pep',   name: 'Pepperoni', price: 2.0, kcal: 140, protein: 7, flag: 'pepperoni' }
      ] },
    { id: 'p-inferno', cat: 'pizza', name: 'Spicy Inferno', price: 13.99, kcal: 920, protein: 40, tag: 'Hot',
      desc: 'Pepperoni, jalapeños and chilli oil for people who like to sweat a little.',
      art: { pepperoni: true, jalapeno: true, chili: true },
      addons: [
        { id: 'cheese', name: 'Extra mozzarella', price: 1.5, kcal: 120, protein: 7, flag: 'mozz' },
        { id: 'olive',  name: 'Black olives', price: 1.0, kcal: 40, protein: 0, flag: 'olives' }
      ] },

    // ---------- Fries ----------
    { id: 'f-classic', cat: 'fries', name: 'Golden Fries', price: 3.99, kcal: 360, protein: 4, tag: 'Bestseller',
      desc: 'Hand-cut, double-fried and salted the second they leave the oil.',
      art: { salt: true },
      addons: [
        { id: 'cheese', name: 'Cheese sauce', price: 1.25, kcal: 130, protein: 3, flag: 'cheese' },
        { id: 'chili',  name: 'Chilli flakes', price: 0.25, kcal: 5, protein: 0, flag: 'chili' }
      ] },
    { id: 'f-loaded', cat: 'fries', name: 'Cheesy Loaded', price: 6.49, kcal: 640, protein: 17,
      desc: 'Fries smothered in molten cheese sauce, crisp bacon bits and spring onion.',
      art: { cheese: true, bacon: true, onion: true },
      addons: [
        { id: 'chili', name: 'Chilli flakes', price: 0.25, kcal: 5, protein: 0, flag: 'chili' },
        { id: 'sauce', name: 'Ketchup drizzle', price: 0.25, kcal: 20, protein: 0, flag: 'ketchup' }
      ] },
    { id: 'f-masala', cat: 'fries', name: 'Masala Fries', price: 4.99, kcal: 390, protein: 4, tag: 'Spicy',
      desc: 'Crispy fries tossed in a warm masala spice blend with a squeeze of lime.',
      art: { chili: true, masala: true },
      addons: [
        { id: 'cheese', name: 'Cheese sauce', price: 1.25, kcal: 130, protein: 3, flag: 'cheese' },
        { id: 'sauce',  name: 'Ketchup drizzle', price: 0.25, kcal: 20, protein: 0, flag: 'ketchup' }
      ] },
    { id: 'f-curly', cat: 'fries', name: 'Curly Twist Fries', price: 4.49, kcal: 420, protein: 5,
      desc: 'Seasoned spiral fries with a crunch you can hear across the table.',
      art: { curly: true, salt: true },
      addons: [
        { id: 'cheese', name: 'Cheese sauce', price: 1.25, kcal: 130, protein: 3, flag: 'cheese' },
        { id: 'chili',  name: 'Chilli flakes', price: 0.25, kcal: 5, protein: 0, flag: 'chili' }
      ] },

    // ---------- Drinks ----------
    { id: 'd-cola', cat: 'drink', name: 'Ice-Cold Cola', price: 2.49, kcal: 150, protein: 0, tag: 'Bestseller',
      desc: 'Fountain cola over crushed ice, loud with bubbles.',
      art: { liquid: 'cola', ice: true, fizz: true, lemon: false },
      addons: [
        { id: 'lemon', name: 'Lemon wedge', price: 0.25, kcal: 2, protein: 0, flag: 'lemon' },
        { id: 'xice',  name: 'Extra ice', price: 0, kcal: 0, protein: 0, flag: 'ice2' }
      ] },
    { id: 'd-lemonade', cat: 'drink', name: 'Lime Fizz', price: 2.99, kcal: 120, protein: 0,
      desc: 'Fresh lime, mint and sparkling water. Sharp, cold, bright.',
      art: { liquid: 'lime', ice: true, fizz: true, mint: true, lemon: true },
      addons: [
        { id: 'xice', name: 'Extra ice', price: 0, kcal: 0, protein: 0, flag: 'ice2' }
      ] },
    { id: 'd-choc', cat: 'drink', name: 'Chocolate Shake', price: 4.99, kcal: 520, protein: 10, tag: 'Thick',
      desc: 'Hand-spun chocolate shake topped with whipped cream and a cherry.',
      art: { liquid: 'choc', cream: true, cherry: true, shake: true },
      addons: [
        { id: 'drizzle', name: 'Chocolate drizzle', price: 0.5, kcal: 60, protein: 0, flag: 'drizzle' },
        { id: 'oreo', name: 'Cookie crumble', price: 0.75, kcal: 80, protein: 1, flag: 'crumble' }
      ] },
    { id: 'd-straw', cat: 'drink', name: 'Strawberry Shake', price: 4.99, kcal: 480, protein: 9,
      desc: 'Real strawberries, vanilla ice cream and a cloud of whipped cream.',
      art: { liquid: 'straw', cream: true, cherry: true, shake: true },
      addons: [
        { id: 'drizzle', name: 'Berry drizzle', price: 0.5, kcal: 50, protein: 0, flag: 'drizzle' },
        { id: 'oreo', name: 'Cookie crumble', price: 0.75, kcal: 80, protein: 1, flag: 'crumble' }
      ] }
  ];

  // ---------- "Build your burger" (hidden from the grid; opened by the builder) ----------
  // Toppings can be added several times (the same id repeated in `addons`).
  const BUILD_ADDONS = [
    { id: 'cheddar',  name: 'Cheddar',   price: 1.25, kcal: 110, protein: 6, flag: 'cheddar' },
    { id: 'bacon',    name: 'Bacon',     price: 1.75, kcal: 120, protein: 8, flag: 'bacon' },
    { id: 'lettuce',  name: 'Lettuce',   price: 0.5,  kcal: 10,  protein: 1, flag: 'lettuce' },
    { id: 'tomato',   name: 'Tomato',    price: 0.5,  kcal: 10,  protein: 0, flag: 'tomato' },
    { id: 'pickles',  name: 'Pickles',   price: 0.5,  kcal: 15,  protein: 0, flag: 'pickles' },
    { id: 'onion',    name: 'Red onion', price: 0.5,  kcal: 15,  protein: 0, flag: 'onion' },
    { id: 'egg',      name: 'Fried egg', price: 1.5,  kcal: 90,  protein: 6, flag: 'egg' },
    { id: 'jalapeno', name: 'Jalapeños', price: 0.5,  kcal: 5,   protein: 0, flag: 'jalapeno' }
  ];
  ITEMS.push(
    { id: 'b-build-beef', cat: 'burger', hidden: true, build: true, name: 'Your burger (beef)', price: 9.99, kcal: 520, protein: 30,
      desc: 'Build-your-own burger on a beef patty.', art: { base: 'beef' }, addons: BUILD_ADDONS },
    { id: 'b-build-chicken', cat: 'burger', hidden: true, build: true, name: 'Your burger (chicken)', price: 10.49, kcal: 560, protein: 32,
      desc: 'Build-your-own burger on crispy chicken.', art: { base: 'chicken' }, addons: BUILD_ADDONS }
  );

  const MENU = { categories: CATEGORIES, items: ITEMS, taxRate: 0.08, deliveryFee: 2.5, freeDeliveryOver: 30 };

  if (typeof module !== 'undefined' && module.exports) module.exports = MENU;
  else root.MENU = MENU;
})(typeof window !== 'undefined' ? window : globalThis);
