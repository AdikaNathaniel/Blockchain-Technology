import { useState } from "react";
import {
  ArrowDownWideNarrow, ArrowUpWideNarrow, ChevronDown, ChevronLeft, ChevronRight,
  ListFilter, PackageSearch, Plus, Search, Truck,
} from "lucide-react";
import { Address, Ethereum, Product, Status } from "./common";
import { eth, orderId, states } from "./chain";
import Illustration from "./Illustrations";

const pageSize = 6;
const filters = ["All items", ...states];

export default function Orders({ app, open }) {
  const { data: { orders }, account, isOwner, isWarehouse } = app;
  const [status, setStatus] = useState("All items");
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [recent, setRecent] = useState(true);
  const [page, setPage] = useState(1);
  const visible = orders.filter((order) =>
    (status === "All items" || order.state === status) &&
    (!mine || order.customer === account) &&
    [order.name, orderId(order.id), order.item, order.customer].some((s) =>
      s.toLowerCase().includes(query.toLowerCase().trim()))
  );
  if (!recent) visible.reverse();
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(pages, page);
  const offset = (current - 1) * pageSize;
  function filter(value) { setPage(1); setStatus(value); }

  return <>
    <div className="page-head">
      <h1>Orders</h1>
      {isOwner && <button className="primary" onClick={() => open("create")}><Plus size={19} />Create item</button>}
      {!isOwner && account && <button className="secondary" onClick={() => {
        filter(isWarehouse ? "Paid" : "All items");
        setMine(!isWarehouse && !mine);
      }}>{isWarehouse ? <><Truck size={17} />Ready for dispatch</> : mine ? "View all orders" : "My purchases"}</button>}
    </div>
    <div className="summary">
      {filters.map((option, index) =>
        <button key={option} className={"counter tone-" + index} aria-pressed={status === option && !mine}
          onClick={() => { filter(option); setMine(false); setQuery(""); }}>
          <span>{["Total items", "Created", "Paid", "Dispatched"][index]}</span>
          <strong> {index ? orders.filter(o => o.state === option).length : orders.length}</strong>
          <Illustration index={index} />
        </button>)}
    </div>
    <section className="panel inventory">
      <div className="tools">
        <h2>{mine ? "My purchases" : "All items"} <span className="count">{visible.length}</span></h2>
        <label className="search">
          <Search size={17} />
          <input type="search" aria-label="Search items" placeholder="Search items or addresses" value={query}
            onChange={e => { setQuery(e.target.value); setPage(1); }} />
        </label>
        <label className="select-btn">
          <ListFilter size={17} />{status === "All items" ? "Status" : status}<ChevronDown size={15} />
          <select aria-label="Filter by status" value={status} onChange={e => filter(e.target.value)}>
            {filters.map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <button className="square" title={recent ? "Show oldest first" : "Show newest first"}
          aria-label={recent ? "Show oldest first" : "Show newest first"}
          onClick={() => { setRecent(!recent); setPage(1); }}>
          {recent ? <ArrowDownWideNarrow size={18} /> : <ArrowUpWideNarrow size={18} />}
        </button>
      </div>
      <table>
        <thead><tr>
          <th>Item</th><th className="item-address">Item address</th>
          <th>Price</th><th className="buyer">Customer</th><th>Status</th><th aria-label="Open" />
        </tr></thead>
        <tbody>
          {visible.slice(offset, offset + pageSize).map(order => {
            const show = () => open("order", order.id);
            return <tr key={order.id} onClick={show}>
              <td><button className="name" onClick={e => { e.stopPropagation(); show(); }}>
                <Product name={order.name} />
                <span>{order.name}<small>{orderId(order.id)}</small></span>
              </button></td>
              <td className="item-address"><Address value={order.item} /></td>
              <td><span className="price"><Ethereum />{eth(order.price)}</span></td>
              <td className="buyer"><Address value={order.customer} /></td>
              <td><Status state={order.state} /></td>
              <td><ChevronRight className="arrow" size={17} /></td>
            </tr>;
          })}
        </tbody>
      </table>
      {!visible.length && <div className="empty"><PackageSearch size={34} />
        <h3>{orders.length ? "No matching items" : "No items yet"}</h3>
        {orders.length ? <button className="link" onClick={() => {
          setQuery(""); filter("All items"); setMine(false);
        }}>Clear filters</button> : isOwner ? "Create an item to get its payment address." : "Items will appear here when the owner creates them."}
      </div>}
      {!!visible.length && <footer className="pages">
        <span>Showing {offset + 1}–{Math.min(visible.length, offset + pageSize)} of {visible.length} items</span>
        <div>
          <button aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button>
          <span>Page {current} of {pages}</span>
          <button aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button>
        </div>
      </footer>}
    </section>
  </>;
}
