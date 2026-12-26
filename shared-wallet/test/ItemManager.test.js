const { eventEmitted, reverts } = require("truffle-assertions");
const SimpleWallet = artifacts.require("SimpleWallet");
const ItemManager = artifacts.require("ItemManager");
const Item = artifacts.require("Item");

contract("ItemManager", ([owner, buyer, warehouse, spender, other]) => {
  const zero = "0x0000000000000000000000000000000000000000";
  const ownerOnly = "Wallet owner only";
  let wallet, manager, item;

  beforeEach(async () => {
    wallet = await SimpleWallet.new({ from: owner });
    manager = await ItemManager.new(wallet.address);
    await manager.setWarehouse(warehouse, { from: owner });
    await manager.createItem("Camera", 125, { from: owner });
    item = await Item.at((await manager.orders(1)).item);
  });

  const pay = (value = 125, from = buyer) => item.sendTransaction({ from, value, gas: 200000 });
  const release = (from = owner) => manager.releaseProceeds(1, { from });
  const dispatch = (from = warehouse) => manager.dispatch(1, { from });

  it("creates one distinct payment address per order and emits the listing", async () => {
    assert.equal(await item.manager(), manager.address);
    assert.equal((await item.id()).toString(), "1");
    const tx = await manager.createItem("Camera", 200);
    const second = await manager.orders(2);
    assert.notEqual(second.item, item.address);
    assert.equal(second.state.toString(), "0");
    assert.equal(second.customer, zero);
    assert.equal((await manager.itemCount()).toString(), "2");
    eventEmitted(tx, "ItemCreated", (e) => e.id.eqn(2) && e.name === "Camera" &&
      e.price.eqn(200) && e.item === second.item);
  });

  it("checks names, prices, wallet and owner privileges", async () => {
    await reverts(ItemManager.new(other), "Invalid wallet");
    await reverts(manager.createItem("", 1), "Invalid name");
    await reverts(manager.createItem("x".repeat(97), 1), "Invalid name");
    await reverts(manager.createItem("Camera", 0), "Invalid price");
    await reverts(manager.createItem("Camera", 10, { from: warehouse }), ownerOnly);
    await reverts(manager.setWarehouse(buyer, { from: buyer }), ownerOnly);
  });

  it("rejects incorrect prices, spoofed payers and unknown orders", async () => {
    for (const value of [0, 124, 126]) await reverts(pay(value), "Incorrect price");
    await reverts(manager.recordPayment(1, other, { from: buyer, value: 125 }), "Item only");
    await reverts(manager.recordPayment(0, buyer), "Item only");
    await reverts(manager.dispatch(10, { from: warehouse }), "Not awaiting dispatch");
    await reverts(manager.releaseProceeds(0), "Unpaid item");
    assert.equal(await web3.eth.getBalance(manager.address), "0");
    assert.equal((await manager.orders(1)).customer, zero);
  });

  it("records the first buyer and forwards exactly one payment", async () => {
    const tx = await pay();
    const order = await manager.orders(1);
    assert.equal(order.customer, buyer);
    assert.equal(order.state.toString(), "1");
    const [event] = await manager.getPastEvents("ItemPaid", { fromBlock: tx.receipt.blockNumber });
    assert.equal(event.returnValues.id, "1");
    assert.equal(event.returnValues.customer, buyer);
    assert.equal(event.returnValues.amount, "125");
    await reverts(pay(125, other), "Already paid");
    assert.equal(await web3.eth.getBalance(item.address), "0");
    assert.equal(await web3.eth.getBalance(manager.address), "125");
    assert.equal(await web3.eth.getBalance(wallet.address), "0");
  });

  it("allows only the current warehouse to dispatch a paid item once", async () => {
    await reverts(dispatch(), "Not awaiting dispatch");
    await pay();
    await reverts(dispatch(owner), "Warehouse only");
    await reverts(dispatch(buyer), "Warehouse only");
    await manager.setWarehouse(zero);
    await reverts(dispatch(), "Warehouse only");
    eventEmitted(await manager.setWarehouse(other), "WarehouseChanged", (e) => e.warehouse === other);
    eventEmitted(await dispatch(other), "ItemDispatched", (e) =>
      e.id.eqn(1) && e.customer === buyer && e.warehouse === other);
    await reverts(dispatch(other), "Not awaiting dispatch");
    await reverts(pay(), "Already paid");
    await release();
    assert.equal((await manager.orders(1)).state.toString(), "2");
  });

  it("keeps proceeds separate from allowances until the owner releases them", async () => {
    await reverts(release(), "Unpaid item");
    await pay();
    await wallet.addAllowance(spender, 100);
    await reverts(release(spender), ownerOnly);
    await reverts(release(warehouse), ownerOnly);
    await reverts(wallet.withdrawMoney(other, 100, { from: spender }), "insufficient balance");
    eventEmitted(await release(), "ProceedsReleased", (e) =>
      e.id.eqn(1) && e.amount.eqn(125) && e.wallet === wallet.address);
    await reverts(release(), "Already released");
    await dispatch();
    await reverts(release(), "Already released");
    await wallet.withdrawMoney(other, 100, { from: spender });
    assert.equal((await wallet.getBalance()).toString(), "25");
    assert.equal(await web3.eth.getBalance(manager.address), "0");
    assert.isTrue((await manager.orders(1)).released);
  });

  it("follows ownership changes and releases only the selected order", async () => {
    await pay();
    await wallet.transferOwnership(other);
    await reverts(release(), ownerOnly);
    await reverts(manager.setWarehouse(other), ownerOnly);
    await manager.createItem("Tripod", 45, { from: other });
    const tripod = await Item.at((await manager.orders(2)).item);
    await tripod.sendTransaction({ from: spender, value: 45, gas: 200000 });
    await release(other);
    assert.equal(await web3.eth.getBalance(manager.address), "45");
    assert.equal((await wallet.getBalance()).toString(), "125");
    assert.isFalse((await manager.orders(2)).released);
  });
});
