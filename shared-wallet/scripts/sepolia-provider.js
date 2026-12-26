// Only invoked by a local Truffle command targeting Sepolia.
const fs = require("node:fs");
const path = require("node:path");

let provider;
module.exports = function sepoliaProvider() {
  if (provider) return provider;
  const { SEPOLIA_PRIVATE_KEY, SEPOLIA_MNEMONIC, SEPOLIA_RPC_URL, SEPOLIA_USE_PROJECT_FILES } = process.env;
  const read = (name) => fs.readFileSync(path.resolve(__dirname, "../..", name), "utf8").trim();
  const projectFiles = SEPOLIA_USE_PROJECT_FILES === "1";
  const rpc = SEPOLIA_RPC_URL || (projectFiles && "https://sepolia.infura.io/v3/" + read(".infura"));
  if (!rpc || !/^(https:\/\/|http:\/\/127\.0\.0\.1:\d+\/?$)/i.test(rpc)) {
    throw new Error("Set SEPOLIA_RPC_URL to an HTTPS Sepolia endpoint.");
  }
  const key = SEPOLIA_PRIVATE_KEY?.trim().replace(/^0x/, "");
  const phrase = SEPOLIA_MNEMONIC?.trim() || (!key && projectFiles && read(".secret"));
  if ((!phrase && !key) || (key && phrase) || (key && !/^[0-9a-f]{64}$/i.test(key))) {
    throw new Error("Select one test account using SEPOLIA_PRIVATE_KEY or SEPOLIA_MNEMONIC.");
  }
  const HDWalletProvider = require("@truffle/hdwallet-provider");
  provider = new HDWalletProvider({
    ...(key ? { privateKeys: [key] } : { mnemonic: { phrase } }),
    providerOrUrl: rpc,
    chainId: 11155111,
    numberOfAddresses: 1,
  });
  return provider;
};
