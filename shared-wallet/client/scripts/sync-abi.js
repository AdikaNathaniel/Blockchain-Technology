import { writeFileSync } from "node:fs";
import { Interface } from "ethers";
import { contracts } from "./contracts.js";

// Commit these human-readable interfaces. No bytecode, source paths or network settings.
const compiled = contracts(11155111);
const abis = Object.fromEntries(Object.entries(compiled).map(([name, { abi }]) =>
  [name, new Interface(abi).format()]));
writeFileSync(new URL("../abi.json", import.meta.url), JSON.stringify(abis, null, 2) + "\n");
