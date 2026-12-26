import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Box, CircleDollarSign, Landmark, PackageCheck, SlidersHorizontal, Truck, WalletCards } from "lucide-react";
import { Address } from "./common";
import { eth, orderId, short } from "./chain";
import { config } from "./useWallet";

export function Wallet({ app, open }) {
  const { data, account, isOwner } = app;
  const awaiting = data.orders.filter(o => !o.released && o.state !== "Created");
  const limit = data.allowances.get(account) || 0n;
  return <>
    <div className="page-head"><h1>Shared wallet</h1><Address value={config.wallet.address} /></div>
    <div className="wallet-grid">
      <section className="panel balance">
        <h2><WalletCards size={21} />Wallet balance</h2>
        <strong>{eth(data.balance)}</strong>
        <div className="actions">
          <button className="primary" disabled={!account} onClick={() => open("deposit")}><ArrowDownLeft size={18} />Deposit</button>
          <button className="secondary" disabled={!isOwner && !limit} onClick={() => open("withdraw")}><ArrowUpRight size={18} />Withdraw</button>
        </div>
        {!isOwner && <p>{account ? "Your spending allowance is " + eth(limit) + "." : "Connect your wallet to deposit or spend ETH."}</p>}
      </section>
      <section className="panel settings">
        <h2><Landmark size={20} />Contract access</h2>
        <div>Wallet owner <Address value={data.owner} /></div>
        <div>Order manager <Address value={config.manager.address} /></div>
        <div>Warehouse <Address value={data.warehouse} /></div>
        {isOwner && <button className="link" onClick={() => open("warehouse")}>Manage warehouse</button>}
      </section>
      <section className="panel settings">
        <h2><CircleDollarSign size={21} />Unreleased payments</h2>
        <p>Only the owner can release these payments to the wallet.</p>
        {!awaiting.length && <p>All payments have been released.</p>}
        {awaiting.map(order => <button className="list-row" key={order.id} onClick={() => open("order", order.id)}>
          <span>{orderId(order.id)} · {order.name}</span><b>{eth(order.price)}</b>
        </button>)}
      </section>
      <section className="panel settings">
        <h2><SlidersHorizontal size={20} />Allowances</h2>
        <p>Spending limits draw from the shared balance.</p>
        {[...data.allowances].filter(([, value]) => value > 0n).map(([spender, value]) =>
          <div key={spender}><Address value={spender} />{eth(value)}</div>)}
        {![...data.allowances.values()].some(v => v > 0n) && <p>No active allowances.</p>}
        {isOwner && <button className="secondary" onClick={() => open("allowance")}>Manage allowances</button>}
      </section>
    </div>
  </>;
}

const eventInfo = {
  ItemCreated: [Box, "Item created", "item"], ItemPaid: [CircleDollarSign, "Payment received", "customer"],
  ItemDispatched: [Truck, "Item dispatched", "warehouse"], ProceedsReleased: [PackageCheck, "Payment released", "wallet"],
  WarehouseChanged: [Truck, "Warehouse updated", "warehouse"], MoneySent: [ArrowUpRight, "Withdrawal", "recipient"],
  MoneyReceived: [ArrowDownLeft, "Wallet deposit", "from"], AllowanceChanged: [SlidersHorizontal, "Allowance updated", "spender"],
  OwnershipTransferred: [Landmark, "Wallet owner updated", "newOwner"],
};

export function History({ events, orders, open }) {
  const [limit, setLimit] = useState(12);
  return <div className="history">
    {events.slice(0, limit).map(({ name, args, id, key, block, hash }) => {
      const [Icon, label, field] = eventInfo[name];
      const order = orders?.find(o => o.id === id);
      const value = args.amount ?? args.newAmount ?? args.price;
      return <div key={key} className="event">
        <span className="product violet"><Icon size={19} /></span>
        <div className="event-name">{label}
          {order && <button className="link" onClick={() => open("order", id)}>{orderId(id)} · {order.name}</button>}
          <small>Block {block}</small>
        </div>
        {orders && <span className="event-party"><Address value={args[field]} /></span>}
        {orders && <b>{value != null ? eth(value) : "—"}</b>}
        {config.chainId === 11155111 ?
          <a className="address link" href={"https://sepolia.etherscan.io/tx/" + hash} target="_blank"
            rel="noreferrer" title="View transaction on Sepolia Etherscan">{short(hash)} ↗</a> :
          <Address value={hash} />}
      </div>;
    })}
    {limit < events.length && <button className="link" onClick={() => setLimit(limit + 12)}>Show more</button>}
  </div>;
}

export function Activity({ app, open }) {
  return <>
    <div className="page-head"><h1>Activity</h1><span className="muted">Latest block {app.data.block}</span></div>
    <section className="panel feed">
      <div className="event headings"><span>Event</span><span className="event-party">Address</span><b>Amount</b><span>Transaction</span></div>
      <History {...app.data} open={open} />
    </section>
  </>;
}
