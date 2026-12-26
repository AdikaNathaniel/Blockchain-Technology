// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {Item, IPaymentReceiver} from "./Item.sol";
import {SimpleWallet} from "./SimpleWallet.sol";

/// @notice Each order is one item with one payment address and a fixed price in wei.
contract ItemManager is IPaymentReceiver {
    enum State { Created, Paid, Dispatched }

    struct Order {
        string name;
        uint256 price;
        Item item;
        address customer;
        State state;
        bool released;
    }

    SimpleWallet public immutable wallet;
    address public warehouse;
    uint256 public itemCount;
    mapping(uint256 => Order) public orders;

    event WarehouseChanged(address indexed warehouse);
    event ItemCreated(uint256 indexed id, address indexed item, string name, uint256 price);
    event ItemPaid(uint256 indexed id, address indexed customer, uint256 amount);
    event ItemDispatched(uint256 indexed id, address indexed warehouse, address indexed customer);
    event ProceedsReleased(uint256 indexed id, address indexed wallet, uint256 amount);

    constructor(SimpleWallet wallet_) {
        require(address(wallet_).code.length > 0, "Invalid wallet");
        wallet = wallet_;
    }

    // Follow wallet ownership transfers without maintaining a second owner.
    modifier onlyOwner() {
        require(msg.sender == wallet.owner(), "Wallet owner only");
        _;
    }

    /// @notice Pass the zero address to pause dispatch.
    function setWarehouse(address account) external onlyOwner {
        warehouse = account;
        emit WarehouseChanged(account);
    }

    function createItem(string calldata name, uint256 price) external onlyOwner returns (uint256 id) {
        require(bytes(name).length > 0 && bytes(name).length <= 96, "Invalid name");
        require(price > 0, "Invalid price");
        id = ++itemCount;
        Item item = new Item(id);
        orders[id] = Order(name, price, item, address(0), State.Created, false);
        emit ItemCreated(id, address(item), name, price);
    }

    /// @dev Only the registered Item can forward ETH and identify the original payer.
    function recordPayment(uint256 id, address customer) external payable override {
        Order storage order = orders[id];
        require(msg.sender == address(order.item), "Item only");
        require(order.state == State.Created, "Already paid");
        require(msg.value == order.price, "Incorrect price");
        order.customer = customer;
        order.state = State.Paid;
        emit ItemPaid(id, customer, msg.value);
    }

    function dispatch(uint256 id) external {
        require(msg.sender == warehouse, "Warehouse only");
        Order storage order = orders[id];
        require(order.state == State.Paid, "Not awaiting dispatch");
        order.state = State.Dispatched;
        emit ItemDispatched(id, msg.sender, order.customer);
    }

    /// @notice Release one payment into the shared wallet, before or after dispatch.
    function releaseProceeds(uint256 id) external onlyOwner {
        Order storage order = orders[id];
        require(order.state != State.Created, "Unpaid item");
        require(!order.released, "Already released");
        order.released = true;
        Address.sendValue(payable(address(wallet)), order.price);
        emit ProceedsReleased(id, address(wallet), order.price);
    }
}
