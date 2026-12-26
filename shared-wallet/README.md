# Parcel — order tracking and a shared ETH wallet

Parcel is an Ethereum app for a shop, its customers and its warehouse.
It extends a shared wallet so the shop can track **which item a customer
paid for**, **who marked it as dispatched** and **when its payment reached
the wallet**. The project follows the workflow in `Project.png` at the
repository root.

Each listing represents one physical item. For example, the owner can list a
tripod for 0.25 ETH. The customer pays that item's unique contract address.
The warehouse can then mark the tripod as dispatched, and the owner can move
the 0.25 ETH into the shared wallet. Those last two actions can happen in
either order.

```text
Owner creates an item     Customer pays the exact price
       Created  ──────────────────────► Paid ───► Dispatched by warehouse
                                        │
                                        └──► Owner releases payment
                                                      │
                                                      ▼
                                                Shared wallet
                                                      │
                                                      ▼
                                          Owner or approved spender
```

## Live Sepolia contracts

The React frontend can read the public Sepolia deployment from any computer.
MetaMask signs transactions on chain ID `11155111`. The local Ganache demo
has separate accounts, sample orders and funds.

| Contract | Sepolia address | Deployment |
| --- | --- | --- |
| SimpleWallet | [`0xDA5d11020680abc21737b3554c77f7954aFe7565`](https://sepolia.etherscan.io/address/0xDA5d11020680abc21737b3554c77f7954aFe7565) | [Block 12413197](https://sepolia.etherscan.io/tx/0xe1e3dfece1d308c231c35f6774a0140f5e9dcc82a2e3868b5ccb5576143d1a41) |
| ItemManager | [`0x5f9c23697FFBcb9a57E26942437b4C052e2Eaf40`](https://sepolia.etherscan.io/address/0x5f9c23697FFBcb9a57E26942437b4C052e2Eaf40) | [Block 12413201](https://sepolia.etherscan.io/tx/0xe67f07d964c73944db66053208e61726d227776ba3b7dcda36a4f6c7a9f8f12d) |

The initial wallet owner is `0xcD496985Ae9FBc364786a77AC96C4EFCa177c6e3`.
Connect the owner on Sepolia to create the first item and use **Shared
wallet → Manage warehouse** to designate the dispatch account. Each account
that signs transactions needs Sepolia ETH for gas. The deployed contracts
start with zero balance and no orders. The owner decides when to fund the
wallet or list items. The local demo account switcher is disabled on Sepolia.

### Preview the hosted version locally

Only Node.js, npm and the files in [client](client/) are needed for the Sepolia frontend.
From the repository root run the following.

```sh
cd shared-wallet/client
npm ci
npm run build:sepolia
npm run preview:sepolia
```

Open [the production preview](http://127.0.0.1:4173). For live editing,
`npm run dev:sepolia` serves the same network on port 5174. Transactions
signed from either page are public Sepolia transactions.

### Publish the frontend on Vercel

The two contracts are already deployed. Publishing a UI update requires
only a new frontend build. Choose either method.

- **Vercel dashboard** — Push the client folder, including `sepolia.json`,
  `abi.json`, `vercel.json` and `package-lock.json`, to your Git provider.
  Import the repository and set **Root Directory** to `shared-wallet/client`.
  Select **Vite**. [vercel.json](client/vercel.json) sets the install command
  to `npm ci`, the build command to `npm run build:sepolia` and output to `dist`.
- **Vercel CLI** — From `shared-wallet/client`, run `npx vercel --prod` and
  choose the project and account that should own the site.

No environment variables are required for this deployment. The browser
reads Sepolia through a public PublicNode endpoint by default. The deployer
used Infura separately. Keep the signing key, seed phrase, project Infura
credential and all local secret files out of the frontend and Vercel.

The optional settings below are **public**. Vite includes them in the browser
bundle. For local previews, copy [the example](client/.env.example) to
`client/.env.sepolia.local`. Rebuild after changing settings.

| Setting | Use |
| --- | --- |
| `VITE_SEPOLIA_RPC_URL` | Optional HTTPS browser endpoint, such as a dedicated Infura or Alchemy endpoint with origin restrictions. |
| `VITE_LOG_BLOCK_RANGE` | Number of blocks per event request. Defaults to 5000. Reduce it to meet the endpoint's limit. |
| `VITE_WALLET_ADDRESS`, `VITE_MANAGER_ADDRESS`, `VITE_DEPLOYMENT_BLOCK` | Set all three together only when overriding [the saved deployment](client/sepolia.json). Start at the wallet deployment block. |

After publishing, open **Activity** to check the wallet creation event and
its Sepolia Etherscan link. Connect MetaMask to sign transactions. If the
wallet is on a different chain, use **Switch to Sepolia**. Enable test networks
in the wallet if Sepolia is hidden.

## Run the local demo

Use Node.js 22.12+ or 24, npm and Truffle 5.11.5 on your PATH. The contracts
use the repository's Solidity 0.8.21 compiler and OpenZeppelin Contracts 4.8.3.
The frontend uses React, Vite and ethers v6. Start at the **repository root**.

```sh
npm install -g truffle@5.11.5   # Skip if already installed
npm ci                         # Skip if root dependencies are installed
cd shared-wallet/client
npm ci
npm run demo
```

Open [Parcel](http://127.0.0.1:5173). The demo starts Ganache in memory on
`127.0.0.1:8546` with chain and network ID `31337`. Truffle deploys the contracts,
then the demo creates nine sample items, makes test payments and assigns a
warehouse. All transactions use local test ETH. No browser extension or
private key is needed. Keep the demo on your own machine because the test
accounts are unlocked. Stopping it with Ctrl+C discards the demo state.

### Try one purchase

1. As **Owner**, select **Create item**. Enter `Tripod` and `0.25` ETH.
2. Open the account menu at the top right and switch to **Customer**.
   Open the tripod and select **Pay 0.25 ETH**. Check **My purchases**.
3. Switch to **Warehouse**, choose **Ready for dispatch**, open the order
   and select **Confirm dispatch**.
4. Switch back to **Owner**. Open the order and select **Release 0.25 ETH
   to wallet**. Check the balance under **Shared wallet**.
5. Open **Activity** to see the events. Select an order number to review
   its timeline. Select a shortened address or transaction hash to copy it.

The **Shared wallet** page also supports deposits, withdrawals, changing
spending limits and assigning or pausing the warehouse. An allowance gives
spending rights only. It never grants permission to release an order payment.

## How the contracts work

| Contract | Responsibility |
| --- | --- |
| [ItemManager.sol](contracts/ItemManager.sol) | Creates orders, enforces payment and dispatch rules, holds payments, and releases them to the linked wallet. It checks the current wallet owner for administrative actions. |
| [Item.sol](contracts/Item.sol) | Receives ETH at a unique address and forwards it with the item ID and original payer to the manager in one transaction. |
| [SimpleWallet.sol](contracts/SimpleWallet.sol) | Accepts direct deposits and released payments. The owner and approved spenders can withdraw from this pool. |
| [Allowance.sol](contracts/Allowance.sol) | Stores the remaining spending limit for each address and checks who can change it. |

The order ID starts at 1. Its name and price are fixed. Only the first exact
payment succeeds. Underpayments, overpayments and second payments revert.
Only the designated warehouse can move a paid order to `Dispatched`. The
separate `released` flag prevents a second release. Sending ETH directly to
the wallet makes a deposit and leaves all orders unchanged.

### Events

| Event | When it fires | Data recorded |
| --- | --- | --- |
| `ItemCreated` | Owner creates a listing | ID, item address, name, price |
| `ItemPaid` | Item forwards a successful purchase | ID, customer, amount |
| `ItemDispatched` | Warehouse marks the item as sent | ID, warehouse, customer |
| `ProceedsReleased` | Owner moves a payment to the wallet | ID, wallet, amount |
| `WarehouseChanged` | Owner assigns or pauses dispatch | Warehouse address, zero when paused |
| `MoneyReceived` | Wallet receives ETH | Sender, amount |
| `MoneySent` | Wallet completes a withdrawal | Spender, recipient, amount |
| `AllowanceChanged` | A limit changes or a spender uses it | Spender, caller, old and new limits |
| `OwnershipTransferred` | OpenZeppelin assigns or transfers ownership | Previous and new owner |

The [React client](client/src/chain.js) builds orders and allowances from both
contracts' events and checks the on-chain item count and wallet link. Sepolia
queries start at the wallet deployment block. The client pages through logs,
then refreshes only recent blocks with a small overlap for reorganizations.
It refreshes after a transaction confirms and checks for new blocks every
12 seconds on Sepolia or five seconds locally. The order history uses the
indexed item ID. A release produces both `MoneyReceived` and `ProceedsReleased`
with the same transaction hash. The manager is the sender on that deposit.

## Use MetaMask with a separate local deployment

Stop the demo first to free port 5173. With dependencies installed, start
a fresh local Ganache node in one terminal from `shared-wallet/client`.

```sh
npx ganache --server.host 127.0.0.1 --server.port 8545 --chain.chainId 1337 --chain.networkId 1337
```

In a second terminal from **shared-wallet** run the following.

```sh
truffle migrate --network local
cd client
npm run dev
```

Use the local network `http://127.0.0.1:8545`, chain ID `1337` and symbol
`ETH` in MetaMask. Use disposable Ganache accounts only. The first account
owns the wallet. Connect that account and choose **Shared wallet → Manage
warehouse** to assign a different funded test account. Switch accounts in
MetaMask to change roles. This deployment starts with no items or warehouse.

Vite reads the ABIs and network addresses from `build/contracts` at startup.
Restart Vite or rebuild after redeploying. The demo and local network use
different network IDs. Outside Vercel, `npm run build` targets this local
deployment. Use `npm run build:sepolia` for the public testnet.

## Contract deployment reference

This section is for a **new** Sepolia deployment. Skip it when publishing
the existing frontend. Truffle uses [the Sepolia provider](scripts/sepolia-provider.js)
only for the Sepolia network. Supply `SEPOLIA_RPC_URL` and exactly one of
`SEPOLIA_PRIVATE_KEY` or `SEPOLIA_MNEMONIC` in the local terminal environment
using a disposable test account. Alternatively, `SEPOLIA_USE_PROJECT_FILES=1`
selects the Git-ignored root `.infura` and `.secret` files. These deployment
settings stay on the machine running Truffle. Never use a mainnet wallet.

The existing manifest prevents an accidental fresh deployment from a clone
without its original artifacts. For a separate deployment use a separate
working copy with no previous manifest or deployment artifacts. Confirm
the intended owner and testnet balance before running these commands from
`shared-wallet`. The migration spends Sepolia ETH.

```sh
truffle compile --all
truffle test
truffle migrate --network sepolia
cd client
npm run sync:abi
npm run build:sepolia
```

The migration checks chain ID, links the manager to the wallet and exports
the public addresses and first block to `client/sepolia.json`. The ABI sync
step exports readable contract interfaces into `client/abi.json`. Both files
belong in version control. Keep Truffle's full `build/` output local. The
default gas price is 1,000,000 wei per gas. Set `SEPOLIA_GAS_PRICE_WEI` if
network conditions require another price.

## Verify the project

Run these commands from **shared-wallet** after installing the dependencies.

```sh
truffle compile
truffle test
cd client
npm test
npm run build
```

Truffle tests the wallet, order lifecycle, permissions and rejected payments.
The React test runs the purchase flow against an isolated Ganache chain.
Neither suite needs a running demo. Ganache may report a missing native
µWS binary on newer Node versions and fall back to JavaScript. A
`LEVEL_LEGACY` warning about `iterator.end()` comes from Ganache's use of
the in-memory database. Both warnings can appear before a successful run.

## Scope

This is a learning project for Ganache and Sepolia test ETH. Dispatch records a warehouse
claim. It does not prove physical delivery or trigger a shipping service.
There are no refunds, cancellations, delivery conditions on release, or
customer shipping records. Keep personal details out of public item names.
The initial load reads the history since deployment. Large histories can
require an indexer or a higher RPC quota. The contracts have not been
audited for real funds.

## Original wallet reference

Deploy [SimpleWallet](contracts/SimpleWallet.sol) to pool ETH under one owner.
Anyone can deposit ETH by sending it directly to the wallet. The deployer becomes
the owner and may spend up to the wallet balance or grant spending limits to
other addresses. All amounts are in wei.

### Try a wallet payment in the console

Run `truffle develop` from this folder and enter these commands in its console.

```js
migrate
const wallet = await SimpleWallet.deployed()
const [owner, spender, recipient] = await web3.eth.getAccounts()
await wallet.sendTransaction({ from: recipient, value: 1000 })
await wallet.addAllowance(spender, 300, { from: owner })
await wallet.withdrawMoney(recipient, 120, { from: spender })
(await wallet.allowance(spender)).toString() // "180"
(await wallet.getBalance()).toString()       // "880"
await wallet.reduceAllowance(spender, 80, { from: owner })
await wallet.revokeAllowance(spender, { from: owner })
```

### Wallet rules

- [Allowance](contracts/Allowance.sol) uses OpenZeppelin `Ownable` and `SafeMath`.
  Only the owner can raise, lower or revoke limits. Repeated grants add to the
  remaining limit. Each change emits `AllowanceChanged` with the spender, caller,
  previous limit and new limit.
- Limits share the same ETH balance. Each successful non-owner withdrawal
  reduces the caller's limit. If the wallet lacks funds or the recipient rejects
  payment, the transaction reverts and the limit stays unchanged.
- `SimpleWallet` emits `MoneyReceived` on direct deposits and `MoneySent` on
  withdrawals. It uses `ReentrancyGuard` to block nested withdrawals.
- `transferOwnership` takes effect immediately and preserves existing allowances.
  The wallet rejects transfers of ownership to itself or the zero address.
  `renounceOwnership` always reverts.
