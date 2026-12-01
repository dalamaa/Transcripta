import { defineChain } from "viem";
import { createConfig, http, injected } from "wagmi";
import { deployment } from "./deployment";

export const xLayer = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com"] } },
  blockExplorers: { default: { name: "OKLink", url: "https://www.oklink.com/xlayer" } },
});

export const localChain = defineChain({
  id: 31337,
  name: "Local Anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545"] } },
});

export const wagmiConfig = createConfig({
  chains: [localChain, xLayer],
  connectors: [injected()],
  transports: {
    [localChain.id]: http(),
    [xLayer.id]: http(),
  },
});

export { deployment };
