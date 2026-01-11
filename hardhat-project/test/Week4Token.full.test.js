const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Week4Token — Professional Unit Tests", function () {
  async function deployToken(initial = "1000") {
    const [owner, alice, bob] = await ethers.getSigners();

    // Use raw wei to avoid unit helper inconsistencies across ethers versions
    // 1000 tokens with 18 decimals => 1000 * 10^18
    const initialSupply = initial + "000000000000000000"; // initial * 1e18 as string
    const Token = await ethers.getContractFactory("Week4Token");
    const token = await Token.deploy(initialSupply);
    await token.waitForDeployment?.(); // ethers v6
    if (token.deployed) await token.deployed(); // ethers v5 fallback

    const address = token.getAddress ? await token.getAddress() : token.address;
    return { token, tokenAddress: address, owner, alice, bob, initialSupply };
  }

  async function deployDebug(initial = "1000") {
    const [owner, alice, bob] = await ethers.getSigners();
    const initialSupply = initial + "000000000000000000";

    const Token = await ethers.getContractFactory("Week4TokenDebug");
    const token = await Token.deploy(initialSupply);
    await token.waitForDeployment?.();
    if (token.deployed) await token.deployed();

    return { token, owner, alice, bob, initialSupply };
  }

  function bn(x) {
    // unify bigint / BigNumber comparisons
    return typeof x === "bigint" ? x : BigInt(x.toString());
  }

  it("Basic balance checks: deployer has initial supply", async function () {
    const { token, owner, initialSupply } = await deployToken("1000");
    const bal = await token.balanceOf(owner.address);
    expect(bal.toString()).to.equal(initialSupply);
  });

  it("Storage verification: sum of balances preserved after transfers", async function () {
    const { token, owner, alice, bob } = await deployToken("1000");

    const totalSupply = await token.totalSupply();
    const a0 = await token.balanceOf(owner.address);
    const b0 = await token.balanceOf(alice.address);
    const c0 = await token.balanceOf(bob.address);

    // Transfer 10 tokens
    const amount = "10" + "000000000000000000";
    await token.transfer(alice.address, amount);

    const a1 = await token.balanceOf(owner.address);
    const b1 = await token.balanceOf(alice.address);
    const c1 = await token.balanceOf(bob.address);

    const sum0 = bn(a0) + bn(b0) + bn(c0);
    const sum1 = bn(a1) + bn(b1) + bn(c1);

    expect(sum0.toString()).to.equal(totalSupply.toString());
    expect(sum1.toString()).to.equal(totalSupply.toString());
  });

  it("Transfer test: transfer updates balances correctly", async function () {
    const { token, owner, alice } = await deployToken("1000");
    const amount = "25" + "000000000000000000";

    const ownerBefore = await token.balanceOf(owner.address);
    const aliceBefore = await token.balanceOf(alice.address);

    await token.transfer(alice.address, amount);

    const ownerAfter = await token.balanceOf(owner.address);
    const aliceAfter = await token.balanceOf(alice.address);

    expect((bn(ownerBefore) - bn(ownerAfter)).toString()).to.equal(amount);
    expect((bn(aliceAfter) - bn(aliceBefore)).toString()).to.equal(amount);
  });

  it("Event emission test: Transfer event emitted with correct args", async function () {
    const { token, owner, alice } = await deployToken("1000");
    const amount = "1" + "000000000000000000";

    await expect(token.transfer(alice.address, amount))
      .to.emit(token, "Transfer")
      .withArgs(owner.address, alice.address, amount);
  });

  it("Failing transfer test: cannot transfer more than balance (revert)", async function () {
    const { token, alice, bob } = await deployToken("1000");
    const tooMuch = "999999" + "000000000000000000";

    await expect(token.connect(alice).transfer(bob.address, tooMuch))
      .to.be.reverted;
  });

  it("Negative test: transfer to zero address should revert", async function () {
    const { token } = await deployToken("1000");
    const amount = "1" + "000000000000000000";
    const zero = "0x0000000000000000000000000000000000000000";

    await expect(token.transfer(zero, amount))
      .to.be.reverted;
  });

  it("Edge case: transferring to yourself does not change total balance", async function () {
    const { token, owner } = await deployToken("1000");
    const amount = "7" + "000000000000000000";

    const before = await token.balanceOf(owner.address);
    await expect(token.transfer(owner.address, amount))
      .to.emit(token, "Transfer"); // ERC-20 emits Transfer even to self

    const after = await token.balanceOf(owner.address);
    expect(after.toString()).to.equal(before.toString());
  });

  it("Gas estimation: estimateGas for successful transfer returns value", async function () {
    const { token, alice } = await deployToken("1000");
    const amount = "1" + "000000000000000000";

    // estimateGas exists in both ethers v5/v6 style on contract methods
    const gas = await token.transfer.estimateGas(alice.address, amount);
    expect(bn(gas) > 0n).to.equal(true);
  });

  it("Gas estimation (failing): estimateGas reverts or throws on invalid transfer", async function () {
    const { token, alice } = await deployToken("1000");
    const zero = "0x0000000000000000000000000000000000000000";
    const amount = "1" + "000000000000000000";

    // Some clients throw, some revert, both acceptable as 'negative estimation'
    await expect(token.transfer.estimateGas(zero, amount)).to.be.rejected;
  });

  it("Receipt gasUsed: record actual gasUsed for a successful transfer", async function () {
    const { token, alice } = await deployToken("1000");
    const amount = "2" + "000000000000000000";

    const tx = await token.transfer(alice.address, amount);
    const receipt = await tx.wait();

    // receipt.gasUsed can be bigint or BigNumber depending on ethers
    const gasUsed = receipt.gasUsed ? receipt.gasUsed : receipt.gasUsed;
    expect(bn(gasUsed) > 0n).to.equal(true);
  });

  it("Advanced requirement: Solidity console.log shows state evolution during tests", async function () {
    const { token, owner, alice } = await deployDebug("1000");
    const amount = "3" + "000000000000000000";

    // This will print console.log output in the test runner
    const tx = await token.connect(owner).debugTransfer(alice.address, amount);
    await tx.wait();

    const ownerBal = await token.balanceOf(owner.address);
    const aliceBal = await token.balanceOf(alice.address);

    // Simple correctness check
    expect(bn(aliceBal)).to.equal(3n * 10n ** 18n);
    expect(bn(ownerBal) < 1000n * 10n ** 18n).to.equal(true);
  });
});
