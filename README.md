# Elshaaby store: Stripe backend

Node + Express server that takes card payments through **Stripe Checkout** (Stripe's hosted payment page, so card numbers never touch your server) and records cash-on-delivery orders.

## Run it locally
1. `npm install`
2. `cp .env.example .env` and paste your **test** secret key (`sk_test_...`) from Stripe Dashboard > Developers > API keys.
3. In a second terminal, forward webhooks: `stripe listen --forward-to localhost:3000/api/webhook` (Stripe CLI). Copy the `whsec_...` it prints into `.env` as `STRIPE_WEBHOOK_SECRET`.
4. `npm start` and open http://localhost:3000
   **Open the store through the server** (the address above), not by double-clicking `public/index.html`. Browsers block a page opened from a file from talking to the server, so a double-clicked copy only shows the built-in catalog and default rates, with no live prices, stock or admin changes. It no longer prints an error about this, but it can't take real orders. The admin page must also be opened through the server.
5. Pay with test card `4242 4242 4242 4242`, any future expiry, any CVC. Promo code: `ELSHAABY10`.

## Products and categories
The store is a general shop. It starts with 8 categories (Fashion, Electronics, Home & Decor, Kitchen Utensils, Furniture, Toys, Beauty & Care, Sports & Outdoors) and 43 example products from `seed.js`.

**Admins manage both in `/admin`:**
- **Categories:** add, rename or delete categories, with a name in English, French and Arabic (French and Arabic fall back to the English name). A category can only be deleted once it has no products. Each category becomes a filter button in the store, and empty categories are hidden from shoppers.
- **Products:** add, edit, hide or delete products. For each one you set the name, description and a short detail in three languages, the category (and Men/Women/Kids for Fashion), the US dollar price, the fixed Sudanese pound price, a picture style (38 drawings to choose from) with a colour, up to 5 photos, and optional **options** such as Size or Color. Products you add get ids from 100 upwards.
- **Photos:** upload JPEG, PNG or WebP files in the product form (or paste an https address). Photos are shrunk to 1400 px in the browser before upload, checked on the server by their actual bytes (not the file name), saved under `data/uploads/` and served from `/uploads/`. The first photo is the cover; shoppers see all of them as a gallery in the product window. Photos no product uses any more are deleted automatically after 6 hours. Back up `data/uploads/` along with the other data files.
- **Options (variants):** add up to 3 options per product, each with a name and a comma-separated list of values in English, French and Arabic (French and Arabic must have the same number of values as English, or be left empty to reuse English). Shoppers must choose one value from every option before the product can be added to the cart, and the same product with different choices appears as separate cart lines. Each value can optionally change the price (see below). The chosen options are checked again by the server, saved on the order, and shown in the admin, the CSV export and the customer emails in the customer's language. 
- **Price changes per option:** under each option you can type a price change for every value, in US dollars and in fixed Sudanese pounds, in the same order as the values (for example values `S, M, L` with changes `0, 0, 5`). Positive or negative numbers are fine, but a price can never reach zero. Shoppers see "From ..." on the product card when the choices differ in price, and the price in the product window updates as they choose. The change is added to the base price before conversion (for SAR, AED and EGP) or added directly in pounds (for SDG), and it counts toward the free-shipping amount.
- **Stock counting:** switch on "Count stock for this product" in the product form and enter a number for every option combination (or one number if there are no options; up to 100 combinations). Then:
  - Shoppers can't add more than what's left, see "Only N left" at 5 or fewer, and "Sold out" at 0. The server checks again at checkout, so a stale page can't oversell.
  - Cash-on-delivery orders take the stock immediately. Card orders **hold** the stock while the customer pays (the Stripe session lasts about 31 minutes). If the payment times out or fails, or the session expires, the stock is given back, which needs the `checkout.session.expired` webhook event.
  - Canceling an order in the admin, or fully refunding an order that hasn't shipped, gives its stock back once. Other refunds do not restock; change the numbers in the product form when goods come back.
  - The admin product list shows the total stock and a "Low" tag when any combination has 5 or fewer. Saving a product overwrites its stock numbers with what is in the form, so open it fresh before editing.
  - Products you don't switch counting on for are unlimited.
- The server prices every order from this catalog, so a changed price applies at once. Past orders keep the names and amounts they were placed with.

The first change you save in the admin copies the catalog into `data/catalog.json`, which then replaces `seed.js` as the source of truth. Back that file up with `data/orders.json`, `data/sdg.json` and `data/rates.json`. The storefront reads the catalog from `/api/catalog`; the built-in copy in `public/index.html` is only used if that request fails.

## How it works
| Step | What happens |
|---|---|
| Customer presses **Place order** | Browser sends product ids, quantities, delivery choice and address to `POST /api/checkout` |
| Server | Re-prices the cart from `catalog.js` (the browser's prices are ignored), applies the promo, creates a Checkout Session and returns its URL |
| Stripe | Customer pays on Stripe's page, then returns to `/?paid=SESSION_ID` |
| Success page | Calls `GET /api/order`, which asks Stripe whether the session is really paid |
| Webhook | `POST /api/webhook` (signature-verified) marks the order `paid` in `data/orders.json`. **This is the source of truth for fulfilment.** |
| Cash on delivery | `POST /api/orders/cod` re-prices and records the order as `cod_pending` |

## Admin page
Open **http://localhost:3000/admin** and sign in with `ADMIN_PASSWORD` from your `.env` (the admin stays switched off if it is empty).
- Summary cards: paid revenue, orders, orders waiting to ship, cash still to collect.
- Search by order number, name or email; filter by needs shipping, awaiting payment, COD to collect, shipped, delivered, canceled, failed.
- Click an order to see items and the shipping address, set fulfillment (New, Shipped, Delivered, Canceled), add a tracking number, or mark cash-on-delivery money as received.
- **Export CSV** downloads every order for a spreadsheet.
- Security: login uses a signed, HttpOnly, same-site cookie that lasts 8 hours, passwords are compared in constant time, 5 wrong tries per minute are blocked, and orders can't be marked shipped until they're paid. Use a long passphrase, set `SESSION_SECRET`, and serve over HTTPS.

## Customer emails
- **Card orders:** the confirmation is sent from the Stripe webhook the moment the payment is confirmed. **Cash on delivery:** sent as soon as the order is placed.
- Each email lists the items, discount, shipping and total, the delivery address and the delivery speed, and is written in the language the customer used (English, French or Arabic with right-to-left layout).
- It is sent once per order. If your mail provider is down, checkout still works; open the order in the admin and press **Send/Resend confirmation email**.
- Set the `SMTP_*`, `MAIL_FROM` and `SUPPORT_EMAIL` values in `.env`. Without `SMTP_HOST` emails are only printed to the console, so nothing is sent by accident while developing.
- Email authenticity: verify your sending domain (SPF/DKIM) with your provider, or messages may land in spam.

## Refunds
In the admin, open a paid card order and use **Refund via Stripe**: refund the full remaining amount or any smaller amount (partial refunds can be repeated until the total is reached). The customer can be emailed automatically. Fully refunded orders that haven't shipped are set to Canceled. Refunds made directly in the Stripe Dashboard are picked up through the `charge.refunded` webhook event. Cash-on-delivery orders are not refunded through Stripe.

## Currencies
Shoppers can switch between **Sudanese pound (default), Saudi riyal, UAE dirham and Egyptian pound** with the currency menu in the header. Their choice is remembered.
- **Saudi riyal, UAE dirham and Egyptian pound:** product prices are stored in USD in `catalog.js` and converted with exchange rates, rounded to tidy amounts (EGP to the nearest 5, SAR and AED to the nearest 1). Free shipping applies from the equivalent of $60.
- **Sudanese pound is not converted.** Admins set a fixed SDG price for every product, plus fixed standard and express shipping and a free-shipping amount, in `/admin` > **Sudanese pound prices**. The built-in values are only starting points, so set your own before selling.
- **Set your rates:** open `/admin`, press **Exchange rates**, and enter how many units of EGP, SAR and AED equal 1 USD. SAR (3.75) and AED (3.6725) are pegged and rarely change. The Egyptian pound moves (about 50 in mid-2026), so update it regularly.
- The server always works out the price itself (`quote()` in `catalog.js`), so what the shopper sees is what is charged.
- **Cards and Stripe:** Stripe supports AED, SAR and EGP, but **not SDG**. A shopper paying by card while viewing SDG is charged in `STRIPE_FALLBACK_CURRENCY` (default USD) **using the USD price stored in the system, never a real-time conversion of the Sudanese pound amount**, and the checkout shows the exact dollar amount and says so. **Cash on delivery works in all four currencies and uses the fixed SDG prices.** Which of AED, SAR and EGP you can charge depends on your Stripe account's country, so list only the ones that work for you in `STRIPE_CURRENCIES`.
- Orders, emails, the admin list and refunds all use the currency the customer was charged in. The admin summary cards total each currency separately.

## Merchants (marketplace)
Other businesses can sell through your store. Each **merchant** has their own login to a **merchant panel** at `/merchant`, adds their own products and prices, ships their own orders and is paid to their own bank account.

**Set up once** (see `.env.example`):
- `DATA_ENCRYPTION_KEY`: required before merchants can save bank details. Create one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep a safe copy: **if it is lost, saved bank details cannot be read again.**
- `DEFAULT_COMMISSION_PCT`: your cut of each sale (default 10). You can set a different percentage for each merchant.
- `MERCHANT_PRODUCTS_NEED_APPROVAL=true`: products a merchant adds go live only after you approve them.

**Add a merchant:** `/admin` > **Merchants** > **Add merchant**. You get a temporary password, shown once, to pass on. At first sign-in the merchant must choose their own. You can reset a password, change the commission, or suspend a merchant (their products disappear from the store and their login stops working). Merchants are never deleted, so the money history stays complete.

**What a merchant can do** in the panel: see their balance; add, edit, pause and delete **their own** products (same form as yours: three languages, USD price, fixed SDG price, photos, options with price changes, stock counting); see and ship **only the orders that contain their items** (status and tracking number); see what they are owed and what has been paid; save their bank account; change their password. They never see other merchants' products, orders or money, and never see a customer's email address (only name, phone and delivery address, which they need to ship).

**How the money works**
- When an order is **paid**, every merchant in it is credited the listed price of their items minus your commission. A card order counts when Stripe confirms the payment; a cash-on-delivery order counts when you press "Mark cash as received". Shipping fees and promo discounts stay with the store.
- A refund takes the same share back from each merchant, commission included, whether you refund in the admin or in the Stripe Dashboard.
- Balances are kept **per currency**, in the currency the customer was charged (cards in Sudanese pounds are charged in dollars, so those sales are in USD).
- **You pay merchants yourself** (bank transfer or whichever way you agree), then record it in `/admin` > Merchants > Manage > **Record payout**, which lowers their balance. The admin can open a merchant's full bank details when needed; each time is written to the server log.
- Stripe Connect (automatic splits) is not used: Stripe does not serve Sudan, and it is not available in every country. The ledger works everywhere.

**Delivery countries:** Sudan is first in the list (the default currency is the Sudanese pound), followed by other Arab-region countries, Turkey, France, the UK, the US, Germany and Canada. Edit `COUNTRIES` in `catalog.js` and `CO` in `public/index.html` to change it. Cash on delivery works for every country; whether Stripe accepts a card payment for a given delivery country is decided by Stripe's own rules, so check them for Sudan.

**Bank details:** the account number, IBAN and SWIFT are encrypted (AES-256-GCM) before they are saved. Only the holder name, bank name, country and last 4 digits are kept readable, to show on screen. The full number is never sent back to the merchant's browser.

**Things to know**
- Treat merchant text as untrusted: the store page escapes everything a merchant types, and tests check this.
- Approval applies to **new** products. Later edits by a merchant go live immediately.
- Merchants are not emailed about new orders; they see them in the panel.
- You are responsible for checking and contracting your merchants (identity, licences, tax, returns). This software records who sold what and who is owed what; it does not replace agreements or accounting.
- Back up `data/merchants.json` (merchants and the ledger) with the other data files.

## Tests
`npm test` runs every check without a browser or a Stripe account: pricing, options, stock, photos, merchants (passwords, encryption, ledger, permissions), and what the store, admin and merchant pages draw.

## Admin layout
Sign in at `/admin`. A sidebar groups the pages: **Orders**, **Products**, **Categories**, **Carousel**, **Merchants**, **Sudanese pound prices** and **Exchange rates**, plus **View store** and **Sign out**. Each page opens inside the admin (no pop-ups); product and order details open as their own page with a "Back" link, and saving keeps you on the same page. On phones the sidebar opens from the menu button. The merchant panel (`/merchant`) uses the same sidebar layout and sign-in style (`public/panel.css`), with Dashboard, Products, Orders, Payouts and Account.

## Dashboards
Both panels open on a **Dashboard**. Choose 7, 30 or 90 days and, when the store sells in several currencies, which currency to look at (money is never added across currencies).
- **Store owner (`/admin`):** revenue (net of refunds) with a daily chart, orders, average order and customers, each compared with the previous period; what needs attention (orders to ship, payments to check, merchant products waiting for approval, low stock, merchants waiting to be paid, cash to collect), orders by progress, payment methods, best sellers and the latest orders. The alerts open the right page, with the filter already set.
- **Merchant (`/merchant`):** sales and earnings after commission, orders, what the store owes them with their latest payouts, what to ship, best sellers, their products (live, waiting for approval, paused, running low) and recent orders. A merchant never sees a buyer's name, email, phone or address on the dashboard.
- The numbers come from `/api/admin/dashboard?days=30` and `/api/merchant/dashboard?days=30` (calculated in `dashboard.js`); the charts are drawn in the browser by `public/dashboard.js`, with no outside libraries. "Running low" means 5 or fewer in stock.

## Look and themes
The store currently uses the **Lavender Pop** theme: pastel lilac pages, violet-to-pink buttons, glass cards with a gradient, a transparent product image area, and a hero carousel at the top.

- **Product pictures:** a product with an uploaded photo shows it. A product without one shows a clear "No image available" placeholder (it is not drawn any more).
- **Carousel (admin > Carousel):** up to 8 slides. Each has an optional photo (about 1600 x 800 pixels), a small label, headline, description and button text in English, French and Arabic (French and Arabic fall back to the English text when empty), and a button that opens all products, one category or one product. You can switch slides on or off, reorder, delete, and set the seconds per slide (3 to 15). With no active slides the carousel is hidden. Slides are saved in `data/slides.json`; until you change them the store shows five built-in slides. A link to a product or category that is later hidden or removed quietly opens all products, and a photo that goes missing falls back to the colourful background.
- **Themes folder (`themes/`):** six ready themes as CSS files (`lavender-pop`, `midnight-aurora`, `sunset-coral`, `ocean-pop`, `emerald-luxe`, `street-neon`) and `theme-demo.html`, the page that shows them side by side (open it in a browser).
- **Switching theme:** `node themes/apply-theme.mjs ocean-pop`, then `npm test`, then restart. It restyles the store, admin, merchant panel and emails together. To make your own theme, copy a `.css` file in `themes/` and change its values; the tool refuses a theme that is missing a value.
- **Emails:** edit `themes/emailTemplates.src.js`, not `emailTemplates.js` (the tool regenerates that one).
- The tests check that every theme file is readable (WCAG AA contrast) and that the applied theme matches its file on every page.

## Payment methods
Shoppers choose at checkout. Each method is switched on by its keys in `.env`; one without keys simply isn't shown.

| Method | What the shopper sees | Charged in | Set up with |
|---|---|---|---|
| **Visa / Mastercard** | Stripe's secure page | the shopper's currency if Stripe can charge it (USD, AED, SAR, EGP), otherwise `STRIPE_FALLBACK_CURRENCY` | `STRIPE_*` |
| **Apple Pay** | the Apple Pay button on Stripe's page, only on Apple devices that can use it | same as Visa / Mastercard | nothing extra (needs Stripe) |
| **mada** (also Visa / Mastercard) | Moyasar's secure page | Saudi riyals (SAR) | `MOYASAR_SECRET_KEY` |
| **STC Pay** | their STC Pay mobile number, then the SMS code, both on your page | Saudi riyals (SAR) | `MOYASAR_SECRET_KEY` and `MOYASAR_PUBLISHABLE_KEY` |
| **PayPal** | PayPal's approval page | US dollars (or another of USD, SAR, AED, EGP you allow) | `PAYPAL_*` |
| **Cash on delivery** | no payment step | the shopper's currency, including Sudanese pounds | nothing |

The checkout tells the shopper exactly what they will be charged ("You'll be charged SAR 219") before they pay. Card numbers are typed on the provider's page and never reach your server.

**How a payment is confirmed (PayPal and mada)**
1. The order is saved as "waiting for payment" and its stock is held. The shopper goes to the provider.
2. When they come back, the page asks the server, which asks the provider (PayPal: it captures the approved payment; Moyasar: it reads the invoice). Only the provider's answer counts, never the web address or a message.
3. The server checks that the **amount and currency match the order** before it marks it paid. A mismatch puts the order in **"Check payment"** (shown in the admin with a warning); it is not shipped and no merchant is credited until you look at it.
4. A background check every two minutes finishes payments where the shopper closed the tab, and cancels orders left unpaid for 45 minutes, giving their stock back. A payment that arrives after that still completes the order.
5. Webhooks speed this up but are not required.

**Apple Pay** is not a separate integration: choosing it sends the shopper to the same Stripe page as a card, where Stripe shows the Apple Pay button. The store only offers the option on devices where Apple Pay is available (Safari on an iPhone, iPad or Mac set up for it), and your Stripe account must support Apple Pay. If you want Apple Pay through Moyasar instead, that needs your own Apple merchant certificates and domain verification, which this project does not include. Orders paid this way are labelled "Apple Pay (via Stripe)" in the admin.

**STC Pay:** the shopper types their Saudi STC Pay mobile number (any usual form: 05..., +9665...), the store starts the payment with Moyasar, and STC Pay texts them a code which they type on the next screen. The code goes from your server to Moyasar, so the confirmation link it comes with never reaches the browser. They get three tries, an unfinished STC Pay order releases its stock after 15 minutes, and a failed or cancelled payment returns to the checkout with the details they typed. Refunds work like mada.

**Set up Moyasar (mada):** in the Moyasar dashboard add a webhook to `BASE_URL/api/webhook/moyasar` for payment events, using the secret token you put in `MOYASAR_WEBHOOK_SECRET`. Which methods the Moyasar page offers (mada, cards, Apple Pay, STC Pay) depends on your Moyasar account.

**Set up PayPal:** create a REST app (sandbox first), copy the client id and secret, and optionally add a webhook to `BASE_URL/api/webhook/paypal` for "Checkout order approved" and "Payment capture completed", then put its id in `PAYPAL_WEBHOOK_ID`.

**Refunds** (admin > order > Refund) go back through whichever provider took the money, in full or in part, and take the same share back from merchants. Refunds you make in a provider's own dashboard are picked up for Stripe only, so use the admin for PayPal and mada.

**Before you take real money**
- I could not reach PayPal, Moyasar or Stripe from where this was built. The code follows their documentation and is tested against pretend versions of them, so **run a full test with each provider's sandbox/test keys** (pay, cancel, close the tab and come back later, refund) before switching to live keys.
- Check each provider's rules for your country and your delivery countries. PayPal is not available everywhere (including Sudan), and Moyasar serves Saudi businesses.
- PayPal and Moyasar orders are created in the currency listed above, so merchant balances for those sales are in USD (or the PayPal currency you allow) and SAR.

## Before going live
- Replace `data/orders.json` with a real database, and add stock handling where `server.js` marks an order paid.
- Switch `.env` to your **live** key and create a live webhook endpoint in the Dashboard (`https://yourdomain/api/webhook`, events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`).
- Set `BASE_URL` to your https domain. Serve over HTTPS.
- Keep prices in `catalog.js` in sync with the product list in `public/index.html`.
- Stripe Checkout supports English and French directly; Arabic visitors see Stripe's page in their browser language.
- Never put the secret key in front-end code or commit `.env`.
