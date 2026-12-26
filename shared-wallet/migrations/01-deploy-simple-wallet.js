const SimpleWallet = artifacts.require("SimpleWallet");

module.exports = async function (deployer, network) {
  if (network === "sepolia") {
    if (Number(await web3.eth.getChainId()) !== 11155111) throw new Error("Expected Sepolia");
    // Reuse a successful deployment if a migration is rerun or interrupted.
    if (SimpleWallet.isDeployed()) {
      if (await web3.eth.getCode(SimpleWallet.address) === "0x") throw new Error("Missing wallet code");
      return;
    }
    if (require("node:fs").existsSync(require("node:path").resolve(__dirname, "../client/sepolia.json"))) {
      throw new Error("Sepolia is already configured. Restore the original Truffle artifacts to resume migrations.");
    }
  }
  return deployer.deploy(SimpleWallet);
};
