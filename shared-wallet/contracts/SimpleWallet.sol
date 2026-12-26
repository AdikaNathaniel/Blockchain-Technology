// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {ReentrancyGuard} from "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {Allowance} from "./Allowance.sol";

/// @notice Anyone can deposit ETH. The owner and approved spenders can send it.
contract SimpleWallet is Allowance, ReentrancyGuard {
    event MoneyReceived(address indexed from, uint256 amount);
    event MoneySent(address indexed spender, address indexed recipient, uint256 amount);

    receive() external payable {
        emit MoneyReceived(_msgSender(), msg.value);
    }

    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /// @notice Send wei to a recipient, charging the caller's allowance unless they own the wallet.
    function withdrawMoney(address payable recipient, uint256 amount) external nonReentrant {
        require(recipient != address(0) && recipient != address(this), "Invalid recipient");
        require(amount > 0, "Amount must be positive");

        address spender = _msgSender();
        if (spender != owner()) {
            _reduceAllowance(spender, amount);
        }

        // sendValue checks the wallet balance and reverts the allowance debit on failure.
        Address.sendValue(recipient, amount);
        emit MoneySent(spender, recipient, amount);
    }

    function transferOwnership(address newOwner) public override {
        require(newOwner != address(this), "Wallet cannot own itself");
        super.transferOwnership(newOwner);
    }

    function renounceOwnership() public pure override {
        revert("Ownership cannot be renounced");
    }
}
