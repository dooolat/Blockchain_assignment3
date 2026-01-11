// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "hardhat/console.sol";

contract Week4TokenDebug is ERC20 {
    constructor(uint256 initialSupply) ERC20("Week4Token", "W4T") {
        _mint(msg.sender, initialSupply);
        console.log("Constructor mint to deployer:", msg.sender, initialSupply);
    }

    function debugTransfer(address to, uint256 amount) external returns (bool) {
        console.log("Before transfer:");
        console.log("  from:", msg.sender);
        console.log("  to:", to);
        console.log("  amount:", amount);
        console.log("  balance(from):", balanceOf(msg.sender));
        console.log("  balance(to):", balanceOf(to));

        bool ok = transfer(to, amount);

        console.log("After transfer:");
        console.log("  balance(from):", balanceOf(msg.sender));
        console.log("  balance(to):", balanceOf(to));
        return ok;
    }
}
