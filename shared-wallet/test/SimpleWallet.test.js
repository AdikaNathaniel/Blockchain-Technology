const { eventEmitted, eventNotEmitted, reverts } = require("truffle-assertions");
const SimpleWallet = artifacts.require("SimpleWallet");
const RejectingRecipient = artifacts.require("RejectingRecipient");
const CallbackRecipient = artifacts.require("CallbackRecipient");

contract("SimpleWallet", ([owner, spender, recipient, other]) => {
  const zero = "0x0000000000000000000000000000000000000000";
  const ownerOnly = "Ownable: caller is not the owner";
  let wallet;

  beforeEach(async () => {
    wallet = await SimpleWallet.new({ from: owner });
    await wallet.sendTransaction({ from: other, value: 100 });
  });

  function checkChange(tx, changedBy, oldAmount, newAmount) {
    eventEmitted(tx, "AllowanceChanged", (event) =>
      event.spender === spender && event.changedBy === changedBy &&
      event.oldAmount.eqn(oldAmount) && event.newAmount.eqn(newAmount)
    );
  }

  it("accepts and logs deposits without giving the depositor spending rights", async () => {
    const tx = await wallet.sendTransaction({ from: other, value: 25 });
    eventEmitted(tx, "MoneyReceived", (event) => event.from === other && event.amount.eqn(25));
    assert.equal(await wallet.owner(), owner);
    assert.equal((await wallet.getBalance()).toString(), "125");
    await reverts(wallet.withdrawMoney(other, 1, { from: other }), "Insufficient allowance");
  });

  it("lets the owner spend the entire balance without using an allowance", async () => {
    const tx = await wallet.withdrawMoney(recipient, 100, { from: owner });
    eventNotEmitted(tx, "AllowanceChanged");
    assert.equal(await web3.eth.getBalance(wallet.address), "0");
  });

  it("restricts all allowance administration to the owner", async () => {
    await wallet.addAllowance(spender, 20, { from: owner });
    await reverts(wallet.addAllowance(spender, 1, { from: spender }), ownerOnly);
    await reverts(wallet.reduceAllowance(spender, 1, { from: other }), ownerOnly);
    await reverts(wallet.revokeAllowance(spender, { from: other }), ownerOnly);
    assert.equal((await wallet.allowance(spender)).toString(), "20");
  });

  it("logs increases, reductions and revocation with the old and new limits", async () => {
    checkChange(await wallet.addAllowance(spender, 20, { from: owner }), owner, 0, 20);
    checkChange(await wallet.addAllowance(spender, 5, { from: owner }), owner, 20, 25);
    checkChange(await wallet.reduceAllowance(spender, 10, { from: owner }), owner, 25, 15);
    checkChange(await wallet.revokeAllowance(spender, { from: owner }), owner, 15, 0);
    await reverts(wallet.withdrawMoney(recipient, 1, { from: spender }), "Insufficient allowance");
  });

  it("pays the recipient and deducts only the caller's allowance", async () => {
    await wallet.addAllowance(spender, 30, { from: owner });
    await wallet.addAllowance(other, 10, { from: owner });
    const before = BigInt(await web3.eth.getBalance(recipient));
    const tx = await wallet.withdrawMoney(recipient, 12, { from: spender });
    checkChange(tx, spender, 30, 18);
    eventEmitted(tx, "MoneySent", (event) =>
      event.spender === spender && event.recipient === recipient && event.amount.eqn(12)
    );
    assert.equal(BigInt(await web3.eth.getBalance(recipient)) - before, 12n);
    assert.equal((await wallet.allowance(other)).toString(), "10");
    await reverts(wallet.withdrawMoney(recipient, 19, { from: spender }), "Insufficient allowance");
    await wallet.withdrawMoney(recipient, 18, { from: spender });
    assert.equal((await wallet.allowance(spender)).toString(), "0");
    assert.equal((await wallet.getBalance()).toString(), "70");
  });

  it("prevents allowance underflow and overflow", async () => {
    await reverts(wallet.reduceAllowance(spender, 1, { from: owner }), "Insufficient allowance");
    const maximum = ((1n << 256n) - 1n).toString();
    await wallet.addAllowance(spender, maximum, { from: owner });
    await reverts(wallet.addAllowance(spender, 1, { from: owner }));
    assert.equal((await wallet.allowance(spender)).toString(), maximum);
  });

  it("rejects unusable addresses and zero-value withdrawals", async () => {
    for (const address of [zero, wallet.address]) {
      await reverts(wallet.addAllowance(address, 1, { from: owner }), "Invalid spender");
      await reverts(wallet.withdrawMoney(address, 1, { from: owner }), "Invalid recipient");
    }
    await reverts(wallet.withdrawMoney(recipient, 0, { from: owner }), "Amount must be positive");
  });

  it("preserves the allowance when the wallet lacks funds or a recipient rejects ETH", async () => {
    const rejecting = await RejectingRecipient.new();
    await wallet.addAllowance(spender, 200, { from: owner });
    await reverts(wallet.withdrawMoney(recipient, 101, { from: spender }), "insufficient balance");
    await reverts(wallet.withdrawMoney(rejecting.address, 10, { from: spender }), "unable to send value");
    assert.equal((await wallet.allowance(spender)).toString(), "200");
    assert.equal((await wallet.getBalance()).toString(), "100");
  });

  it("prevents a recipient from withdrawing again during payment", async () => {
    const callback = await CallbackRecipient.new(wallet.address);
    await wallet.addAllowance(callback.address, 5, { from: owner });
    await wallet.withdrawMoney(callback.address, 10, { from: owner });
    assert.equal(await callback.callbackError(), "ReentrancyGuard: reentrant call");
    assert.equal(await web3.eth.getBalance(callback.address), "10");
    assert.equal((await wallet.allowance(callback.address)).toString(), "5");
  });

  it("disables renunciation and prevents transfers to the wallet or zero address", async () => {
    await reverts(wallet.renounceOwnership({ from: owner }), "Ownership cannot be renounced");
    await reverts(wallet.transferOwnership(wallet.address, { from: owner }), "Wallet cannot own itself");
    await reverts(wallet.transferOwnership(zero, { from: owner }), "new owner is the zero address");
    assert.equal(await wallet.owner(), owner);
  });

  it("moves owner privileges to the new owner on transfer", async () => {
    await reverts(wallet.transferOwnership(other, { from: other }), ownerOnly);
    await wallet.transferOwnership(other, { from: owner });
    assert.equal(await wallet.owner(), other);
    await reverts(wallet.addAllowance(spender, 5, { from: owner }), ownerOnly);
    await reverts(wallet.withdrawMoney(recipient, 1, { from: owner }), "Insufficient allowance");
    await wallet.addAllowance(spender, 5, { from: other });
    await wallet.withdrawMoney(recipient, 1, { from: other });
  });
});
