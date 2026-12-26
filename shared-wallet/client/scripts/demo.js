import { exec } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import ganache from "ganache";
import { MemoryLevel } from "memory-level";
import { Contract, JsonRpcProvider, parseEther } from "ethers";
import { createServer } from "vite";
import { contracts } from "./contracts.js";

const chain = ganache.server({
  chain: { chainId: 31337, networkId: 31337 },
  database: { db: new MemoryLevel({ keyEncoding: "buffer", valueEncoding: "buffer" }) },
  logging: { quiet: true },
  wallet: { totalAccounts: 4 },
});

async function seed() {
  const provider = new JsonRpcProvider("http://127.0.0.1:8546");
  provider.pollingInterval = 100;
  try {
    const [owner, customer, warehouse, guest] = await provider.listAccounts();
    const { manager, wallet } = contracts(31337);
    const orders = new Contract(manager.address, manager.abi, owner);
    const confirm = async (tx) => (await tx).wait();
    await confirm(orders.setWarehouse(warehouse.address));
    await confirm(owner.sendTransaction({ to: wallet.address, value: parseEther("1.5") }));

    const items = [
      ["Studio Monitor", "0.32", "Dispatched"],
      ["Travel Backpack", "0.055", "Paid"],
      ["USB-C Hub", "0.025", "Created"],
      ["Wireless Mouse", "0.032", "Dispatched"],
      ["Portable Speaker", "0.085", "Created"],
      ["Smart Watch", "0.15", "Paid"],
      ["Mirrorless Camera", "0.48", "Dispatched"],
      ["Mechanical Keyboard", "0.08", "Created"],
      ["Studio Headphones", "0.125", "Paid"],
    ];
    for (const [index, [name, price, status]] of items.entries()) {
      const value = parseEther(price);
      const id = index + 1;
      await confirm(orders.createItem(name, value));
      if (status === "Created") continue;
      const buyer = index % 2 ? guest : customer;
      await confirm(buyer.sendTransaction({ to: (await orders.orders(id)).item, value }));
      if (status === "Dispatched") {
        await confirm(orders.connect(warehouse).dispatch(id));
        await confirm(orders.releaseProceeds(id));
      }
    }
  } finally {
    provider.destroy();
  }
}

// Bind our own ephemeral chain before migrating. Never reset an existing node.
await chain.listen(8546, "127.0.0.1");
try {
  console.log("Deploying Parcel and creating sample orders on a temporary local chain…");
  await promisify(exec)("truffle migrate --network demo --reset", {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    windowsHide: true,
  });
  await seed();
  const vite = await createServer({ mode: "demo" });
  await vite.listen();
  vite.printUrls();
  // Vite also closes its HTTP server during config reloads. Keep Ganache
  // alive until the demo process itself stops.
  process.once("SIGINT", async () => {
    await vite.close();
    await chain.close();
  });
} catch (error) {
  await chain.close();
  if (error.stdout) console.error(error.stdout);
  throw error;
}
