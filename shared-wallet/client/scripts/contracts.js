import { readFileSync } from "node:fs";

// Only the ABI and the selected deployment address belong in the client.
export function contracts(chainId) {
  function read(name) {
    const path = new URL("../../build/contracts/" + name + ".json", import.meta.url);
    const artifact = JSON.parse(readFileSync(path, "utf8"));
    return { address: artifact.networks[chainId]?.address, abi: artifact.abi };
  }
  return { wallet: read("SimpleWallet"), manager: read("ItemManager") };
}
