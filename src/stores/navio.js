import { spendableNavAmounts } from "@/lib/navioFee";
import { ref, computed } from "vue";
import { scenarioEnabled, readScenario } from "@/dev/scenario";
import blsctWasmUrl from "@nav-io/navio-blsct/wasm/blsct.wasm?url";
import blsctJsUrl from "@nav-io/navio-blsct/wasm/blsct.js?url";
import blsctModuleUrl from "@nav-io/navio-blsct/wasm/blsct.mjs?url";
import { IDB_PREFIX } from "@/stores/wallet_management";
import {
  addWalletToRegistry,
  updateWalletInRegistry,
  isWalletBackedUp,
  removeWalletFromRegistry,
  getAllWallets,
  generateUniqueId,
  saveElectrumConfig,
  loadElectrumConfig,
  deleteWalletFull,
} from './wallet_management.js';
import { publishWalletSession, clearWalletSession } from "@/lib/extensionSession.js";
import { forgetPassword } from "@/lib/unlockCache.js";
import { setWalletNetwork, walletNetwork } from "@/stores/network";
import { trackTransactions, baselineTransactions, isTxTrackingArmed, resetTxTracking } from "@/stores/txNotifications";
import { spentOutputOf, sendConfirmations, minedTxId } from "@/lib/navioSend";

// Name of the most recently opened wallet — read by WalletHome.vue for the
// optional "auto-open last wallet" setting.
export const LAST_WALLET_KEY = "lastWallet";
const ELECTRUM_HOSTS = {
  mainnet: "electrum.nav.io",
  testnet: "testnet.nav.io",
};

function getHost(network) {
  return ELECTRUM_HOSTS[network] ?? ELECTRUM_HOSTS.testnet;
}

const _navioClient = ref(null);
// Only populated between creating a wallet and finishing the seed-phrase
// verification step; cleared by clearMnemonicWords() / disconnectWallet().
const _mnemonicWords = ref([]);
// True while an open, encrypted wallet has had its keys dropped from memory
// (auto-lock, see lib/autoLock.js). App.vue puts the lock screen up.
const isLocked = ref(false);
// Whether the open wallet's recovery phrase was verified (registry
// `backedUp`); false drives the "back up your wallet" banner on Home.
const walletBackedUp = ref(true);
const _sdkInitialized = ref(false);
const databaseAdapter = 'indexeddb';
const syncing = ref(false);
const percent = ref(0);
const walletName = ref("");
const walletHeight = ref(0);
const chainTip = ref(0);
const balance = ref("0");
const utxos = ref([]);
const receiveAddress = ref("");
// Last-known-good / last-failed timestamps for the background sync loop —
// lets any screen (e.g. POS) show an "offline / may be stale" indicator
// without adding a second sync mechanism of its own.
const syncHealth = ref({ lastSuccessAt: null, lastErrorAt: null });

export let NavioClient = null;
export let blsctLib = null;

export function getNavioClient() {
  return _navioClient.value;
}

export function getMnemonicWords() {
  return _mnemonicWords.value;
}

export function clearMnemonicWords() {
  _mnemonicWords.value = [];
}

/** Puts the open wallet's phrase into memory for the verify screen (Backup → Verify). */
export function loadMnemonicWordsForVerify() {
  const km = _navioClient.value?.getKeyManager();
  const phrase = km?.getMnemonic?.();
  _mnemonicWords.value = phrase ? phrase.trim().split(/\s+/) : [];
  return _mnemonicWords.value.length > 0;
}

export function markWalletBackedUp() {
  if (!walletName.value) return;
  updateWalletInRegistry(walletName.value, { backedUp: true });
  walletBackedUp.value = true;
}

// Every wallet created or restored here must be encrypted. The screens
// enforce a password already; this keeps a future caller (or a dev tool)
// from quietly writing an unencrypted key store to IndexedDB.
function requirePassword(password) {
  if (!password) throw new Error("password_required");
}

/** Drops the decryption key and private keys from memory. Sync keeps running (it needs only the view key). */
export async function lockWallet() {
  const km = _navioClient.value?.getKeyManager();
  if (!km || !km.isEncrypted()) return false;
  km.lock();
  isLocked.value = true;
  await clearWalletSession();
  console.log("Wallet locked");
  return true;
}

/** Re-derives the keys from the password; resolves false on a wrong password. */
export async function unlockWallet(password) {
  const km = _navioClient.value?.getKeyManager();
  if (!km) throw new Error("no_wallet");
  if (!(await km.unlock(password))) return false;
  isLocked.value = false;
  updateReceiveAddress(walletNetwork.value, password);
  console.log("Wallet unlocked");
  return true;
}

export function isSdkReady() {
  return _sdkInitialized.value;
}

export {
  syncing,
  percent,
  isLocked,
  walletBackedUp,
  walletName,
  walletHeight,
  chainTip,
  balance,
  utxos,
  receiveAddress,
  syncHealth
};

export function isSyncing() {
  return syncing.value;
}

export function getSyncPercent() {
  return percent.value;
}

export function getWalletHeight() {
  return walletHeight.value;
}

export function getSyncHealth() {
  return syncHealth.value;
}

export function getChainTip() {
  return chainTip.value;
}

export function getBalance() {
  return balance.value;
}

export function getUtxos() {
  return utxos.value;
}

/**
 * Confirmations of one of this wallet's sends: 0 while it waits in the
 * mempool, null if the wallet has not seen it. `spentOutput` (an output the
 * send spent) keeps it findable once its block has merged it with other
 * transactions under another id — see lib/navioSend.js.
 */
export function txConfirmations(txId, spentOutput = "") {
  return sendConfirmations(utxos.value, { txId, spentOutput }, Math.max(chainTip.value, walletHeight.value));
}

/** The id a mined send has on chain (for the explorer); null while unconfirmed or unknown to the wallet. */
export function minedSendTxId(txId, spentOutput = "") {
  return minedTxId(utxos.value, { txId, spentOutput });
}

/**
 * An output the just-made send `txId` spent, read from the wallet itself
 * (the reactive list may not have caught up yet). "" when it can't be told;
 * never throws — the send has already gone out.
 */
export async function findSpentOutput(txId) {
  try {
    return spentOutputOf(await _navioClient.value.getAllOutputs(), txId);
  } catch (e) {
    console.error("[navio] spent output lookup failed:", e?.message);
    return "";
  }
}

/** NAV per spendable output, for the fee estimate (see lib/navioFee.js). */
export const spendableNavUtxoAmounts = computed(() => spendableNavAmounts(utxos.value));

export function getReceiveAddress() {
  return receiveAddress.value;
}

function isSSL() {
  return window.location.protocol === "https:";
}

function getPort() {
  return window.location.protocol === "https:" ? 50004 : 50005;
}

function loadBlsctFactory() {
  return new Promise((resolve, reject) => {
    if (window.BlsctModule) return resolve();

    const script = document.createElement("script");
    script.src = blsctJsUrl;
    script.onload = () => {
      const checkModule = setInterval(() => {
        if (window.BlsctModule) {
          clearInterval(checkModule);
          resolve();
        }
      }, 50);
      setTimeout(() => {
        clearInterval(checkModule);
        if (!window.BlsctModule) {
          reject(new Error("BlsctModule timeout"));
        }
      }, 5000);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export async function initNavioSDK() {
  if (_sdkInitialized.value) {
    console.log("SDK already initialized ✅");
    return { NavioClient, blsctLib };
  }

  console.log("⚡ Initializing Navio SDK...");

  try {
    console.log("Loading blsct.js from:", blsctJsUrl);
    await loadBlsctFactory();
    console.log("blsct.js loaded ✅");
  } catch (err) {
    console.error("Failed to load blsct.js", err);
    throw new Error("Cannot load blsct.js.");
  }

  let blsct;
  try {
    console.log("Importing navio-blsct module...");
    blsct = await import("@nav-io/navio-blsct");
    console.log("navio-blsct imported ✅");
  } catch (err) {
    console.error("Failed to import navio-blsct", err);
    throw new Error("Cannot import navio-blsct module.");
  }

  let wasmModule;
  try {
    console.log("Fetching WASM binary from:", blsctWasmUrl);
    
    const wasmResponse = await fetch(blsctWasmUrl);
    
    if (!wasmResponse.ok) {
      throw new Error(`WASM fetch failed: ${wasmResponse.status} ${wasmResponse.statusText}`);
    }
    
    console.log("WASM response received, Content-Type:", wasmResponse.headers.get('Content-Type'));
    
    const wasmBinary = await wasmResponse.arrayBuffer();
    console.log("WASM binary fetched ✅ Size:", wasmBinary.byteLength, "bytes");
    
    console.log("Loading WASM module with binary...");
    wasmModule = await blsct.loadBlsctModule({
      wasmPath: blsctModuleUrl,
      wasmBinary: wasmBinary,
    });
    
    console.log("WASM module loaded ✅");
  } catch (err) {
    console.error("Failed to load WASM module", err);
    console.error("Error details:", err.message, err.stack);
    throw new Error(`Cannot load blsct wasm module: ${err.message}`);
  }

  try {
    if (!wasmModule.cryptoGetRandomValues && crypto?.getRandomValues) {
      wasmModule.cryptoGetRandomValues = (ptr, size) => {
        const buf = wasmModule.HEAPU8.subarray(ptr, ptr + size);
        crypto.getRandomValues(buf);
      };
    }
    
    console.log("Running sanity test...");
    const testScalar = new blsct.Scalar();
    console.log("WASM sanity test passed ✅", testScalar);
  } catch (err) {
    console.error("WASM sanity test failed", err);
    throw new Error(`WASM module failed sanity test: ${err.message}`);
  }

  blsctLib = blsct;

  try {
    console.log("Importing navio-sdk...");
    const sdk = await import("navio-sdk");
    NavioClient = sdk.NavioClient;
    console.log("navio-sdk imported ✅");
  } catch (err) {
    console.error("Failed to import navio-sdk", err);
    throw new Error(`Cannot import navio-sdk: ${err.message}`);
  }

  window.$navio = { NavioClient, blsctLib, wasmModule };
  // Live getter (not a snapshot) so window.$navio.client always reflects
  // whichever wallet is currently loaded in this page — useful from devtools
  // to call SDK methods directly (e.g. wait between createTokenCollection
  // and mintToken instead of firing both back to back).
  Object.defineProperty(window.$navio, "client", {
    get: () => _navioClient.value,
    configurable: true,
  });
  _sdkInitialized.value = true;

  console.log("✅ Navio SDK READY");
  return { NavioClient, blsctLib };
}

// A cheap fingerprint of the wallet's outputs: changes whenever one is
// added, spent, or confirmed. The local watch below only does the full
// refresh when it moves.
function outputsSignature(outputs) {
  let sig = `${outputs.length}`;
  for (const o of outputs) sig += `|${o.outputHash}:${o.isSpent ? 1 : 0}:${o.blockHeight}:${o.spentBlockHeight ?? ""}`;
  return sig;
}
let _outputsSig = "";

/**
 * Transactions still waiting for a block, from the outputs: those that paid
 * the wallet and those that spent from it (a send, until it confirms).
 */
export const pendingTxCount = computed(() => {
  const hashes = new Set();
  for (const o of utxos.value) {
    if (!(o.blockHeight > 0) && o.txHash) hashes.add(o.txHash);
    if (o.isSpent && o.spentTxHash && !(o.spentBlockHeight > 0)) hashes.add(o.spentTxHash);
  }
  return hashes.size;
});

async function updateWalletInfo() {
  if (!_navioClient.value) return;

  _navioClient.value.getBalanceNav()
  .then((raw) => {
    // DEV harness: a simulated wallet balance (see src/dev/scenario.js).
    if (scenarioEnabled()) raw = readScenario().navWallet;
    const nav = Number(raw);
    if (!Number.isFinite(nav) || nav === 0) {
      balance.value = "0";
    } else {
      balance.value = nav;
    }
  })
  .catch((error) => {
    console.error("getBalanceNav hatası:", error);
    balance.value = "0";
  });

  _navioClient.value.getAllOutputs()
  .then((data) => {
    _outputsSig = outputsSignature(data);
    utxos.value = data.map((utxo) => ({
      ...utxo,
      amount: Number(utxo.amount),
      blockHeight: Number(utxo.blockHeight),
    }));
    // New transactions become toasts (once the baseline below is taken).
    trackTransactions(utxos.value);
  })
  .catch((error) => {
    console.error("getUnspentOutputs hatası:", error);
  });

  refreshStaking();
}

function updateReceiveAddress(network, password) {
  if (!_navioClient.value) return;

  const km = _navioClient.value.getKeyManager();
  if (km) {
    receiveAddress.value = km.getSubAddressBech32m(
      { account: 0, address: 0 },
      network || sessionStorage.getItem("network")
      );
    console.log("Receive address updated:", receiveAddress.value);
    publishWalletSession({ address: receiveAddress.value, walletName: walletName.value, password });
  }
}

let _baselining = false;
async function takeTxBaseline() {
  const client = _navioClient.value;
  if (!client || _baselining) return;
  _baselining = true;
  try {
    const outputs = await client.getAllOutputs();
    if (client === _navioClient.value) baselineTransactions(outputs);
  } catch (e) {
    console.error("tx notification baseline failed:", e);
  } finally {
    _baselining = false;
  }
}

/* ---------- SYNC ---------- */
// Between blocks, a transaction this wallet sends (from any screen, the
// extension included) lands in the local database the moment it is
// broadcast. Watching that database — a local read, no network — shows it,
// its toast and its pending badge at once instead of at the next block.
const LOCAL_WATCH_MS = 5000;
let _localWatch = null;
function startLocalWatch() {
  stopLocalWatch();
  _localWatch = setInterval(async () => {
    const client = _navioClient.value;
    if (!client || document.visibilityState !== "visible") return;
    try {
      const outputs = await client.getAllOutputs();
      if (client === _navioClient.value && outputsSignature(outputs) !== _outputsSig) updateWalletInfo();
    } catch (e) {
      console.error("local output watch failed:", e);
    }
  }, LOCAL_WATCH_MS);
}
function stopLocalWatch() {
  clearInterval(_localWatch);
  _localWatch = null;
}

async function startSync() {
  syncing.value = true;
  console.log("Starting background sync...");
  updateWalletInfo();
  startLocalWatch();
  try {
    await _navioClient.value.startBackgroundSync({
      pollInterval: 10000,

      onProgress: (currentHeight, tip, blocksProcessed) => {
        walletHeight.value = currentHeight;
        chainTip.value = tip;
        syncHealth.value = { ...syncHealth.value, lastSuccessAt: Date.now() };

        if (tip > 0) {
          percent.value = Number(((currentHeight / tip) * 100).toFixed(2));
        } else {
          percent.value = 0;
        }

        // Caught up for the first time: what the wallet holds now is the
        // baseline, so the next new block's transactions become toasts.
        if (tip > 0 && currentHeight >= tip && !isTxTrackingArmed()) takeTxBaseline();

        console.log(
      `Syncing ${currentHeight}/${tip} (${percent.value}%) - ${blocksProcessed} blocks`
      );
      },
      
      onNewBlock: (height, hash) => {
        console.log(`New block ${height}: ${hash.slice(0, 16)}...`);
        if (height > chainTip.value) chainTip.value = height;
        updateWalletInfo();
      },

      onError: (e) => {
        console.error(`Sync error: ${e.message}`);
        syncHealth.value = { ...syncHealth.value, lastErrorAt: Date.now() };
      },
    });
  } catch (e) {
    syncing.value = false;
    console.error(`Failed to start sync`, e);
  }
}

async function stopSync() {
  if (!_navioClient.value || !syncing.value) return;
  await _navioClient.value.stopBackgroundSync();
  stopLocalWatch();
  syncing.value = false;
  console.log("Sync stopped");
}

export async function disconnectWallet() {
  if (!_navioClient.value) return;
  try {
    await _navioClient.value.disconnect();
  } catch (e) {
    console.error("Disconnect error:", e);
  }
  _navioClient.value = null;
  _mnemonicWords.value = [];
  isLocked.value = false;
  syncing.value = false;
  resetStaking();
  resetTxTracking();
  stopLocalWatch();
  _outputsSig = "";
  setWalletNetwork("");
  await clearWalletSession();
}

// Explicit "log out": closes the wallet and makes sure nothing reopens it
// without the password — the remembered unlock is dropped and it stops being
// the auto-open target. Wallet data itself is untouched.
export async function logoutWallet() {
  const name = walletName.value || localStorage.getItem(LAST_WALLET_KEY);
  await disconnectWallet();
  localStorage.removeItem(LAST_WALLET_KEY);
  await forgetPassword(name);
  walletName.value = "";
  balance.value = "0";
  utxos.value = [];
  receiveAddress.value = "";
  txHistory.value = [];
  tokenBalances.value = [];
  nftBalances.value = [];
  resetStaking();
}

export { stopSync };

// Encrypts a freshly created/restored key store and persists the KDF
// parameters.
async function encryptNewWallet(client, password) {
  const keyManager = client.getKeyManager();
  try {
    await keyManager.setPassword(password);
    const params = keyManager.getEncryptionParams();
    client.getWalletDB().saveEncryptionMetadata(params.salt, params.verificationHash);
    console.log('Wallet encrypted:', keyManager.isEncrypted());
    // Drop the plaintext keys setPassword() worked from, then come back up
    // the same way loadWallet() does, so a brand-new wallet is in the same
    // (unlocked, keys decrypted from the store) state as a reopened one.
    keyManager.lock();
    await keyManager.unlock(password);
    console.log('Wallet unlocked:', keyManager.isUnlocked());
  } catch (error) {
    console.error("Failed to set password:", error);
    throw new Error(`Password encryption failed: ${error.message}`);
  }
}

export async function createWallet({
  wallet_name,
  network = "testnet",
  password,
} = {}) {
  requirePassword(password);
  // Normally done by the start screen (InitalizeSDK.vue), but the app can
  // come up on another route — a reload mid-flow, or the OS restoring the
  // page. initNavioSDK is a no-op when it has already run.
  await initNavioSDK();

  const client = new NavioClient({
    network,
    backend: "electrum",
    electrum: {
      host: getHost(network),
      port: getPort(),
      ssl: isSSL(),
    },
    databaseAdapter: databaseAdapter,
    walletDbPath: wallet_name,
    createWalletIfNotExists: true,
  });

  // initialize önce — başarısız olursa registry'e eklenmez
  await client.initialize();
  setWalletNetwork(network);

  _navioClient.value = client;
  isLocked.value = false;
  walletName.value=wallet_name;
  localStorage.setItem(LAST_WALLET_KEY, wallet_name);
  console.log("Wallet Ready ✅");

  const keyManager = client.getKeyManager();
  _mnemonicWords.value = keyManager
  .getMnemonic()
  .trim()
  .split(/\s+/);

  await encryptNewWallet(client, password);

  // Her şey başarılıysa registry'e ekle
  addWalletToRegistry({
    id: generateUniqueId(wallet_name),
    name: wallet_name,
    encrypted: true,
    network,
    createdAt: Date.now(),
    backedUp: false,
  });
  walletBackedUp.value = false;

  updateReceiveAddress(network, password);
  startSync();

  return {
    client,
    mnemonic_words: _mnemonicWords.value,
  };
}

export async function loadWallet({
  wallet_id,
  network = "testnet",
  password,
} = {}) {
  // Normally done by the start screen (InitalizeSDK.vue), but the app can
  // come up on another route — a reload mid-flow, or the OS restoring the
  // page. initNavioSDK is a no-op when it has already run.
  await initNavioSDK();

  const client = new NavioClient({
    network,
    backend: "electrum",
    electrum: {
      host: getHost(network),
      port: getPort(),
      ssl: isSSL(),
    },
    databaseAdapter: databaseAdapter,
    walletDbPath: wallet_id,
    createWalletIfNotExists: false
  });
  await client.initialize();
  setWalletNetwork(network);
  const keyManager = client.getKeyManager();
  const walletDb = client.getWalletDB();
  const encMeta = await new Promise((resolve) => {
    resolve(walletDb.getEncryptionMetadata());
  });
  if (encMeta) {
    keyManager.setEncryptionParams(encMeta.salt, encMeta.verificationHash);
    keyManager.lock();
    if (password) {
      const success = await keyManager.unlock(password);
      if (!success) {
        throw new Error("wrong_password");
      }
    }
  }
  console.log('Wallet encrypted:', keyManager.isEncrypted());
  console.log('Wallet unlocked:', keyManager.isUnlocked());
  _navioClient.value = client;
  isLocked.value = keyManager.isEncrypted() && !keyManager.isUnlocked();
  console.log("Wallet loaded");
  walletName.value=wallet_id;
  walletBackedUp.value = isWalletBackedUp(wallet_id);
  localStorage.setItem(LAST_WALLET_KEY, wallet_id);

  // Update receive address
  updateReceiveAddress(network, password);

  startSync();
}

// How a recovery phrase becomes the wallet's keys. navio-sdk 0.5.0 changed
// the default: Navio GO 0.1.15-alpha and earlier (navio-sdk <= 0.4.0) made
// "legacy" wallets; navio-core, navio-electrum and Navio GO from 0.1.16 on
// use "core". The same 24 words restore a *different*, empty wallet with the
// wrong one, without any error, so the caller must say which it is.
export const MNEMONIC_DERIVATIONS = ["legacy", "core"];

export async function restoreWallet({ wallet_name, network, mnemonic, startHeight, password, derivation }) {
  if (!mnemonic) throw new Error("Mnemonic required");
  if (!MNEMONIC_DERIVATIONS.includes(derivation)) throw new Error("Mnemonic derivation required");
  requirePassword(password);
  await initNavioSDK();

  const restoreHeight =
  startHeight !== undefined && startHeight !== null
  ? parseInt(startHeight, 10)
  : undefined;

  // Never log the mnemonic, or clientConfig, which carries it.
  console.log(`Restoring wallet (network: ${network} height: ${restoreHeight ?? "genesis"} derivation: ${derivation})...`);

  const clientConfig = {
    network,
    backend: "electrum",
    electrum: {
      host: getHost(network),
      port: getPort(),
      ssl: isSSL(),
    },
    databaseAdapter: databaseAdapter,
    walletDbPath: wallet_name,
    restoreFromHeight: restoreHeight,
    restoreFromMnemonic: mnemonic,
    mnemonicDerivation: derivation,
  };

  const client = new NavioClient(clientConfig);

  await client.initialize();
  setWalletNetwork(network);

  _navioClient.value = client;
  isLocked.value = false;

  await encryptNewWallet(client, password);

  // Her şey başarılıysa registry'e ekle
  addWalletToRegistry({
    id: generateUniqueId(wallet_name),
    name: wallet_name,
    encrypted: true,
    network,
    createdAt: Date.now(),
    backedUp: true,
  });
  walletBackedUp.value = true;

  console.log("Wallet restored ✅");

  updateReceiveAddress(network, password);
  startSync();

  localStorage.setItem(LAST_WALLET_KEY, wallet_name);

  return {
    client,
    mnemonic_words: mnemonic,
  };
}
export const tokenBalances = ref([]);
export const nftBalances = ref([]);
export async function refreshAssetBalances() {
  if (!_navioClient.value) return;

  try {
    const [tokens, nfts] = await Promise.all([
      _navioClient.value.getTokenBalances(),
      _navioClient.value.getNftBalances(),
    ]);
    tokenBalances.value = tokens;
    nftBalances.value = nfts;
  } catch (e) {
    console.error("refreshAssetBalances error:", e);
  }
}

export const createdCollections = ref([]);
export async function refreshCreatedCollections() {
  if (!_navioClient.value) return;

  try {
    createdCollections.value = await _navioClient.value.listCreatedCollections();
  } catch (e) {
    console.error("refreshCreatedCollections error:", e);
  }
}

export async function createCollection({ kind, metadata, totalSupply, initialMint }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const options = {
    metadata,
    totalSupply: BigInt(totalSupply || 0),
  };
  // initialMint only exists on createTokenCollection (fungible) — NFTs are
  // minted one at a time with their own id, not a bulk starting supply.
  if (kind !== "nft" && initialMint) {
    options.initialMint = { address: initialMint.address, amount: BigInt(initialMint.amount) };
  }
  const result =
    kind === "nft"
      ? await _navioClient.value.createNftCollection(options)
      : await _navioClient.value.createTokenCollection(options);
  await Promise.all([refreshCreatedCollections(), ...(options.initialMint ? [refreshAssetBalances()] : [])]);
  return result;
}

export async function mintTokenFromCollection({ address, collectionTokenId, amount }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.mintToken({
    address,
    collectionTokenId,
    amount: BigInt(amount),
  });
  await Promise.all([refreshAssetBalances(), refreshCreatedCollections()]);
  return result;
}

export async function mintNftFromCollection({ address, collectionTokenId, nftId, metadata }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.mintNft({
    address,
    collectionTokenId,
    nftId: BigInt(nftId),
    metadata,
  });
  await Promise.all([refreshAssetBalances(), refreshCreatedCollections()]);
  return result;
}

export async function sendTokenAsset({ address, tokenId, amount, memo, subtractFeeFromAmount, selectedUtxos }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.sendToken({
    address,
    tokenId,
    amount: BigInt(amount),
    memo: memo || undefined,
    subtractFeeFromAmount: !!subtractFeeFromAmount,
    ...(selectedUtxos ? { selectedUtxos } : {}),
  });
  await refreshAssetBalances();
  return result;
}

export async function sendNftAsset({ address, tokenId, memo }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.sendNft({
    address,
    tokenId,
    memo: memo || undefined,
  });
  await refreshAssetBalances();
  return result;
}

/* ---------- STAKING (cold staking via a delegated staker) ---------- */
// NAV locked in staked commitments: never part of `balance`, never picked
// for a send. `stakedOutputs` holds every unspent commitment (confirmed and
// in the mempool); `stakeDelegations` only the confirmed, readable ones.
export const stakedBalance = ref(0);
export const stakedOutputs = ref([]);
export const stakeDelegations = ref([]);
export const stakingLoaded = ref(false);

export function getMinStakeNav() {
  const sats = _navioClient.value?.getMinStakeAmount?.();
  return sats != null ? Number(sats) / 1e8 : 10000;
}

let _stakingRefresh = null;
export function refreshStaking() {
  const client = _navioClient.value;
  if (!client?.getStakedOutputs) return Promise.resolve();
  // Every new block asks again; one read in flight at a time is enough.
  if (_stakingRefresh) return _stakingRefresh;
  _stakingRefresh = (async () => {
    try {
      const [outputs, delegations] = await Promise.all([
        client.getStakedOutputs(),
        client.getStakeDelegations(),
      ]);
      if (client !== _navioClient.value) return;
      stakedOutputs.value = outputs.map((o) => ({ ...o, amountNav: Number(o.amount) / 1e8 }));
      stakeDelegations.value = delegations.map((d) => ({ ...d, amountNav: Number(d.amount) / 1e8 }));
      stakedBalance.value = stakedOutputs.value.reduce((sum, o) => sum + o.amountNav, 0);
      stakingLoaded.value = true;
    } catch (e) {
      console.error("refreshStaking error:", e);
    } finally {
      _stakingRefresh = null;
    }
  })();
  return _stakingRefresh;
}

function resetStaking() {
  stakedBalance.value = 0;
  stakedOutputs.value = [];
  stakeDelegations.value = [];
  stakingLoaded.value = false;
}

/** Stake `amountNav` with the operator behind `delegateKey`. The fee is paid on top. */
export async function delegateStake({ amountNav, delegateKey, rewardAddress, selectedUtxos }) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.delegateStake({
    amount: BigInt(Math.round(amountNav * 1e8)),
    delegateKey: delegateKey.trim().toLowerCase(),
    ...(rewardAddress ? { rewardAddress: rewardAddress.trim() } : {}),
    ...(selectedUtxos ? { selectedUtxos } : {}),
  });
  updateWalletInfo();
  await refreshStaking();
  return result;
}

/**
 * Unstake. `amountNav` is what leaves staking, fee included; omitted, the
 * whole of `stakedOutputs` (or of every confirmed commitment) is unlocked.
 */
export async function unstakeNav({ stakedOutputs: hashes, amountNav } = {}) {
  if (!_navioClient.value) throw new Error("Wallet not ready");
  const result = await _navioClient.value.unstake({
    ...(hashes ? { stakedOutputs: hashes } : {}),
    ...(amountNav != null ? { amount: BigInt(Math.round(amountNav * 1e8)) } : {}),
  });
  updateWalletInfo();
  await refreshStaking();
  return result;
}

export const txHistory = ref([]);
export async function refreshHistory() {
  if (!_navioClient.value) return;

  try {
    const outputs = await _navioClient.value.getAllOutputs();
    if (outputs.length === 0) {
      txHistory.value = [];
      return;
    }

    const txMap = new Map();

    const getOrCreate = (hash, height) => {
      let rec = txMap.get(hash);
      if (!rec) {
        rec = {
          txHash: hash,
          blockHeight: height,
          received: 0n,
          spent: 0n,
          memos: [],
          outputCount: 0,
          spentCount: 0,
          timestamp: null,
        };
        txMap.set(hash, rec);
      }
      return rec;
    };

    for (const o of outputs) {
      const amt = BigInt(o.amount);

      const recv = getOrCreate(o.txHash, o.blockHeight);
      recv.received += amt;
      recv.outputCount++;
      // An output carries its own block's time (unix seconds).
      if (o.timestamp) recv.timestamp = Number(o.timestamp) * 1000;
      if (o.memo) recv.memos.push(o.memo);

      if (o.isSpent && o.spentTxHash) {
        const sent = getOrCreate(o.spentTxHash, o.spentBlockHeight);
        sent.spent += amt;
        sent.spentCount++;
      }
    }

    const txList = [...txMap.values()].sort(
      (a, b) => b.blockHeight - a.blockHeight
      );

    // A send that left no change output has no output of its own to read a
    // time from; it takes the time of the nearest block the wallet knows.
    const timed = txList.filter((tx) => tx.timestamp != null && tx.blockHeight > 0);
    for (const tx of txList) {
      if (tx.timestamp != null) continue;
      if (!tx.blockHeight) {
        tx.timestamp = Date.now();
        continue;
      }
      let nearest = null;
      for (const other of timed) {
        if (!nearest || Math.abs(other.blockHeight - tx.blockHeight) < Math.abs(nearest.blockHeight - tx.blockHeight)) nearest = other;
      }
      tx.timestamp = nearest?.timestamp ?? null;
    }

    txHistory.value = txList.map((tx) => {
      const net = tx.received - tx.spent;
      const hasRecv = tx.received > 0n;
      const hasSent = tx.spent > 0n;
      const isUnconfirmed = tx.blockHeight === 0;

      let type;
      if (hasRecv && hasSent) {
        type = net < 0n ? "sent" : "self";
      } else if (hasSent) {
        type = "sent";
      } else {
        type = "recv";
      }

      return {
        txHash: tx.txHash,
        blockHeight: tx.blockHeight,
        timestamp: tx.timestamp, // ms, or null when unknown
        received: tx.received,
        spent: tx.spent,
        net,
        type,                          // 'recv' | 'sent' | 'self'
        memos: tx.memos,
        outputCount: tx.outputCount,
        spentCount: tx.spentCount,
        isUnconfirmed,
        navAmount: Number(net) / 1e8,
      };
    });
  } catch (e) {
    console.error("refreshHistory error:", e);
    txHistory.value = [];
  }
}