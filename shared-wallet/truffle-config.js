module.exports = {
  networks: {
    local: { host: "127.0.0.1", port: 8545, network_id: 1337 },
    demo: { host: "127.0.0.1", port: 8546, network_id: 31337 },
    sepolia: {
      provider: () => require("./scripts/sepolia-provider")(),
      network_id: 11155111,
      gas: 16000000,
      gasPrice: Number(process.env.SEPOLIA_GAS_PRICE_WEI || 1000000),
      confirmations: 2,
      timeoutBlocks: 150,
      networkCheckTimeout: 30000,
    },
  },
  compilers: {
    solc: {
      version: require.resolve("solc/soljson.js"),
      settings: { optimizer: { enabled: true, runs: 200 } },
    },
  },
};
