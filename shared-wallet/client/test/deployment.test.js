// @vitest-environment node
import { test, expect, vi } from "vitest";
import { sepolia } from "../scripts/deployment.js";
import { client, logReader } from "../src/chain.js";

const manifest = {
  chainId: 11155111,
  wallet: "0x0000000000000000000000000000000000000001",
  manager: "0x0000000000000000000000000000000000000002",
  startBlock: 1100,
};

test("hosted build uses only public configuration and the saved addresses", () => {
  const config = sepolia({ SEPOLIA_PRIVATE_KEY: "private-test-value", SEPOLIA_RPC_URL: "private-rpc" }, manifest);
  expect(config.demo).toBe(false);
  expect(config.chainId).toBe(11155111);
  expect(config.rpc).toMatch(/^https:/);
  expect(config.wallet.address).toBe(manifest.wallet);
  expect(config.manager.abi.some(entry => entry.includes("ItemPaid"))).toBe(true);
  expect(JSON.stringify(config)).not.toContain("private-");
});

test("deployment overrides are all-or-nothing and reject the wrong chain", () => {
  expect(() => sepolia({}, {})).toThrow();
  expect(() => sepolia({}, { ...manifest, chainId: 1 })).toThrow();
  expect(() => sepolia({ VITE_WALLET_ADDRESS: manifest.wallet }, manifest)).toThrow();
  expect(() => sepolia({ VITE_SEPOLIA_RPC_URL: "http://localhost:8545" }, manifest)).toThrow();
  expect(() => sepolia({}, { ...manifest, startBlock: 0 })).toThrow();
  expect(() => sepolia({}, { ...manifest, manager: manifest.wallet })).toThrow();
  const config = sepolia({
    VITE_WALLET_ADDRESS: manifest.wallet, VITE_MANAGER_ADDRESS: manifest.manager,
    VITE_DEPLOYMENT_BLOCK: "876", VITE_SEPOLIA_RPC_URL: "https://example.com",
  }, {});
  expect(config.startBlock).toBe(876);
});

test("event queries start at deployment, paginate, and replace recent logs without duplicates", async () => {
  const pages = [];
  const provider = { getLogs: async ({ fromBlock, toBlock }) => {
    pages.push([fromBlock, toBlock]);
    return Array.from({ length: toBlock - fromBlock + 1 }, (_, i) => ({ blockNumber: i + fromBlock }));
  } };
  const read = logReader(provider, [], 1100, 20);
  expect((await read(1150))).toHaveLength(51);
  expect(pages).toEqual([[1100, 1119], [1120, 1139], [1140, 1150]]);
  expect((await read(1151))).toHaveLength(52);
  expect(pages.at(-1)).toEqual([1139, 1151]);
  expect((await read(1104))).toHaveLength(5);
});

test("an interrupted log download retries the missing range", async () => {
  const provider = { getLogs: vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("RPC busy")).mockResolvedValue([]) };
  const read = logReader(provider, [], 2000, 10);
  await expect(read(2011)).rejects.toThrow("RPC busy");
  await read(2011);
  expect(provider.getLogs.mock.calls[2][0].fromBlock).toBe(2000);
});

test("a wallet on another network cannot sign and can request Sepolia", async () => {
  const request = vi.fn().mockResolvedValue("0x1");
  vi.stubGlobal("window", { ethereum: { request } });
  const api = client(sepolia({}, manifest));
  const action = vi.fn();
  try {
    await expect(api.execute(manifest.wallet, action)).rejects.toThrow("Switch to Sepolia");
    expect(action).not.toHaveBeenCalled();
    await api.switchNetwork();
    expect(request).toHaveBeenCalledWith({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xaa36a7" }] });
  } finally {
    api.provider.destroy();
    vi.unstubAllGlobals();
  }
});
