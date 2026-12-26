const fs = require("node:fs");
const path = require("node:path");
const SimpleWallet = artifacts.require("SimpleWallet");
const ItemManager = artifacts.require("ItemManager");

// Publish only confirmed, linked contract addresses and the earliest event block.
module.exports = async function (deployer, network) {
  if (network !== "sepolia") return;
  const wallet = await SimpleWallet.deployed();
  const manager = await ItemManager.deployed();
  const chainId = Number(await web3.eth.getChainId());
  if (chainId !== 11155111 || (await manager.wallet()) !== wallet.address) {
    throw new Error("Check the network and manager's wallet before publishing.");
  }
  const tx = SimpleWallet.networks[chainId].transactionHash;
  const receipt = await web3.eth.getTransactionReceipt(tx);
  if (!receipt?.status || receipt.contractAddress?.toLowerCase() !== wallet.address.toLowerCase()) {
    throw new Error("Cannot verify wallet deployment receipt.");
  }
  const deployment = {
    chainId,
    startBlock: Number(receipt.blockNumber),
    wallet: wallet.address,
    manager: manager.address,
  };
  const output = path.resolve(__dirname, "../client/sepolia.json");
  fs.writeFileSync(output, JSON.stringify(deployment, null, 2) + "\n");
  console.log("Verified Sepolia deployment", deployment);
};
