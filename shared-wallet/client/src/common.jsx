import { useState } from "react";
import { Backpack, Box, Camera, Check, Copy, Headphones, Keyboard, Monitor, Mouse, Speaker, Usb, Watch } from "lucide-react";
import { ZeroAddress } from "ethers";
import { short } from "./chain";

export function Address({ value }) {
  const [copied, setCopied] = useState(false);
  if (!value || value === ZeroAddress) return <span className="muted">—</span>;
  async function copy(event) {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt("Copy this value", value);
    }
  }
  return <button type="button" className="address" title={value} aria-label={"Copy " + value} onClick={copy}>
    {short(value)}{copied ? <Check size={14} color="#0a956c" /> : <Copy size={14} />}
  </button>;
}

export function Status({ state }) {
  return <span className={"pill " + state.toLowerCase()}><i />{state}</span>;
}

const icons = [
  ["headphone", Headphones, "violet"], ["keyboard", Keyboard, "blue"], ["camera", Camera, "orange"],
  ["watch", Watch, "mint"], ["speaker", Speaker, "rose"], ["mouse", Mouse, "blue"],
  ["usb", Usb, "mint"], ["backpack", Backpack, "orange"], ["monitor", Monitor, "violet"],
];

export function Product({ name }) {
  const [, Icon, color] = icons.find(([keyword]) => name.toLowerCase().includes(keyword)) || ["", Box, "violet"];
  return <span className={"product " + color}><Icon size={21} strokeWidth={1.75} /></span>;
}

export function Ethereum() {
  return <svg viewBox="0 0 12 20" width="12" height="18" aria-hidden="true">
    <path fill="#a4a8bd" d="M6 0 0 10 6 13.5 12 10Z"/>
    <path fill="#596078" d="M6 0V13.5L12 10Z"/>
    <path fill="#414762" opacity=".55" d="M6 7 0 10 6 13.5 12 10Z"/>
    <path fill="#939ab2" d="M0 11.5 6 20 12 11.5 6 15Z"/>
    <path fill="#484f6b" d="M6 20 12 11.5 6 15Z"/>
  </svg>;
}
