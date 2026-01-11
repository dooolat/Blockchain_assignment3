import { TOKEN_ADDRESS } from "./config.js";
import { TOKEN_ABI } from "./abi.js";
import { TokenClient } from "./tokenClient.js";
import { setStatus, setText, addEventLine, isValidAddress, mapEthersError } from "./ui.js";

const client = new TokenClient(TOKEN_ADDRESS, TOKEN_ABI);

let meta = null;
let transferHandler = null;

const btnConnect = document.getElementById("btnConnect");
const btnRefresh = document.getElementById("btnRefresh");
const btnTransfer = document.getElementById("btnTransfer");
const btnEstimate = document.getElementById("btnEstimate");

function setButtonsEnabled(enabled) {
  btnRefresh.disabled = !enabled;
  btnTransfer.disabled = !enabled;
  btnEstimate.disabled = !enabled;
}

setButtonsEnabled(false);

btnConnect.addEventListener("click", async () => {
  try {
    setStatus("Connecting to MetaMask...");
    const account = await client.connect();

    setText("account", account);
    setText("network", await client.getNetworkLabel());

    meta = await client.getTokenMeta();
    setText("tokenMeta", `${meta.name} (${meta.symbol}), decimals=${meta.decimals}`);

    await refreshBalance();

    // Real-time Transfer events
    if (transferHandler) client.offTransfer(transferHandler);
    transferHandler = (from, to, value) => {
      const formatted = meta ? (Number(value) ? value.toString() : value.toString()) : value.toString();
      addEventLine(`Transfer: ${from} → ${to} | value=${formatted}`);
      // Update balance on any transfer event (simple approach)
      refreshBalance().catch(() => {});
    };
    client.onTransfer(transferHandler);

    // Handle account/network changes
    window.ethereum.on("accountsChanged", async () => {
      try {
        setStatus("Account changed. Reconnecting...");
        await client.connect();
        setText("account", client.account);
        await refreshBalance();
        setStatus("Reconnected.");
      } catch (e) {
        setStatus(mapEthersError(e));
      }
    });

    window.ethereum.on("chainChanged", async () => {
      // MetaMask recommends reloading; we do a soft refresh
      try {
        setStatus("Network changed. Refreshing data...");
        setText("network", await client.getNetworkLabel());
        await refreshBalance();
        setStatus("Network refreshed.");
      } catch (e) {
        setStatus(mapEthersError(e));
      }
    });

    setButtonsEnabled(true);
    setStatus("Connected.");

  } catch (err) {
    setStatus("Error: " + mapEthersError(err));
  }
});

btnRefresh.addEventListener("click", async () => {
  try {
    await refreshBalance();
    setStatus("Balance refreshed.");
  } catch (err) {
    setStatus("Error: " + mapEthersError(err));
  }
});

btnEstimate.addEventListener("click", async () => {
  try {
    ensureReady();
    const to = document.getElementById("to").value.trim();
    const amountStr = document.getElementById("amount").value.trim();

    if (!isValidAddress(to)) throw new Error("Recipient address is invalid.");
    const amountWei = client.parseAmount(amountStr, meta.decimals);

    setStatus("Estimating gas...");

    const ok = await client.estimateGasSuccess(to, amountWei);
    setText("gasOk", ok.toString());

    try {
      const fail = await client.estimateGasFailing(to, amountWei);
      setText("gasFail", fail.toString());
    } catch (e) {
      // If estimation fails (revert), show that explicitly.
      setText("gasFail", "Reverted (cannot estimate)");
    }

    setStatus("Gas estimation completed.");
  } catch (err) {
    setStatus("Error: " + mapEthersError(err));
  }
});

btnTransfer.addEventListener("click", async () => {
  try {
    ensureReady();

    const to = document.getElementById("to").value.trim();
    const amountStr = document.getElementById("amount").value.trim();

    if (!isValidAddress(to)) throw new Error("Recipient address is invalid.");
    const amountWei = client.parseAmount(amountStr, meta.decimals);

    setStatus("Submitting transfer (confirm in MetaMask)...");
    const tx = await client.transfer(to, amountWei);

    setStatus(`Transaction sent: ${tx.hash}. Waiting for confirmation...`);
    const receipt = await client.waitReceipt(tx);

    if (receipt.status !== 1n) {
      setStatus("Transaction failed on-chain.");
      return;
    }

    setStatus(`Confirmed in block ${receipt.blockNumber}. Updating balance...`);
    await refreshBalance();
    setStatus("Transfer completed.");
  } catch (err) {
    setStatus("Error: " + mapEthersError(err));
  }
});

async function refreshBalance() {
  ensureReady();
  const bal = await client.getBalance(client.account, meta.decimals);
  setText("balance", `${bal} ${meta.symbol}`);
}

function ensureReady() {
  if (!client?.readContract || !client?.writeContract) {
    throw new Error("Wallet not connected.");
  }
  if (!meta) {
    throw new Error("Token metadata not loaded.");
  }
}
