const SimpleWallet = artifacts.require("SimpleWallet");
const ItemManager = artifacts.require("ItemManager");

module.exports = async function (deployer, network) {
  const wallet = await SimpleWallet.deployed();
  if (network === "sepolia") {
    if (Number(await web3.eth.getChainId()) !== 11155111) throw new Error("Expected Sepolia");
    if (ItemManager.isDeployed()) return;
  }
  await deployer.deploy(ItemManager, wallet.address);
};
