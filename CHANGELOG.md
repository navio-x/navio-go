# Changelog

## 0.1.16-alpha

### Changed
- **navio-sdk 0.4.0 → 0.6.0.** New wallets now turn their 24 words into keys the way navio-core and Navio Electrum do, so the same recovery phrase opens the same wallet in those wallets too. Wallets already on the device keep working unchanged: same address, same recovery phrase, same balance and history
- **Import type** on the import screen: **Core** (default; wallets made in navio-core, Navio Electrum or Navio GO 0.1.16 and later) or **Legacy** (wallets made in Navio GO 0.1.15 or earlier). The two give different wallets from the same words; picking the wrong one opens an empty wallet and does not touch any funds. A phrase that is not 24 words can only be Legacy and switches to it on its own
- Wallet list: each wallet has a coloured wallet tile (the colour stays with the wallet), the title stands on its own row with the wallet count, and **Create New** / **Import** sit below it as two equal buttons with icons

### Added
- Create and import screens: an eye button on both password fields shows or hides what was typed
- Create and import screens: while the button is disabled, a "To continue:" box under it lists what is missing (wallet name, recovery phrase, password length, special character, common password, password confirmation)

### Fixed (in navio-sdk)
- The wallet's seed is now stored encrypted with the wallet password; it was stored in plain text before. It is encrypted the first time a wallet is unlocked after the update
- Some private keys were stored without their last digit by navio-sdk 0.4.0; they are repaired when the wallet is unlocked
- Balances can no longer be faked by a wrong or malicious server; inputs of a sent transaction that never confirms are freed again after 30 minutes; token and NFT names show as soon as the wallet opens

### Known limitations
- **No going back**: once 0.1.16 has opened a wallet, an older Navio GO cannot open it any more
- A wallet created in 0.1.16 opens as a different, empty wallet if its phrase is imported into Navio GO 0.1.15 or older (for example a browser extension that has not been updated)
- Swap intents set before the update must be set again before the wallet replies to quote requests under them
- Re-importing after a wrong import type needs a new wallet name, or the wrongly imported wallet deleted first
- Checked with the test suite, a build, a script that opens a 0.4.0 wallet database with 0.6.0, and on screen in headless Chrome; not tried on a phone

## 0.1.15-alpha

### Added
- Advanced trading: a **NAV / USDC** button under the order book switches the amount column between the size in NAV and what it is worth in USDC (price × size). It works with the **Σ** cumulative toggle (running USDC total from the best price) and with price grouping; the depth bars and the buy/sell ratio follow the chosen unit. Remembered on the device
- **Order-filled notification**: when a Hyperliquid order fills completely, a local notification says so ("Buy order filled: 1,000 NAV (NAV/USDC)"); tapping it opens that market. It is listened for on every screen while the app is open and unlocked; orders that filled while the app was in the background or closed are announced when it is opened again (open orders are remembered on the device and looked up). Each order is announced once; an order that fills the moment it is placed is not announced while the app is on screen. Permission is asked after placing a limit order

### Fixed
- Advanced trading: tapping higher sell orders no longer lowers the NAV amount and the USDC total after a point. What the balance can buy was worked out as if all of it were bought at the tapped price; it is now worked out level by level, so the amount grows until the balance runs out and then stays there. The slider and "Available" of a limit buy follow the same figure
- Advanced trading: the order book no longer ends after 20 prices a side. Hyperliquid sends only 20 at a time, so the list goes on with its coarser books: past the last exact price, rows hold all the orders in a wider price step (3, then 2 significant figures). Order estimates count this depth too

### Known limitations
- The order book can still stop short of the very last order where a side has more than 20 price steps at 2 significant figures: Hyperliquid's public API offers nothing coarser
- No notification arrives while the app is closed: there is no push server, so a fill is announced when the app is next opened
- Notifications checked by tests and an Android compile only, not on a phone; the order book unit button was checked on screen in headless Chrome

## 0.1.14-alpha

### Added
- Home: a **currency chip beside the total balance** picks what the total is shown in — any of the fiat currencies (USD, EUR, TRY, …) or a coin the whole portfolio is counted in (**NAV**, or **BTC** where Hyperliquid is available). Picking a fiat currency also sets the app currency (Settings → Fiat) and turns fiat values on; a coin choice is remembered on the device. The total is now shown in the chosen unit at zero too, instead of falling back to "0 NAV"
- Advanced trading: the amount box switches between **size (NAV) and total (USDC)** with the unit button. Entered as a total, the order book is walked level by level to show **how much NAV it buys** (or how much must be sold to bring it in), the **average price** of what fills right away, how much would **wait in the book** at a limit price, and how much a market order **cannot fill** within its slippage or the levels the exchange sends. The order is placed with the size that comes out; the choice is remembered on the device
- The total under a size is priced against the book too, so a market order shows what it would actually cost rather than its slippage-capped worst case; USDC totals are shown to the cent

### Known limitations
- The book walk sees only the ~20 levels a side Hyperliquid sends; deeper liquidity is not counted
- Tried on screen in headless Chrome at phone size with simulated balances; not tried on a phone

## 0.1.13-alpha

### Added
- Advanced trading: each **open order** now shows how much of it has filled — a ring in the order's colour with the percentage inside, and "Filled 40 / 100" under the price. The order's line shows the amount it was placed with instead of what is left
- Partial fills move the ring the moment they happen: fills from the live account feed are taken off the order right away, instead of waiting for the 60-second refresh

### Known limitations
- Not tried on screen yet; checked with the test suite and a build

## 0.1.12-alpha

### Added
- Advanced trading: a **Σ** toggle under the order book switches the amount column from each price's own amount to the **running total** from the best price out to that row — what a limit order at that price would take right away. It follows the chosen price grouping and is remembered on the device
- Order book price grouping now also offers **0.01** and **0.1**, on markets whose tick is finer than that (NAV/USDC). The exchange aggregates to 0.001 at the coarsest there, so the coarser steps are merged in the app

### Changed
- The order book shows **every level** Hyperliquid sends (about 20 a side) instead of 5 + 5, scrolling within the height of the order panel; the asks start scrolled down to the best ask next to the mid. The depth bars are scaled to the whole book shown
- **Trade history shows all your fills** for the market — up to the 2000 most recent the exchange returns for an account — instead of the last 30

### Known limitations
- Not tried on screen yet; checked with the test suite and a build

## 0.1.11-alpha

### Changed
- **Total balance moves with the market**: on the balance page the total, and the value of each asset row, now follow Hyperliquid's live prices (about one update a second) instead of refreshing every 30–60 seconds. Prices come over the same live feed as the market screens, for NAV and every asset you hold; while that feed is not connected the previous prices are used
- On the balance page NAV is now priced at its live Hyperliquid NAV/USDC mid price, where it trades, ahead of the blocks.nav.io price. The 24h change under the total still comes from blocks.nav.io

### Known limitations
- Not tried on screen yet; checked with the test suite and a build

## 0.1.10-alpha

### Added
- Advanced trading: tapping a price on the **opposite side** of the order book — an ask while buying, a bid while selling — also fills the amount with everything resting up to that price, which is what a limit order there takes right away. It is capped at what the available balance covers and rounded down to the market's lot size. A price on your own side fills only the price and leaves the amount as typed

### Changed
- **Opening the app is one screen**: the start screen, the wallet loader and the password form now share one layout. The wallet's name stays in place, the spinner turns into the lock in the same circle and the password form appears below it, instead of three different pages one after another. The wallet list with the password dialog on top only appears when you pick a wallet by hand; *Cancel* on the start-up password form goes to the list
- The loading spinner is drawn before wallet loading and unlocking begin, so it is on screen before the work starts

### Known limitations
- **The spinner still stops and starts while a wallet is opened or unlocked on Android.** Measured on a phone: while the wallet library does its heavy work (deriving the wallet's sub-addresses, and deriving the key from the password) the Android WebView draws no frames at all, so no animation can move. Fixing it needs that work moved off the main thread in navio-sdk
- The one-screen start-up was checked in a desktop browser with a test wallet, not on a phone; the order book amount fill was not tried on screen

## 0.1.9-alpha

### Added
- **Bridge confirmations**: while a deposit waits for its confirmations, an ⓘ beside "7/24 confirmations" — on the operation's page and on its card on the balance page — opens a table of how many confirmations the bridge waits for by deposit size (under 1,000 NAV: 3 · up to 10,000: 6 · up to 100,000: 24 · above: 48), with the tier of this deposit marked. It also says that they are counted on the Navio chain, one per block, and that Hyperliquid adds none of its own
- Advanced trading: a summary row above the order panel with the last price, the 24h change and the **24h volume** in the quote token
- Price chart: the time range last chosen is remembered for each pair on the device; a pair opened for the first time still starts on 1W

### Fixed
- **Android back button with something open**: with the More menu, a bottom sheet or a dialog open, the hardware back button left the page underneath instead of closing it. The first press now closes what is open — every menu, sheet and dialog of the app — and does what its own Cancel / Close button does; while that button is disabled (a send or a mint in progress) back does nothing
- The progress bar of an operation card stood still at zero for the whole wait of a deposit, because it only counted finished steps. It now moves with the confirmations and fills when the credit has arrived
- Advanced trading: the 24h change was cut off beside the header buttons ("+0.1…"). It has its own row now, in a coloured badge; a change that rounds to 0.00% is shown neutral

### Changed
- Point of sale: while a payment request is on screen, the back button cancels the request, the same as its Cancel button, instead of leaving the page
- Spending confirmation: the back button declines the request

### Known limitations
- The confirmation tiers are the ones built into the app. They are not read from the bridge and were not confirmed against a published source or by measurement; if the bridge changes its thresholds, the table and the "x/24" count are wrong until the app is updated
- The back-button change was not tried on a device; it is covered by a test of the mechanism only
- The new summary row on the trading page was not checked on screen
- The new texts in languages other than English and Turkish were not reviewed by a native speaker

## 0.1.8-alpha

### Fixed
- **A deposit could say "Waiting for the bridge to credit your trading account" forever** although the bridge had credited it long ago. The wait only compared the trading balance with what it expected, so NAV sold or put in an order in the meantime kept it from ever noticing the arrival. It now reads the credit itself: the bridge's own NAV transfer in the account's Hyperliquid ledger since the send, with the balance as a second sign. An operation stuck this way finishes by itself the next time the app is opened, provided the deposit was sent with 0.1.3-alpha or later and the device clock is roughly right
- That wait now ends on its own. After three times the estimated time, and never before two hours, the operation stops with **This is taking longer than usual** and offers *Keep waiting*, *It arrived* and *Stop*. When nothing could be read from the exchange it reports the network error instead of a late credit
- Requests to the Hyperliquid API time out after 20 seconds. A request that never answered (a phone changing networks in the background) froze whatever was polling through it until the app was restarted
- Confirmations of a wallet send ("2/3 confirmations", "Confirmed on Navio") are counted through an output the send spent rather than through its transaction ID. Navio merges the transactions of a block into one, so a send mined together with others is known to the chain under another ID and was no longer found

### Added
- NAV page → Details → **On the way**: each transfer still under way has a **More details** link to its transaction on the explorer (the Navio send for a deposit, the HyperEVM burn for a withdrawal); with several under way each link names its amount. Until a deposit is in a block, where the explorer has nothing to show yet, the link opens the operation's own page instead

### Changed
- Explorer links for Navio sends (On the way, and the steps of an operation) appear once the send is in a block and use the ID it has on chain

### Known limitations
- A deposit is matched to its credit by the time it was sent, taken from the device clock. On a device whose clock is minutes behind, a credit that arrived just before the send can be taken for it; the next step then stops with "the balance isn't there" and nothing is lost
- Operations started before this version have no spent output recorded. If their send was merged with others in its block, the confirmation count and the explorer link are not available for them
- The merged-block case was derived from the wallet library and is covered by tests on sample records; it was not observed on mainnet
- The new texts in languages other than English and Turkish were not reviewed by a native speaker

## 0.1.7-alpha

### Added
- **Floating prices on Android** (Spot Markets → *Floating prices*, Android 8+): the app shrinks into a small picture-in-picture window that stays on top of other apps and shows the pairs you pick (NAV/USDC …) with their live price and 24h change. No balances are shown, so it is safe over other apps and over a locked wallet; tapping the window opens the wallet again. The pairs are chosen in the sheet behind the button and are independent of the Spot Markets list. One to three pairs are stacked in a compact, squarish window (pair and change above the price); four or more get one line each, and the text scales with whatever size the window is given
- Android 12+: leaving the app from a prices screen (the Spot Markets tab, a market, token details) opens the floating window by itself. Never from other screens or while the wallet is locked. Settings → DEX mode → **Floating prices on leaving** turns it off (on by default)
- Token details: an **About** card for layer-1 coins (NAV, BTC, ETH, SOL, ZEC, AVAX, HYPE): an introduction to the project, the native chain's launch year, consensus, block time and supply cap, and four things the native coin offers (for NAV: privacy by default with BLSCT, Proof of Private Stake, confidential tokens and NFTs, burned fees). In all ten languages. The figures are the native chain's own, not the Hyperliquid token's, and were checked against each project's documentation in November 2026

### Known limitations
- The floating window's size is chosen by Android from its aspect ratio; the app cannot set it. On Android 12+ it can be pinched smaller
- The Android side of floating prices (`PipPlugin`, the manifest's `supportsPictureInPicture`) lives in the `android/` project, which is not tracked in this repository
- The About texts carry figures that change with network upgrades (block rewards, block times, issuance) and need a manual update when they do

## 0.1.6-alpha

### Added
- Market screen → **Token details** (the ⓘ in the header): live price, 24h volume, market cap and fully diluted value; circulating / total / max supply with the share in circulation, non-circulating balances and future emissions; holder count (from Hypurrscan); the exchange's own record of the token (created, name, token ID, deployer, market, decimals, deploy gas, genesis distribution); who issues it on Hyperliquid (Unit for the bridged majors, the Navio bridge for NAV); and links to the project's website, docs, GitHub and explorers
- Price chart: live. The newest candle moves on every trade (Hyperliquid's `candle` websocket subscription) on every range, with a Live / Delayed indicator; new candle sizes **1s** (built on the device from the live mid price, since Hyperliquid has no candles under a minute) and **5m**; the 1H range is now labelled **1m** after its candle size

### Changed
- The Markets tab is now **Spot Markets**, and the market screen and price chart name the venue as **Hyperliquid Spot**, so the pairs aren't taken for perpetuals
- Market Trades: a trade that didn't happen today shows its date beside the time

### Fixed
- Home / DEX → Markets: prices, 24h change and volume now update live over the Hyperliquid websocket (one `activeAssetCtx` subscription per pair) instead of a REST refresh every 30 s; the 30 s poll only runs while the socket is down
- Market screen (advanced trading): the order book is real-time. Hyperliquid's `l2Book` websocket only sends a full book every ~10 s, so the depth is now refreshed from REST every second and the best bid / ask (and the mid price) move on every change through a `bbo` subscription on the same socket; an older snapshot never overwrites a newer one
- Market screen (advanced trading): the Market Trades tab (the pair's tape: everyone's trades, newest first) streams over the `trades` websocket subscription instead of a 5 s REST refresh; REST polling only while the socket is down
- Market screen (advanced trading): open orders and trade history update live over the Hyperliquid websocket (`orderUpdates` + `userFills` on one shared socket per account) instead of a 10 s / 30 s REST refresh, and balances refetch as soon as an order opens, fills or is cancelled; REST polling only runs while the socket is down
- Swap: selling NAV for USDC no longer refuses amounts worth less than 10 USDC. Hyperliquid applies that minimum to buys, not sells, so a small NAV balance can be sold outright; swaps into another token still need at least 10 USDC for the buy leg

## 0.1.5-alpha

A security release: nothing changes in what the wallet can do, but a lot in how hard it is for someone else to do it.

### Added
- **Auto-lock** (Settings → security): the open wallet locks after 1, 5, 15 or 30 minutes without input or in the background, or as soon as the app goes to the background; a lock screen asks for the password to continue, or lets you log out. Default 5 minutes. Sync keeps running while locked. Not applied while the password is remembered by *Keep wallet unlocked*
- **Biometric unlock on Android** (Settings → security, off by default): the wallet password is kept in the Android Keystore behind the device's fingerprint / face check, so the lock screen and the wallet list can open the wallet without typing it. The password keeps working as the fallback; nothing changes for wallets where this is left off. Uses `@capgo/capacitor-native-biometric`
- **Confirm before spending** (Settings → security): the password, or the fingerprint / face when enrolled, is asked for again right before a send, token / NFT send or mint, stake, unstake, swap, guided process (start and re-approval), payroll run, DEX swap, trading-account withdrawal or dApp request, even while the wallet is unlocked. Modes: every transaction (default), only at or above a NAV amount (amounts not in NAV always ask), off
- **Password guessing brake**: after five wrong passwords for a wallet, every further try waits 30 s, then 1, 2, 4 … up to 15 minutes, at every prompt (wallet list, lock screen, spend confirmation, biometric enrolment, extension windows). Only typed passwords count; the wait survives a reload and clears on a correct password
- Create / import wallet refuses passwords that are a common word with digits and a symbol glued on ("Password123!", "Navio2026!"), digit-only patterns, or the wallet's own name
- **Backup verification**: a wallet whose recovery phrase was never typed back (verification skipped in the wizard) shows a "Back up your wallet" banner on Home until it is. Settings → Backup shows whether the backup is verified and offers "Verify my backup", which opens the same type-it-back check without a skip option. Wallets that existed before this change count as verified; imported wallets always do
- A seed phrase or master seed copied from the seed screen or Backup is wiped from the clipboard after 60 s, and as soon as the screen is left; the copy message says so. Backup also forgets what it revealed when the page is left
- Android: screenshots, screen recording and the app-switcher preview are blocked on the screens that show or take the seed phrase (create, verify, import, backup)
- Android: a rooted device (su binary, Magisk / KernelSU / SuperSU manager, test-keys build) gets a one-time warning on Home that other apps with root can read the wallet's storage and memory. Dismissable; the app keeps working

### Changed
- The create/import wizard passes the wallet name and password between its screens in memory only; the seed phrase of a new wallet is held in memory until it is verified (or skipped), then dropped. None of these are written to sessionStorage any more
- Creating or restoring a wallet without a password is refused at the store level (the screens already required one)
- A wallet is in the unlocked state right after it is created or restored, as it is after being opened
- Android: app data is excluded from system backups (`allowBackup=false`)

### Known limitations
- navio-sdk's `KeyManager.lock()` clears the decryption key and private keys but leaves the master seed in memory, so the lock protects against someone picking up the unlocked device, not against a memory dump or a script on the page. Reported upstream; a watch-only mode waits on that fix
- The Android-side pieces (secure screens, biometric permission, root check) live in the `android/` project, which is not tracked in this repository

## 0.1.4-alpha

### Added
- **Transfer between accounts** on the NAV page, inside the balance card right under the wallet / trading breakdown: one sheet for both directions, with a flip button, each account's balance, and the network fee under the amount (paid on top going to trading; paid in HYPE from the trading account coming back)
- **Price chart ranges**: 1H, 1D, 1W, 1M, 3M, 1Y and All replace the candle-size buttons; each range picks the candle size that fills it (1 minute to 1 week). The gap since the last trade stays visible, and a range with no trades says so
- **Confirmations in progress**: while a deposit or the setup payment waits for the network, the process shows "2/3 confirmations" counted by the wallet, then "Confirmed on Navio, waiting for the bridge" — instead of a minute countdown that stuck at "1 min left"
- **View on Explorer** under every step of an operation that has a transaction: Navio sends on blocks.nav.io, HyperEVM calls on hyperevmscan.io
- *Bring NAV back* now runs until the bridge has actually paid the wallet, so it has a progress card and a tray entry like *Move NAV to trading*; the timeline ends with "NAV arrived in your wallet"
- Staking operators directory lives in this repo (`staking/operators.json`), with the format and review rules in `staking/README.md` and a test that rejects entries the app would drop

### Changed
- NAV page: the balance breakdown opens by default; Advanced follows the Send / Receive / Swap row and no longer carries the two "move it yourself" buttons (the transfer button replaces them)
- Network fee is computed the way navio-sdk charges it — 0.002 NAV per input and output, from the wallet's own outputs — instead of a flat 0.01 reserve. Max (transfer, swap, stake) is now exactly balance minus fee
- Guided-process copy (process pages, tray, Swap setup and blocker texts, Receive into trading, Bring NAV back, Trading account sheet, History rows) is translated into the other nine languages
- Non-English locales are loaded the first time they are chosen; English ships in the main chunk

### Fixed
- *Move NAV to trading* with Max failed with "Insufficient funds … fee" on wallets made of several outputs: the fee grows with the number of inputs (five inputs cost 0.014 NAV), which the flat reserve did not cover
- Max left 0.002 NAV behind: the SDK's input picker skips an output worth no more than the fee it adds. A send that empties the wallet now names every output
- The web build failed when the main chunk passed the service worker's 2 MiB precache limit

## 0.1.3-alpha

### Added
- **Guided processes.** Swap, "Move NAV to trading", "Bring NAV back" and "Receive into trading" now state what they want, and Navio Go works out the prerequisites (one-time trading-account setup, bridge registration, moving NAV to trading), lists them with cost and time before Review, takes one approval and runs the steps as a process
- **Activity** page (More → Activity) and a page per operation: timeline with minutes left, approve / retry / stop, technical details (transaction ids, hashes, errors)
- A process tray above the navigation on every screen and a progress card on Home, Swap and the NAV page, so an operation is never out of sight
- Operations resume after a restart and are **verified on chain** before any interrupted send is repeated; the user is asked only when the outcome cannot be known
- A fresh approval is requested when the setup price moves more than 2 % after Review, instead of failing
- Several operations can run at once; funds reserved by one are kept out of the next plan, only the one-time setup is serialised
- History shows one row per finished operation with its technical steps underneath; the raw exchange rows it produced are folded in
- *Trading account* diagnostics sheet under NAV → Advanced (status, addresses, balances)
- Dev-only scenario harness (`src/dev/scenario.js`, inert in production builds) to exercise every account state without funds
- UX audit, architecture notes and before/after screenshots under `ux-audit/`

### Changed
- Swap shows the NAV you own ("Available" = wallet + trading account, with "In wallet · Ready to trade" underneath); Max is what can actually be swapped
- A wallet that cannot afford the setup or the 10 USDC exchange minimum is told the exact NAV needed and offered *Receive NAV*, instead of "Available: 0"
- Review lists every step and every payment it approves ("Confirm · approves 2 payments")
- NAV → Advanced: "Bridge deposit address" is now *Receive into trading from another wallet* and starts the setup process when needed; the manual Activate and faucet buttons are gone. "Manual bridge withdrawal" is *Bring NAV back to any address* and runs as a process
- Settings: Faucet URL moved under a collapsed Developer group
- Copy no longer uses HyperCore / HyperEVM / HYPE gas / register outside the technical details

### Removed
- The per-page operation card (`OperationCard.vue`), replaced by the process components

## 0.1.2-alpha

### Added
- **Cold staking** (navio-sdk 0.4.0) on the NAV asset page
  - Delegate NAV to a staking operator and unstake it again, all at once or in part
  - The staking summary is always visible, with **Staking Rewards** and **Delegations** tabs
  - Rewards view: 24H / 7D / 30D / 90D / 180D / 1Y ranges, total earned and a rewards chart
  - Delegations list showing each staked commitment's status (active / confirming), its operator, fee and website
  - Staked balance shown in the NAV balance breakdown
- **Staking operators directory** in `staking/operators.json`, read from GitHub so operators can be added by pull request
  - Operator picker with name, fee, networks and website
  - The default operator is listed first and preselected when staking
  - The `enabled` flag hides an operator; operators are filtered by network
  - The delegation key can be chosen from the list, pasted or scanned from a QR code
- **"How staking works" guide** (`/asset/NAV/staking`): rewards, delegation keys, the trust model, maturity, and a reward estimator
- **Transaction notifications**: a toast and a short sound for new transactions
  - Green for received, red for sent, violet for staking rewards
  - Toasts close on their own after 5 seconds; tapping one opens History
  - Sounds can be turned on or off in Settings
- **Pending transactions badge**: a yellow count on the History icon in the navbar

### Changed
- Send / Receive / Swap buttons on the NAV page are now tonal instead of primary blue
- Transactions the wallet sends appear within about 5 seconds: toast, badge and balance, without waiting for the next block
- Upgraded to navio-sdk ^0.4.0 and @nav-io/navio-blsct ^1.3.0

### Fixed
- Hyperliquid deposit and withdrawal, and NAV trading, are turned off on networks other than mainnet, because the NAV bridge runs only on mainnet
- Removed debug logs that exposed the mnemonic, encrypted metadata, outputs and balances
- Removed the extra blank space at the bottom of the NAV asset page

### Known limitations
- Incoming transactions are shown only once they are in a block (about 2 minutes on mainnet). The Electrum server can't report incoming transactions while they are still in the mempool.
