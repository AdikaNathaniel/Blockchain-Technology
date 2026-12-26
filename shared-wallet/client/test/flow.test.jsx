import { expect, inject, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { JsonRpcProvider } from "ethers";
import { amount, address } from "../src/chain.js";

test("preserves wei precision and validates payment inputs", () => {
  expect(amount("0.000000000000000001")).toBe(1n);
  expect(amount("1.3")).toBe(1300000000000000000n);
  for (const value of ["0", "-1", "0.0000000000000000001", "1e5", ""]) {
    expect(() => amount(value)).toThrow();
  }
  expect(() => address("0x" + "0".repeat(40))).toThrow();
  expect(() => address("not an address")).toThrow();
});

test("owner, customer and warehouse complete a purchase in React on Ganache", async () => {
  vi.stubGlobal("__DEPLOYMENT__", inject("deployment"));
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const { default: App } = await import("../src/App.jsx");
  const view = render(<App />);
  const button = (name) => screen.getByRole("button", { name });
  const click = (name) => fireEvent.click(button(name));
  const submit = (name) => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
  const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const confirmed = () => waitFor(() => {
    expect(screen.queryByRole("alert")?.textContent).toBeUndefined();
    expect(screen.queryByRole("dialog")).toBeNull();
  }, { timeout: 6000 });
  try {
    fireEvent.click(await screen.findByRole("button", { name: "Create item" }, { timeout: 5000 }));
    fill("Item name", "Tripod");
    fill("Price (ETH)", "0.25");
    submit("Create item");
    await confirmed();
    click(/^Owner 0x/);
    click(/^Customer 0x/);
    click(/Tripod/);
    click("Pay 0.25 ETH");
    await confirmed();
    click("My purchases");
    expect(screen.getByText("Tripod")).toBeTruthy();
    click(/^Customer 0x/);
    click(/^Warehouse 0x/);
    click("Ready for dispatch");
    click(/Tripod/);
    click("Confirm dispatch");
    await confirmed();
    click(/^Warehouse 0x/);
    click(/^Owner 0x/);
    click(/Tripod/);
    click("Release 0.25 ETH to wallet");
    await confirmed();
    click("Shared wallet");
    expect(screen.getByText("0.25 ETH")).toBeTruthy();
    click("Activity");
    expect(screen.getByText("Item dispatched")).toBeTruthy();
    expect(screen.getByText("Payment released")).toBeTruthy();
    expect(screen.getByText("Wallet deposit")).toBeTruthy();

    const provider = new JsonRpcProvider(inject("deployment").rpc);
    const [owner, customer] = await provider.send("eth_accounts", []);
    provider.destroy();
    click("Shared wallet");
    click("Manage allowances");
    fill("Spender address", customer);
    fill("Amount (ETH)", "0.1");
    submit("Update allowance");
    await confirmed();
    click(/^Owner 0x/);
    click(/^Customer 0x/);
    expect(screen.getByText("Your spending allowance is 0.1 ETH.")).toBeTruthy();
    click("Withdraw");
    fill("Recipient address", owner);
    fill("Amount (ETH)", "0.03");
    submit("Withdraw ETH");
    await confirmed();
    expect(screen.getByText("Your spending allowance is 0.07 ETH.")).toBeTruthy();
    expect(screen.getByText("0.22 ETH")).toBeTruthy();
    click("Deposit");
    fill("Amount (ETH)", "0.02");
    submit("Deposit ETH");
    await confirmed();
    expect(screen.getByText("0.24 ETH")).toBeTruthy();
    click("Activity");
    expect(screen.getByText("Withdrawal")).toBeTruthy();
    expect(screen.getAllByText("Allowance updated")).toHaveLength(2);
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});
