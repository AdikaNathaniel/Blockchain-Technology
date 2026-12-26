// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {SimpleWallet} from "../contracts/SimpleWallet.sol";

// No payable entry point, so the wallet must roll back the transfer.
contract RejectingRecipient {}

contract CallbackRecipient {
    SimpleWallet private immutable wallet;
    string public callbackError;

    constructor(SimpleWallet wallet_) {
        wallet = wallet_;
    }

    receive() external payable {
        // Probe a single nested withdrawal with a valid allowance.
        if (msg.sender == address(wallet) && msg.value > 1) {
            try wallet.withdrawMoney(payable(address(this)), 1) {}
            catch Error(string memory reason) {
                callbackError = reason;
            }
        }
    }
}
