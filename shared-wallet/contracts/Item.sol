// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

interface IPaymentReceiver {
    function recordPayment(uint256 id, address customer) external payable;
}

/// @notice Send the exact price to this address to buy one item.
contract Item {
    IPaymentReceiver public immutable manager;
    uint256 public immutable id;

    constructor(uint256 id_) {
        manager = IPaymentReceiver(msg.sender);
        id = id_;
    }

    receive() external payable {
        manager.recordPayment{value: msg.value}(id, msg.sender);
    }
}
