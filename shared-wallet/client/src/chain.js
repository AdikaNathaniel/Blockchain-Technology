import { BrowserProvider, Contract, JsonRpcProvider, ZeroAddress, formatEther, getAddress, parseEther } from "ethers";

export const states = ["Created", "Paid", "Dispatched"];
export const short = (value) => value.slice(0, 6) + "…" + value.slice(-4);
export const eth = (value) => formatEther(value).replace(/\.0$/, "") + " ETH";
export const orderId = (id) => "#" + String(id).padStart(4, "0");

export function amount(input) {
  const value = input.trim();
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value) || (value.split(".")[1]?.length ?? 0) > 18 ||
      parseEther(value) <= 0n) {
    throw new Error("Enter a positive ETH amount with up to 18 decimal places.");
  }
  return parseEther(value);
}

export function address(input) {
  try {
    const account = getAddress(input.trim());
    if (account !== ZeroAddress) return account;
  } catch {
    // Give the same guidance for bad checksums and malformed addresses.
  }
  throw new Error("Enter a valid, nonzero Ethereum address.");
}

export function explain(error) {
  if ([4001, "ACTION_REJECTED"].includes(error.code)) return "Request cancelled in your wallet.";
  return error.info?.error?.data?.reason || error.reason || error.shortMessage || error.message;
}

// Re-read a short overlap to replace recent logs after a chain reorganization.
// Commit the cursor only when every requested range succeeds.
export function logReader(provider, addresses, firstBlock = 0, range = 5000) {
  let through;
  let logs = [];
  return async (height) => {
    if (height < firstBlock) throw new Error("RPC has not reached the deployment block.");
    const from = through == null || height < through ? firstBlock :
      Math.max(firstBlock, through - Math.min(11, range - 1));
    const next = logs.filter(log => log.blockNumber < from);
    for (let start = from; start <= height; start += range) {
      const toBlock = Math.min(height, start + range - 1);
      const page = await provider.getLogs({ address: addresses, fromBlock: start, toBlock });
      next.push(...page);
    }
    through = height;
    logs = next;
    return logs;
  };
}

// The order events and AllowanceChanged contain the complete changes
// needed by the lists. Reading them avoids a separate RPC call for every item.
function projectHistory(events) {
  const allowances = new Map();
  const orders = new Map();
  for (const { name, id, args } of events) {
    switch (name) {
      case "AllowanceChanged": allowances.set(args.spender, args.newAmount); break;
      case "ItemCreated":
        orders.set(id, { id, name: args.name, item: args.item, price: args.price,
          customer: ZeroAddress, state: "Created", released: false });
        break;
      case "ItemPaid": Object.assign(orders.get(id), { customer: args.customer, state: "Paid" }); break;
      case "ItemDispatched": orders.get(id).state = "Dispatched"; break;
      case "ProceedsReleased": orders.get(id).released = true; break;
    }
  }
  return { orders: [...orders.values()].reverse(), allowances };
}

export function client(config) {
  const { demo, chainId, rpc } = config;
  const provider = new JsonRpcProvider(rpc, undefined, { cacheTimeout: -1 });
  provider.pollingInterval = demo ? 400 : 4000;
  const wallet = new Contract(config.wallet.address, config.wallet.abi, provider);
  const manager = new Contract(config.manager.address, config.manager.abi, provider);
  const history = logReader(provider, [wallet.target, manager.target], config.startBlock, config.logRange);

  async function snapshot(previousBlock) {
    if ((await provider.getNetwork()).chainId !== BigInt(chainId)) {
      throw new Error("RPC network mismatch");
    }
    const blockTag = await provider.getBlockNumber();
    if (previousBlock === blockTag) return;
    const options = { blockTag };
    const [owner, warehouse, balance, count, logs, linkedWallet] = await Promise.all([
      wallet.owner(options), manager.warehouse(options), wallet.getBalance(options),
      manager.itemCount(options),
      history(blockTag),
      manager.wallet(options),
    ]);
    if (linkedWallet !== wallet.target) throw new Error("Check the wallet and manager deployment.");
    const events = logs.map((log) => {
      const contract = log.address === wallet.target ? wallet : manager;
      const { name, args } = contract.interface.parseLog(log);
      return {
        name, args, id: Number(args.id || 0), block: log.blockNumber,
        hash: log.transactionHash, key: log.transactionHash + "-" + log.index,
      };
    });
    const { orders, allowances } = projectHistory(events);
    if (orders.length !== Number(count)) throw new Error("Incomplete event history");
    return { owner, warehouse, balance, orders, events: events.reverse(), allowances, block: blockTag };
  }

  async function connect() {
    if (!window.ethereum) throw new Error("Install MetaMask to connect your wallet.");
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    return getAddress(accounts[0]);
  }

  async function switchNetwork() {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x" + chainId.toString(16) }],
    });
  }

  async function execute(account, action) {
    if (!account) throw new Error("Connect your wallet first.");
    const signingProvider = demo ? provider : new BrowserProvider(window.ethereum);
    if ((await signingProvider.getNetwork()).chainId !== BigInt(chainId)) {
      throw new Error("Switch to " + config.name + " in your wallet.");
    }
    const signer = await signingProvider.getSigner(account);
    const tx = await action({
      manager: manager.connect(signer),
      wallet: wallet.connect(signer),
      send: (to, value) => signer.sendTransaction({ to, value }),
    });
    return tx.wait();
  }

  return { provider, snapshot, execute, connect, switchNetwork };
}
