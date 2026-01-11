export function setStatus(msg) {
  document.getElementById("status").textContent = msg;
}

export function setText(id, msg) {
  document.getElementById(id).textContent = msg;
}

export function addEventLine(text) {
  const box = document.getElementById("events");
  const div = document.createElement("div");
  div.className = "event";
  div.textContent = text;
  box.prepend(div);
}

export function isValidAddress(addr) {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}

export function mapEthersError(err) {
  // MetaMask user rejected request
  if (err?.code === 4001) return "User rejected the request in MetaMask.";
  // Ethers v6 sometimes exposes "shortMessage"
  if (err?.shortMessage) return err.shortMessage;
  if (err?.message) return err.message;
  return "Unknown error.";
}
