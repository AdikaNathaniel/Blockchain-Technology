import { readFileSync } from "node:fs";
import { ContractFactory, JsonRpcProvider } from "ethers";
import ganache from "ganache";
import { MemoryLevel } from "memory-level";

// Use an isolated chain on a free port, even if a demo is already running.
export default async function setup(project) {
  const chain = ganache.server({
    database: { db: new MemoryLevel({ keyEncoding: "buffer", valueEncoding: "buffer" }) },
    logging: { quiet: true },
    wallet: { totalAccounts: 3 },
  });
  await chain.listen(0, "127.0.0.1");
  const rpc = "http://127.0.0.1:" + chain.address().port;
  const provider = new JsonRpcProvider(rpc);
  provider.pollingInterval = 100;
  const [owner, , warehouse] = await provider.listAccounts();
  async function deploy(name, ...args) {
    const path = new URL("../../build/contracts/" + name + ".json", import.meta.url);
    const { abi, bytecode } = JSON.parse(readFileSync(path, "utf8"));
    const contract = await new ContractFactory(abi, bytecode, owner).deploy(...args);
    return contract.waitForDeployment();
  }
  const wallet = await deploy("SimpleWallet");
  const manager = await deploy("ItemManager", wallet.target);
  await (await manager.setWarehouse(warehouse.address)).wait();
  project.provide("deployment", {
    demo: true, rpc, chainId: 1337,
    manager: { address: manager.target, abi: manager.interface.format() },
    wallet: { address: wallet.target, abi: wallet.interface.format() },
  });
  return async () => {
    provider.destroy();
    await chain.close();
  };
}
