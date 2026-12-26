import { useCallback, useEffect, useRef, useState } from "react";
import { getAddress } from "ethers";
import { client, explain } from "./chain";

export const config = __DEPLOYMENT__;
const api = config.wallet.address && config.manager.address ? client(config) : null;

export function useWallet() {
  const [data, setData] = useState(null);
  const [account, setAccount] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [problem, setProblem] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState(null);
  const block = useRef();
  const loading = useRef(null);
  const [walletChain, setWalletChain] = useState(null);
  const wrongNetwork = !!account && !config.demo && walletChain !== null && walletChain !== config.chainId;

  const refresh = useCallback(async (force = false) => {
    if (!api) {
      setProblem("Deploy the contracts with truffle migrate --network local and restart Vite.");
      return;
    }
    // A large initial history query can outlast a polling interval.
    if (loading.current) {
      if (!force) return;
      await loading.current;
    }
    loading.current = api.snapshot(force ? undefined : block.current)
      .then(state => {
        if (state) {
          block.current = state.block;
          setData(state);
        }
        setProblem("");
      })
      .catch(() => setProblem("Cannot read the contracts on " + config.name + ". Check the RPC endpoint and deployment."))
      .finally(() => { loading.current = null; });
    await loading.current;
  }, []);

  useEffect(() => {
    if (!api) { refresh(); return; }
    refresh();
    const timer = setInterval(() => refresh(), config.chainId === 11155111 ? 12000 : 5000);
    function updateAccount(list) { setAccount(list[0] ? getAddress(list[0]) : null); }
    function updateChain(id) { setWalletChain(Number(id)); }
    if (config.demo) {
      api.provider.send("eth_accounts", []).then((list) => {
        setAccounts(list.map((a) => getAddress(a)));
        updateAccount(list);
      }).catch((error) => setProblem(explain(error)));
    } else {
      window.ethereum?.on?.("accountsChanged", updateAccount);
      window.ethereum?.on?.("chainChanged", updateChain);
    }
    return () => {
      clearInterval(timer);
      window.ethereum?.removeListener?.("accountsChanged", updateAccount);
      window.ethereum?.removeListener?.("chainChanged", updateChain);
    };
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function connect() {
    try {
      const selected = await api.connect();
      setWalletChain(Number(await window.ethereum.request({ method: "eth_chainId" })));
      setAccount(selected);
    }
    catch (error) { setNotice({ error: true, text: explain(error) }); }
  }

  async function switchNetwork() {
    try {
      await api.switchNetwork();
      setWalletChain(Number(await window.ethereum.request({ method: "eth_chainId" })));
    } catch (error) {
      setNotice({ error: true, text: error.code === 4902
        ? "Enable " + config.name + " in your wallet first." : explain(error) });
    }
  }

  async function transact(action, text) {
    setPending(true);
    try {
      await api.execute(account, action);
      await refresh(true);
      setNotice({ text });
    } finally {
      setPending(false);
    }
  }

  const isOwner = !!account && account === data?.owner;
  const isWarehouse = !!account && account === data?.warehouse;
  const role = isOwner ? "Owner" : isWarehouse ? "Warehouse" : "Customer";
  return { data, account, accounts, setAccount, isOwner, isWarehouse, role,
    pending, problem, notice, refresh, connect, transact, wrongNetwork, switchNetwork };
}
