# BiteCraft – Fast Food Web App

Flame-grilled burgers, wood-fired pizza, hand-cut fries and ice-cold drinks. Upgraded from the
original "3D Fast Food Customizer" into a full ordering site.

## Run it
**Just the website** – open `frontend/index.html` in a browser (orders are confirmed locally in demo mode).

**With the order server**
```bash
cd backend
npm install
cp .env.example .env      # optional – works with no database
npm start                 # http://localhost:5000  (serves the site and the API)
```
Orders go to `backend/data/orders.json`. To use PostgreSQL, run `database/schema.sql`, then set `DB_HOST` and the other `DB_*` values in `backend/.env`.

## What's inside
| Path | Purpose |
|---|---|
| `frontend/js/config/menu.js` | Menu, prices, add-ons. **Shared by browser and server** so the server re-prices every order. |
| `frontend/js/engine/FoodArt.js` | Layered SVG food (burger, pizza, fries, drinks) that changes live with add-ons |
| `frontend/js/engine/AudioEngine.js` | Web Audio synthesis: sizzle, oven crackle, fry bubbling, fizz, pour, sip, crunch, chime. No audio files. |
| `frontend/js/engine/Effects.js` | Steam, sparks, bubbles, fly-to-cart, confetti, card tilt, scroll reveal |
| `frontend/js/app.js` | Menu filters/search/sort, customizer, cart (saved in localStorage), checkout |
| `frontend/admin.html`, `js/admin.js`, `css/admin.css` | Admin dashboard (live board, daily report, all orders, new-order pop-ups) |
| `frontend/js/engine/LocalOrders.js` | Demo-mode order storage in the browser when no server is running |
| `backend/` | Express API: menu, checkout, and the admin API (`/api/admin/*`, live updates over Server-Sent Events) |

## Sounds
Hover a dish for a category sound (grill sizzle, oven crackle, fry bubbling, soda fizz). Adding to cart plays a crunch,
or a pour and sip for drinks. The speaker button in the header mutes everything and remembers your choice.
Browsers only allow audio after the first click or tap.

## Changing the menu
Edit `frontend/js/config/menu.js` only. Each add-on's `flag` decides which layer appears in the picture (see `FoodArt.js`).

## Build your burger
Open it from the hero button or the banner above the menu. Choose beef or chicken, tap ingredients to stack them
on the plate (up to 3 of each), watch the price update, then **Add to order**. The bun drops on, steam rises, and the
button turns into **View order**. Ingredients and prices live in `frontend/js/config/menu.js` (`BUILD_ADDONS`);
the stacked artwork is `stackSvg()` in `FoodArt.js`. The server prices these burgers like any other item.

## Admin dashboard
Open `http://localhost:5000/admin.html` (or the **Staff login** link in the site footer).

- **Password:** set `ADMIN_PASSWORD` in `backend/.env`. The default is `admin123`, so change it before going live.
- **New-order pop-up:** appears instantly with a chime when a customer places an order (use the speaker button to mute).
- **Live board:** New, Preparing, Ready / on the way, Completed. Completed orders stay on the board for 24 hours.
- **Daily report:** each of the last 7 days separately: orders, completed, cancelled, sales, revenue, average order.
  *Sales* = all orders except cancelled. *Revenue* = orders marked completed.
- **All orders:** search, filter by status or day, and click any order for full customer details, items with customizations,
  the special request, totals and a timeline.
- **Retention:** orders older than 7 calendar days (today plus the 6 before) are deleted automatically (`RETENTION_DAYS`).
- **Demo mode:** if the server is not running (for example with VS Code Live Server), the dashboard shows orders placed in
  the same browser, with no sign-in. Run `npm start` for real storage and password protection.
