import { existsSync, readFileSync } from "node:fs";
import { getAddress, ZeroAddress } from "ethers";
import { contracts } from "./contracts.js";

const manifest = new URL("../sepolia.json", import.meta.url);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

function contractAddress(raw, name) {
  if (!raw || !/^0x[\da-f]{40}$/i.test(raw) || getAddress(raw) === ZeroAddress) {
    throw new Error("Missing or invalid Sepolia " + name + " address. Deploy contracts or provide all three deployment variables.");
  }
  return getAddress(raw);
}

export function sepolia(env, saved = existsSync(manifest) ? read(manifest) : {}) {
  const abi = read(new URL("../abi.json", import.meta.url));
  // Never mix a partial environment override with an existing deployment.
  const { VITE_WALLET_ADDRESS: wallet, VITE_MANAGER_ADDRESS: manager, VITE_DEPLOYMENT_BLOCK: startBlock } = env;
  const selected = wallet || manager || startBlock ? { chainId: 11155111, wallet, manager, startBlock } : saved;
  if (selected.chainId !== 11155111) {
    throw new Error("Missing Sepolia deployment. Generate sepolia.json or configure the three deployment variables.");
  }
  const walletAddress = contractAddress(selected.wallet, "wallet");
  const managerAddress = contractAddress(selected.manager, "manager");
  if (walletAddress === managerAddress) throw new Error("Expected distinct contract addresses.");
  const first = Number(selected.startBlock);
  if (!Number.isSafeInteger(first) || first < 1) throw new Error("Set a positive VITE_DEPLOYMENT_BLOCK.");
  const rpc = env.VITE_SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
  if (!rpc || !rpc.startsWith("https://") || new URL(rpc).username || new URL(rpc).password) {
    throw new Error("Set VITE_SEPOLIA_RPC_URL to a browser-safe HTTPS endpoint.");
  }
  const logRange = Number(env.VITE_LOG_BLOCK_RANGE || 5000);
  if (!Number.isSafeInteger(logRange) || logRange < 1) throw new Error("Invalid VITE_LOG_BLOCK_RANGE");
  return {
    demo: false, name: "Sepolia", chainId: 11155111, startBlock: first, rpc, logRange,
    wallet: { address: walletAddress, abi: abi.wallet },
    manager: { address: managerAddress, abi: abi.manager },
  };
}

export function local(demo) {
  const chainId = demo ? 31337 : 1337;
  const rpc = "http://127.0.0.1:" + (demo ? 8546 : 8545);
  return { demo, name: demo ? "Local demo" : "Ganache", chainId, rpc, ...contracts(chainId) };
}
