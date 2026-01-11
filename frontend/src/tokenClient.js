import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.7.0/+esm";

export class TokenClient {
  constructor(tokenAddress, tokenAbi) {
    this.tokenAddress = tokenAddress;
    this.tokenAbi = tokenAbi;

    this.browserProvider = null; // Ethers BrowserProvider (MetaMask)
    this.signer = null;
    this.readContract = null;
    this.writeContract = null;

    this.account = null;
  }

  async connect() {
    if (!window.ethereum) {
      throw new Error("MetaMask not found. Install MetaMask to continue.");
    }

    this.browserProvider = new ethers.BrowserProvider(window.ethereum);
    await this.browserProvider.send("eth_requestAccounts", []);

    this.signer = await this.browserProvider.getSigner();
    this.account = await this.signer.getAddress();

    this.readContract = new ethers.Contract(this.tokenAddress, this.tokenAbi, this.browserProvider);
    this.writeContract = new ethers.Contract(this.tokenAddress, this.tokenAbi, this.signer);

    return this.account;
  }

  async getNetworkLabel() {
    const net = await this.browserProvider.getNetwork();
    return `${net.name} (chainId=${net.chainId.toString()})`;
  }

  async getTokenMeta() {
    const [name, symbol, decimals] = await Promise.all([
      this.readContract.name(),
      this.readContract.symbol(),
      this.readContract.decimals()
    ]);
    return { name, symbol, decimals };
  }

  async getBalance(address, decimals) {
    const raw = await this.readContract.balanceOf(address);
    return ethers.formatUnits(raw, decimals);
  }

  parseAmount(amountStr, decimals) {
    if (!amountStr || Number.isNaN(Number(amountStr))) {
      throw new Error("Invalid amount format.");
    }
    return ethers.parseUnits(amountStr, decimals);
  }

  async transfer(to, amountWei) {
    // writeContract uses signer => requires MetaMask confirmation
    const tx = await this.writeContract.transfer(to, amountWei);
    return tx; // tx.hash available
  }

  async waitReceipt(tx) {
    return await tx.wait();
  }

  onTransfer(handler) {
    // handler(from, to, value)
    this.readContract.on("Transfer", handler);
  }

  offTransfer(handler) {
    this.readContract.off("Transfer", handler);
  }

  async estimateGasSuccess(to, amountWei) {
    // Estimate real transfer gas (if likely to succeed)
    return await this.writeContract.transfer.estimateGas(to, amountWei);
  }

  async estimateGasFailing(to, amountWei) {
    /**
     * We intentionally simulate a failing transfer to compare gas behavior.
     * A common deterministic fail is "transfer to zero address" (ERC-20 should revert).
     * If the implementation does not revert on zero address, change this to a known failing condition
     * (e.g., amountWei = max uint256 or a known insufficient balance scenario).
     */
    const zero = "0x0000000000000000000000000000000000000000";
    return await this.writeContract.transfer.estimateGas(zero, amountWei);
  }
}
