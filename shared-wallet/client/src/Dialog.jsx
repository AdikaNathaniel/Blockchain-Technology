import { useEffect, useRef, useState } from "react";
import { ZeroAddress } from "ethers";
import { AlertCircle, LoaderCircle, X } from "lucide-react";
import { address, amount, eth, explain, orderId, short } from "./chain";
import { Address, Product, Status } from "./common";
import { History } from "./Wallet";
import { config } from "./useWallet";

const titles = {
  create: "Create item", order: "Order details", warehouse: "Manage warehouse",
  allowance: "Manage allowances", withdraw: "Withdraw ETH", deposit: "Deposit ETH",
};
const operations = {
  addAllowance: "Increase", reduceAllowance: "Reduce", revokeAllowance: "Revoke",
};

function OrderDetails({ app, order, run }) {
  const { data, isOwner, isWarehouse, account, connect } = app;
  const { id, name, state, price, item, customer, released } = order;
  const canDispatch = isWarehouse && state === "Paid";
  return <>
    <div className="order-title">
      <Product name={name} /><h3>{name}<small>{orderId(id)}</small></h3><Status state={state} />
    </div>
    <div className="details">
      <div>Price <b>{eth(price)}</b></div>
      <div>Item address <Address value={item} /></div>
      <div>Customer <Address value={customer} /></div>
      <div>Payment <b>{released ? "Released to wallet" : state === "Created" ? "Awaiting payment" : "Held by manager"}</b></div>
    </div>
    <h3>Order history</h3>
    <History events={data.events.filter(event => event.id === id).reverse()} />
    <div className="actions">
      {!account && <button type="button" className="primary" onClick={connect}>Connect wallet</button>}
      {account && state === "Created" &&
        <button type="button" className="primary" onClick={() =>
          run(({ send }) => send(item, price), "Payment confirmed for " + orderId(id))}>
          Pay {eth(price)}
        </button>}
      {canDispatch &&
        <button type="button" className="primary" onClick={() =>
          run(({ manager }) => manager.dispatch(id), "Order marked as dispatched")}>
          Confirm dispatch
        </button>}
      {isOwner && !released && state !== "Created" &&
        <button type="button" className={canDispatch ? "secondary" : "primary"} onClick={() =>
          run(({ manager }) => manager.releaseProceeds(id), "Payment released to the shared wallet")}>
          Release {eth(price)} to wallet
        </button>}
    </div>
  </>;
}

export default function Dialog({ app, modal, close }) {
  const { type, id } = modal;
  const dialog = useRef();
  const [error, setError] = useState("");
  const [operation, setOperation] = useState("addAllowance");
  const [pause, setPause] = useState(false);
  const item = app.data.orders.find(o => o.id === id);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function run(action, message) {
    if (app.pending) return;
    setError("");
    try {
      await app.transact(action, message);
      close();
    } catch (error) { setError(explain(error)); }
  }

  function submit(event) {
    event.preventDefault();
    if (type === "order") return;
    const form = new FormData(event.currentTarget);
    run(({ wallet, manager, send }) => {
      const value = form.has("amount") ? amount(form.get("amount")) : 0n;
      const target = form.has("target") ? address(form.get("target")) : ZeroAddress;
      switch (type) {
        case "create": {
          const name = form.get("name").trim();
          if (!name || new TextEncoder().encode(name).length > 96) throw new Error("Enter a name between 1 and 96 bytes.");
          return manager.createItem(name, value);
        }
        case "deposit": return send(config.wallet.address, value);
        case "withdraw": return wallet.withdrawMoney(target, value);
        case "warehouse": return manager.setWarehouse(target);
        case "allowance": return operation === "revokeAllowance"
          ? wallet.revokeAllowance(target) : wallet[operation](target, value);
      }
    }, {
      create: "Item created", deposit: "Deposit confirmed", withdraw: "Withdrawal confirmed",
      allowance: "Allowance updated", warehouse: "Warehouse updated",
    }[type]);
  }

  const targetLabel = { allowance: "Spender", withdraw: "Recipient", warehouse: "Warehouse" }[type];
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={e => {
    e.preventDefault();
    if (!app.pending) close();
  }} onClick={e => { if (e.target === dialog.current && !app.pending) close(); }}>
    <form onSubmit={submit}>
      <div className="dialog-head">
        <h2 id="dialog-title">{titles[type]}</h2>
        <button type="button" aria-label="Close" disabled={app.pending} onClick={close}><X size={20} /></button>
      </div>
      <fieldset disabled={app.pending || !!app.problem || app.wrongNetwork}>
        {type === "order" ? <OrderDetails app={app} order={item} run={run} /> : <>
          {type === "create" && <>
            <p>Each item gets a unique payment address. The name and price will be public and permanent.</p>
            <label>Item name<input name="name" required maxLength="96" placeholder="e.g. Wireless headphones" /></label>
          </>}
          {type === "allowance" && <label>Allowance action
            <select value={operation} onChange={e => setOperation(e.target.value)}>
              {Object.entries(operations).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>}
          {type === "warehouse" && <>
            <p>Only this account can mark paid items as dispatched. Assigning a new account replaces the current warehouse.</p>
            <label className="checkbox"><input type="checkbox" checked={pause} onChange={e => setPause(e.target.checked)} />Pause dispatch</label>
          </>}
          {targetLabel && !pause && <>
            <label>{targetLabel} address
              <input name="target" placeholder="0x…" list="accounts" autoComplete="off" required />
            </label>
            <datalist id="accounts">{app.accounts.map(a =>
              <option key={a} value={a}>{a === app.data.owner ? "Owner" : a === app.data.warehouse ? "Warehouse" : "Customer"} · {short(a)}</option>)}</datalist>
          </>}
          {operation !== "revokeAllowance" && type !== "warehouse" &&
            <label>{type === "create" ? "Price" : "Amount"} (ETH)
              <input name="amount" placeholder="0.00" inputMode="decimal" required />
            </label>}
          {type === "deposit" && <p>Deposits go to the shared wallet. They don’t pay for an item or grant spending rights.</p>}
          {type === "withdraw" && <p>Wallet balance of {eth(app.data.balance)}. Check the recipient before sending.</p>}
          <button className="primary" type="submit">
            {type === "warehouse" ? "Save warehouse" : type === "allowance" ? "Update allowance" : titles[type]}
          </button>
        </>}
      </fieldset>
      {app.pending && <p role="status"><LoaderCircle className="spin" size={17} />Waiting for confirmation…</p>}
      {app.wrongNetwork && <button className="link" type="button" onClick={app.switchNetwork}>
        Switch to {config.name}
      </button>}
      {(app.problem || error) && <p className="error" role="alert"><AlertCircle size={17} />{app.problem || error}</p>}
    </form>
  </dialog>;
}
