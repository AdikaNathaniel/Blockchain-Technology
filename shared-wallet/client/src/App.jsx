import { useEffect, useRef, useState } from "react";
import { Activity as ActivityIcon, Check, ChevronDown, CircleAlert, LoaderCircle, Package, Wallet as WalletIcon } from "lucide-react";
import { short } from "./chain";
import { config, useWallet } from "./useWallet";
import { Address } from "./common";
import Orders from "./Orders";
import { Wallet, Activity } from "./Wallet";
import Dialog from "./Dialog";

const pages = {
  Orders: [Package, Orders], "Shared wallet": [WalletIcon, Wallet], Activity: [ActivityIcon, Activity],
};

function Account({ app }) {
  const [expanded, setExpanded] = useState(false);
  const menu = useRef();
  const { account, accounts, data, role, setAccount } = app;
  useEffect(() => {
    function outside(e) { if (!menu.current?.contains(e.target) || e.key === "Escape") setExpanded(false); }
    if (!expanded) return;
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", outside);
    };
  }, [expanded]);
  if (!account) return <button className="primary" onClick={app.connect} disabled={!data}>
    <WalletIcon size={17} />Connect wallet
  </button>;
  return <div ref={menu} className="account">
    <button className="account-btn" aria-label={role + " " + short(account)} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <span className={"avatar " + role} />
      <span>{role}<small>{short(account)}</small></span><ChevronDown size={15} />
    </button>
    {expanded && <section className="menu panel">
      <h3>{config.demo ? "Switch demo account" : "Connected wallet"}</h3>
      {accounts.map((a, i) => {
        const label = a === data?.owner ? "Owner" : a === data?.warehouse ? "Warehouse" : "Customer";
        return <button key={a} aria-label={label + " " + short(a)} onClick={() => { setAccount(a); setExpanded(false); }}>
          <span className={"avatar " + label} />
          <span>{label}{i === 3 && label === "Customer" ? " 2" : ""}<small>{short(a)}</small></span>
          {account === a && <Check size={16} />}
        </button>;
      })}
      <div className="copy-account">Active address <Address value={account} /></div>
      {!config.demo && <button onClick={() => { setAccount(null); setExpanded(false); }}>Disconnect</button>}
    </section>}
  </div>;
}

export default function App() {
  const app = useWallet();
  const [page, setPage] = useState("Orders");
  const [modal, setModal] = useState(null);
  const [, Screen] = pages[page];
  const open = (type, id) => setModal({ type, id });
  useEffect(() => { setModal(null); }, [app.account, app.wrongNetwork]);

  return <>
    <header>
      <div className="bar wrap">
        <div className="brand"><img alt="" src="/parcel.svg" width="32" height="34" />Parcel</div>
        <nav>{Object.entries(pages).map(([label, [Icon]]) =>
          <button key={label} aria-current={page === label ? "page" : undefined}
            onClick={() => setPage(label)}><Icon size={18} />{label}</button>)}</nav>
        <div className={"network" + (app.problem ? " offline" : "")} title={"Chain " + config.chainId}>
          <i />{config.name}
        </div>
        <Account app={app} />
      </div>
    </header>
    <main className="wrap">
      {app.wrongNetwork && <div className="problem" role="alert">
        Your wallet is on another network.
        <button className="link" onClick={app.switchNetwork}>Switch to {config.name}</button>
      </div>}
      {app.problem && <div className="problem" role="alert">{app.problem}
        <button className="link" onClick={() => app.refresh(true)}>Retry</button>
      </div>}
      {app.data ? <Screen key={app.account} app={app} open={open} /> :
        !app.problem && <div className="empty"><LoaderCircle className="spin" />Loading contracts…</div>}
    </main>
    {modal && <Dialog modal={modal} app={app} close={() => setModal(null)} />}
    {app.notice && <div className="toast" role="status">
      {app.notice.error ? <CircleAlert size={18} /> : <Check size={18} />}{app.notice.text}
    </div>}
  </>;
}

