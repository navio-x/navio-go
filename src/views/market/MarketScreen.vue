<template>
  <div class="bg-gray-50 dark:bg-gh-900 min-h-full flex flex-col">
    <div class="flex items-center gap-3 px-5 pt-5 pb-4">
      <button
        @click="router.back()"
        class="p-2 rounded-xl transition hover:bg-gray-100 dark:hover:bg-gh-800 text-gray-600 dark:text-gray-400"
      >
        <ChevronLeft class="w-5 h-5" />
      </button>
      <div class="flex-1 min-w-0">
        <h1 class="text-lg font-bold leading-tight text-gray-900 dark:text-white truncate">{{ headerLabel }}</h1>
        <!-- Venue, small and muted; the 24h figures have their own row below -->
        <p v-if="market" class="text-[11px] leading-tight text-gray-400 dark:text-gray-500 truncate">{{ $t('market.venueSpot') }}</p>
      </div>
      <button
        v-if="market"
        @click="router.push(`/market/hl/${route.params.pair}/chart`)"
        :title="$t('market.chart')"
        :aria-label="$t('market.chart')"
        class="order-last p-2 rounded-xl transition hover:bg-gray-100 dark:hover:bg-gh-800 text-gray-600 dark:text-gray-400 shrink-0"
      >
        <ChartCandlestick class="w-5 h-5" />
      </button>
      <button
        v-if="market"
        @click="router.push(`/market/hl/${route.params.pair}/token`)"
        :title="$t('market.token.title')"
        :aria-label="$t('market.token.title')"
        class="order-last p-2 rounded-xl transition hover:bg-gray-100 dark:hover:bg-gh-800 text-gray-600 dark:text-gray-400 shrink-0"
      >
        <Info class="w-5 h-5" />
      </button>
      <span
        v-if="market"
        class="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide shrink-0"
        :class="book.connected.value
          ? 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400'
          : 'bg-gray-100 dark:bg-gh-700 text-gray-400 dark:text-gray-500'"
      >
        {{ book.connected.value ? $t('market.live') : $t('market.delayed') }}
      </span>
    </div>

    <div v-if="derivationError" class="mx-5 mb-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 p-4">
      <p class="text-sm text-red-700 dark:text-red-300 leading-snug">{{ derivationError }}</p>
    </div>

    <div v-else-if="marketNotFound" class="flex-1 flex items-center justify-center px-5 pb-6">
      <p class="text-sm text-gray-400 dark:text-gray-500 text-center">{{ $t('market.notFound') }}</p>
    </div>

    <div v-else-if="!market" class="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 space-y-3">
      <Loader2 class="w-8 h-8 animate-spin opacity-60" />
      <p class="text-sm">{{ $t('market.resolving') }}</p>
    </div>

    <div v-else class="px-5 pb-6 space-y-4">
      <!-- 24h summary: last price and change on the left, volume on the right.
           Its own row so nothing is cut off beside the header buttons. -->
      <div v-if="ticker" class="flex items-end justify-between gap-4 px-1">
        <div class="min-w-0">
          <p class="text-2xl font-bold leading-tight tabular-nums truncate" :class="changeTone.text">{{ ticker.price != null ? formatPrice(ticker.price) : '—' }}</p>
          <p v-if="change24h != null" class="mt-1 flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500">
            <span class="px-1.5 py-0.5 rounded-md font-semibold tabular-nums text-white" :class="changeTone.pill">{{ change24h > 0 ? '+' : '' }}{{ change24h.toFixed(2) }}%</span>
            {{ $t('market.change24h') }}
          </p>
        </div>
        <div v-if="ticker.volume24h != null" class="shrink-0 text-right">
          <p class="text-[11px] leading-tight text-gray-400 dark:text-gray-500">{{ $t('market.token.volume24h') }}</p>
          <p class="text-sm font-semibold tabular-nums text-gray-900 dark:text-white">{{ formatVolume(ticker.volume24h) }} {{ market.quoteSymbol }}</p>
        </div>
      </div>

      <!-- Trade panel — Binance-style: order entry on the left, compact
           order book on the right (asks / mid / bids, or a single side —
           see bookView), every level the exchange sends, scrolling within
           the height the order entry gives it. -->
      <div class="rounded-2xl border border-gray-200 dark:border-gh-700 bg-white dark:bg-gh-800 p-3 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-3">
        <!-- LEFT: Buy/Sell order entry -->
        <div class="min-w-0 space-y-2.5">
          <div class="grid grid-cols-2 gap-1">
            <button
              @click="orderSide = 'buy'"
              class="py-1.5 rounded-lg text-xs font-semibold transition-colors"
              :class="orderSide === 'buy'
                ? 'bg-buy text-white'
                : 'bg-gray-100 dark:bg-gh-700 text-gray-500 dark:text-gray-400'"
            >
              {{ $t('market.buy') }}
            </button>
            <button
              @click="orderSide = 'sell'"
              class="py-1.5 rounded-lg text-xs font-semibold transition-colors"
              :class="orderSide === 'sell'
                ? 'bg-sell text-white'
                : 'bg-gray-100 dark:bg-gh-700 text-gray-500 dark:text-gray-400'"
            >
              {{ $t('market.sell') }}
            </button>
          </div>

          <div class="flex gap-1 text-[11px]">
            <button
              @click="orderType = 'limit'"
              class="px-2 py-1 rounded-md font-medium"
              :class="orderType === 'limit' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'"
            >
              {{ $t('market.orderTypeLimit') }}
            </button>
            <button
              @click="orderType = 'market'"
              class="px-2 py-1 rounded-md font-medium"
              :class="orderType === 'market' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'"
            >
              {{ $t('market.orderTypeMarket') }}
            </button>
          </div>

          <div class="rounded-lg bg-gray-50 dark:bg-gh-700 px-2.5 py-2">
            <div class="flex items-center justify-between text-[10px] text-gray-400 dark:text-gray-500">
              <span>{{ $t('market.priceLabel') }}</span>
              <span>{{ market.quoteSymbol }}</span>
            </div>
            <input
              v-if="orderType === 'limit'"
              v-model="priceInput"
              type="number"
              min="0"
              step="any"
              placeholder="0.0"
              class="w-full bg-transparent text-sm font-semibold tabular-nums text-gray-900 dark:text-white outline-none"
            />
            <p v-else class="text-sm font-semibold tabular-nums text-gray-400 dark:text-gray-500 truncate">
              {{ marketOrderPrice != null ? formatPrice(marketOrderPrice) : '—' }}
            </p>
          </div>

          <!-- Amount: in the base token (size), or in the quote token
               (total) — then the size is whatever that buys from the book. -->
          <div class="rounded-lg bg-gray-50 dark:bg-gh-700 px-2.5 py-2">
            <div class="flex items-center justify-between gap-1 text-[10px] text-gray-400 dark:text-gray-500">
              <span class="truncate">{{ amountByQuote ? $t('market.total') : $t('market.sizeLabel') }}</span>
              <button
                @click="toggleAmountUnit"
                :title="$t('market.amountUnitToggle')"
                :aria-label="$t('market.amountUnitToggle')"
                class="shrink-0 -my-0.5 -mr-1 px-1 py-0.5 rounded inline-flex items-center gap-0.5 font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30"
              >
                {{ amountByQuote ? market.quoteSymbol : market.baseSymbol }}
                <ArrowDownUp class="w-3 h-3" />
              </button>
            </div>
            <input
              v-if="amountByQuote"
              v-model="quoteInput"
              type="number"
              min="0"
              step="any"
              placeholder="0.00"
              class="w-full bg-transparent text-sm font-semibold tabular-nums text-gray-900 dark:text-white outline-none"
            />
            <input
              v-else
              v-model="sizeInput"
              type="number"
              min="0"
              step="any"
              placeholder="0.0"
              class="w-full bg-transparent text-sm font-semibold tabular-nums text-gray-900 dark:text-white outline-none"
            />
          </div>

          <!-- Share of the available balance to trade. A thin line with
               diamond stops; the (invisible) native range input on top does
               the actual dragging/keyboard handling. -->
          <div class="relative h-5 mx-1.5" :class="maxSize <= 0 ? 'opacity-40' : ''">
            <input
              v-model.number="sizePct"
              type="range"
              min="0"
              max="100"
              step="1"
              :disabled="maxSize <= 0"
              :aria-label="$t('market.sizePercent')"
              class="peer absolute z-10 inset-y-0 -inset-x-2 w-[calc(100%+1rem)] h-full m-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div class="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gray-300 dark:bg-gh-600" />
            <div
              class="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 h-px bg-gray-900 dark:bg-white"
              :style="{ width: sizePct + '%' }"
            />
            <span
              v-for="stop in SIZE_PCT_STOPS"
              :key="stop"
              class="pointer-events-none absolute top-1/2 w-[7px] h-[7px] -translate-x-1/2 -translate-y-1/2 rotate-45 border"
              :class="sizePct >= stop
                ? 'bg-gray-900 border-gray-900 dark:bg-white dark:border-white'
                : 'bg-white border-gray-300 dark:bg-gh-800 dark:border-gh-600'"
              :style="{ left: stop + '%' }"
            />
            <span
              class="pointer-events-none absolute top-1/2 w-[11px] h-[11px] -translate-x-1/2 -translate-y-1/2 rotate-45 border-2
                     bg-white border-gray-900 dark:bg-gh-800 dark:border-white
                     peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500"
              :style="{ left: sizePct + '%' }"
            />
          </div>

          <div class="flex items-center justify-between gap-1 text-[10px] text-gray-400 dark:text-gray-500">
            <span v-if="amountByQuote && orderSide === 'buy'" class="truncate">{{ $t('market.available') }}: {{ formatQuote(quoteAvailable) }} {{ market.quoteSymbol }}</span>
            <span v-else class="truncate">{{ $t('market.available') }}: {{ formatSize(maxSize) }} {{ market.baseSymbol }}</span>
            <span class="shrink-0 tabular-nums">{{ sizePct }}%</span>
          </div>

          <!-- What the amount comes to against the book: the size (or the
               total), the average price of what fills right away, and the
               part that waits at the limit price or does not fill at all. -->
          <div v-if="orderEstimate" class="space-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            <div v-if="amountByQuote" class="flex justify-between gap-1">
              <span>{{ orderSide === 'buy' ? $t('market.youGet') : $t('market.youSell') }}</span>
              <span class="font-semibold text-gray-900 dark:text-white truncate">≈ {{ formatSize(orderSize) }} {{ market.baseSymbol }}</span>
            </div>
            <div v-else class="flex justify-between gap-1">
              <span>{{ $t('market.total') }}</span>
              <span class="font-medium text-gray-700 dark:text-gray-300 truncate">≈ {{ formatQuote(estimatedTotal) }} {{ market.quoteSymbol }}</span>
            </div>
            <div v-if="orderEstimate.now.avgPx != null" class="flex justify-between gap-1">
              <span>{{ $t('market.avgPrice') }}</span>
              <span class="tabular-nums truncate">{{ formatPrice(orderEstimate.now.avgPx) }}</span>
            </div>
            <p v-if="orderEstimate.resting > 0" class="leading-snug">
              {{ $t('market.restsAtLimit', { amount: formatSize(floorSize(orderEstimate.resting) || 0), symbol: market.baseSymbol }) }}
            </p>
            <p v-if="orderEstimate.unfilled > 0" class="leading-snug text-amber-600 dark:text-amber-400">
              {{ $t('market.notFillable', {
                amount: amountByQuote ? formatQuote(orderEstimate.unfilled) : formatSize(orderEstimate.unfilled),
                symbol: amountByQuote ? market.quoteSymbol : market.baseSymbol,
              }) }}
            </p>
          </div>

          <div
            v-if="trading.status.value === 'error'"
            class="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 px-2.5 py-2 text-[11px] text-red-700 dark:text-red-300 space-y-1"
          >
            <p>{{ $t('market.orderErrors.' + (trading.errorCode.value || 'unknown')) }}</p>
            <p v-if="trading.errorDetail.value" class="font-mono text-[10px] text-red-500 dark:text-red-400/80 break-words">
              {{ trading.errorDetail.value }}
            </p>
          </div>

          <button
            @click="openConfirm"
            :disabled="!canSubmit || trading.status.value === 'placing'"
            class="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            :class="orderSide === 'buy' ? 'bg-buy hover:bg-buy/90' : 'bg-sell hover:bg-sell/90'"
          >
            <Loader2 v-if="trading.status.value === 'placing'" class="w-4 h-4 animate-spin" />
            {{ orderSide === 'buy' ? $t('market.buy') : $t('market.sell') }} {{ market.baseSymbol }}
          </button>
        </div>

        <!-- RIGHT: compact order book. Tapping a level fills the limit price,
             and on the opposite side also the size up to it (pickLevel). -->
        <div class="relative min-w-0">
        <div class="absolute inset-0 flex flex-col">
          <!-- Price grouping, and size / running total -->
          <div class="shrink-0 pb-2 flex items-center justify-end gap-1">
            <select
              v-if="groupOptions.length > 1"
              v-model="groupExp"
              :title="$t('market.bookGrouping')"
              :aria-label="$t('market.bookGrouping')"
              class="mr-auto min-w-0 h-6 px-1 rounded-md text-[11px] tabular-nums bg-gray-100 dark:bg-gh-700 text-gray-700 dark:text-gray-200 border-0 focus:outline-none"
            >
              <option v-for="opt in groupOptions" :key="opt.label" :value="opt.exp">{{ opt.label }}</option>
            </select>
            <button
              @click="bookCumulative = !bookCumulative"
              :title="$t('market.bookCumulative')"
              :aria-label="$t('market.bookCumulative')"
              :aria-pressed="bookCumulative"
              class="w-6 h-6 rounded-md flex items-center justify-center text-[13px] font-semibold leading-none text-gray-700 dark:text-gray-200 transition-colors"
              :class="bookCumulative ? 'bg-gray-200 dark:bg-gh-600' : 'bg-gray-100 dark:bg-gh-700 opacity-60'"
            >Σ</button>
          </div>

          <div class="pb-1 grid grid-cols-2 text-[10px] font-medium text-gray-400 dark:text-gray-500">
            <span>{{ $t('market.price') }}</span>
            <span class="text-right truncate">{{ bookCumulative ? $t('market.total') : $t('market.size') }} ({{ bookUnitSymbol }})</span>
          </div>

          <!-- Asks (red) — best ask nearest the mid. Column-reversed, so the
               list starts scrolled to its bottom, next to the mid. -->
          <div v-if="bookView !== 'bids'" class="flex-1 min-h-0 overflow-y-auto flex flex-col-reverse">
            <p v-if="shownBook.asks.value.length === 0" class="py-3 text-[11px] text-gray-400 dark:text-gray-500 text-center">
              {{ $t('market.noOrders') }}
            </p>
            <button
              v-for="lvl in bookAsks"
              :key="'ask-' + lvl.px"
              @click="pickLevel(lvl, 'ask')"
              class="shrink-0 relative w-full py-[3px] grid grid-cols-2 text-[11px] tabular-nums text-left"
            >
              <div class="absolute inset-y-0 right-0 bg-sell/15 dark:bg-sell/25" :style="{ width: depthPct(lvl) }" />
              <span class="relative truncate text-sell">{{ formatPrice(lvl.px) }}</span>
              <span class="relative truncate text-right text-gray-600 dark:text-gray-300">{{ bookAmount(lvl) }}</span>
            </button>
          </div>

          <p class="shrink-0 my-1 py-1 text-base font-bold tabular-nums text-gray-900 dark:text-white truncate">{{ formatPrice(book.mid.value) }}</p>

          <!-- Bids (green) — best bid nearest the mid -->
          <div v-if="bookView !== 'asks'" class="flex-1 min-h-0 overflow-y-auto">
            <p v-if="shownBook.bids.value.length === 0" class="py-3 text-[11px] text-gray-400 dark:text-gray-500 text-center">
              {{ $t('market.noOrders') }}
            </p>
            <button
              v-for="lvl in bookBids"
              :key="'bid-' + lvl.px"
              @click="pickLevel(lvl, 'bid')"
              class="shrink-0 relative w-full py-[3px] grid grid-cols-2 text-[11px] tabular-nums text-left"
            >
              <div class="absolute inset-y-0 right-0 bg-buy/15 dark:bg-buy/25" :style="{ width: depthPct(lvl) }" />
              <span class="relative truncate text-buy">{{ formatPrice(lvl.px) }}</span>
              <span class="relative truncate text-right text-gray-600 dark:text-gray-300">{{ bookAmount(lvl) }}</span>
            </button>
          </div>

          <!-- Buy vs sell: each side's share of what rests in the book, in the book's unit -->
          <div
            v-if="bookRatio"
            class="shrink-0 pt-2 flex items-center gap-1.5 text-[10px] tabular-nums"
            :title="$t('market.bookRatio')"
            :aria-label="$t('market.bookRatio')"
          >
            <span class="text-buy">{{ bookRatio.buy.toFixed(2) }}%</span>
            <div class="flex-1 min-w-0 flex gap-[2px] h-1">
              <div class="rounded-full bg-buy" :style="{ width: bookRatio.buy + '%' }" />
              <div class="flex-1 rounded-full bg-sell" />
            </div>
            <span class="text-sell">{{ bookRatio.sell.toFixed(2) }}%</span>
          </div>

          <!-- The amount unit, and which side(s) of the book to show -->
          <div class="shrink-0 pt-2 flex items-center justify-end gap-1">
            <button
              v-if="market"
              @click="bookInQuote = !bookInQuote"
              :title="$t('market.bookUnit')"
              :aria-label="$t('market.bookUnit')"
              class="mr-auto shrink-0 h-6 px-1 rounded-md flex items-center justify-center text-[10px] font-semibold leading-none bg-gray-200 dark:bg-gh-600 text-gray-700 dark:text-gray-200 transition-colors"
            >{{ bookUnitSymbol }}</button>
            <button
              v-for="view in BOOK_VIEWS"
              :key="view.id"
              @click="bookView = view.id"
              :title="$t(view.label)"
              :aria-label="$t(view.label)"
              :aria-pressed="bookView === view.id"
              class="w-6 h-6 rounded-md flex flex-col items-stretch justify-center gap-[2px] px-[5px] transition-colors"
              :class="bookView === view.id ? 'bg-gray-200 dark:bg-gh-600' : 'bg-gray-100 dark:bg-gh-700 opacity-60'"
            >
              <span v-for="(bar, i) in view.bars" :key="i" class="h-[2px] rounded-full" :class="bar" />
            </button>
          </div>
        </div>
        </div>
      </div>

      <!-- Open orders / own trade history / the market's recent trades — tabs -->
      <div class="rounded-2xl border border-gray-200 dark:border-gh-700 bg-white dark:bg-gh-800 overflow-hidden">
        <div class="tab-strip px-4 flex gap-5 overflow-x-auto whitespace-nowrap">
          <button
            v-for="tab in ORDER_TABS"
            :key="tab.id"
            @click="ordersTab = tab.id"
            class="shrink-0 py-3 -mb-px text-sm font-semibold border-b-2 transition-colors"
            :class="ordersTab === tab.id
              ? 'border-blue-600 text-gray-900 dark:text-white'
              : 'border-transparent text-gray-400 dark:text-gray-500'"
          >
            {{ $t(tab.label) }}<template v-if="tab.id === 'open'"> ({{ openOrders.orders.value.length }})</template>
          </button>
        </div>

        <template v-if="ordersTab === 'open'">
          <p v-if="openOrders.orders.value.length === 0" class="border-t border-gray-200 dark:border-gh-700 px-4 py-4 text-xs text-gray-400 dark:text-gray-500 text-center">
            {{ $t('market.noOpenOrders') }}
          </p>
          <div
            v-for="o in openOrders.orders.value"
            :key="o.oid"
            class="border-t border-gray-200 dark:border-gh-700 px-4 py-3 flex items-center justify-between gap-2"
          >
            <div class="min-w-0 flex items-center gap-3">
              <!-- How much of the order has filled, as a ring -->
              <div
                class="relative shrink-0 w-9 h-9"
                role="img"
                :aria-label="$t('market.filledPercent', { pct: filledPct(o) })"
                :title="$t('market.filledPercent', { pct: filledPct(o) })"
              >
                <svg viewBox="0 0 36 36" class="w-full h-full -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" stroke-width="3" class="stroke-gray-200 dark:stroke-gh-600" />
                  <circle
                    cx="18" cy="18" r="15" fill="none" stroke-width="3" stroke-linecap="round"
                    pathLength="100"
                    :stroke-dasharray="`${filledPct(o)} 100`"
                    class="transition-[stroke-dasharray] duration-500"
                    :class="[o.side === 'B' ? 'stroke-buy' : 'stroke-sell', filledPct(o) === 0 ? 'opacity-0' : '']"
                  />
                </svg>
                <span class="absolute inset-0 flex items-center justify-center text-[9px] font-semibold tabular-nums text-gray-600 dark:text-gray-300">{{ filledPct(o) }}%</span>
              </div>
              <div class="min-w-0">
                <p class="text-sm font-medium" :class="o.side === 'B' ? 'text-buy' : 'text-sell'">
                  {{ o.side === 'B' ? $t('market.buy') : $t('market.sell') }} {{ formatSize(o.origSz ?? o.sz) }} {{ market.baseSymbol }}
                </p>
                <p class="text-xs text-gray-400 dark:text-gray-500 truncate">
                  {{ $t('market.priceLabel') }}: {{ formatPrice(o.limitPx) }}
                  · {{ $t('market.filledAmount', { filled: formatSize(filledSize(o)), total: formatSize(o.origSz ?? o.sz) }) }}
                </p>
              </div>
            </div>
            <button
              @click="askCancel(o.oid)"
              :disabled="trading.status.value === 'cancelling'"
              class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 dark:border-gh-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gh-700 disabled:opacity-50"
            >
              {{ $t('market.cancelOrder') }}
            </button>
          </div>
        </template>

        <template v-else-if="ordersTab === 'history'">
          <p v-if="tradeHistory.fills.value.length === 0" class="border-t border-gray-200 dark:border-gh-700 px-4 py-4 text-xs text-gray-400 dark:text-gray-500 text-center">
            {{ $t('market.noTradeHistory') }}
          </p>
          <div
            v-for="f in tradeHistory.fills.value"
            :key="f.tid"
            class="border-t border-gray-200 dark:border-gh-700 px-4 py-3 flex items-center justify-between gap-2"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium" :class="f.side === 'B' ? 'text-buy' : 'text-sell'">
                {{ f.side === 'B' ? $t('market.buy') : $t('market.sell') }} {{ formatSize(f.sz) }} {{ market.baseSymbol }}
              </p>
              <p class="text-xs text-gray-400 dark:text-gray-500">{{ formatFillTime(f.time) }}</p>
            </div>
            <p class="text-sm font-mono text-gray-700 dark:text-gray-300 shrink-0">{{ formatPrice(f.px) }}</p>
          </div>
        </template>

        <!-- Market trades: time / price / size, newest first. Price is
             coloured by the taker's side, as on an exchange tape. -->
        <template v-else>
          <div class="border-t border-gray-200 dark:border-gh-700 px-4 pt-2 pb-1 grid grid-cols-3 text-[10px] font-medium text-gray-400 dark:text-gray-500">
            <span>{{ $t('market.time') }}</span>
            <span class="text-right">{{ $t('market.price') }} ({{ market.quoteSymbol }})</span>
            <span class="text-right">{{ $t('market.size') }} ({{ market.baseSymbol }})</span>
          </div>
          <p v-if="recentTrades.trades.value.length === 0" class="px-4 py-4 text-xs text-gray-400 dark:text-gray-500 text-center">
            {{ recentTrades.loading.value ? $t('common.loading') : $t('market.noMarketTrades') }}
          </p>
          <div
            v-for="tr in recentTrades.trades.value"
            :key="tr.tid"
            class="px-4 py-1 grid grid-cols-3 text-xs tabular-nums"
          >
            <span class="text-gray-500 dark:text-gray-400 whitespace-nowrap">{{ formatTradeTime(tr.time) }}</span>
            <span class="text-right font-medium" :class="tr.side === 'B' ? 'text-buy' : 'text-sell'">{{ formatPrice(tr.px) }}</span>
            <span class="text-right text-gray-600 dark:text-gray-300">{{ formatSize(tr.sz) }}</span>
          </div>
          <div class="h-2" />
        </template>
      </div>
    </div>

    <!-- Confirm order modal -->
    <div v-if="showConfirm" class="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div class="bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
        <h3 class="text-base font-bold text-gray-900 dark:text-white">{{ $t('market.reviewOrder') }}</h3>
        <div class="rounded-xl bg-gray-50 dark:bg-gh-700 p-3 space-y-1.5 text-sm">
          <div class="flex justify-between">
            <span class="text-gray-400 dark:text-gray-500">{{ orderSide === 'buy' ? $t('market.buy') : $t('market.sell') }}</span>
            <span class="font-semibold text-gray-800 dark:text-gray-100">{{ formatSize(orderSize) }} {{ market.baseSymbol }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-400 dark:text-gray-500">{{ $t('market.priceLabel') }}</span>
            <span class="font-medium text-gray-700 dark:text-gray-300">
              {{ effectivePrice != null ? formatPrice(effectivePrice) : '—' }} {{ market.quoteSymbol }}
              <template v-if="orderType === 'market'"> ({{ $t('market.orderTypeMarket') }})</template>
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-400 dark:text-gray-500">{{ $t('market.total') }}</span>
            <span class="font-medium text-gray-700 dark:text-gray-300">≈ {{ estimatedTotal != null ? formatQuote(estimatedTotal) : '—' }} {{ market.quoteSymbol }}</span>
          </div>
        </div>
        <div class="flex gap-2">
          <button
            @click="showConfirm = false"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium bg-gray-100 dark:bg-gh-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gh-700"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            @click="confirmSubmit"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium text-white"
            :class="orderSide === 'buy' ? 'bg-buy hover:bg-buy/90' : 'bg-sell hover:bg-sell/90'"
          >
            {{ $t('market.confirmOrder') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Confirm cancel modal -->
    <div v-if="cancelConfirmOid !== null" class="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div class="bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
        <div class="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 mx-auto">
          <AlertTriangle class="w-6 h-6 text-red-500" />
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-300 text-center">{{ $t('market.cancelConfirmDesc') }}</p>
        <div class="flex gap-2">
          <button
            @click="cancelConfirmOid = null"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium bg-gray-100 dark:bg-gh-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gh-700"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            @click="confirmCancel"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium bg-red-600 hover:bg-red-700 text-white"
          >
            {{ $t('market.cancelOrder') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useBackClose } from '@/composables/useBackClose'
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronLeft, Loader2, X, AlertTriangle, ChartCandlestick, Info, ArrowDownUp } from 'lucide-vue-next'
import { settings } from '@/stores/settings'
import { evmAddress } from '@/stores/evm'
import { deriveEvmAddress } from '@/composables/useEvmAccount'
import { useHyperliquidBalances } from '@/composables/useHyperliquidBalances'
import { useHyperliquidOrderBook } from '@/composables/useHyperliquidOrderBook'
import { useHyperliquidOpenOrders } from '@/composables/useHyperliquidOpenOrders'
import { useHyperliquidTradeHistory } from '@/composables/useHyperliquidTradeHistory'
import { useHyperliquidTrading } from '@/composables/useHyperliquidTrading'
import { useHyperliquidSpotTickers } from '@/composables/useHyperliquidSpotTickers'
import { useHyperliquidRecentTrades } from '@/composables/useHyperliquidRecentTrades'
import { HL_SPOT_MARKETS } from '@/lib/hyperliquid/market'
import { estimateOrder, extendLevels, maxBuySize } from '@/lib/hyperliquid/bookFill'
import { ensureNotifyPermission } from '@/lib/hyperliquid/fillNotifier'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

// Keyed by the route's :pair segment (e.g. "NAV-USDC") — add an entry here
// whenever a new Hyperliquid spot market gets a screen.
const MARKET_RESOLVERS = Object.fromEntries(
  Object.entries(HL_SPOT_MARKETS).map(([pair, m]) => [pair, m.resolver])
)

const derivationError = ref('')
const marketNotFound = ref(false)
const market = ref(null) // { coin, pairName, baseSymbol, quoteSymbol, baseSzDecimals }
const coin = computed(() => market.value?.coin ?? null)

// Order book rows: every level the exchange sends (up to ~20 a side, and
// further out from deepBooks below); the column scrolls when they don't fit.
const BOOK_LEVELS = Infinity

// The websocket connection lives only on this screen — closed automatically
// on unmount/background by the composable itself.
const book = useHyperliquidOrderBook(coin, { levels: BOOK_LEVELS })
const hl = useHyperliquidBalances(evmAddress)
const openOrders = useHyperliquidOpenOrders(evmAddress, coin)
const tradeHistory = useHyperliquidTradeHistory(evmAddress, coin)
const trading = useHyperliquidTrading()

// An order opening, filling or being cancelled (here or anywhere else —
// another device, the swap flow) moves balances / holds too: refetch them
// the moment the stream reports it. Fills reach the history tab live on
// their own.
watch(() => openOrders.lastEvent.value, (ev) => {
  if (ev) hl.refresh()
})

// Last price, 24h change and 24h volume shown above the trade panel — the
// same ticker the home screen's market list uses.
const tickerIndices = computed(() => (market.value ? [market.value.pairIndex] : []))
const { tickers } = useHyperliquidSpotTickers(tickerIndices)
const ticker = computed(() => tickers.value[market.value?.pairIndex] ?? null)
const change24h = computed(() => ticker.value?.change24h ?? null)
// Rounded the way it is shown, so "+0.00%" is neutral rather than green.
const changeTone = computed(() => {
  const shown = Number((change24h.value ?? 0).toFixed(2))
  if (shown > 0) return { text: 'text-buy', pill: 'bg-buy' }
  if (shown < 0) return { text: 'text-sell', pill: 'bg-sell' }
  return { text: 'text-gray-900 dark:text-white', pill: 'bg-gray-400 dark:bg-gh-600' }
})
// 24h volume is notional, in the quote token: "12.3K".
const formatVolume = (v) => v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 2 })

const headerLabel = computed(() => {
  if (!market.value) return t('dex.hyperliquid.title')
  return t('market.headerFormat', { base: market.value.baseSymbol, quote: market.value.quoteSymbol })
})

const baseBalance = computed(() => hl.balances.value.find((b) => b.symbol === market.value?.baseSymbol) ?? null)
const quoteBalance = computed(() => hl.balances.value.find((b) => b.symbol === market.value?.quoteSymbol) ?? null)

// --- Order book side filter ---
const bookView = ref('both') // 'both' | 'bids' | 'asks'
const BOOK_VIEWS = [
  { id: 'both', label: 'market.bookBoth', bars: ['bg-sell', 'bg-sell', 'bg-buy', 'bg-buy'] },
  { id: 'bids', label: 'market.bids', bars: ['bg-buy', 'bg-buy', 'bg-buy', 'bg-buy'] },
  { id: 'asks', label: 'market.asks', bars: ['bg-sell', 'bg-sell', 'bg-sell', 'bg-sell'] },
]
// --- Order book size column: each level's own size, or the running total
// from the best price out to it (what a limit order there would take).
// Remembered on this device; a convenience only, so storage failures are ignored.
const BOOK_CUMULATIVE_KEY = 'hlBookCumulative'
let savedCumulative = false
try { savedCumulative = localStorage.getItem(BOOK_CUMULATIVE_KEY) === '1' } catch {}
const bookCumulative = ref(savedCumulative)
watch(bookCumulative, (on) => {
  try {
    if (on) localStorage.setItem(BOOK_CUMULATIVE_KEY, '1')
    else localStorage.removeItem(BOOK_CUMULATIVE_KEY)
  } catch {}
})
// --- Order book amount unit: the base token (NAV), or what it is worth in
// the quote token (USDC: price × size, summed when cumulative). The depth
// bars and the buy/sell ratio follow the same unit. Remembered on this device.
const BOOK_IN_QUOTE_KEY = 'hlBookInQuote'
let savedInQuote = false
try { savedInQuote = localStorage.getItem(BOOK_IN_QUOTE_KEY) === '1' } catch {}
const bookInQuote = ref(savedInQuote)
watch(bookInQuote, (on) => {
  try {
    if (on) localStorage.setItem(BOOK_IN_QUOTE_KEY, '1')
    else localStorage.removeItem(BOOK_IN_QUOTE_KEY)
  } catch {}
})
const bookUnitSymbol = computed(() => (bookInQuote.value ? market.value?.quoteSymbol : market.value?.baseSymbol) ?? '')
// --- Order book price grouping ---
// Steps are powers of ten above the market's own tick, so they follow the
// price: 0.00001 / 0.0001 / 0.001 for a market trading around 0.05 — plus
// 0.01 and 0.1 wherever they are coarser than the tick. `exp` is the step's
// exponent; null is the book as the exchange lists it.
const groupExp = ref(null)
// Remembered per market on this device (a step only means something at that
// market's price) — a convenience only, so storage failures are ignored.
const groupKey = computed(() => (coin.value ? `hlBookGroup:${coin.value}` : null))
watch(groupKey, (key) => {
  let saved = null
  try { saved = key ? localStorage.getItem(key) : null } catch {}
  groupExp.value = saved != null && Number.isInteger(Number(saved)) ? Number(saved) : null
}, { immediate: true })
watch(groupExp, (exp) => {
  if (!groupKey.value) return
  try {
    if (exp == null) localStorage.removeItem(groupKey.value)
    else localStorage.setItem(groupKey.value, String(exp))
  } catch {}
})
const priceExp = computed(() => (book.mid.value > 0 ? Math.floor(Math.log10(book.mid.value)) : null))
// Prices carry 5 significant figures, and at most 8 decimals less the size decimals.
const tickExp = computed(() =>
  priceExp.value == null ? null : Math.max(priceExp.value - 4, (market.value?.baseSzDecimals ?? 0) - 8)
)
const FIXED_GROUP_EXPS = [-2, -1] // 0.01, 0.1
const stepLabel = (exp) => (exp < 0 ? (10 ** exp).toFixed(-exp) : String(10 ** exp))
const groupOptions = computed(() => {
  if (tickExp.value == null) return []
  const relative = [3, 2, 1].map((back) => priceExp.value - back)
  const steps = [...new Set([...relative, ...FIXED_GROUP_EXPS])].filter((exp) => exp > tickExp.value).sort((a, b) => a - b)
  return [{ exp: null, label: stepLabel(tickExp.value) }, ...steps.map((exp) => ({ exp, label: stepLabel(exp) }))]
})
// Back to ungrouped if the price moved so far that the chosen step is gone.
const activeGroupExp = computed(() =>
  groupOptions.value.some((o) => o.exp === groupExp.value) ? groupExp.value : null
)
// The exchange sends only ~20 levels a side, so a grouped book is read from
// its own feed, already aggregated to the step's precision. It is for
// display only: `book` stays at full precision for the mid and for pricing
// orders, and this second connection exists only while a step is chosen.
// The exchange aggregates to 2 significant figures at the coarsest; a step
// coarser than that (0.1 on a 0.05 market) is merged further here.
const MIN_SIG_FIGS = 2
const groupSigFigs = computed(() =>
  activeGroupExp.value == null ? null : Math.max(MIN_SIG_FIGS, priceExp.value - activeGroupExp.value + 1)
)
const groupCoin = computed(() => (activeGroupExp.value == null ? null : coin.value))
const groupedBook = useHyperliquidOrderBook(groupCoin, {
  levels: BOOK_LEVELS,
  nSigFigs: groupSigFigs,
  stepExp: activeGroupExp,
})
const shownBook = computed(() => (activeGroupExp.value == null ? book : groupedBook))

// The exchange sends at most 20 levels a side whatever is asked for, so the
// rest of the list comes from coarser books, which reach further: past the
// last exact price the rows go on at 3 and then 2 significant figures (its
// coarsest), each holding the size of all the orders in that price step.
const DEEP_POLL_MS = 2_000
const deepBooks = [3, 2].map((nSigFigs) =>
  useHyperliquidOrderBook(coin, { levels: BOOK_LEVELS, nSigFigs, socket: false, pollMs: DEEP_POLL_MS })
)
const toTheEnd = (b, key, side) => deepBooks.reduce((acc, deep) => extendLevels(acc, deep[key].value, side), b[key].value)

const shownBids = computed(() => toTheEnd(shownBook.value, 'bids', 'sell'))
// Best first: the column-reversed list puts it at the bottom, nearest the mid.
const shownAsks = computed(() => toTheEnd(shownBook.value, 'asks', 'buy'))

// Each level with its worth in the quote token: `qsz` its own, `qtotal` the
// running sum from the best price (display only; orders use takingLevels).
function withQuote(levels) {
  let run = 0
  return levels.map((lvl) => {
    const qsz = Number(lvl.px) * Number(lvl.sz)
    run += qsz
    return { ...lvl, qsz, qtotal: run }
  })
}
const bookBids = computed(() => withQuote(shownBids.value))
const bookAsks = computed(() => withQuote(shownAsks.value))
// The depth a row's bar and the side ratio are measured in.
const depthOf = (lvl) => Number(bookInQuote.value ? lvl?.qtotal : lvl?.total) || 0
function bookAmount(lvl) {
  if (bookInQuote.value) return formatQuote(bookCumulative.value ? lvl.qtotal : lvl.qsz)
  return formatSize(bookCumulative.value ? lvl.total : lvl.sz)
}

// Over every level held (not just the rows on screen), so switching the
// side filter doesn't change it. Grouped, the same rows reach further out.
const bookRatio = computed(() => {
  const buy = depthOf(bookBids.value[bookBids.value.length - 1])
  const sell = depthOf(bookAsks.value[bookAsks.value.length - 1])
  if (!(buy + sell > 0)) return null
  return { buy: (buy / (buy + sell)) * 100, sell: (sell / (buy + sell)) * 100 }
})

const maxDepth = computed(() => {
  const bidsMax = bookView.value === 'asks' ? 0 : depthOf(bookBids.value[bookBids.value.length - 1])
  const asksMax = bookView.value === 'bids' ? 0 : depthOf(bookAsks.value[bookAsks.value.length - 1])
  return Math.max(bidsMax, asksMax) || 1
})

function depthPct(level) {
  return `${Math.min(100, (depthOf(level) / maxDepth.value) * 100)}%`
}

function formatPrice(value) {
  if (value == null) return '—'
  return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })
}

// A quote-token amount (USDC): to the cent.
function formatQuote(value) {
  return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatSize(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return value
  return num.toLocaleString(undefined, { maximumFractionDigits: 6 })
}

// Open orders: `sz` is what is left, `origSz` what was placed.
function filledSize(order) {
  const orig = Number(order.origSz ?? order.sz)
  const left = Number(order.sz)
  return Number.isFinite(orig) && Number.isFinite(left) ? Math.max(0, orig - left) : 0
}
// Whole percent, floored so an order shows 100% only once it fully filled.
function filledPct(order) {
  const orig = Number(order.origSz ?? order.sz)
  if (!(orig > 0)) return 0
  return Math.min(100, Math.floor((filledSize(order) / orig) * 100 + 1e-9))
}

function formatFillTime(ms) {
  return new Date(ms).toLocaleString()
}

// --- Buy/Sell order entry ---
const orderSide = ref('buy') // 'buy' | 'sell'
const orderType = ref('limit') // 'limit' | 'market'
const priceInput = ref('')
const sizeInput = ref('')
const showConfirm = ref(false)

// The amount is typed in the base token (sizeInput) or, with amountByQuote,
// in the quote token (quoteInput): "what does 5000 USDC buy". The order is
// always placed by size, so in quote mode the size is derived from the book
// (orderEstimate). Remembered on this device; storage failures are ignored.
const AMOUNT_UNIT_KEY = 'hlAmountByQuote'
let savedByQuote = false
try { savedByQuote = localStorage.getItem(AMOUNT_UNIT_KEY) === '1' } catch {}
const amountByQuote = ref(savedByQuote)
const quoteInput = ref('')
watch(amountByQuote, (on) => {
  try {
    if (on) localStorage.setItem(AMOUNT_UNIT_KEY, '1')
    else localStorage.removeItem(AMOUNT_UNIT_KEY)
  } catch {}
})
// Switching keeps the amount: the size becomes its total, and back.
function toggleAmountUnit() {
  if (amountByQuote.value) {
    sizeInput.value = orderSize.value
  } else {
    const total = estimatedTotal.value
    quoteInput.value = total != null ? floorQuote(total) : ''
  }
  amountByQuote.value = !amountByQuote.value
}

// Hyperliquid has no separate "market order" action — it's an IOC limit
// order priced aggressively past the best opposing price so it fills like
// one. Reuses the BSC swap card's own slippage setting (same concept: how
// much price movement to tolerate) rather than adding a second one.
const marketOrderPrice = computed(() => {
  const level = orderSide.value === 'buy' ? book.asks.value[0] : book.bids.value[0]
  const px = level ? Number(level.px) : null
  if (!Number.isFinite(px)) return null
  const slip = settings.slippageBps / 10000
  return orderSide.value === 'buy' ? px * (1 + slip) : px * (1 - slip)
})

const effectivePrice = computed(() => {
  if (orderType.value === 'market') return marketOrderPrice.value
  const p = Number(priceInput.value)
  return Number.isFinite(p) && p > 0 ? p : null
})

// The side of the book an order here takes from: the full-precision levels,
// continued with the deeper rows on screen (those can be tapped too, and
// reach past the ~20 levels known exactly).
const takingLevels = computed(() =>
  orderSide.value === 'buy'
    ? extendLevels(book.asks.value, shownAsks.value, 'buy')
    : extendLevels(book.bids.value, shownBids.value, 'sell')
)

// The order against the book (takingLevels): how
// much fills now and at what average, what rests at a limit price, what a
// market order could not fill within its slippage (or the levels known).
const orderEstimate = computed(() => {
  const limitPx = effectivePrice.value
  if (!limitPx) return null
  const amount = Number(amountByQuote.value ? quoteInput.value : sizeInput.value)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return estimateOrder(takingLevels.value, amount, {
    side: orderSide.value,
    limitPx,
    orderType: orderType.value,
    byQuote: amountByQuote.value,
  })
})

// The size that is placed, as a string at the market's lot size.
const orderSize = computed(() => {
  if (!amountByQuote.value) return sizeInput.value
  return orderEstimate.value ? floorSize(orderEstimate.value.size) : ''
})

// The quote total for a size, priced the same way as orderEstimate.
function totalForSize(size, limitPx = effectivePrice.value) {
  if (!(size > 0) || !limitPx) return null
  return estimateOrder(takingLevels.value, size, { side: orderSide.value, limitPx, orderType: 'limit' }).total
}

// Quote amounts (USDC) are typed and filled in to the cent, rounded down.
function floorQuote(value) {
  const floored = Math.floor(value * 100 + 1e-9) / 100
  return floored > 0 ? String(floored) : ''
}

const quoteAvailable = computed(() => Number(quoteBalance.value?.available ?? 0))

const maxSize = computed(() => {
  if (orderSide.value === 'sell') return baseBalance.value ? Number(baseBalance.value.available) : 0
  const price = effectivePrice.value
  if (!price || !quoteBalance.value) return 0
  // A market order's price is only its slippage cap; sized at the cap, the
  // balance covers it even if the book moves.
  if (orderType.value === 'market') return quoteAvailable.value / price
  return maxBuySize(takingLevels.value, quoteAvailable.value, price)
})

// Tapping a level on the opposite side (an ask while buying, a bid while
// selling) also fills the size: a limit order at that price takes every level
// up to it, so the cumulative size is what fills right away — capped at what
// the balance covers (once a balance is known), so past the level where the
// money runs out the amount stays the same. A level on our own side would
// just rest in the book, so there the size is left as typed.
function pickLevel(level, levelSide) {
  orderType.value = 'limit'
  priceInput.value = String(level.px)
  const takes = (orderSide.value === 'buy') === (levelSide === 'ask')
  if (!takes) return
  const depth = Number(level.total)
  if (!(depth > 0)) return
  const size = floorSize(maxSize.value > 0 ? Math.min(depth, maxSize.value) : depth)
  if (!amountByQuote.value) {
    sizeInput.value = size
    return
  }
  const total = totalForSize(Number(size), Number(level.px))
  quoteInput.value = total != null ? floorQuote(total) : ''
}

// Slider: share of maxSize. Derived from sizeInput rather than stored, so
// typing a size by hand moves the slider too.
const SIZE_PCT_STOPS = [0, 25, 50, 75, 100]
// Dragging to within this many points of a stop lands exactly on it.
const SIZE_PCT_SNAP = 2

// Rounds down to the market's lot size — rounding up at 100% would ask for
// more than the balance covers.
function floorSize(value) {
  const decimals = market.value?.baseSzDecimals ?? 0
  const factor = 10 ** decimals
  const floored = Math.floor(value * factor + 1e-9) / factor
  if (!(floored > 0)) return ''
  const fixed = floored.toFixed(decimals)
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed
}

const sizePct = computed({
  get() {
    // Buying by total: the share of the quote balance.
    if (amountByQuote.value && orderSide.value === 'buy') {
      const q = Number(quoteInput.value)
      if (!(quoteAvailable.value > 0) || !Number.isFinite(q) || q <= 0) return 0
      return Math.min(100, Math.round((q / quoteAvailable.value) * 100))
    }
    const size = Number(orderSize.value)
    if (!(maxSize.value > 0) || !Number.isFinite(size) || size <= 0) return 0
    return Math.min(100, Math.round((size / maxSize.value) * 100))
  },
  set(pct) {
    // Single-point moves (arrow keys, slow drags) are left alone — snapping
    // those would make it impossible to step away from a stop.
    const stop = Math.abs(pct - sizePct.value) > 1
      ? SIZE_PCT_STOPS.find((s) => Math.abs(s - pct) <= SIZE_PCT_SNAP)
      : undefined
    const share = (stop ?? pct) / 100
    if (!amountByQuote.value) {
      sizeInput.value = maxSize.value > 0 ? floorSize(maxSize.value * share) : ''
    } else if (orderSide.value === 'buy') {
      quoteInput.value = quoteAvailable.value > 0 ? floorQuote(quoteAvailable.value * share) : ''
    } else {
      // Selling by total: the share of the base balance, as what it brings in.
      const total = maxSize.value > 0 ? totalForSize(Number(floorSize(maxSize.value * share))) : null
      quoteInput.value = total != null ? floorQuote(total) : ''
    }
  },
})

// Priced against the book, so a market order shows what it would actually
// cost rather than its slippage-capped worst case; a part a market order
// could not fill is counted at that cap.
const estimatedTotal = computed(() => {
  const est = orderEstimate.value
  if (!est) return null
  if (amountByQuote.value) return est.total
  return est.total + (est.unfilled > 0 ? est.unfilled * effectivePrice.value : 0)
})

const canSubmit = computed(() => {
  if (!market.value || !evmAddress.value) return false
  if (trading.status.value === 'placing') return false
  if (!effectivePrice.value) return false
  const size = Number(orderSize.value)
  return Number.isFinite(size) && size > 0
})

function openConfirm() {
  if (!canSubmit.value) return
  showConfirm.value = true
}

async function confirmSubmit() {
  showConfirm.value = false
  await trading.placeOrder({
    market: market.value,
    side: orderSide.value,
    price: effectivePrice.value,
    size: orderSize.value,
    orderType: orderType.value,
  })
  if (trading.status.value === 'placed') {
    // A resting order may fill later: ask now (while the user is acting)
    // for leave to say so — see lib/hyperliquid/fillNotifier.js.
    if (orderType.value === 'limit') ensureNotifyPermission()
    sizeInput.value = ''
    quoteInput.value = ''
    priceInput.value = ''
    trading.reset()
    hl.refresh()
    openOrders.refresh()
    tradeHistory.refresh()
  }
}

// --- Open orders / trade history ---
const ordersTab = ref('open') // 'open' | 'history' | 'trades'
const ORDER_TABS = [
  { id: 'open', label: 'market.openOrders' },
  { id: 'history', label: 'market.tradeHistory' },
  { id: 'trades', label: 'market.marketTrades' },
]

// Only fetched while its tab is the one showing.
const recentTrades = useHyperliquidRecentTrades(coin, computed(() => ordersTab.value === 'trades'))

// Time alone for today's trades; on a quiet market the tape reaches back
// days, and those rows carry their date too.
function formatTradeTime(ms) {
  const d = new Date(ms)
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  if (d.toDateString() === new Date().toDateString()) return time
  const sameYear = d.getFullYear() === new Date().getFullYear()
  const date = d.toLocaleDateString(undefined, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' })
  return `${date} ${time}`
}
const cancelConfirmOid = ref(null)
function askCancel(oid) {
  cancelConfirmOid.value = oid
}
async function confirmCancel() {
  const oid = cancelConfirmOid.value
  cancelConfirmOid.value = null
  await trading.cancelOrder({ market: market.value, oid })
  openOrders.refresh()
  tradeHistory.refresh()
}

onMounted(async () => {
  const resolver = MARKET_RESOLVERS[route.params.pair]
  if (!resolver) {
    marketNotFound.value = true
  } else {
    try {
      const resolved = await resolver()
      if (!resolved) marketNotFound.value = true
      else market.value = resolved
    } catch (e) {
      console.error('[market] failed to resolve market:', e)
      marketNotFound.value = true
    }
  }

  // A visitor can land here directly (deep link / assets-list tap) without
  // ever having opened the DEX tab, so the EVM address may not be derived
  // yet — same derivation flow as DexView.vue's onMounted.
  if (!evmAddress.value) {
    try {
      await deriveEvmAddress(0)
    } catch (e) {
      console.error('[market] derivation error:', e)
      if (e.message === 'wallet_locked') derivationError.value = t('dex.errors.walletLocked')
      else if (e.message === 'wallet_not_ready') derivationError.value = t('dex.errors.walletNotReady')
      else derivationError.value = t('dex.errors.derivationFailed')
    }
  }
})

// Hardware back closes what is open here instead of leaving the page.
useBackClose(showConfirm, () => { showConfirm.value = false })
useBackClose(() => cancelConfirmOid.value !== null, () => { cancelConfirmOid.value = null })
</script>

<style scoped>
.tab-strip {
  scrollbar-width: none;
}
.tab-strip::-webkit-scrollbar {
  display: none;
}
</style>
