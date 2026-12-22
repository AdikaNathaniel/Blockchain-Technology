import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

// Reuse the ignored files in the Truffle project. Local tests also work without them.
function readProjectFile(name) {
  const file = new URL(`../${name}`, import.meta.url);
  return existsSync(file) ? readFileSync(file, "utf8").trim() || undefined : undefined;
}

const infuraProjectID = readProjectFile(".infura");
const accounts = {
  mnemonic: configVariable("SPACEBEAR_MNEMONIC", { default: readProjectFile(".secret") }),
  path: "m/44'/60'/0'/0",
  initialIndex: 0,
  count: 20,
};

function infuraNetwork(name, chainId) {
  return {
    type: "http",
    chainId,
    url: configVariable("INFURA_PROJECT_ID", {
      format: `https://${name}.infura.io/v3/{variable}`,
      default: infuraProjectID,
    }),
    accounts,
  };
}

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  networks: {
    localhost: {
      type: "http",
      url: "http://127.0.0.1:8546",
      chainId: 31337,
    },
    sepolia: infuraNetwork("sepolia", 11155111),
    // Goerli is retired. Use Sepolia for live testnet requests.
    goerli: infuraNetwork("goerli", 5),
  },
  solidity: {
    version: "0.8.17",
    path: fileURLToPath(import.meta.resolve("solc/soljson.js")),
  },
});
