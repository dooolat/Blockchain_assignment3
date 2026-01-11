const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // 1,000,000 tokens with 18 decimals
  const initialSupply = "1000000000000000000000000";

  const Token = await hre.ethers.getContractFactory("Week4Token");
  const token = await Token.deploy(initialSupply);

  // ethers v6 style
  await token.waitForDeployment();

  const address = await token.getAddress();
  console.log("Token deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
